'use strict';
// API Gateway — único punto de entrada público (capa 2 del APF3).
// Responsabilidades: genera/propaga X-Correlation-Id, valida el JWT, aplica rol por ruta,
// límite de tasa por usuario, enruta a los servicios internos (que solo escuchan en 127.0.0.1),
// registra accesos denegados en la bitácora de SRV-08 y sirve el portal web.
// NO contiene reglas de negocio.

const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { URL } = require('node:url');
const registro = require('../../config/servicios');
const tiempos = require('../../config/tiempos');
const jwt = require('../../shared/jwt');
const { problema } = require('../../shared/app');
const { crearLogger } = require('../../shared/log');
const { crearProveedorToken } = require('../../shared/tokenServicio');
const { nuevoCorrelationId, correlationValido } = require('../../shared/util');

const TODOS = ['DOCENTE', 'TUTOR', 'ORIENTACION', 'DIRECTIVO', 'ADMIN'];
// Tabla de enrutamiento con rol por ruta (primer nivel de autorización; Tabla 24 del APF3)
const RUTAS = [
  { m: 'POST', re: /^\/academico\/lotes$/, s: 'srv02', roles: ['DOCENTE'] },
  { m: 'GET', re: /^\/academico\/(lotes|indicadores|periodos)/, s: 'srv02', roles: ['DOCENTE', 'TUTOR', 'ORIENTACION', 'DIRECTIVO'] },
  { m: 'GET', re: /^\/estudiantes/, s: 'srv01', roles: ['DOCENTE', 'TUTOR', 'ORIENTACION', 'DIRECTIVO'] },
  { m: 'PATCH', re: /^\/estudiantes\/[^/]+\/tutor$/, s: 'srv01', roles: ['DIRECTIVO'] },
  { m: 'GET', re: /^\/tutores$/, s: 'srv01', roles: ['DOCENTE', 'DIRECTIVO', 'ADMIN'] },
  // Gestión de cuentas y mesa de ayuda (decisión 59): solo el administrador
  { m: 'GET', re: /^\/usuarios(\/solicitudes)?$/, s: 'srv08', roles: ['ADMIN'] },
  { m: 'POST', re: /^\/usuarios$/, s: 'srv08', roles: ['ADMIN'] },
  { m: 'PATCH', re: /^\/usuarios\/[a-z0-9]+\/estado$/, s: 'srv08', roles: ['ADMIN'] },
  { m: 'POST', re: /^\/usuarios\/[a-z0-9]+\/codigo$/, s: 'srv08', roles: ['ADMIN'] },
  { m: 'PATCH', re: /^\/usuarios\/solicitudes\/\d+$/, s: 'srv08', roles: ['ADMIN'] },
  { m: 'GET', re: /^\/soporte\/tickets$/, s: 'srv08', roles: ['ADMIN'] },
  { m: 'PATCH', re: /^\/soporte\/tickets\/SOP-\d+$/, s: 'srv08', roles: ['ADMIN'] },
  { m: 'POST', re: /^\/auth\/renovar$/, s: 'srv08', roles: TODOS },
  { m: 'POST', re: /^\/auth\/rol$/, s: 'srv08', roles: TODOS },
  { m: 'GET', re: /^\/riesgo\/reglas$/, s: 'srv03', roles: ['DIRECTIVO', 'ADMIN'] },
  { m: 'POST', re: /^\/casos\/[^/]+\/intervenciones$/, s: 'srv05', roles: ['TUTOR', 'ORIENTACION'] },
  { m: 'GET', re: /^\/casos\/[^/]+\/intervenciones$/, s: 'srv05', roles: ['TUTOR', 'ORIENTACION', 'DIRECTIVO'] },
  { m: 'GET', re: /^\/casos(\/[^/]+)?$/, s: 'srv04', roles: ['TUTOR', 'ORIENTACION', 'DIRECTIVO'] },
  { m: 'PATCH', re: /^\/casos\/[^/]+\/estado$/, s: 'srv04', roles: ['TUTOR', 'ORIENTACION', 'DIRECTIVO'] },
  { m: 'GET', re: /^\/notificaciones$/, s: 'srv06', roles: ['TUTOR', 'ORIENTACION', 'DIRECTIVO', 'DOCENTE'] },
  { m: 'GET', re: /^\/notificaciones\/correos$/, s: 'srv06', roles: ['ADMIN'] },
  { m: 'PATCH', re: /^\/notificaciones\/\d+\/leida$/, s: 'srv06', roles: ['TUTOR', 'ORIENTACION', 'DIRECTIVO', 'DOCENTE'] },
  { m: 'GET', re: /^\/reportes\/lotes$/, s: 'srv07', roles: ['DOCENTE', 'DIRECTIVO'] },
  { m: 'GET', re: /^\/reportes\/indicadores$/, s: 'srv07', roles: ['DIRECTIVO', 'TUTOR'] },
  { m: 'GET', re: /^\/auditoria/, s: 'srv08', roles: ['ADMIN', 'DIRECTIVO'] },
  { m: 'GET', re: /^\/orq\/instancias/, s: 'orq', roles: ['DIRECTIVO'] },
  { m: 'GET', re: /^\/orq\/reloj$/, s: 'orq', roles: TODOS },
  { m: 'POST', re: /^\/orq\/reloj\/avanzar$/, s: 'orq', roles: ['ADMIN'] },
  { m: 'GET', re: /^\/orq\/circuitos$/, s: 'orq', roles: ['ADMIN'] },
  { m: 'POST', re: /^\/orq\/reintentar$/, s: 'orq', roles: ['ADMIN'] },
  { m: 'GET', re: /^\/obs\/(logs|metricas)$/, s: 'obs', roles: ['ADMIN'] },
  { m: 'GET', re: /^\/bus\/colas$/, s: 'bus', roles: ['ADMIN'] },
  { m: 'POST', re: /^\/bus\/dlq\/reintentar$/, s: 'bus', roles: ['ADMIN'] },
];
const DEMO_FALLAS = ['srv01', 'srv02', 'srv03', 'srv04', 'srv05', 'srv06', 'bus'];
const PUBLIC_DIR = path.join(__dirname, '..', '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.csv': 'text/csv' };

