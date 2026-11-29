'use strict';
// Consumidor idempotente de eventos (sección 10.4, punto 3 del APF3).
// El BUS entrega "al menos una vez": cada consumidor guarda los eventoId procesados
// y, si el mismo evento llega otra vez, lo confirma sin volver a procesarlo.

const { HttpError } = require('./app');

function registrarConsumidor(app, db, manejadores) {
  db.exec('CREATE TABLE IF NOT EXISTS eventos_procesados (eventoId TEXT PRIMARY KEY, tipo TEXT, procesadoEn TEXT)');
  const yaProcesado = db.prepare('SELECT 1 FROM eventos_procesados WHERE eventoId = ?');
  const marcar = db.prepare('INSERT OR IGNORE INTO eventos_procesados VALUES (?,?,?)');
  const enCurso = new Set();

  // El BUS entrega por HTTP POST a /eventos (equivalente a la cola durable de cada consumidor).
  app.ruta('POST', '/eventos', async (ctx) => {
    const ev = ctx.body;
    if (!ev || !ev.eventoId || !ev.tipo) throw new HttpError(400, 'Evento inválido', 'Falta eventoId o tipo');
    if (yaProcesado.get(ev.eventoId)) {
      app.log.info('Evento duplicado descartado (consumidor idempotente)', { correlationId: ev.correlationId, evento: ev.tipo, eventoId: ev.eventoId });
      return { status: 200, body: { duplicado: true } };
    }
    // Si el BUS reentrega mientras el primer intento sigue en curso, se pide reintentar más tarde
    if (enCurso.has(ev.eventoId)) throw new HttpError(409, 'Evento en proceso', 'El mismo evento se está procesando; reintente');
    enCurso.add(ev.eventoId);
    try {
      const fn = manejadores[ev.tipo] || manejadores['*'];
      if (fn) await fn(ev, ctx);
      marcar.run(ev.eventoId, ev.tipo, new Date().toISOString());
    } finally {
      enCurso.delete(ev.eventoId);
    }
    return { status: 200, body: { procesado: true } };
  }, { auth: false }); // canal interno: solo accesible desde 127.0.0.1 (en Render, solo el gateway es público)
}

module.exports = { registrarConsumidor };
