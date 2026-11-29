'use strict';
// Token de servicio (OAuth 2.0 client credentials) emitido por SRV-08 (sección 11.2 del APF3).
// Cada componente que llama a otros obtiene su propio token con alcances limitados.

const crypto = require('node:crypto');
const registro = require('../config/servicios');

// El secreto de cada cliente se deriva de SERVICE_CLIENT_SECRET (variable de entorno, nunca en el código).
function secretoCliente(clientId) {
  const base = process.env.SERVICE_CLIENT_SECRET;
  if (!base) throw new Error('SERVICE_CLIENT_SECRET no configurado');
  return crypto.createHmac('sha256', base).update(clientId).digest('hex');
}

function crearProveedorToken(clientId) {
  let cache = null;
  return async function obtener(correlationId) {
    if (cache && cache.exp - 30 > Date.now() / 1000) return cache.token;
    const r = await fetch(`${registro.url('srv08')}/auth/token`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-correlation-id': correlationId || 'token-servicio' },
      body: JSON.stringify({ grant_type: 'client_credentials', client_id: clientId, client_secret: secretoCliente(clientId) }),
      signal: AbortSignal.timeout(3000),
    });
    if (!r.ok) throw new Error(`No se pudo obtener token de servicio para ${clientId}: HTTP ${r.status}`);
    const j = await r.json();
    cache = { token: j.access_token, exp: Date.now() / 1000 + j.expires_in };
    return cache.token;
  };
}

module.exports = { crearProveedorToken, secretoCliente };
