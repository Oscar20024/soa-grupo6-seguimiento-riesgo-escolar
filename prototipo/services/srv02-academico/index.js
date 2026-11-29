'use strict';
// SRV-02 Académico (Aplicación): asistencia, tardanzas y calificaciones por periodo; valida e importa lotes.
// Límite: entrega indicadores, pero NO los interpreta (eso lo hace SRV-03).
// Consume SRV-01 para validar que los códigos del lote existan en la sección.
// Publica lote.procesado mediante outbox.

const { crearApp, HttpError, esServicio, requerirScope, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { llamar, FalloTransitorio } = require('../../shared/cliente');
const { crearProveedorToken } = require('../../shared/tokenServicio');
const { parsear, validarFila } = require('./adaptadorCsv');
const { PERIODOS, diasDeClase, corteDe } = require('./calendario');

const UMBRAL_ERROR = 0.05; // Tabla 8: más de 5 % de filas con error → se rechaza el lote

async function iniciar(puerto) {
  const app = crearApp('srv02-academico', { fallas: { consultaIndicadoresCaida: false } });
  const db = abrir('srv02');
  db.exec(`
    CREATE TABLE lotes (loteId TEXT PRIMARY KEY, seccion TEXT, periodo TEXT, cargadoPor TEXT, filas INTEGER,
      aceptadas INTEGER, rechazadas INTEGER, estado TEXT, creadoEn TEXT, correlationId TEXT);
    CREATE TABLE indicadores (codigo TEXT, periodo TEXT, seccion TEXT, diasClase INTEGER, inasistencias INTEGER,
      pctInasistencias REAL, tardanzas INTEGER, areasC INTEGER, fechaCorte TEXT, loteId TEXT, PRIMARY KEY (codigo, periodo));
  `);
  const outbox = crearOutbox(db, { publicador: 'srv02-academico', log: app.log });
  const token = crearProveedorToken('srv02');
  let contador = 0;

  // POST /academico/lotes  — carga de lote académico (actividad BPMN 1-2)
  app.ruta('POST', '/academico/lotes', async (ctx) => {
    requerirRol(ctx, 'DOCENTE');
    const { seccion, periodo, csv } = ctx.body || {};
    const faltan = ['seccion', 'periodo', 'csv'].filter((k) => !(ctx.body || {})[k]);
    if (faltan.length) throw new HttpError(400, 'Solicitud incompleta', `Faltan campos: ${faltan.join(', ')}`, { campos: faltan });

    const p = parsear(csv);
    if (p.error) throw new HttpError(422, 'Archivo no procesable', p.error);
    if (!p.filas.length) throw new HttpError(422, 'Archivo no procesable', 'El lote no tiene filas de datos');

    // Interacción con SRV-01 para validar los códigos de la sección
    let estudiantes;
    try {
      const r = await llamar({
        origen: 'srv02', servicio: 'srv01', metodo: 'GET', ruta: `/estudiantes?seccion=${encodeURIComponent(seccion)}`,
        contrato: 'C-01', correlationId: ctx.correlationId, token: await token(ctx.correlationId), log: app.log, reintentos: 1,
      });
      if (r.status !== 200) throw new HttpError(502, 'Dependencia fallida', `SRV-01 respondió ${r.status}`);
      estudiantes = new Map(r.body.map((e) => [e.codigo, e]));
    } catch (e) {
      if (e instanceof FalloTransitorio) throw new HttpError(503, 'Validación no disponible', 'SRV-01 Estudiantes no responde; intente nuevamente');
      throw e;
    }

    const errores = [];
    const validas = [];
    for (const f of p.filas) {
      const errs = validarFila(f, estudiantes);
      if (errs.length) errores.push({ fila: f.fila, codigo: f.codigo, errores: errs });
      else validas.push(f);
    }
    const loteId = `LT-${String(++contador).padStart(4, '0')}`;
    const tasa = errores.length / p.filas.length;
    const ahora = new Date().toISOString();

    if (tasa > UMBRAL_ERROR) {
      db.prepare('INSERT INTO lotes VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(loteId, seccion, periodo, ctx.user.sub, p.filas.length, 0, p.filas.length, 'RECHAZADO', ahora, ctx.correlationId);
      app.log.warn('Lote rechazado por exceso de errores (E-02)', { correlationId: ctx.correlationId, loteId, filas: p.filas.length, filasConError: errores.length });
      throw new HttpError(422, 'Lote rechazado', `${errores.length} de ${p.filas.length} filas tienen errores (máximo permitido 5 %)`, { loteId, errores });
    }

    // Cambio de negocio + evento en la MISMA transacción (outbox)
    db.tx(() => {
      db.prepare('INSERT INTO lotes VALUES (?,?,?,?,?,?,?,?,?,?)')
        .run(loteId, seccion, periodo, ctx.user.sub, p.filas.length, validas.length, errores.length, 'PROCESADO', ahora, ctx.correlationId);
      const up = db.prepare(`INSERT INTO indicadores VALUES (?,?,?,?,?,?,?,?,?,?)
        ON CONFLICT(codigo, periodo) DO UPDATE SET diasClase=excluded.diasClase, inasistencias=excluded.inasistencias,
        pctInasistencias=excluded.pctInasistencias, tardanzas=excluded.tardanzas, areasC=excluded.areasC,
        fechaCorte=excluded.fechaCorte, loteId=excluded.loteId`);
      for (const f of validas) {
        const dias = Number(f.dias_clase), ina = Number(f.inasistencias_injustificadas);
        up.run(f.codigo, periodo, seccion, dias, ina, Math.round((ina / dias) * 1000) / 10, Number(f.tardanzas), Number(f.areas_c), f.fecha_corte, loteId);
      }
      outbox.agregar('lote.procesado', { loteId, seccion, periodo, cargadoPor: ctx.user.sub, codigos: validas.map((f) => f.codigo) }, ctx.correlationId);
    });
    return { status: 202, body: { loteId, estado: 'PROCESADO', filas: p.filas.length, aceptadas: validas.length, rechazadas: errores.length, errores, correlationId: ctx.correlationId } };
  });

  // Calendario escolar: periodos, fecha de corte sugerida y días de clase hasta esa fecha
  // GET /academico/periodos?hoy=2026-11-29  (el portal envía la fecha del proceso)
  app.ruta('GET', '/academico/periodos', (ctx) => {
    requerirRol(ctx, 'DOCENTE', 'TUTOR', 'ORIENTACION', 'DIRECTIVO');
    const hoy = /^\d{4}-\d{2}-\d{2}$/.test(ctx.query.hoy || '') ? ctx.query.hoy : new Date().toISOString().slice(0, 10);
    const actual = PERIODOS.find((p) => p.inicio <= hoy && hoy <= p.fin) || [...PERIODOS].reverse().find((p) => p.inicio <= hoy) || PERIODOS[0];
    return {
      body: PERIODOS.map((p) => {
        const corte = corteDe(p, hoy);
        return { ...p, actual: p.id === actual.id, iniciado: p.inicio <= hoy, fechaCorte: corte, diasClase: p.inicio <= hoy ? diasDeClase(p, corte) : 0 };
      }),
    };
  });

  app.ruta('GET', '/academico/lotes', (ctx) => {
    requerirRol(ctx, 'DOCENTE', 'DIRECTIVO');
    return { body: db.prepare('SELECT * FROM lotes ORDER BY creadoEn DESC').all() };
  });

  // C-02: GET /academico/indicadores?estudiante=E2026-0457&periodo=2026-B3
  app.ruta('GET', '/academico/indicadores', (ctx) => {
    const { estudiante, periodo } = ctx.query;
    if (!estudiante || !periodo) throw new HttpError(400, 'Parámetros requeridos', 'estudiante y periodo');
    // Falla simulada E-01: la fuente académica no responde a la consulta de indicadores (la carga de lotes sigue operativa)
    if (ctx.fallas.consultaIndicadoresCaida) throw new HttpError(503, 'Fuente académica no disponible', 'Consulta de indicadores no disponible (falla simulada E-01)');
    const ind = db.prepare('SELECT * FROM indicadores WHERE codigo = ? AND periodo = ?').get(estudiante, periodo);
    if (esServicio(ctx)) requerirScope(ctx, 'academico:leer');
    else {
      requerirRol(ctx, 'DOCENTE', 'TUTOR', 'ORIENTACION', 'DIRECTIVO');
      if (ctx.user.rol === 'TUTOR' && ind && ind.seccion !== ctx.user.seccion) throw new HttpError(403, 'Sin permiso', 'Estudiante de otra sección');
    }
    if (!ind) throw new HttpError(404, 'Sin indicadores', `No hay datos de ${estudiante} para ${periodo}`);
    return { body: ind };
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => outbox.detener();
  return app;
}

module.exports = { iniciar };
