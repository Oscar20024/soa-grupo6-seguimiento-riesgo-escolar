'use strict';
// Cliente HTTP con las políticas de confiabilidad del APF3 (sección 10.2 y 10.3):
//  - timeout por contrato
//  - reintentos SOLO para errores transitorios (timeout, error de red, 503, 429)
//  - espera incremental: base × 2^(n-1) + aleatorio(0..jitter)
//  - interruptor de circuito por servicio: 5 fallos consecutivos → abierto N s → semiabierto
// No se reintentan 400, 401, 403, 404, 409, 422.

const registro = require('../config/servicios');
const tiempos = require('../config/tiempos');
const { sleep } = require('./util');

class FalloTransitorio extends Error {
  constructor(servicio, motivo, intentos) {
    super(`${servicio}: ${motivo} tras ${intentos} intento(s)`);
    this.servicio = servicio;
    this.motivo = motivo;
    this.intentos = intentos;
  }
}

const circuitos = new Map(); // servicio -> { fallos, abiertoHasta, estado }

// Un circuito por par (consumidor → proveedor), así cada componente tiene su propio interruptor
function circuito(origen, servicio) {
  const k = `${origen}->${servicio}`;
  if (!circuitos.has(k)) circuitos.set(k, { fallos: 0, abiertoHasta: 0, estado: 'CERRADO' });
  return circuitos.get(k);
}

function estadoCircuitos(origen) {
  const out = {};
  for (const [k, v] of circuitos) {
    if (origen && !k.startsWith(origen + '->')) continue;
    const estado = v.estado === 'ABIERTO' && Date.now() >= v.abiertoHasta ? 'SEMIABIERTO' : v.estado;
    out[k] = { estado, fallosConsecutivos: v.fallos, abiertoHasta: v.abiertoHasta ? new Date(v.abiertoHasta).toISOString() : null };
  }
  return out;
}

// Tabla 20 / sección 10.3: solo timeout, 503 y 429 (además, error de conexión = servicio no disponible)
const TRANSITORIOS = new Set([429, 503]);

/**
 * @param {object} o
 * @param {string} o.origen     id del componente que llama (para su interruptor de circuito)
 * @param {string} o.servicio   id del servicio destino (registro)
 * @param {string} o.metodo
 * @param {string} o.ruta
 * @param {string} [o.contrato] C-01..C-06 (define timeout y reintentos)
 * @param {object} [o.body]
 * @param {string} o.correlationId
 * @param {string} [o.token]
 * @param {string} [o.idempotencyKey]
 * @param {object} [o.log]
 */
async function llamar(o) {
  const contrato = o.contrato || 'interno';
  const timeoutMs = tiempos.timeout()[contrato] || tiempos.timeout().interno;
  const maxReintentos = o.reintentos ?? (tiempos.reintentos()[contrato] ?? 2);
  const c = circuito(o.origen || 'anonimo', o.servicio);
  let ultimoMotivo = '';

  for (let intento = 1; intento <= maxReintentos + 1; intento++) {
    // Si quien llama se detuvo (reinicio de los datos de demostración), no se sigue reintentando contra los servicios nuevos
    if (o.cancelado && o.cancelado()) throw new Error('Operación cancelada: el sistema se reinició');
    // Interruptor de circuito
    if (c.estado === 'ABIERTO') {
      if (Date.now() < c.abiertoHasta) {
        o.log && o.log.warn('Circuito abierto: no se llama al servicio', { correlationId: o.correlationId, destino: o.servicio, contrato });
        throw new FalloTransitorio(o.servicio, 'circuito abierto', intento - 1);
      }
      c.estado = 'SEMIABIERTO'; // deja pasar una solicitud de prueba
    }

    const inicio = Date.now();
    try {
      const headers = { 'content-type': 'application/json', 'x-correlation-id': o.correlationId };
      if (o.token) headers.authorization = `Bearer ${o.token}`;
      if (o.idempotencyKey) headers['idempotency-key'] = o.idempotencyKey;
      if (o.ifMatch !== undefined) headers['if-match'] = String(o.ifMatch);
      const r = await fetch(registro.url(o.servicio) + o.ruta, {
        method: o.metodo,
        headers,
        body: o.body !== undefined ? JSON.stringify(o.body) : undefined,
        signal: AbortSignal.timeout(timeoutMs),
      });
      const txt = await r.text();
      let body = null;
      try { body = txt ? JSON.parse(txt) : null; } catch { body = txt; }

      if (TRANSITORIOS.has(r.status)) {
        ultimoMotivo = `HTTP ${r.status}`;
        throw Object.assign(new Error(ultimoMotivo), { transitorio: true });
      }
      // éxito o error no transitorio: el circuito se considera sano
      c.fallos = 0;
      c.estado = 'CERRADO';
      o.log && o.log.info('Llamada a servicio', {
        correlationId: o.correlationId, destino: o.servicio, contrato, operacion: `${o.metodo} ${o.ruta}`,
        intento, resultado: r.status, duracionMs: Date.now() - inicio, idempotencyKey: o.idempotencyKey,
      });
      return { status: r.status, body, headers: r.headers };
    } catch (e) {
      const esTimeout = e.name === 'TimeoutError' || e.name === 'AbortError';
      ultimoMotivo = esTimeout ? `timeout ${timeoutMs} ms` : (e.transitorio ? e.message : `error de red (${e.cause?.code || e.message})`);
      c.fallos += 1;
      if (c.estado === 'SEMIABIERTO' || c.fallos >= tiempos.circuitoFallos) {
        c.estado = 'ABIERTO';
        c.abiertoHasta = Date.now() + tiempos.circuitoAbiertoMs();
        o.log && o.log.error('Interruptor de circuito ABIERTO', { correlationId: o.correlationId, destino: o.servicio, fallosConsecutivos: c.fallos });
      }
      const quedan = intento <= maxReintentos;
      const espera = tiempos.backoffBaseMs() * 2 ** (intento - 1) + Math.floor(Math.random() * tiempos.backoffJitterMs());
      o.log && o.log.warn(quedan ? 'Fallo transitorio, se reintentará' : 'Fallo transitorio, reintentos agotados', {
        correlationId: o.correlationId, destino: o.servicio, contrato, operacion: `${o.metodo} ${o.ruta}`,
        intento, motivo: ultimoMotivo, duracionMs: Date.now() - inicio, esperaMs: quedan ? espera : undefined,
        idempotencyKey: o.idempotencyKey,
      });
      if (!quedan || c.estado === 'ABIERTO') break;
      await sleep(espera);
    }
  }
  throw new FalloTransitorio(o.servicio, ultimoMotivo, maxReintentos + 1);
}

// Solo para la demostración: cierra los interruptores de un consumidor (equivale a esperar el tiempo de apertura)
function reiniciarCircuitos(origen) {
  for (const k of circuitos.keys()) if (!origen || k.startsWith(origen + '->')) circuitos.delete(k);
}

module.exports = { llamar, FalloTransitorio, estadoCircuitos, reiniciarCircuitos };
