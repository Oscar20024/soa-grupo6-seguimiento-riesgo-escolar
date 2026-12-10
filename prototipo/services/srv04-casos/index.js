'use strict';
// SRV-04 Gestión de Casos (Negocio): crear, asignar, escalar y cerrar casos; controla estados y plazos.
// Límite: administra el estado del caso, pero NO decide cuándo re-evaluar (eso lo hace el ORQ, RN-09).
// Mecanismos demostrados: Idempotency-Key (C-04), índice único "un caso abierto por estudiante" (RN-07),
// máquina de estados con 409 (Tabla 9), concurrencia optimista con If-Match y outbox de eventos.

const { crearApp, HttpError, esServicio, requerirScope, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { sleep } = require('../../shared/util');
const tiempos = require('../../config/tiempos');

// Transiciones válidas (Tabla 9 del APF3)
const TRANSICIONES = {
  PENDIENTE_ASIGNACION: ['ASIGNADO'],
  ASIGNADO: ['EN_ATENCION', 'ESCALADO'],
  EN_ATENCION: ['EN_SEGUIMIENTO', 'ESCALADO'],
  EN_SEGUIMIENTO: ['CERRADO', 'ESCALADO'],
  ESCALADO: ['CERRADO'], // orientación cierra el caso derivado al terminar su atención (agregado en la auditoría del 02/12)
  CERRADO: [],
};

async function iniciar(puerto) {
  const app = crearApp('srv04-casos', { fallas: { respuestaPerdida: false } });
  const db = abrir('srv04');
  db.exec(`
    CREATE TABLE casos (casoId TEXT PRIMARY KEY, alertaId TEXT UNIQUE, codigo TEXT NOT NULL, seccion TEXT, nivel TEXT,
      responsableId TEXT, plazo TEXT, estado TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
      correlationId TEXT, creadoEn TEXT, actualizadoEn TEXT, detalleRiesgo TEXT);
    -- RN-07: un estudiante tiene como máximo un caso abierto (restricción de negocio en la base de datos)
    CREATE UNIQUE INDEX ux_un_caso_abierto ON casos(codigo) WHERE estado <> 'CERRADO';
    CREATE TABLE historial (id INTEGER PRIMARY KEY AUTOINCREMENT, casoId TEXT, de TEXT, a TEXT, por TEXT, motivo TEXT, en TEXT, correlationId TEXT);
    CREATE TABLE idempotencia (clave TEXT PRIMARY KEY, status INTEGER, respuesta TEXT, creadoEn TEXT);
  `);
  const outbox = crearOutbox(db, { publicador: 'srv04-casos', log: app.log });
  let secuencia = 1203;

  const leer = (id) => db.prepare('SELECT * FROM casos WHERE casoId = ?').get(id);
  const conDetalle = (c) => ({ ...c, detalleRiesgo: c.detalleRiesgo ? JSON.parse(c.detalleRiesgo) : null });

  function autorizarCaso(ctx, caso) {
    if (esServicio(ctx)) return requerirScope(ctx, 'casos:leer');
    const u = ctx.user;
    if (u.rol === 'DIRECTIVO') return;
    if (u.rol === 'TUTOR' && caso.responsableId === u.tutorId) return;
    if (u.rol === 'ORIENTACION' && caso.estado === 'ESCALADO') return;
    throw new HttpError(403, 'Sin permiso', 'El usuario no tiene relación con este caso (autorización por objeto)');
  }

  // C-04: POST /casos  (Idempotency-Key = alertaId)
  app.ruta('POST', '/casos', async (ctx) => {
    requerirScope(ctx, 'casos:crear');
    const clave = ctx.headers['idempotency-key'];
    if (!clave) throw new HttpError(400, 'Falta Idempotency-Key', 'Las operaciones de creación requieren la cabecera Idempotency-Key');

    const previa = db.prepare('SELECT * FROM idempotencia WHERE clave = ?').get(clave);
    if (previa) {
      app.log.warn('Solicitud repetida con la misma Idempotency-Key: se devuelve la respuesta original (E-06)', { correlationId: ctx.correlationId, idempotencyKey: clave });
      return { status: previa.status, body: JSON.parse(previa.respuesta), headers: { 'idempotent-replayed': 'true' } };
    }

    const b = ctx.body || {};
    const faltan = ['alertaId', 'codigoEstudiante', 'nivel', 'responsableId', 'plazo'].filter((k) => !b[k]);
    if (faltan.length) throw new HttpError(400, 'Solicitud incompleta', `Faltan: ${faltan.join(', ')}`);
    if (!['MEDIO', 'ALTO'].includes(b.nivel)) throw new HttpError(422, 'Nivel no válido', 'Solo riesgo MEDIO o ALTO genera caso');

    const abierto = db.prepare("SELECT casoId, estado FROM casos WHERE codigo = ? AND estado <> 'CERRADO'").get(b.codigoEstudiante);
    if (abierto) {
      throw new HttpError(409, 'Caso abierto existente', `El estudiante ${b.codigoEstudiante} ya tiene el caso ${abierto.casoId} (RN-07)`, { casoExistente: abierto.casoId });
    }

    const casoId = `CS-${++secuencia}`;
    const ahora = new Date().toISOString();
    const respuesta = { casoId, estado: 'ASIGNADO', responsableId: b.responsableId, plazo: b.plazo, nivel: b.nivel, version: 1 };
    // Caso + historial + evento + clave de idempotencia en UNA transacción
    db.tx(() => {
      db.prepare('INSERT INTO casos VALUES (?,?,?,?,?,?,?,?,1,?,?,?,?)')
        .run(casoId, b.alertaId, b.codigoEstudiante, b.seccion || null, b.nivel, b.responsableId, b.plazo, 'ASIGNADO', ctx.correlationId, ahora, ahora,
          b.detalleRiesgo ? JSON.stringify(b.detalleRiesgo) : null);
      db.prepare('INSERT INTO historial (casoId,de,a,por,motivo,en,correlationId) VALUES (?,?,?,?,?,?,?)')
        .run(casoId, null, 'ASIGNADO', ctx.user.sub, 'Registro del caso (C-04)', ahora, ctx.correlationId);
      outbox.agregar('caso.asignado', { casoId, codigoEstudiante: b.codigoEstudiante, seccion: b.seccion || null, nivel: b.nivel, responsableId: b.responsableId, plazo: b.plazo, alertaId: b.alertaId }, ctx.correlationId);
      db.prepare('INSERT INTO idempotencia VALUES (?,?,?,?)').run(clave, 201, JSON.stringify(respuesta), ahora);
    });

    // Falla simulada E-06: el caso SÍ se crea, pero la respuesta llega tarde (el ORQ agota su timeout)
    if (ctx.fallas.respuestaPerdida) {
      ctx.fallas.respuestaPerdida = false; // solo afecta a una solicitud
      app.log.warn('Falla simulada: respuesta demorada más allá del timeout de C-04', { correlationId: ctx.correlationId, objeto: casoId });
      await sleep(tiempos.respuestaPerdidaMs());
    }
    return { status: 201, body: respuesta };
  });

  app.ruta('GET', '/casos', (ctx) => {
    const u = ctx.user;
    let sql = 'SELECT * FROM casos WHERE 1=1';
    const p = [];
    if (esServicio(ctx)) requerirScope(ctx, 'casos:leer');
    else if (u.rol === 'TUTOR') { sql += ' AND responsableId = ?'; p.push(u.tutorId); }
    else if (u.rol === 'ORIENTACION') { sql += " AND (estado = 'ESCALADO' OR (estado = 'CERRADO' AND EXISTS (SELECT 1 FROM historial h WHERE h.casoId = casos.casoId AND h.de = 'ESCALADO' AND h.a = 'CERRADO')))"; }
    else requerirRol(ctx, 'DIRECTIVO');
    if (ctx.query.estado) { sql += ' AND estado = ?'; p.push(ctx.query.estado); }
    return { body: db.prepare(sql + ' ORDER BY creadoEn DESC').all(...p).map(conDetalle) };
  });

  // Lectura: orientación también puede ver (no modificar) el caso que cerró tras atenderlo como derivado
  const cerradoDesdeDerivado = (caso) => caso.estado === 'CERRADO'
    && !!db.prepare("SELECT 1 FROM historial WHERE casoId = ? AND de = 'ESCALADO' AND a = 'CERRADO'").get(caso.casoId);

  app.ruta('GET', '/casos/:id', (ctx) => {
    const caso = leer(ctx.params.id);
    if (!caso) throw new HttpError(404, 'Caso no encontrado', ctx.params.id);
    if (!(ctx.user && ctx.user.rol === 'ORIENTACION' && cerradoDesdeDerivado(caso))) autorizarCaso(ctx, caso);
    const historial = db.prepare('SELECT de, a, por, motivo, en FROM historial WHERE casoId = ? ORDER BY id').all(caso.casoId);
    return { body: { ...conDetalle(caso), historial }, headers: { etag: String(caso.version) } };
  });

  // PATCH /casos/{id}/estado  — transiciones controladas
  app.ruta('PATCH', '/casos/:id/estado', (ctx) => {
    const caso = leer(ctx.params.id);
    if (!caso) throw new HttpError(404, 'Caso no encontrado', ctx.params.id);
    const { estado, motivo } = ctx.body || {};
    if (!estado) throw new HttpError(400, 'Falta estado');

    if (esServicio(ctx)) requerirScope(ctx, 'casos:estado');
    else if (ctx.user.rol === 'TUTOR') {
      autorizarCaso(ctx, caso);
      if (estado !== 'ESCALADO') throw new HttpError(403, 'Sin permiso', 'El tutor solo puede escalar sus casos');
    } else if (ctx.user.rol === 'ORIENTACION') {
      // Orientación solo actúa sobre casos derivados y solo puede cerrarlos, con un motivo que quede en el historial
      autorizarCaso(ctx, caso);
      if (estado !== 'CERRADO') throw new HttpError(403, 'Sin permiso', 'Orientación solo puede cerrar un caso derivado');
      if (!motivo || String(motivo).trim().length < 10) throw new HttpError(400, 'Falta el motivo', 'Describa el resultado de la atención especializada (mínimo 10 caracteres)');
    } else {
      requerirRol(ctx, 'DIRECTIVO');
      // Tabla 9: EN_ATENCION, EN_SEGUIMIENTO y CERRADO los aplica el ORQ; el directivo solo escala o asigna un pendiente
      if (!['ESCALADO', 'ASIGNADO'].includes(estado)) throw new HttpError(403, 'Sin permiso', `El equipo directivo no puede pasar un caso a ${estado}; ese cambio lo controla el orquestador`);
    }

    // Concurrencia optimista (sección 11.5)
    const ifMatch = ctx.headers['if-match'];
    if (ifMatch && Number(ifMatch) !== caso.version) {
      throw new HttpError(409, 'Versión desactualizada', `El caso cambió (versión actual ${caso.version}); recargue antes de modificar`);
    }
    // RN-10: el escalamiento automático solo procede si el caso sigue ASIGNADO (Tabla 22)
    if (motivo === 'RN-10' && caso.estado !== 'ASIGNADO') {
      throw new HttpError(409, 'Transición de estado no permitida', `El caso ${caso.casoId} está ${caso.estado} y no puede escalarse por RN-10.`);
    }
    if (!(TRANSICIONES[caso.estado] || []).includes(estado)) {
      throw new HttpError(409, 'Transición de estado no permitida', `El caso ${caso.casoId} está ${caso.estado} y no puede pasar a ${estado}.`, { permitidas: TRANSICIONES[caso.estado] });
    }

    const ahora = new Date().toISOString();
    db.tx(() => {
      db.prepare('UPDATE casos SET estado = ?, version = version + 1, actualizadoEn = ? WHERE casoId = ?').run(estado, ahora, caso.casoId);
      db.prepare('INSERT INTO historial (casoId,de,a,por,motivo,en,correlationId) VALUES (?,?,?,?,?,?,?)')
        .run(caso.casoId, caso.estado, estado, ctx.user.sub, motivo || null, ahora, ctx.correlationId);
      if (estado === 'ESCALADO') outbox.agregar('caso.escalado', { casoId: caso.casoId, codigoEstudiante: caso.codigo, motivo: motivo || null, responsableId: caso.responsableId }, ctx.correlationId);
      if (estado === 'CERRADO') outbox.agregar('caso.cerrado', { casoId: caso.casoId, codigoEstudiante: caso.codigo, responsableId: caso.responsableId,
        motivo: motivo || null, cerradoPor: esServicio(ctx) ? 'ORQ' : ctx.user.rol }, ctx.correlationId);
    });
    return { body: { casoId: caso.casoId, estadoAnterior: caso.estado, estado, version: caso.version + 1 } };
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => outbox.detener();
  return app;
}

module.exports = { iniciar, TRANSICIONES };
