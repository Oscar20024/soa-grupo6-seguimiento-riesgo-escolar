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
const { crearOutbox } = require('../../shared/outbox');
const { secretoCliente } = require('../../shared/tokenServicio');
const { crearAdaptadorJira, ESTADOS: ESTADOS_TICKET, CATEGORIAS, PRIORIDADES } = require('./adaptadorJira');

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

// ---- Gestión de cuentas (decisión 59) ----
// Roles que el administrador puede dar a una cuenta nueva (ADMIN no: solo existe la cuenta de administración de la demo)
const ROLES_CUENTA = ['DOCENTE', 'TUTOR', 'ORIENTACION', 'DIRECTIVO'];
const PREFIJO = { DOCENTE: 'docente', ORIENTACION: 'orienta', DIRECTIVO: 'director' };
const CORREO_OK = /^[^\s@]{1,64}@[^\s@]{1,120}\.[a-z]{2,}$/i;
const SECCION_OK = /^[1-5][A-F]$/;
const VIGENCIA_CODIGO = { ACTIVACION: 24 * 60 * 60_000, RECUPERACION: 15 * 60_000 };
const MAX_INTENTOS_CODIGO = 5;
const texto = (v, max) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max);
// Contraseña de cuenta: al menos 8 caracteres, con letras y números, y sin contener el usuario
function validarClave(clave, username) {
  const c = String(clave || '');
  if (c.length < 8 || c.length > 72) return 'La contraseña debe tener entre 8 y 72 caracteres';
  if (!/[a-zA-Z]/.test(c) || !/\d/.test(c)) return 'La contraseña debe combinar letras y números';
  if (username && c.toLowerCase().includes(String(username).toLowerCase())) return 'La contraseña no puede contener el nombre de usuario';
  return null;
}

