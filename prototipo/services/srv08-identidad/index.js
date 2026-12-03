'use strict';
// SRV-08 Identidad y Auditoría (Infraestructura)
//  - Componente "proveedor de identidad": emite JWT para usuarios (password, SIMULA Keycloak/OIDC)
//    y para servicios (client_credentials con alcances).
//  - Componente "bitácora": registro de auditoría de SOLO AGREGADO (triggers impiden UPDATE/DELETE).

const crypto = require('node:crypto');
const { crearApp, HttpError, requerirRol, requerirScope } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const jwt = require('../../shared/jwt');
const { registrarConsumidor } = require('../../shared/consumidor');
const { secretoCliente } = require('../../shared/tokenServicio');

const USUARIOS_DEMO = [
  // Datos ficticios. Ningún usuario corresponde a una persona real.
  // Una persona puede tener VARIOS roles (roles) y trabaja con uno a la vez (rol activo, el primero al ingresar).
  // No todo docente es tutor: docente01 solo dicta clases; tutor014 y tutor020 son docentes que además son tutores de aula.
  { username: 'docente01', nombre: 'Docente de 3.° B y 3.° C', rol: 'DOCENTE' },
  { username: 'tutor014', nombre: 'Tutor de 3.° B', rol: 'TUTOR', roles: ['TUTOR', 'DOCENTE'], tutorId: 'TUT-014', seccion: '3B' },
  { username: 'tutor020', nombre: 'Tutor de 3.° C', rol: 'TUTOR', roles: ['TUTOR', 'DOCENTE'], tutorId: 'TUT-020', seccion: '3C' },
  { username: 'orienta01', nombre: 'Orientación (psicología)', rol: 'ORIENTACION' },
  { username: 'director01', nombre: 'Equipo directivo', rol: 'DIRECTIVO' },
  { username: 'admin01', nombre: 'Administrador del sistema', rol: 'ADMIN' },
];

// Alcances por cliente de servicio (mínimo privilegio, sección 11.2)
const CLIENTES = {
  orq: ['estudiantes:leer', 'academico:leer', 'riesgo:evaluar', 'casos:crear', 'casos:estado', 'casos:leer'],
  srv02: ['estudiantes:leer'],
  gateway: ['auditoria:escribir'],
};

const hash = (pwd, salt) => crypto.scryptSync(pwd, salt, 32).toString('hex');

