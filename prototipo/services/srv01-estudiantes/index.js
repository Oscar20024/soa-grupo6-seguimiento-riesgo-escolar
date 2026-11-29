'use strict';
// SRV-01 Estudiantes (Aplicación): datos maestros — matrícula vigente, grado, sección y tutor.
// Límite: identifica al estudiante, pero NO decide sobre su riesgo.
// Fuente: datos semilla ficticios (simula la información de matrícula; Cubicol/SIAGIE quedan como integración futura).

const { crearApp, HttpError, esServicio, requerirScope, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');

function semilla() {
  const filas = [];
  for (let i = 451; i <= 460; i++) {
    filas.push({ codigo: `E2026-0${i}`, nombres: `Estudiante ${i} (ficticio)`, grado: '3.°', seccion: '3B', estado: i === 460 ? 'RETIRADO' : 'VIGENTE', tutorId: 'TUT-014' });
  }
  for (let i = 461; i <= 465; i++) {
    filas.push({ codigo: `E2026-0${i}`, nombres: `Estudiante ${i} (ficticio)`, grado: '3.°', seccion: '3C', estado: 'VIGENTE', tutorId: i === 465 ? null : 'TUT-020' });
  }
  return filas;
}

async function iniciar(puerto) {
  const app = crearApp('srv01-estudiantes');
  const db = abrir('srv01');
  db.exec(`CREATE TABLE estudiantes (codigo TEXT PRIMARY KEY, nombres TEXT, grado TEXT, seccion TEXT, estado TEXT, tutorId TEXT)`);
  const ins = db.prepare('INSERT INTO estudiantes VALUES (?,?,?,?,?,?)');
  for (const e of semilla()) ins.run(e.codigo, e.nombres, e.grado, e.seccion, e.estado, e.tutorId);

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

  await app.escuchar(puerto);
  return app;
}

module.exports = { iniciar };