async function iniciar(puerto) {
  const app = crearApp('srv08-identidad');
  const db = abrir('srv08');
  db.exec(`
    CREATE TABLE usuarios (username TEXT PRIMARY KEY, nombre TEXT, rol TEXT, roles TEXT, tutorId TEXT, seccion TEXT,
      salt TEXT, hash TEXT, fallos INTEGER DEFAULT 0, bloqueadoHasta INTEGER DEFAULT 0,
      correo TEXT, activo INTEGER DEFAULT 1, demo INTEGER DEFAULT 0, creadoEn TEXT, creadoPor TEXT, motivoEstado TEXT);
    -- Solicitudes de cuenta hechas desde la pantalla de ingreso (las aprueba o rechaza el administrador)
    CREATE TABLE solicitudes (id INTEGER PRIMARY KEY AUTOINCREMENT, creadoEn TEXT, nombre TEXT, correo TEXT, rol TEXT, seccion TEXT,
      mensaje TEXT, estado TEXT DEFAULT 'PENDIENTE', username TEXT, resueltoPor TEXT, resueltoEn TEXT, motivo TEXT, ip TEXT);
    -- Códigos de un solo uso para activar una cuenta nueva o recuperar la contraseña (solo se guarda su hash)
    CREATE TABLE codigos (id INTEGER PRIMARY KEY AUTOINCREMENT, username TEXT, proposito TEXT, codigoHash TEXT, venceEn INTEGER,
      intentos INTEGER DEFAULT 0, usado INTEGER DEFAULT 0, creadoEn TEXT);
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
    db.prepare('INSERT INTO usuarios (username,nombre,rol,roles,tutorId,seccion,salt,hash,correo,activo,demo,creadoEn,creadoPor) VALUES (?,?,?,?,?,?,?,?,?,1,1,?,?)')
      .run(u.username, u.nombre, u.rol, JSON.stringify(u.roles || [u.rol]), u.tutorId || null, u.seccion || null, salt, hash(pwd, salt),
        `${u.username}@seguimiento.local`, new Date().toISOString(), 'semilla');
  }
  // Claims del token: rol = rol ACTIVO (el que autoriza en gateway y servicios); roles = todos los de la persona
  const rolesDe = (u) => JSON.parse(u.roles || '[]');
  function claimsDe(u, rolActivo) {
    return { sub: u.username, nombre: u.nombre, rol: rolActivo, roles: rolesDe(u), tutorId: u.tutorId, seccion: u.seccion, tipo: 'usuario' };
  }
  for (const [id, scopes] of Object.entries(CLIENTES)) {
    db.prepare('INSERT INTO clientes VALUES (?,?,?)').run(id, crypto.createHash('sha256').update(secretoCliente(id)).digest('hex'), JSON.stringify(scopes));
  }

  const outbox = crearOutbox(db, { publicador: 'srv08-identidad', log: app.log });
  const jira = crearAdaptadorJira(db, app.log);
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
      // Bloqueo temporal de 1 minuto tras 10 intentos fallidos, por usuario + IP de origen (09/12: antes 5 intentos y 5 min,
      // demasiado para un aula que sale a internet por la misma IP)
      const clave = `${String(b.username || '')}|${String(b.ip || '-')}`;
      const intento = db.prepare('SELECT * FROM intentos WHERE clave = ?').get(clave) || { fallos: 0, bloqueadoHasta: 0 };
      if (intento.bloqueadoHasta > ahora) {
        auditar({ actor: String(b.username || '?'), accion: 'LOGIN', resultado: 'BLOQUEADO', correlationId: ctx.correlationId });
        throw new HttpError(429, 'Cuenta bloqueada temporalmente', 'Demasiados intentos fallidos; intente en un minuto');
      }
      if (!u || !u.hash || hash(String(b.password || ''), u.salt) !== u.hash) {
        const fallos = intento.fallos + 1;
        db.prepare('INSERT INTO intentos VALUES (?,?,?) ON CONFLICT(clave) DO UPDATE SET fallos = excluded.fallos, bloqueadoHasta = excluded.bloqueadoHasta')
          .run(clave, fallos >= 10 ? 0 : fallos, fallos >= 10 ? ahora + 60_000 : 0);
        auditar({ actor: String(b.username || '?'), accion: 'LOGIN', resultado: 'FALLIDO', correlationId: ctx.correlationId });
        throw new HttpError(401, 'Usuario o contraseña incorrectos');
      }
      db.prepare('DELETE FROM intentos WHERE clave = ?').run(clave);
      // Cuenta desactivada (p. ej. docente que dejó el colegio): la contraseña es correcta pero no puede ingresar.
      // Se informa solo después de validar la contraseña, para no revelar qué cuentas existen.
      if (!u.activo) {
        auditar({ actor: u.username, accion: 'LOGIN', resultado: 'CUENTA_DESACTIVADA', correlationId: ctx.correlationId });
        throw new HttpError(403, 'Cuenta desactivada', 'Su cuenta está desactivada. Comuníquese con el administrador del sistema o use Soporte y ayuda.');
      }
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
    if (!u || !u.activo || u.bloqueadoHasta > Date.now()) throw new HttpError(401, 'Sesión no renovable', 'El usuario no existe, está desactivado o bloqueado');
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
    if (!u || !u.activo) throw new HttpError(401, 'No autenticado');
    if (!rolesDe(u).includes(rol)) {
      auditar({ actor: u.username, accion: 'CAMBIO_ROL', objeto: rol, resultado: 'DENEGADO_ROL', correlationId: ctx.correlationId });
      throw new HttpError(403, 'Rol no asignado', `El usuario no tiene el rol ${rol}`);
    }
    auditar({ actor: u.username, accion: 'CAMBIO_ROL', objeto: rol, resultado: 'OK', correlationId: ctx.correlationId, detalle: { de: ctx.user.rol, a: rol } });
    return { body: { access_token: jwt.firmar(claimsDe(u, rol), 15 * 60), token_type: 'Bearer', expires_in: 900, usuario: claimsDe(u, rol) } };
  });

  // Perfiles de demostración (ingreso rápido y selector "Ver como"): solo las 6 cuentas de prueba activas
  app.ruta('GET', '/auth/usuarios-demo', () => ({
    body: db.prepare('SELECT username, nombre, rol, roles FROM usuarios WHERE demo = 1 AND activo = 1').all()
      .sort((a, b) => USUARIOS_DEMO.findIndex((x) => x.username === a.username) - USUARIOS_DEMO.findIndex((x) => x.username === b.username))
      .map((u) => ({ ...u, roles: rolesDe(u) })),
  }), { auth: false });

  // ================= Gestión de cuentas (decisión 59) =================
  const estadoCuenta = (u) => (!u.activo ? 'DESACTIVADA' : !u.hash ? 'PENDIENTE_ACTIVACION' : 'ACTIVA');
  const publica = (u) => ({
    username: u.username, nombre: u.nombre, rol: u.rol, roles: rolesDe(u), tutorId: u.tutorId, seccion: u.seccion, correo: u.correo,
    activo: !!u.activo, demo: !!u.demo, estadoCuenta: estadoCuenta(u), creadoEn: u.creadoEn, creadoPor: u.creadoPor, motivoEstado: u.motivoEstado,
  });
  const datosEvento = (u) => ({ username: u.username, nombre: u.nombre, rol: u.rol, roles: rolesDe(u), tutorId: u.tutorId, seccion: u.seccion });
  const hashCodigo = (username, codigo) => crypto.createHash('sha256').update(`${username}|${codigo}`).digest('hex');

  // Emite un código de un solo uso y lo manda por correo (evento → SRV-06). Invalida los códigos anteriores.
  // En producción el proveedor de identidad (Keycloak) envía este correo con su propio SMTP; aquí se reutiliza
  // el servidor de correo de prueba de SRV-06 para que el correo se pueda ver en la demostración.
  function emitirCodigo(u, proposito, correlationId) {
    const codigo = String(crypto.randomInt(100000, 1000000));
    const venceEn = Date.now() + VIGENCIA_CODIGO[proposito];
    db.prepare('UPDATE codigos SET usado = 1 WHERE username = ? AND usado = 0').run(u.username);
    db.prepare('INSERT INTO codigos (username,proposito,codigoHash,venceEn,creadoEn) VALUES (?,?,?,?,?)')
      .run(u.username, proposito, hashCodigo(u.username, codigo), venceEn, new Date().toISOString());
    outbox.agregar('cuenta.codigo_emitido', { username: u.username, nombre: u.nombre, correo: u.correo, proposito, codigo, venceEn: new Date(venceEn).toISOString() }, correlationId);
    return { codigo, venceEn: new Date(venceEn).toISOString() };
  }

  function siguienteUsuario(rol) {
    const todos = db.prepare('SELECT username, tutorId FROM usuarios').all();
    if (rol === 'TUTOR') {
      const n = Math.max(20, ...todos.map((x) => Number(String(x.tutorId || '').replace('TUT-', '')) || 0)) + 1;
      const num = String(n).padStart(3, '0');
      return { username: `tutor${num}`, tutorId: `TUT-${num}` };
    }
    const pre = PREFIJO[rol];
    const n = Math.max(1, ...todos.map((x) => (x.username.startsWith(pre) ? Number(x.username.slice(pre.length)) || 0 : 0))) + 1;
    return { username: `${pre}${String(n).padStart(2, '0')}`, tutorId: null };
  }

  // Crea la cuenta en estado PENDIENTE_ACTIVACION (sin contraseña) y envía el código de activación
  function crearCuenta(datos, ctx, origen) {
    const nombre = texto(datos.nombre, 80);
    const rol = String(datos.rol || '').toUpperCase();
    const seccion = String(datos.seccion || '').toUpperCase().replace(/[^0-9A-Z]/g, '');
    const errores = [];
    if (nombre.length < 5) errores.push('Escriba el nombre completo (al menos 5 caracteres)');
    if (!ROLES_CUENTA.includes(rol)) errores.push(`El rol debe ser uno de: ${ROLES_CUENTA.join(', ')}`);
    if (rol === 'TUTOR' && !SECCION_OK.test(seccion)) errores.push('El tutor necesita una sección válida (por ejemplo 3B)');
    const correo = texto(datos.correo, 160).toLowerCase();
    if (correo && !CORREO_OK.test(correo)) errores.push('El correo no tiene un formato válido');
    if (errores.length) throw new HttpError(422, 'Datos de la cuenta no válidos', errores.join('. '));
    const { username, tutorId } = siguienteUsuario(rol);
    const roles = rol === 'TUTOR' ? ['TUTOR', 'DOCENTE'] : [rol];
    let res;
    db.tx(() => {
      db.prepare('INSERT INTO usuarios (username,nombre,rol,roles,tutorId,seccion,salt,hash,correo,activo,demo,creadoEn,creadoPor) VALUES (?,?,?,?,?,?,?,NULL,?,1,0,?,?)')
        .run(username, nombre, rol, JSON.stringify(roles), tutorId, rol === 'TUTOR' ? seccion : null, crypto.randomBytes(16).toString('hex'),
          correo || `${username}@seguimiento.local`, new Date().toISOString(), ctx.user.sub);
      const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(username);
      outbox.agregar('cuenta.creada', { ...datosEvento(u), creadoPor: ctx.user.sub, origen }, ctx.correlationId);
      res = { usuario: publica(u), ...emitirCodigo(u, 'ACTIVACION', ctx.correlationId) };
    });
    auditar({ actor: ctx.user.sub, accion: 'CUENTA_CREADA', objeto: username, resultado: 'OK', correlationId: ctx.correlationId, detalle: { rol, seccion: seccion || null, origen } });
    app.log.info('Cuenta creada (pendiente de activación)', { correlationId: ctx.correlationId, objeto: username, rol });
    return res;
  }

  app.ruta('GET', '/usuarios', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    return { body: db.prepare('SELECT * FROM usuarios ORDER BY demo DESC, creadoEn, username').all().map(publica) };
  });

  app.ruta('POST', '/usuarios', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    return { status: 201, body: crearCuenta(ctx.body || {}, ctx, 'ADMINISTRADOR') };
  });

  // Desactivar (deja de ingresar; sus datos e historial se conservan) o reincorporar una cuenta
  app.ruta('PATCH', '/usuarios/:username/estado', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(ctx.params.username);
    if (!u) throw new HttpError(404, 'Cuenta no encontrada', ctx.params.username);
    const activo = !!(ctx.body || {}).activo;
    const motivo = texto((ctx.body || {}).motivo, 200);
    if (u.username === ctx.user.sub) throw new HttpError(409, 'Operación no permitida', 'No puede desactivar su propia cuenta');
    if (!activo && motivo.length < 5) throw new HttpError(422, 'Falta el motivo', 'Indique por qué se desactiva la cuenta (al menos 5 caracteres)');
    if (!!u.activo === activo) return { body: publica(u) };
    db.tx(() => {
      db.prepare('UPDATE usuarios SET activo = ?, motivoEstado = ? WHERE username = ?').run(activo ? 1 : 0, motivo || null, u.username);
      outbox.agregar(activo ? 'cuenta.reactivada' : 'cuenta.desactivada', { ...datosEvento(u), motivo: motivo || null, por: ctx.user.sub }, ctx.correlationId);
    });
    auditar({ actor: ctx.user.sub, accion: activo ? 'CUENTA_REACTIVADA' : 'CUENTA_DESACTIVADA', objeto: u.username, resultado: 'OK', correlationId: ctx.correlationId, detalle: { motivo: motivo || null } });
    return { body: publica(db.prepare('SELECT * FROM usuarios WHERE username = ?').get(u.username)) };
  });

  // El administrador reenvía un código (cuenta nueva que no se activó, o docente reincorporado que olvidó su contraseña)
  app.ruta('POST', '/usuarios/:username/codigo', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(ctx.params.username);
    if (!u) throw new HttpError(404, 'Cuenta no encontrada', ctx.params.username);
    if (!u.activo) throw new HttpError(409, 'Cuenta desactivada', 'Reincorpore la cuenta antes de enviar un código');
    let r;
    db.tx(() => { r = emitirCodigo(u, u.hash ? 'RECUPERACION' : 'ACTIVACION', ctx.correlationId); });
    auditar({ actor: ctx.user.sub, accion: 'CODIGO_ENVIADO', objeto: u.username, resultado: 'OK', correlationId: ctx.correlationId });
    return { status: 201, body: { username: u.username, correo: u.correo, ...r } };
  });

  // ---- Solicitudes de cuenta (pantalla de ingreso → administrador) ----
  app.ruta('POST', '/auth/solicitudes', (ctx) => {
    const b = ctx.body || {};
    const d = { nombre: texto(b.nombre, 80), correo: texto(b.correo, 160).toLowerCase(), rol: String(b.rol || '').toUpperCase(),
      seccion: String(b.seccion || '').toUpperCase().replace(/[^0-9A-Z]/g, ''), mensaje: texto(b.mensaje, 300) };
    const errores = [];
    if (d.nombre.length < 5) errores.push('Escriba su nombre completo');
    if (!CORREO_OK.test(d.correo)) errores.push('Escriba un correo válido');
    if (!ROLES_CUENTA.includes(d.rol)) errores.push('Elija el tipo de cuenta');
    if (d.rol === 'TUTOR' && !SECCION_OK.test(d.seccion)) errores.push('Indique la sección de la que es tutor (por ejemplo 3B)');
    if (errores.length) throw new HttpError(422, 'Solicitud incompleta', errores.join('. '));
    const pendientes = db.prepare("SELECT COUNT(*) AS n FROM solicitudes WHERE estado = 'PENDIENTE'").get().n;
    if (pendientes >= 50) throw new HttpError(429, 'Demasiadas solicitudes pendientes', 'Intente más tarde o use Soporte y ayuda');
    const r = db.prepare('INSERT INTO solicitudes (creadoEn,nombre,correo,rol,seccion,mensaje,ip) VALUES (?,?,?,?,?,?,?)')
      .run(new Date().toISOString(), d.nombre, d.correo, d.rol, d.rol === 'TUTOR' ? d.seccion : null, d.mensaje || null, texto(b.ip, 60) || null);
    const id = Number(r.lastInsertRowid);
    auditar({ actor: d.correo, accion: 'SOLICITUD_CUENTA', objeto: `SOL-${id}`, resultado: 'REGISTRADA', correlationId: ctx.correlationId, detalle: { rol: d.rol } });
    return { status: 201, body: { id, numero: `SOL-${id}`, estado: 'PENDIENTE' } };
  }, { auth: false });

  app.ruta('GET', '/usuarios/solicitudes', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    return { body: db.prepare("SELECT id, creadoEn, nombre, correo, rol, seccion, mensaje, estado, username, resueltoPor, resueltoEn, motivo FROM solicitudes ORDER BY estado = 'PENDIENTE' DESC, id DESC LIMIT 100").all() };
  });

  app.ruta('PATCH', '/usuarios/solicitudes/:id', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const s = db.prepare('SELECT * FROM solicitudes WHERE id = ?').get(Number(ctx.params.id));
    if (!s) throw new HttpError(404, 'Solicitud no encontrada');
    if (s.estado !== 'PENDIENTE') throw new HttpError(409, 'Solicitud ya resuelta', `La solicitud está ${s.estado}`);
    const b = ctx.body || {};
    const ahora = new Date().toISOString();
    if (b.decision === 'RECHAZAR') {
      const motivo = texto(b.motivo, 200);
      if (motivo.length < 5) throw new HttpError(422, 'Falta el motivo', 'Indique por qué se rechaza la solicitud');
      db.prepare("UPDATE solicitudes SET estado = 'RECHAZADA', resueltoPor = ?, resueltoEn = ?, motivo = ? WHERE id = ?").run(ctx.user.sub, ahora, motivo, s.id);
      auditar({ actor: ctx.user.sub, accion: 'SOLICITUD_CUENTA', objeto: `SOL-${s.id}`, resultado: 'RECHAZADA', correlationId: ctx.correlationId, detalle: { motivo } });
      return { body: { id: s.id, estado: 'RECHAZADA' } };
    }
    if (b.decision !== 'APROBAR') throw new HttpError(422, 'Decisión no válida', 'Use APROBAR o RECHAZAR');
    // El administrador puede corregir el rol o la sección antes de aprobar
    const r = crearCuenta({ nombre: s.nombre, correo: s.correo, rol: b.rol || s.rol, seccion: b.seccion || s.seccion }, ctx, `SOL-${s.id}`);
    db.prepare("UPDATE solicitudes SET estado = 'APROBADA', username = ?, resueltoPor = ?, resueltoEn = ? WHERE id = ?").run(r.usuario.username, ctx.user.sub, ahora, s.id);
    return { body: { id: s.id, estado: 'APROBADA', ...r } };
  });

  // ---- Recuperar contraseña / activar cuenta (público, por el gateway) ----
  // La respuesta es la misma exista o no el usuario (no se revela qué cuentas existen).
  app.ruta('POST', '/auth/recuperar', (ctx) => {
    const b = ctx.body || {};
    const username = texto(b.username, 60).toLowerCase();
    const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(username);
    const respuesta = { mensaje: 'Si el usuario existe y está activo, enviamos un código de 6 dígitos a su correo registrado. Vence en 15 minutos (24 horas si es una cuenta nueva).' };
    if (!u || !u.activo) {
      auditar({ actor: username || '?', accion: 'RECUPERAR_CLAVE', resultado: u ? 'CUENTA_DESACTIVADA' : 'USUARIO_DESCONOCIDO', correlationId: ctx.correlationId });
      return { status: 202, body: respuesta };
    }
    // Máximo 3 códigos por cuenta cada 15 minutos (evita llenar su correo)
    const recientes = db.prepare('SELECT COUNT(*) AS n FROM codigos WHERE username = ? AND creadoEn > ?').get(u.username, new Date(Date.now() - 15 * 60_000).toISOString()).n;
    if (recientes >= 3) throw new HttpError(429, 'Demasiadas solicitudes', 'Ya se enviaron varios códigos. Revise su correo o espere 15 minutos.');
    let r;
    db.tx(() => { r = emitirCodigo(u, u.hash ? 'RECUPERACION' : 'ACTIVACION', ctx.correlationId); });
    auditar({ actor: u.username, accion: 'RECUPERAR_CLAVE', resultado: 'CODIGO_ENVIADO', correlationId: ctx.correlationId });
    const correoOculto = u.correo.replace(/^(.)[^@]*(@.*)$/, '$1•••$2');
    // Solo en la misma PC del servidor (nunca por el túnel) se muestra el código, para poder probar sin abrir el correo
    return { status: 202, body: { ...respuesta, correo: correoOculto, codigoDemo: b.mostrarCodigo === true ? r.codigo : null } };
  }, { auth: false });

  app.ruta('POST', '/auth/restablecer', (ctx) => {
    const b = ctx.body || {};
    const username = texto(b.username, 60).toLowerCase();
    const codigo = String(b.codigo || '').replace(/\D/g, '');
    const u = db.prepare('SELECT * FROM usuarios WHERE username = ?').get(username);
    const c = u && db.prepare('SELECT * FROM codigos WHERE username = ? AND usado = 0 ORDER BY id DESC LIMIT 1').get(u.username);
    const invalido = () => {
      auditar({ actor: username || '?', accion: 'RESTABLECER_CLAVE', resultado: 'CODIGO_INVALIDO', correlationId: ctx.correlationId });
      return new HttpError(400, 'Código no válido', 'El código no es correcto, ya se usó o venció. Pida uno nuevo.');
    };
    if (!u || !u.activo || !c || c.venceEn < Date.now()) throw invalido();
    if (c.codigoHash !== hashCodigo(u.username, codigo)) {
      const intentos = c.intentos + 1;
      db.prepare('UPDATE codigos SET intentos = ?, usado = ? WHERE id = ?').run(intentos, intentos >= MAX_INTENTOS_CODIGO ? 1 : 0, c.id);
      throw invalido();
    }
    const problemaClave = validarClave(b.nueva, u.username);
    if (problemaClave) throw new HttpError(422, 'Contraseña no válida', problemaClave);
    const salt = crypto.randomBytes(16).toString('hex');
    db.tx(() => {
      db.prepare('UPDATE usuarios SET salt = ?, hash = ? WHERE username = ?').run(salt, hash(String(b.nueva), salt), u.username);
      db.prepare('UPDATE codigos SET usado = 1 WHERE username = ?').run(u.username);
      db.prepare('DELETE FROM intentos WHERE clave LIKE ?').run(`${u.username}|%`);
    });
    const accion = c.proposito === 'ACTIVACION' ? 'CUENTA_ACTIVADA' : 'CLAVE_RESTABLECIDA';
    auditar({ actor: u.username, accion, objeto: u.username, resultado: 'OK', correlationId: ctx.correlationId });
    return { body: { username: u.username, resultado: accion, mensaje: c.proposito === 'ACTIVACION' ? 'Cuenta activada. Ya puede ingresar con su contraseña.' : 'Contraseña actualizada. Ya puede ingresar.' } };
  }, { auth: false });

  // ================= Soporte y ayuda: mesa de ayuda con Jira SIMULADO (decisión 59) =================
  const resumenTicket = (t) => ({ clave: t.clave, asunto: t.asunto, categoria: t.categoria, categoriaTexto: CATEGORIAS[t.categoria], prioridad: t.prioridad,
    estado: t.estado, creadoEn: t.creadoEn, actualizadoEn: t.actualizadoEn, comentario: t.comentario, integracion: `Jira (${jira.tipo})` });

  app.ruta('POST', '/soporte/tickets', (ctx) => {
    const b = ctx.body || {};
    const d = { solicitante: texto(b.solicitante, 60) || 'anónimo', contacto: texto(b.contacto, 160), categoria: String(b.categoria || 'OTRO').toUpperCase(),
      prioridad: String(b.prioridad || 'MEDIA').toUpperCase(), asunto: texto(b.asunto, 120), descripcion: String(b.descripcion || '').trim().slice(0, 2000) };
    const errores = [];
    if (!CATEGORIAS[d.categoria]) errores.push('Elija una categoría');
    if (!PRIORIDADES.includes(d.prioridad)) errores.push('Prioridad no válida');
    if (d.asunto.length < 5) errores.push('Escriba un asunto (al menos 5 caracteres)');
    if (d.descripcion.length < 10) errores.push('Describa el problema (al menos 10 caracteres)');
    if (d.contacto && !CORREO_OK.test(d.contacto)) errores.push('El correo de contacto no es válido');
    if (errores.length) throw new HttpError(422, 'Ticket incompleto', errores.join('. '));
    const abiertos = db.prepare("SELECT COUNT(*) AS n FROM tickets WHERE estado != 'RESUELTO'").get().n;
    if (abiertos >= 200) throw new HttpError(429, 'Mesa de ayuda saturada', 'Intente más tarde');
    const t = jira.crear({ ...d, correlationId: ctx.correlationId });
    auditar({ actor: d.solicitante, accion: 'TICKET_SOPORTE', objeto: t.clave, resultado: 'CREADO', correlationId: ctx.correlationId, detalle: { categoria: d.categoria } });
    return { status: 201, body: resumenTicket(t) };
  }, { auth: false });

  // Consulta pública de un ticket por su clave: solo el estado y el asunto (sin datos de contacto)
  app.ruta('GET', '/soporte/tickets/:clave', (ctx) => {
    const t = jira.obtener(ctx.params.clave);
    if (!t) throw new HttpError(404, 'Ticket no encontrado', 'Revise la clave (por ejemplo SOP-1001)');
    return { body: resumenTicket(t) };
  }, { auth: false });

  app.ruta('GET', '/soporte/tickets', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    return { body: jira.listar().map((t) => ({ ...resumenTicket(t), solicitante: t.solicitante, contacto: t.contacto, descripcion: t.descripcion, responsable: t.responsable })) };
  });

  app.ruta('PATCH', '/soporte/tickets/:clave', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const t = jira.obtener(ctx.params.clave);
    if (!t) throw new HttpError(404, 'Ticket no encontrado');
    const b = ctx.body || {};
    const estado = String(b.estado || '').toUpperCase();
    if (!ESTADOS_TICKET.includes(estado)) throw new HttpError(422, 'Estado no válido', `Use uno de: ${ESTADOS_TICKET.join(', ')}`);
    const comentario = texto(b.comentario, 300);
    if (estado === 'RESUELTO' && comentario.length < 5 && !t.comentario) throw new HttpError(422, 'Falta la respuesta', 'Escriba la solución antes de resolver el ticket');
    const n = jira.transicion(t.clave, estado, { responsable: ctx.user.sub, comentario, correlationId: ctx.correlationId });
    auditar({ actor: ctx.user.sub, accion: 'TICKET_SOPORTE', objeto: t.clave, resultado: estado, correlationId: ctx.correlationId });
    return { body: { ...resumenTicket(n), responsable: n.responsable } };
  });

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
      actor: ev.publicador, accion: `EVENTO ${ev.tipo}`, objeto: ev.datos.casoId || ev.datos.loteId || ev.datos.alertaId || ev.datos.intervencionId || ev.datos.codigoEstudiante || ev.datos.username || null,
      resultado: 'REGISTRADO', correlationId: ev.correlationId, origen: 'bus', detalle: { eventoId: ev.eventoId },
    }),
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => outbox.detener();
  return app;
}

module.exports = { iniciar };