async function iniciar(puerto) {
  const app = crearApp('srv08-identidad');
  const db = abrir('srv08');
  db.exec(`
    CREATE TABLE usuarios (username TEXT PRIMARY KEY, nombre TEXT, rol TEXT, roles TEXT, tutorId TEXT, seccion TEXT,
      salt TEXT, hash TEXT, fallos INTEGER DEFAULT 0, bloqueadoHasta INTEGER DEFAULT 0);
    CREATE TABLE clientes (clientId TEXT PRIMARY KEY, secretHash TEXT, scopes TEXT);
    CREATE TABLE intentos (clave TEXT PRIMARY KEY, fallos INTEGER DEFAULT 0, bloqueadoHasta INTEGER DEFAULT 0);
    CREATE TABLE bitacora (id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL, actor TEXT NOT NULL,
      accion TEXT NOT NULL, objeto TEXT, resultado TEXT, correlationId TEXT, origen TEXT, detalle TEXT);
    CREATE INDEX ix_bitacora_corr ON bitacora(correlationId);
    CREATE TRIGGER bitacora_sin_update BEFORE UPDATE ON bitacora BEGIN SELECT RAISE(ABORT, 'bitacora de solo agregado'); END;
    CREATE TRIGGER bitacora_sin_delete BEFORE DELETE ON bitacora BEGIN SELECT RAISE(ABORT, 'bitacora de solo agregado'); END;
  `);

  const pwd = process.env.DEMO_PASSWORD;
  if (!pwd) throw new Error('DEMO_PASSWORD no configurado');
  for (const u of USUARIOS_DEMO) {
    const salt = crypto.randomBytes(16).toString('hex');
    db.prepare('INSERT INTO usuarios (username,nombre,rol,roles,tutorId,seccion,salt,hash) VALUES (?,?,?,?,?,?,?,?)')
      .run(u.username, u.nombre, u.rol, JSON.stringify(u.roles || [u.rol]), u.tutorId || null, u.seccion || null, salt, hash(pwd, salt));
  }
  // Claims del token: rol = rol ACTIVO (el que autoriza en gateway y servicios); roles = todos los de la persona
  const rolesDe = (u) => JSON.parse(u.roles || '[]');
  function claimsDe(u, rolActivo) {
    return { sub: u.username, nombre: u.nombre, rol: rolActivo, roles: rolesDe(u), tutorId: u.tutorId, seccion: u.seccion, tipo: 'usuario' };
  }
  for (const [id, scopes] of Object.entries(CLIENTES)) {
    db.prepare('INSERT INTO clientes VALUES (?,?,?)').run(id, crypto.createHash('sha256').update(secretoCliente(id)).digest('hex'), JSON.stringify(scopes));
  }

  const insAud = db.prepare('INSERT INTO bitacora (ts,actor,accion,objeto,resultado,correlationId,origen,detalle) VALUES (?,?,?,?,?,?,?,?)');
  const auditar = (r) => insAud.run(new Date().toISOString(), r.actor || '-', r.accion, r.objeto || null, r.resultado || null,
    r.correlationId || null, r.origen || 'srv08-identidad', r.detalle ? JSON.stringify(r.detalle) : null);

  // ---- Autenticación ----
  app.ruta('POST', '/auth/token', (ctx) => {
    const b = ctx.body || {};
    if (b.grant_type === 'client_credentials') {
      const c = db.prepare('SELECT * FROM clientes WHERE clientId = ?').get(String(b.client_id || ''));
      const h = crypto.createHash('sha256').update(String(b.client_secret || '')).digest('hex');
      if (!c || c.secretHash !== h) {
        auditar({ actor: String(b.client_id || '?'), accion: 'TOKEN_SERVICIO', resultado: 'RECHAZADO', correlationId: ctx.correlationId });
        throw new HttpError(401, 'Credenciales de cliente inválidas');
      }
      const scopes = JSON.parse(c.scopes);
      const token = jwt.firmar({ sub: `svc-${c.clientId}`, tipo: 'servicio', rol: 'SERVICIO', scopes }, 300);
      return { body: { access_token: token, token_type: 'Bearer', expires_in: 300, scope: scopes.join(' ') } };
    }
    if (b.grant_type === 'password') {
      const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(String(b.username || ''));
      const ahora = Date.now();
      // Bloqueo temporal tras 5 intentos fallidos, por usuario + IP de origen
      const clave = `${String(b.username || '')}|${String(b.ip || '-')}`;
      const intento = db.prepare('SELECT * FROM intentos WHERE clave = ?').get(clave) || { fallos: 0, bloqueadoHasta: 0 };
      if (intento.bloqueadoHasta > ahora) {
        auditar({ actor: String(b.username || '?'), accion: 'LOGIN', resultado: 'BLOQUEADO', correlationId: ctx.correlationId });
        throw new HttpError(429, 'Cuenta bloqueada temporalmente', 'Demasiados intentos fallidos; intente en 5 minutos');
      }
      if (!u || hash(String(b.password || ''), u.salt) !== u.hash) {
        const fallos = intento.fallos + 1;
        db.prepare('INSERT INTO intentos VALUES (?,?,?) ON CONFLICT(clave) DO UPDATE SET fallos = excluded.fallos, bloqueadoHasta = excluded.bloqueadoHasta')
          .run(clave, fallos >= 5 ? 0 : fallos, fallos >= 5 ? ahora + 5 * 60_000 : 0);
        auditar({ actor: String(b.username || '?'), accion: 'LOGIN', resultado: 'FALLIDO', correlationId: ctx.correlationId });
        throw new HttpError(401, 'Usuario o contraseña incorrectos');
      }
      db.prepare('DELETE FROM intentos WHERE clave = ?').run(clave);
      const claims = claimsDe(u, u.rol);
      const token = jwt.firmar(claims, 15 * 60); // 15 minutos (sección 11.2)
      auditar({ actor: u.username, accion: 'LOGIN', resultado: 'OK', correlationId: ctx.correlationId, detalle: { rol: u.rol } });
      return { body: { access_token: token, token_type: 'Bearer', expires_in: 900, usuario: claims } };
    }
    throw new HttpError(400, 'grant_type no soportado', 'Use password o client_credentials');
  }, { auth: false });

  // Renovación de la sesión (sesión deslizante): con un token de usuario VIGENTE se emite otro de 15 minutos.
  // Equivale al refresh token de OIDC en el diseño objetivo; evita que la sesión caduque en medio del trabajo.
  app.ruta('POST', '/auth/renovar', (ctx) => {
    if (!ctx.user || ctx.user.tipo !== 'usuario') throw new HttpError(401, 'No autenticado', 'Solo se renuevan sesiones de usuario');
    const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(ctx.user.sub);
    if (!u || u.bloqueadoHasta > Date.now()) throw new HttpError(401, 'Sesión no renovable', 'El usuario no existe o está bloqueado');
    // Se conserva el rol activo si la persona aún lo tiene asignado
    const claims = claimsDe(u, rolesDe(u).includes(ctx.user.rol) ? ctx.user.rol : u.rol);
    auditar({ actor: u.username, accion: 'RENOVAR_SESION', resultado: 'OK', correlationId: ctx.correlationId });
    return { body: { access_token: jwt.firmar(claims, 15 * 60), token_type: 'Bearer', expires_in: 900, usuario: claims } };
  });

  // Cambiar el rol activo sin volver a ingresar (persona con varios roles, p. ej. docente que también es tutor).
  // Se valida contra los roles guardados en SRV-08, no contra lo que diga el token, y queda en la bitácora.
  app.ruta('POST', '/auth/rol', (ctx) => {
    if (!ctx.user || ctx.user.tipo !== 'usuario') throw new HttpError(401, 'No autenticado');
    const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(ctx.user.sub);
    const rol = String((ctx.body || {}).rol || '');
    if (!u) throw new HttpError(401, 'No autenticado');
    if (!rolesDe(u).includes(rol)) {
      auditar({ actor: u.username, accion: 'CAMBIO_ROL', objeto: rol, resultado: 'DENEGADO_ROL', correlationId: ctx.correlationId });
      throw new HttpError(403, 'Rol no asignado', `El usuario no tiene el rol ${rol}`);
    }
    auditar({ actor: u.username, accion: 'CAMBIO_ROL', objeto: rol, resultado: 'OK', correlationId: ctx.correlationId, detalle: { de: ctx.user.rol, a: rol } });
    return { body: { access_token: jwt.firmar(claimsDe(u, rol), 15 * 60), token_type: 'Bearer', expires_in: 900, usuario: claimsDe(u, rol) } };
  });

  app.ruta('GET', '/auth/usuarios-demo', () => ({
    body: USUARIOS_DEMO.map(({ username, nombre, rol, roles }) => ({ username, nombre, rol, roles: roles || [rol] })),
  }), { auth: false });

  // ---- Auditoría ----
  app.ruta('POST', '/auditoria/registros', (ctx) => {
    requerirScope(ctx, 'auditoria:escribir');
    const r = ctx.body || {};
    if (!r.accion) throw new HttpError(400, 'Falta accion');
    auditar({ ...r, correlationId: r.correlationId || ctx.correlationId, origen: ctx.user.sub });
    return { status: 201, body: { registrado: true } };
  });

  app.ruta('GET', '/auditoria', (ctx) => {
    requerirRol(ctx, 'ADMIN', 'DIRECTIVO');
    const lim = Math.min(Number(ctx.query.limit || 200), 1000);
    const rows = ctx.query.correlationId
      ? db.prepare('SELECT * FROM bitacora WHERE correlationId LIKE ? ORDER BY id LIMIT ?').all(ctx.query.correlationId + '%', lim)
      : db.prepare('SELECT * FROM bitacora ORDER BY id DESC LIMIT ?').all(lim);
    return { body: rows.map((x) => ({ ...x, detalle: x.detalle ? JSON.parse(x.detalle) : null })) };
  });

  // Consume TODOS los eventos de negocio y deja constancia en la bitácora (coreografía)
  registrarConsumidor(app, db, {
    '*': (ev) => auditar({
      actor: ev.publicador, accion: `EVENTO ${ev.tipo}`, objeto: ev.datos.casoId || ev.datos.loteId || ev.datos.alertaId || ev.datos.intervencionId || ev.datos.codigoEstudiante || null,
      resultado: 'REGISTRADO', correlationId: ev.correlationId, origen: 'bus', detalle: { eventoId: ev.eventoId },
    }),
  });

  await app.escuchar(puerto);
  return app;
}

module.exports = { iniciar };
