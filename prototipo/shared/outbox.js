'use strict';
// Bandeja de salida transaccional (outbox) — sección 10.8 del APF3.
// El servicio guarda su cambio de negocio y el evento en la MISMA transacción de su base de datos.
// Un publicador interno envía después los eventos pendientes al BUS y los marca como enviados.
// Si el BUS no está disponible (E-07), los eventos esperan en la tabla y no se pierden.

const registro = require('../config/servicios');
const { uuid } = require('./util');

function crearOutbox(db, { publicador, log, intervaloMs = 300 }) {
  db.exec(`CREATE TABLE IF NOT EXISTS outbox (
    eventoId TEXT PRIMARY KEY, tipo TEXT NOT NULL, version INTEGER NOT NULL DEFAULT 1,
    ocurridoEn TEXT NOT NULL, correlationId TEXT NOT NULL, datos TEXT NOT NULL,
    enviado INTEGER NOT NULL DEFAULT 0, intentos INTEGER NOT NULL DEFAULT 0, ultimoError TEXT)`);

  const ins = db.prepare('INSERT INTO outbox (eventoId, tipo, ocurridoEn, correlationId, datos) VALUES (?,?,?,?,?)');

  /** Llamar DENTRO de db.tx(...) junto con el cambio de negocio */
  function agregar(tipo, datos, correlationId) {
    const eventoId = uuid();
    ins.run(eventoId, tipo, new Date().toISOString(), correlationId, JSON.stringify(datos));
    return eventoId;
  }

  let ocupado = false;
  async function publicarPendientes() {
    if (ocupado) return;
    ocupado = true;
    try {
      const pendientes = db.prepare('SELECT * FROM outbox WHERE enviado = 0 ORDER BY rowid LIMIT 50').all();
      for (const ev of pendientes) {
        const sobre = {
          eventoId: ev.eventoId, tipo: ev.tipo, version: ev.version, ocurridoEn: ev.ocurridoEn,
          correlationId: ev.correlationId, publicador, datos: JSON.parse(ev.datos),
        };
        try {
          const r = await fetch(`${registro.url('bus')}/publicar`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-correlation-id': ev.correlationId },
            body: JSON.stringify(sobre),
            signal: AbortSignal.timeout(2000),
          });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          db.prepare('UPDATE outbox SET enviado = 1, intentos = intentos + 1 WHERE eventoId = ?').run(ev.eventoId);
          log.info('Evento publicado en el BUS', { correlationId: ev.correlationId, evento: ev.tipo, eventoId: ev.eventoId, intento: ev.intentos + 1 });
        } catch (e) {
          db.prepare('UPDATE outbox SET intentos = intentos + 1, ultimoError = ? WHERE eventoId = ?').run(String(e.message), ev.eventoId);
          if (ev.intentos === 0 || ev.intentos % 20 === 0) {
            log.warn('BUS no disponible: el evento queda en la outbox', { correlationId: ev.correlationId, evento: ev.tipo, eventoId: ev.eventoId, motivo: String(e.message) });
          }
          break; // conserva el orden: no adelanta eventos posteriores
        }
      }
    } finally {
      ocupado = false;
    }
  }

  const timer = setInterval(publicarPendientes, intervaloMs);
  timer.unref();

  return {
    agregar,
    pendientes: () => db.prepare('SELECT COUNT(*) AS n FROM outbox WHERE enviado = 0').get().n,
    detener: () => clearInterval(timer),
  };
}

module.exports = { crearOutbox };
