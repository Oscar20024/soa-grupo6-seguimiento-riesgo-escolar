'use strict';
const { randomUUID, randomBytes } = require('node:crypto');

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Correlation ID con formato legible: c-xxxx-xxxx-xxxx
function nuevoCorrelationId() {
  const h = randomBytes(6).toString('hex');
  return `c-${h.slice(0, 4)}-${h.slice(4, 8)}-${h.slice(8, 12)}`;
}

const uuid = () => randomUUID();
const ahoraIso = () => new Date().toISOString();

// Validación simple del Correlation ID recibido (evita inyección en logs)
const correlationValido = (v) => typeof v === 'string' && /^[A-Za-z0-9._:\-]{4,100}$/.test(v);

module.exports = { sleep, nuevoCorrelationId, uuid, ahoraIso, correlationValido };
