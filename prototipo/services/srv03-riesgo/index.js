'use strict';
// SRV-03 Riesgo y Alertas (Negocio): evalúa indicadores con reglas configurables y emite alertas.
// Límite: decide el nivel de riesgo, pero NO crea casos ni conoce al tutor.

const crypto = require('node:crypto');
const { crearApp, HttpError, esServicio, requerirScope, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { evaluar, CONFIG } = require('./reglas');

async function iniciar(puerto) {
  const app = crearApp('srv03-riesgo');
  const db = abrir('srv03');
  db.exec(`CREATE TABLE evaluaciones (evaluacionId TEXT PRIMARY KEY, codigo TEXT, periodo TEXT, fechaCorte TEXT,
    nivel TEXT, reglas TEXT, indicadores TEXT, alertaId TEXT, creadoEn TEXT, correlationId TEXT)`);
  const outbox = crearOutbox(db, { publicador: 'srv03-riesgo', log: app.log });
  let contadorAlertas = 30116;

  // C-03: POST /riesgo/evaluaciones
  app.ruta('POST', '/riesgo/evaluaciones', (ctx) => {
    if (esServicio(ctx)) requerirScope(ctx, 'riesgo:evaluar');
    else requerirRol(ctx, 'DIRECTIVO');
    const b = ctx.body || {};
    const faltan = ['codigo', 'periodo', 'indicadores'].filter((k) => !b[k]);
    if (faltan.length) throw new HttpError(400, 'Solicitud incompleta', `Faltan: ${faltan.join(', ')}`);
    const ind = b.indicadores;
    for (const k of ['pctInasistencias', 'tardanzas', 'areasC', 'fechaCorte']) {
      if (ind[k] === undefined || ind[k] === null) throw new HttpError(422, 'Indicadores incompletos', `Falta ${k} (RN-02)`);
    }
    // Idempotencia natural: evaluacionId = código + periodo + fecha de corte (Tabla 20)
    // + huella de los indicadores (ajuste del prototipo): un reintento con los mismos datos devuelve la misma
    // evaluación, pero un lote CORREGIDO con la misma fecha de corte sí genera una evaluación nueva.
    const huella = crypto.createHash('sha256').update(JSON.stringify([ind.pctInasistencias, ind.tardanzas, ind.areasC])).digest('hex').slice(0, 6);
    const evaluacionId = `EV-${b.codigo}-${b.periodo}-${ind.fechaCorte}-${huella}`;
    const previa = db.prepare('SELECT * FROM evaluaciones WHERE evaluacionId = ?').get(evaluacionId);
    if (previa) {
      app.log.info('Evaluación ya existente: se devuelve la misma (idempotente)', { correlationId: ctx.correlationId, evaluacionId });
      return { status: 200, body: { evaluacionId, nivel: previa.nivel, reglasActivadas: JSON.parse(previa.reglas), indicadores: JSON.parse(previa.indicadores), alertaId: previa.alertaId } };
    }
    const r = evaluar(ind);
    const alertaId = r.nivel === 'SIN_RIESGO' ? null : `AL-${++contadorAlertas}`;
    db.tx(() => {
      db.prepare('INSERT INTO evaluaciones VALUES (?,?,?,?,?,?,?,?,?,?)').run(evaluacionId, b.codigo, b.periodo, ind.fechaCorte, r.nivel,
        JSON.stringify(r.reglasActivadas), JSON.stringify(r.indicadores), alertaId, new Date().toISOString(), ctx.correlationId);
      if (alertaId) outbox.agregar('alerta.generada', { alertaId, codigoEstudiante: b.codigo, periodo: b.periodo, nivel: r.nivel, reglas: r.reglasActivadas }, ctx.correlationId);
    });
    app.log.info('Riesgo evaluado', { correlationId: ctx.correlationId, objeto: b.codigo, nivel: r.nivel, reglas: r.reglasActivadas.join(','), alertaId });
    return { status: 201, body: { evaluacionId, nivel: r.nivel, reglasActivadas: r.reglasActivadas, indicadores: r.indicadores, alertaId } };
  });

  app.ruta('GET', '/riesgo/reglas', (ctx) => {
    requerirRol(ctx, 'DIRECTIVO', 'ADMIN');
    return { body: { version: '2026-preliminar', ...CONFIG, nota: 'Umbrales preliminares; deben validarse con tutoría y orientación' } };
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => outbox.detener();
  return app;
}

module.exports = { iniciar };
