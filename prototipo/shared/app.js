'use strict';
// Mini‑framework HTTP común a todos los servicios (sin dependencias externas).
// Aporta: enrutamiento, JSON, Correlation ID, errores RFC 9457 (problem+json),
// autenticación JWT, log de acceso estructurado e inyección de fallas para la demo.

const http = require('node:http');
const { URL } = require('node:url');
const jwt = require('./jwt');
const { crearLogger } = require('./log');
const { nuevoCorrelationId, correlationValido, sleep } = require('./util');

class HttpError extends Error {
  constructor(status, title, detail, extra = {}) {
    super(detail || title);
    this.status = status;
    this.title = title;
    this.detail = detail;
    this.extra = extra;
  }
}

const TIPOS = {
  400: 'solicitud-invalida', 401: 'no-autenticado', 403: 'sin-permiso', 404: 'no-encontrado',
  409: 'conflicto', 422: 'datos-no-procesables', 429: 'limite-de-tasa', 500: 'error-interno',
  502: 'dependencia-fallida', 503: 'servicio-no-disponible', 504: 'tiempo-agotado',
};

function problema(status, title, detail, correlationId, extra = {}) {
  return {
    type: `https://seguimiento.local/errores/${TIPOS[status] || 'error'}`,
    title, status, detail, correlationId, ...extra,
  };
}

function crearApp(servicio, opciones = {}) {
  const log = opciones.log || crearLogger(servicio);
  const rutas = [];
  // Estado de fallas simuladas (se controla desde el panel de escenarios del portal)
  const fallas = { caido: false, latenciaMs: 0, ...(opciones.fallas || {}) };

  function ruta(metodo, patron, manejador, { auth = true } = {}) {
    const claves = [];
    const re = new RegExp('^' + patron.replace(/:([a-zA-Z]+)/g, (_, k) => { claves.push(k); return '([^/]+)'; }) + '/?$');
    rutas.push({ metodo, patron, re, claves, manejador, auth });
  }

  async function leerCuerpo(req) {
    const trozos = [];
    let total = 0;
    for await (const t of req) {
      total += t.length;
      if (total > 2_000_000) throw new HttpError(413, 'Cuerpo demasiado grande');
      trozos.push(t);
    }
    const txt = Buffer.concat(trozos).toString('utf8');
    if (!txt) return null;
    if ((req.headers['content-type'] || '').includes('application/json')) {
      try { return JSON.parse(txt); } catch { throw new HttpError(400, 'JSON inválido', 'El cuerpo no es un JSON válido'); }
    }
    return txt;
  }

  // Endpoints internos comunes
  ruta('GET', '/health', () => ({ status: 200, body: { servicio, estado: fallas.caido ? 'CAIDO_SIMULADO' : 'OK' } }), { auth: false });
  ruta('GET', '/_demo/fallas', () => ({ body: fallas }), { auth: false });
  ruta('PUT', '/_demo/fallas', (ctx) => {
    Object.assign(fallas, ctx.body || {});
    log.warn('Configuración de fallas simuladas actualizada', { correlationId: ctx.correlationId, fallas });
    return { body: fallas };
  }, { auth: false });

  const server = http.createServer(async (req, res) => {
    const inicio = Date.now();
    let u;
    try { u = new URL(req.url, 'http://localhost'); } catch { u = new URL('http://localhost/__url-invalida'); }
    const cid = correlationValido(req.headers['x-correlation-id']) ? req.headers['x-correlation-id'] : nuevoCorrelationId();
    let status = 500;
    let operacion = `${req.method} ${u.pathname}`;
    let usuario = '-';

    const enviar = (st, cuerpo, headers = {}) => {
      status = st;
      const esProblema = st >= 400;
      const h = { 'x-correlation-id': cid, ...headers };
      if (cuerpo === undefined || cuerpo === null) { res.writeHead(st, h); return res.end(); }
      if (typeof cuerpo === 'string' && headers['content-type']) { res.writeHead(st, h); return res.end(cuerpo); }
      h['content-type'] = esProblema ? 'application/problem+json' : 'application/json; charset=utf-8';
      res.writeHead(st, h);
      res.end(JSON.stringify(cuerpo));
    };

    try {
      const esInterno = u.pathname.startsWith('/_demo') || u.pathname === '/health';
      if (fallas.caido && !esInterno) {
        throw new HttpError(503, 'Servicio no disponible', `${servicio} no está disponible (falla simulada)`);
      }
      if (fallas.latenciaMs && !esInterno) await sleep(fallas.latenciaMs);

      const r = rutas.find((x) => (x.metodo === req.method) && x.re.test(u.pathname));
      if (!r) throw new HttpError(404, 'Recurso no encontrado', `${req.method} ${u.pathname}`);
      operacion = `${req.method} ${r.patron}`;
      const m = u.pathname.match(r.re);
      const params = {};
      r.claves.forEach((k, i) => { params[k] = decodeURIComponent(m[i + 1]); });

      let user = null;
      if (r.auth) {
        const a = req.headers.authorization || '';
        user = jwt.verificar(a.startsWith('Bearer ') ? a.slice(7) : '');
        if (!user) throw new HttpError(401, 'No autenticado', 'Token ausente, inválido o vencido');
        usuario = user.sub;
      }

      const ctx = {
        req, res, metodo: req.method, ruta: u.pathname, query: Object.fromEntries(u.searchParams),
        params, headers: req.headers, correlationId: cid, user, log, fallas,
        body: ['POST', 'PUT', 'PATCH'].includes(req.method) ? await leerCuerpo(req) : null,
      };
      const out = (await r.manejador(ctx)) || {};
      enviar(out.status || 200, out.body, out.headers);
    } catch (e) {
      if (e instanceof HttpError) {
        enviar(e.status, problema(e.status, e.title, e.detail, cid, e.extra));
      } else {
        log.error('Error interno no esperado', { correlationId: cid, error: String(e && e.stack || e) });
        enviar(500, problema(500, 'Error interno', 'Error no esperado; revise los logs con el correlationId', cid));
      }
    } finally {
      if (u.pathname !== '/health' && !u.pathname.startsWith('/_demo') && !(opciones.silenciar || []).includes(u.pathname)) {
        log[status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info']('Solicitud atendida', {
          correlationId: cid, operacion, usuario, resultado: status, duracionMs: Date.now() - inicio,
          idempotencyKey: req.headers['idempotency-key'],
        });
      }
    }
  });

  return {
    servicio, log, fallas, ruta, server,
    escuchar: (puerto, host = '127.0.0.1') => new Promise((ok, mal) => { server.once('error', mal); server.listen(puerto, host, () => { server.off('error', mal); ok(server); }); }),
    detener: () => new Promise((ok) => { server.closeAllConnections?.(); server.close(() => ok()); }),
  };
}

// Autorización por rol (primer nivel); la autorización por objeto la hace cada servicio.
function requerirRol(ctx, ...roles) {
  if (!ctx.user || !roles.includes(ctx.user.rol)) {
    throw new HttpError(403, 'Sin permiso', `El rol ${ctx.user && ctx.user.rol} no puede ejecutar esta operación`);
  }
}
function requerirScope(ctx, scope) {
  if (!ctx.user || !(ctx.user.scopes || []).includes(scope)) {
    throw new HttpError(403, 'Sin permiso', `Se requiere el alcance ${scope}`);
  }
}
const esServicio = (ctx) => ctx.user && ctx.user.tipo === 'servicio';

module.exports = { crearApp, HttpError, problema, requerirRol, requerirScope, esServicio };
