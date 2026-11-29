'use strict';
// JWT HS256 implementado con node:crypto (sin dependencias).
// En el diseño objetivo, Keycloak emite tokens RS256 y los servicios validan con JWKS (ver contexto/04).

const crypto = require('node:crypto');

const b64u = (buf) => Buffer.from(buf).toString('base64url');

function secreto() {
  const s = process.env.JWT_SECRET;
  if (!s) throw new Error('JWT_SECRET no configurado');
  return s;
}

function firmar(payload, expiraEnSeg) {
  const ahora = Math.floor(Date.now() / 1000);
  const cuerpo = { ...payload, iat: ahora, exp: ahora + expiraEnSeg, iss: 'srv08-identidad' };
  const h = b64u(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const p = b64u(JSON.stringify(cuerpo));
  const firma = crypto.createHmac('sha256', secreto()).update(`${h}.${p}`).digest('base64url');
  return `${h}.${p}.${firma}`;
}

function verificar(token) {
  if (typeof token !== 'string') return null;
  const partes = token.split('.');
  if (partes.length !== 3) return null;
  const [h, p, f] = partes;
  const esperado = crypto.createHmac('sha256', secreto()).update(`${h}.${p}`).digest();
  const recibido = Buffer.from(f, 'base64url');
  if (recibido.length !== esperado.length || !crypto.timingSafeEqual(recibido, esperado)) return null;
  try {
    const payload = JSON.parse(Buffer.from(p, 'base64url').toString());
    if (payload.exp < Math.floor(Date.now() / 1000)) return null;
    return payload;
  } catch {
    return null;
  }
}

module.exports = { firmar, verificar };
