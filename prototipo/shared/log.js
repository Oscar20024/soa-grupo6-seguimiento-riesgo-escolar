'use strict';
// Registros estructurados JSON (sección 12.2 del APF3).
// Cada línea se escribe en stdout y se envía en lotes al colector OBS (simula Grafana Loki).
// Regla: nunca registrar contraseñas, tokens ni nombres de estudiantes; solo códigos.

const registro = require('../config/servicios');

function crearLogger(servicio, { enviarAObs = true } = {}) {
  let buffer = [];
  let timer = null;

  async function vaciar() {
    timer = null;
    if (!buffer.length) return;
    const lote = buffer;
    buffer = [];
    try {
      await fetch(`${registro.url('obs')}/logs`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(lote),
        signal: AbortSignal.timeout(2000),
      });
    } catch {
      // Si OBS no está disponible, los logs siguen en stdout (no se detiene el servicio).
    }
  }

  function log(nivel, mensaje, campos = {}) {
    const linea = { ts: new Date().toISOString(), nivel, servicio, mensaje, ...campos };
    if (process.env.LOG_STDOUT !== '0') process.stdout.write(JSON.stringify(linea) + '\n');
    if (enviarAObs) {
      buffer.push(linea);
      if (!timer) timer = setTimeout(vaciar, 200);
    }
    return linea;
  }

  return {
    info: (m, c) => log('INFO', m, c),
    warn: (m, c) => log('WARN', m, c),
    error: (m, c) => log('ERROR', m, c),
    flush: vaciar,
  };
}

module.exports = { crearLogger };
