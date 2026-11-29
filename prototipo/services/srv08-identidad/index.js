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
  { username: 'docente01', nombre: 'Docente de prueba', rol: 'DOCENTE' },
  { username: 'tutor014', nombre: 'Tutor 3.° B (TUT-014)', rol: 'TUTOR', tutorId: 'TUT-014', seccion: '3B' },
  { username: 'tutor020', nombre: 'Tutor 3.° C (TUT-020)', rol: 'TUTOR', tutorId: 'TUT-020', seccion: '3C' },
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
    CREATE TABLE usuarios (username TEXT PRIMARY KEY, nombre TEXT, rol TEXT, tutorId TEXT, seccion TEXT,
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
    db.prepare('INSERT INTO usuarios (username,nombre,rol,tutorId,seccion,salt,hash) VALUES (?,?,?,?,?,?,?)')
      .run(u.username, u.nombre, u.rol, u.tutorId || null, u.seccion || null, salt, hash(pwd, salt));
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
      const claims = { sub: u.username, nombre: u.nombre, rol: u.rol, tutorId: u.tutorId, seccion: u.seccion, tipo: 'usuario' };
      const token = jwt.firmar(claims, 15 * 60); // 15 minutos (sección 11.2)
      auditar({ actor: u.username, accion: 'LOGIN', resultado: 'OK', correlationId: ctx.correlationId, detalle: { rol: u.rol } });
      return { body: { access_token: token, token_type: 'Bearer', expires_in: 900, usuario: claims } };
    }
    throw new HttpError(400, 'grant_type no soportado', 'Use password o client_credentials');
  }, { auth: false });

  app.ruta('GET', '/auth/usuarios-demo', () => ({
    body: USUARIOS_DEMO.map(({ username, nombre, rol }) => ({ username, nombre, rol })),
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
      actor: ev.publicador, accion: `EVENTO ${ev.tipo}`, objeto: ev.datos.casoId || ev.datos.loteId || ev.datos.alertaId || ev.datos.intervencionId || null,
      resultado: 'REGISTRADO', correlationId: ev.correlationId, origen: 'bus', detalle: { eventoId: ev.eventoId },
    }),
  });

  await app.escuchar(puerto);
  return app;
}

module.exports = { iniciar };
