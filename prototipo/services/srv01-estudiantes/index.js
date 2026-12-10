'use strict';
// SRV-01 Estudiantes (Aplicación): datos maestros — matrícula vigente, grado, sección y tutor.
// Límite: identifica al estudiante, pero NO decide sobre su riesgo.
// Fuente: datos semilla ficticios (simula la información de matrícula; Cubicol/SIAGIE quedan como integración futura).

const { crearApp, HttpError, esServicio, requerirScope, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { registrarConsumidor } = require('../../shared/consumidor');

// Tutores por sección (datos maestros ficticios; en producción vendrían de Cubicol). Desde el 09/12 (decisión 59)
// el catálogo es una tabla: los tutores nuevos llegan por el evento cuenta.creada que publica SRV-08 y se
// desactivan o reincorporan con cuenta.desactivada / cuenta.reactivada (coreografía, sin llamadas entre servicios).
const TUTORES_SEMILLA = [
  { tutorId: 'TUT-014', nombre: 'Tutor de 3.° B', seccion: '3B' },
  { tutorId: 'TUT-020', nombre: 'Tutor de 3.° C', seccion: '3C' },
];

// Nombres FICTICIOS (combinaciones inventadas; no corresponden a estudiantes reales)
const NOMBRES = {
  451: 'Valeria Huamán Quispe', 452: 'Diego Ccahuana Rojas', 453: 'Camila Paredes Ayala', 454: 'Mateo Choque Ramos',
  455: 'Lucía Tello Mendoza', 456: 'Sebastián Yupanqui Soto', 457: 'Ariana Condori Vega', 458: 'Thiago Salas Huarcaya',
  459: 'Fernanda Ríos Palomino', 460: 'Joaquín Ventura Medina',
  461: 'Mariana Cárdenas Loayza', 462: 'Gael Oré Bendezú', 463: 'Ximena Pachas Hernández', 464: 'Rodrigo Uribe Canales', 465: 'Antonella Gutiérrez Pecho',
  466: 'Bruno Quispe Llanos', 467: 'Renata Huayta Flores', 468: 'Alonso Peña Vílchez', 469: 'Daniela Mendoza Ccori', 470: 'Leonardo Ayala Ñaupa',
};

function semilla() {
  const filas = [];
  for (let i = 451; i <= 460; i++) {
    filas.push({ codigo: `E2026-0${i}`, nombres: NOMBRES[i], grado: '3.°', seccion: '3B', estado: i === 460 ? 'RETIRADO' : 'VIGENTE', tutorId: 'TUT-014' });
  }
  for (let i = 461; i <= 470; i++) {
    filas.push({ codigo: `E2026-0${i}`, nombres: NOMBRES[i], grado: '3.°', seccion: '3C', estado: 'VIGENTE', tutorId: i === 465 ? null : 'TUT-020' });
  }
  return filas;
}

async function iniciar(puerto) {
  const app = crearApp('srv01-estudiantes');
  const db = abrir('srv01');
  db.exec(`CREATE TABLE estudiantes (codigo TEXT PRIMARY KEY, nombres TEXT, grado TEXT, seccion TEXT, estado TEXT, tutorId TEXT)`);
  const ins = db.prepare('INSERT INTO estudiantes VALUES (?,?,?,?,?,?)');
  for (const e of semilla()) ins.run(e.codigo, e.nombres, e.grado, e.seccion, e.estado, e.tutorId);
  db.exec('CREATE TABLE historial_tutor (id INTEGER PRIMARY KEY AUTOINCREMENT, codigo TEXT, de TEXT, a TEXT, por TEXT, motivo TEXT, en TEXT, correlationId TEXT)');
  const outbox = crearOutbox(db, { publicador: 'srv01-estudiantes', log: app.log });
  db.exec('CREATE TABLE tutores (tutorId TEXT PRIMARY KEY, nombre TEXT, seccion TEXT, activo INTEGER DEFAULT 1, username TEXT, actualizadoEn TEXT)');
  for (const t of TUTORES_SEMILLA) db.prepare('INSERT INTO tutores (tutorId,nombre,seccion,activo) VALUES (?,?,?,1)').run(t.tutorId, t.nombre, t.seccion);
  const tutores = () => db.prepare('SELECT tutorId, nombre, seccion, activo FROM tutores ORDER BY seccion, tutorId').all().map((t) => ({ ...t, activo: !!t.activo }));

  registrarConsumidor(app, db, {
    'cuenta.creada': (ev) => {
      const d = ev.datos;
      if (d.rol !== 'TUTOR' || !d.tutorId) return; // solo las cuentas de tutor entran al catálogo
      db.prepare('INSERT INTO tutores (tutorId,nombre,seccion,activo,username,actualizadoEn) VALUES (?,?,?,1,?,?) ON CONFLICT(tutorId) DO UPDATE SET nombre = excluded.nombre, seccion = excluded.seccion, activo = 1')
        .run(d.tutorId, d.nombre, d.seccion, d.username, new Date().toISOString());
      app.log.info('Tutor agregado al catálogo', { correlationId: ev.correlationId, objeto: d.tutorId, seccion: d.seccion });
    },
    'cuenta.desactivada': (ev) => {
      if (!ev.datos.tutorId) return;
      db.prepare('UPDATE tutores SET activo = 0, actualizadoEn = ? WHERE tutorId = ?').run(new Date().toISOString(), ev.datos.tutorId);
      app.log.warn('Tutor desactivado: ya no se le pueden asignar estudiantes', { correlationId: ev.correlationId, objeto: ev.datos.tutorId });
    },
    'cuenta.reactivada': (ev) => {
      if (!ev.datos.tutorId) return;
      db.prepare('UPDATE tutores SET activo = 1, actualizadoEn = ? WHERE tutorId = ?').run(new Date().toISOString(), ev.datos.tutorId);
      app.log.info('Tutor reincorporado al catálogo', { correlationId: ev.correlationId, objeto: ev.datos.tutorId });
    },
  });

  function autorizarLectura(ctx, seccion) {
    if (esServicio(ctx)) return requerirScope(ctx, 'estudiantes:leer');
    requerirRol(ctx, 'DOCENTE', 'TUTOR', 'ORIENTACION', 'DIRECTIVO');
    // Autorización por objeto: el tutor solo ve su sección
    if (ctx.user.rol === 'TUTOR' && seccion && seccion !== ctx.user.seccion) {
      throw new HttpError(403, 'Sin permiso', 'El tutor solo puede consultar estudiantes de su sección');
    }
  }

  // C-01 (variante por sección): GET /estudiantes?seccion=3B&estado=VIGENTE
  app.ruta('GET', '/estudiantes', (ctx) => {
    const seccion = ctx.query.seccion || (ctx.user && ctx.user.rol === 'TUTOR' ? ctx.user.seccion : null);
    autorizarLectura(ctx, seccion);
    let sql = 'SELECT * FROM estudiantes WHERE 1=1';
    const p = [];
    if (seccion) { sql += ' AND seccion = ?'; p.push(seccion); }
    if (ctx.query.estado) { sql += ' AND estado = ?'; p.push(ctx.query.estado.toUpperCase()); }
    return { body: db.prepare(sql + ' ORDER BY codigo').all(...p) };
  });

  // C-01 (por estudiante): GET /estudiantes/{codigo}
  app.ruta('GET', '/estudiantes/:codigo', (ctx) => {
    const e = db.prepare('SELECT * FROM estudiantes WHERE codigo = ?').get(ctx.params.codigo);
    if (!e) throw new HttpError(404, 'Estudiante no encontrado', ctx.params.codigo);
    autorizarLectura(ctx, e.seccion);
    return { body: e };
  });

  // Catálogo de tutores (para asignar o cambiar el tutor de un estudiante). El administrador lo lee para ofrecer
  // las secciones al crear una cuenta de tutor (no ve datos de estudiantes).
  app.ruta('GET', '/tutores', (ctx) => {
    requerirRol(ctx, 'DOCENTE', 'DIRECTIVO', 'ADMIN');
    return { body: tutores() };
  });

  // Asignar o cambiar el tutor de un estudiante (equipo directivo). RN-01: sin tutor no se evalúa el riesgo,
  // así que esta operación cierra el hueco que el docente veía en su tabla ("sin tutor asignado").
  app.ruta('PATCH', '/estudiantes/:codigo/tutor', (ctx) => {
    requerirRol(ctx, 'DIRECTIVO');
    const e = db.prepare('SELECT * FROM estudiantes WHERE codigo = ?').get(ctx.params.codigo);
    if (!e) throw new HttpError(404, 'Estudiante no encontrado', ctx.params.codigo);
    const { tutorId, motivo } = ctx.body || {};
    const t = tutores().find((x) => x.tutorId === tutorId);
    if (!t) throw new HttpError(422, 'Tutor no válido', `tutorId debe ser uno de: ${tutores().map((x) => x.tutorId).join(', ')}`);
    if (!t.activo) throw new HttpError(422, 'Tutor desactivado', `La cuenta del tutor ${t.tutorId} está desactivada; elija otro tutor`);
    if (t.seccion !== e.seccion) throw new HttpError(422, 'Tutor de otra sección', `El tutor ${t.tutorId} es de ${t.seccion} y el estudiante de ${e.seccion}`);
    if (e.estado !== 'VIGENTE') throw new HttpError(409, 'Matrícula no vigente', `El estudiante está ${e.estado}`);
    if (e.tutorId === tutorId) return { body: { codigo: e.codigo, tutorId, sinCambios: true } };
    const ahora = new Date().toISOString();
    db.tx(() => {
      db.prepare('UPDATE estudiantes SET tutorId = ? WHERE codigo = ?').run(tutorId, e.codigo);
      db.prepare('INSERT INTO historial_tutor (codigo,de,a,por,motivo,en,correlationId) VALUES (?,?,?,?,?,?,?)')
        .run(e.codigo, e.tutorId, tutorId, ctx.user.sub, motivo || null, ahora, ctx.correlationId);
      outbox.agregar('estudiante.tutor_asignado', { codigoEstudiante: e.codigo, seccion: e.seccion, tutorAnterior: e.tutorId, tutorId, asignadoPor: ctx.user.sub }, ctx.correlationId);
    });
    app.log.info('Tutor asignado al estudiante', { correlationId: ctx.correlationId, objeto: e.codigo, tutorId });
    return { body: { codigo: e.codigo, tutorAnterior: e.tutorId, tutorId } };
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => outbox.detener();
  return app;
}

module.exports = { iniciar };