const esLoopback = (a) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(String(a || ''));
const desdeTunelOLocal = (req) => (esLoopback(req.socket.remoteAddress) && req.headers['cf-connecting-ip']
  ? String(req.headers['cf-connecting-ip']).trim() : String(req.socket.remoteAddress || '-'));

async function iniciar(puerto, host = '0.0.0.0', opciones = {}) {
  const log = crearLogger('gateway');
  const tokenGw = crearProveedorToken('gateway');
  const ventanas = new Map(); // límite de tasa: clave -> { inicio, n }
  const LIMITE = Number(process.env.RATE_LIMIT_POR_MIN || 300);
  const LIMITE_PUBLICO = Number(process.env.RATE_LIMIT_PUBLICO_POR_MIN || 20); // solicitar cuenta, recuperar clave y soporte

  function excedeTasa(clave, limite = LIMITE) {
    const ahora = Date.now();
    const v = ventanas.get(clave) || { inicio: ahora, n: 0 };
    if (ahora - v.inicio > 60_000) { v.inicio = ahora; v.n = 0; }
    v.n++;
    ventanas.set(clave, v);
    return v.n > limite;
  }

  async function auditar(registroAud) {
    try {
      await fetch(`${registro.url('srv08')}/auditoria/registros`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', authorization: `Bearer ${await tokenGw(registroAud.correlationId)}`, 'x-correlation-id': registroAud.correlationId },
        body: JSON.stringify(registroAud), signal: AbortSignal.timeout(2000),
      });
    } catch { /* la auditoría no debe bloquear la respuesta */ }
  }

  async function reenviar(servicio, metodo, ruta, req, cuerpo, cid, timeoutMs = 15_000) {
    const headers = { 'x-correlation-id': cid };
    for (const h of ['authorization', 'content-type', 'idempotency-key', 'if-match']) if (req.headers[h]) headers[h] = req.headers[h];
    const r = await fetch(registro.url(servicio) + ruta, {
      method: metodo, headers, body: cuerpo && cuerpo.length ? cuerpo : undefined, signal: AbortSignal.timeout(timeoutMs),
    });
    return { status: r.status, tipo: r.headers.get('content-type'), texto: await r.text(), replay: r.headers.get('idempotent-replayed') };
  }

  const server = http.createServer(async (req, res) => {
    const inicio = Date.now();
    let u;
    try { u = new URL(req.url, 'http://localhost'); } catch { u = new URL('http://localhost/__url-invalida'); }
    const cid = correlationValido(req.headers['x-correlation-id']) ? req.headers['x-correlation-id'] : nuevoCorrelationId();
    let status = 500;
    let usuario = '-';
    let destino = '-';

    const responder = (st, cuerpo, tipo = 'application/json; charset=utf-8', extra = {}) => {
      status = st;
      res.writeHead(st, { 'content-type': tipo, 'x-correlation-id': cid, 'x-content-type-options': 'nosniff', ...extra });
      res.end(typeof cuerpo === 'string' || Buffer.isBuffer(cuerpo) ? cuerpo : JSON.stringify(cuerpo));
    };
    const error = (st, titulo, detalle, extra) => responder(st, problema(st, titulo, detalle, cid, extra), 'application/problem+json');

    try {
      // Portal web estático
      if (req.method === 'GET' && !u.pathname.startsWith('/api/')) {
        if (u.pathname === '/health') return responder(200, { estado: 'OK', servicio: 'gateway' });
        const f = path.normalize(path.join(PUBLIC_DIR, u.pathname === '/' ? 'index.html' : u.pathname));
        if (!f.startsWith(PUBLIC_DIR) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) return error(404, 'No encontrado', u.pathname);
        status = 200;
        res.writeHead(200, { 'content-type': MIME[path.extname(f)] || 'application/octet-stream', 'cache-control': 'no-cache' });
        return fs.createReadStream(f).pipe(res);
      }
      if (!u.pathname.startsWith('/api/v1/')) return error(404, 'No encontrado', u.pathname);
      const ruta = u.pathname.slice('/api/v1'.length);
      const qs = u.search || '';

      // Cuerpo (máx. 2 MB)
      const trozos = [];
      let total = 0;
      for await (const t of req) { total += t.length; if (total > 2_000_000) return error(413, 'Cuerpo demasiado grande'); trozos.push(t); }
      const cuerpo = Buffer.concat(trozos);

      // ---- Rutas públicas: login y usuarios de demostración ----
      if (req.method === 'POST' && ruta === '/auth/login') {
        // IP del cliente: detrás del túnel de Cloudflare (conexión desde 127.0.0.1) se usa CF-Connecting-IP, que el cliente
        // no puede falsificar; X-Forwarded-For no se usa porque Cloudflare conserva lo que mande el cliente (auditoría 09/12)
        const ip = desdeTunelOLocal(req);
        if (excedeTasa(`login:${ip}`) || excedeTasa(`login-u:${ip}:${(() => { try { return JSON.parse(cuerpo.toString() || '{}').username; } catch { return ''; } })()}`)) return error(429, 'Demasiados intentos', 'Límite de tasa excedido');
        let b = {};
        try { b = JSON.parse(cuerpo.toString() || '{}'); } catch { return error(400, 'JSON inválido'); }
        destino = 'srv08';
        const r = await fetch(`${registro.url('srv08')}/auth/token`, {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-correlation-id': cid },
          body: JSON.stringify({ grant_type: 'password', username: b.username, password: b.password, ip }),
          signal: AbortSignal.timeout(5000),
        });
        return responder(r.status, await r.text(), r.headers.get('content-type'));
      }
      // Ayuda de inicio: la contraseña de prueba solo se muestra si es la de demostración por defecto y quien pregunta está
      // en la misma PC (nunca por el túnel, aunque se haya olvidado definir DEMO_PASSWORD)
      if (req.method === 'GET' && ruta === '/auth/ayuda') {
        const local = esLoopback(req.socket.remoteAddress) && !req.headers['cf-connecting-ip'];
        return responder(200, { contrasenaDemo: process.env.DEMO_PASSWORD_DEFECTO === '1' && local ? process.env.DEMO_PASSWORD : null });
      }
      // ---- Rutas públicas de la pantalla de ingreso (decisión 59): solicitar cuenta, recuperar o activar la contraseña
      // y Soporte y ayuda. Límite propio por IP (RATE_LIMIT_PUBLICO_POR_MIN, 20 por minuto entre todas) (evita que alguien llene la base por el túnel).
      const PUBLICAS = { 'POST /auth/solicitudes': 1, 'POST /auth/recuperar': 1, 'POST /auth/restablecer': 1, 'POST /soporte/tickets': 1 };
      const consultaTicket = req.method === 'GET' && /^\/soporte\/tickets\/SOP-\d{1,6}$/i.test(ruta);
      if (PUBLICAS[`${req.method} ${ruta}`] || consultaTicket) {
        const ip = desdeTunelOLocal(req);
        if (excedeTasa(`pub:${ip}`, LIMITE_PUBLICO)) return error(429, 'Demasiadas solicitudes', 'Espere un minuto e intente de nuevo');
        destino = 'srv08';
        if (consultaTicket) {
          const r = await fetch(`${registro.url('srv08')}${ruta.toUpperCase().replace('/SOPORTE/TICKETS/', '/soporte/tickets/')}`, { headers: { 'x-correlation-id': cid }, signal: AbortSignal.timeout(3000) });
          return responder(r.status, await r.text(), r.headers.get('content-type'));
        }
        let b = {};
        try { b = JSON.parse(cuerpo.toString() || '{}'); } catch { return error(400, 'JSON inválido'); }
        if (!b || typeof b !== 'object' || Array.isArray(b)) return error(400, 'JSON inválido');
        // Campos que decide el gateway, no el cliente: IP de origen, si se puede mostrar el código de prueba
        // (solo en la misma PC, nunca por el túnel) y, en un ticket, el usuario con sesión iniciada
        const local = esLoopback(req.socket.remoteAddress) && !req.headers['cf-connecting-ip'];
        const extra = { ip, mostrarCodigo: local };
        if (ruta === '/soporte/tickets') {
          const a0 = req.headers.authorization || '';
          const quien = jwt.verificar(a0.startsWith('Bearer ') ? a0.slice(7) : '');
          extra.solicitante = quien && quien.tipo === 'usuario' ? quien.sub : `visitante (${String(b.solicitante || 'sin nombre').slice(0, 40)})`;
        }
        const r = await fetch(`${registro.url('srv08')}${ruta}`, {
          method: 'POST', headers: { 'content-type': 'application/json', 'x-correlation-id': cid },
          body: JSON.stringify({ ...b, ...extra }), signal: AbortSignal.timeout(5000),
        });
        return responder(r.status, await r.text(), r.headers.get('content-type'));
      }
      if (req.method === 'GET' && ruta === '/auth/usuarios-demo') {
        destino = 'srv08';
        const r = await fetch(`${registro.url('srv08')}/auth/usuarios-demo`, { signal: AbortSignal.timeout(3000) });
        return responder(r.status, await r.text());
      }

      // ---- Autenticación (JWT) ----
      const a = req.headers.authorization || '';
      const user = jwt.verificar(a.startsWith('Bearer ') ? a.slice(7) : '');
      if (!user || user.tipo !== 'usuario') {
        auditar({ actor: 'anonimo', accion: 'ACCESO_API', objeto: `${req.method} ${ruta}`, resultado: 'NO_AUTENTICADO', correlationId: cid });
        return error(401, 'No autenticado', 'Token ausente, inválido o vencido');
      }
      usuario = user.sub;
      if (excedeTasa(`u:${user.sub}`)) return error(429, 'Límite de tasa excedido', `Máximo ${LIMITE} solicitudes por minuto`);

      // ---- Registro de servicios (descubrimiento) ----
      if (req.method === 'GET' && ruta === '/registro') {
        const estados = await Promise.all(registro.SERVICIOS.map(async (s) => {
          try {
            const r = await fetch(`${registro.url(s.id)}/health`, { signal: AbortSignal.timeout(1500) });
            return { ...s, offset: undefined, estado: (await r.json()).estado };
          } catch { return { ...s, offset: undefined, estado: 'NO_RESPONDE' }; }
        }));
        return responder(200, estados);
      }

      // ---- Reiniciar los datos de demostración (solo el administrador, desde el 09/12; queda en el log) ----
      if (req.method === 'POST' && ruta === '/demo/reiniciar') {
        if (user.rol !== 'ADMIN') return error(403, 'Rol no autorizado', 'Solo el administrador puede reiniciar los datos de demostración');
        if (!opciones.reiniciarDatos) return error(501, 'No disponible', 'El reinicio no está habilitado en este modo');
        log.warn('Reinicio de datos de demostración solicitado', { correlationId: cid, usuario: user.sub });
        await opciones.reiniciarDatos();
        return responder(200, { reiniciado: true });
      }

      // ---- Panel de escenarios de error (solo ADMIN, solo demostración) ----
      if (ruta.startsWith('/demo/fallas')) {
        if (user.rol !== 'ADMIN') return error(403, 'Sin permiso', 'Solo el administrador controla las fallas simuladas');
        if (req.method === 'GET' && ruta === '/demo/fallas') {
          const out = {};
          await Promise.all(DEMO_FALLAS.map(async (s) => {
            try { out[s] = await (await fetch(`${registro.url(s)}/_demo/fallas`, { signal: AbortSignal.timeout(1500) })).json(); } catch { out[s] = { error: 'no responde' }; }
          }));
          return responder(200, out);
        }
        const m = ruta.match(/^\/demo\/fallas\/([a-z0-9]+)$/);
        if (req.method === 'PUT' && m && DEMO_FALLAS.includes(m[1])) {
          destino = m[1];
          const r = await reenviar(m[1], 'PUT', '/_demo/fallas', { headers: { 'content-type': 'application/json' } }, cuerpo, cid);
          auditar({ actor: user.sub, accion: 'DEMO_FALLA_SIMULADA', objeto: m[1], resultado: 'OK', correlationId: cid, detalle: JSON.parse(cuerpo.toString() || '{}') });
          return responder(r.status, r.texto, r.tipo);
        }
        return error(404, 'No encontrado', ruta);
      }
      if (req.method === 'GET' && /^\/evidencia\/cifrado\/IN-\d+$/.test(ruta)) {
        if (user.rol !== 'ADMIN') return error(403, 'Sin permiso');
        destino = 'srv05';
        const r = await reenviar('srv05', 'GET', `/_evidencia/cifrado/${ruta.split('/').pop()}`, req, null, cid);
        return responder(r.status, r.texto, r.tipo);
      }

      // ---- Enrutamiento con rol por ruta ----
      const def = RUTAS.find((x) => x.m === req.method && x.re.test(ruta));
      if (!def) return error(404, 'Ruta no publicada en el gateway', `${req.method} ${ruta}`);
      destino = def.s;
      if (!def.roles.includes(user.rol)) {
        auditar({ actor: user.sub, accion: 'ACCESO_API', objeto: `${req.method} ${ruta}`, resultado: 'DENEGADO_ROL', correlationId: cid, detalle: { rol: user.rol } });
        return error(403, 'Sin permiso', `El rol ${user.rol} no puede usar ${req.method} ${ruta}`);
      }
      let r;
      try {
        // C-06 (registrar intervención): timeout de 5 s y sin reintento automático (Tabla 20)
        const esC06 = def.s === 'srv05' && req.method === 'POST';
        r = await reenviar(def.s, req.method, ruta + qs, req, cuerpo, cid, esC06 ? tiempos.timeout()['C-06'] : 15_000);
      } catch (e) {
        return error(503, 'Servicio no disponible', `${def.s} no responde (${e.name === 'TimeoutError' ? 'timeout' : 'error de conexión'})`);
      }
      if (r.status === 403) auditar({ actor: user.sub, accion: 'ACCESO_API', objeto: `${req.method} ${ruta}`, resultado: 'DENEGADO_OBJETO', correlationId: cid });
      return responder(r.status, r.texto, r.tipo || 'application/json', r.replay ? { 'idempotent-replayed': r.replay } : {});
    } catch (e) {
      log.error('Error en el gateway', { correlationId: cid, error: String(e.message) });
      return error(502, 'Error en el gateway', 'No se pudo completar la solicitud');
    } finally {
      if (u.pathname.startsWith('/api/')) {
        log[status >= 500 ? 'error' : status >= 400 ? 'warn' : 'info']('Solicitud atendida', {
          correlationId: cid, operacion: `${req.method} ${u.pathname}`, usuario, destino, resultado: status, duracionMs: Date.now() - inicio,
        });
      }
    }
  });

  await new Promise((ok) => server.listen(puerto, host, ok));
  return {
    servicio: 'gateway', server, log,
    detener: () => new Promise((ok) => { server.closeAllConnections?.(); server.close(() => ok()); }),
  };
}

module.exports = { iniciar };
