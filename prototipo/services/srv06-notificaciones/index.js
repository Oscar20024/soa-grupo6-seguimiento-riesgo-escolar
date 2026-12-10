'use strict';
// SRV-06 Notificaciones (Infraestructura): avisos por correo y bandeja interna a partir de eventos (coreografía).
// Límite: comunica, pero NO modifica el proceso. Si el correo falla, el aviso sigue visible en la bandeja interna (E-04).
// Mensajes sin datos personales: solo el código del caso y un enlace al portal (sección 11.4).

const { crearApp, requerirRol, HttpError } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { registrarConsumidor } = require('../../shared/consumidor');
const { crearAdaptadorCorreo } = require('./adaptadorCorreo');
const tiempos = require('../../config/tiempos');

const correoDe = (dest) => `${String(dest).toLowerCase()}@seguimiento.local`;

async function iniciar(puerto) {
  const app = crearApp('srv06-notificaciones', { fallas: { correoCaido: false } });
  const db = abrir('srv06');
  db.exec(`
    CREATE TABLE bandeja (id INTEGER PRIMARY KEY AUTOINCREMENT, destinatarioId TEXT, tipo TEXT, mensaje TEXT, casoId TEXT,
      leida INTEGER DEFAULT 0, creadoEn TEXT, eventoId TEXT, correlationId TEXT);
    CREATE TABLE correos (id INTEGER PRIMARY KEY AUTOINCREMENT, destinatario TEXT, asunto TEXT, cuerpo TEXT, estado TEXT,
      intentos INTEGER DEFAULT 0, proximoIntento INTEGER, ultimoError TEXT, correlationId TEXT, eventoId TEXT, creadoEn TEXT);
  `);
  const outbox = crearOutbox(db, { publicador: 'srv06-notificaciones', log: app.log });
  const correo = crearAdaptadorCorreo(app.fallas, app.log);
  const REINTENTOS_CORREO = [1, 5, 15]; // "minutos" (escala de demo BUS_MINUTO_MS)

  function avisar(ev, destinatarios, tipo, mensaje) {
    const ahora = new Date().toISOString();
    db.tx(() => {
      for (const d of destinatarios) {
        db.prepare('INSERT INTO bandeja (destinatarioId,tipo,mensaje,casoId,creadoEn,eventoId,correlationId) VALUES (?,?,?,?,?,?,?)')
          .run(d, tipo, mensaje, ev.datos.casoId || null, ahora, ev.eventoId, ev.correlationId);
        db.prepare("INSERT INTO correos (destinatario,asunto,cuerpo,estado,proximoIntento,correlationId,eventoId,creadoEn) VALUES (?,?,?,'PENDIENTE',?,?,?,?)")
          .run(correoDe(d), `[Seguimiento escolar] ${tipo}`, `${mensaje} Ingrese al portal para ver el detalle.`, Date.now(), ev.correlationId, ev.eventoId, ahora);
      }
    });
    app.log.info('Aviso registrado en bandeja interna', { correlationId: ev.correlationId, evento: ev.tipo, destinatarios: destinatarios.join(','), objeto: ev.datos.casoId });
  }

  registrarConsumidor(app, db, {
    'caso.asignado': (ev) => {
      const d = [ev.datos.responsableId];
      if (ev.datos.nivel === 'ALTO') d.push('DIRECCION'); // riesgo alto: copia a dirección
      avisar(ev, d, 'Nuevo caso asignado', `Se abrió un caso de riesgo ${String(ev.datos.nivel).toLowerCase()} (${ev.datos.casoId}). La primera atención debe registrarse hasta el ${ev.datos.plazo.slice(0, 10)}.`);
    },
    'recordatorio.plazo': (ev) => avisar(ev, [ev.datos.responsableId, 'DIRECCION'], 'Plazo de primera atención vencido',
      `El caso ${ev.datos.casoId} superó el plazo de primera atención. Si no se atiende en un día, se derivará automáticamente a orientación.`),
    'caso.escalado': (ev) => avisar(ev, ['DIRECCION', 'ORIENTACION'], 'Caso derivado a orientación', `El caso ${ev.datos.casoId} fue derivado${ev.datos.motivo === 'RN-10' ? ' automáticamente porque venció el plazo de primera atención' : ev.datos.motivo ? `: ${String(ev.datos.motivo).replace(/^RN-\d+:\s*/, '')}` : ''}.`),
    'caso.cerrado': (ev) => (ev.datos.cerradoPor === 'ORIENTACION'
      ? avisar(ev, [ev.datos.responsableId, 'DIRECCION'], 'Caso cerrado por orientación', `Orientación cerró el caso ${ev.datos.casoId} tras su atención especializada.`)
      : avisar(ev, [ev.datos.responsableId], 'Caso cerrado', `El caso ${ev.datos.casoId} fue cerrado con mejora sostenida.`)),
    // Código de activación o de recuperación de contraseña (decisión 59). Solo correo: la persona aún no puede ingresar.
    'cuenta.codigo_emitido': (ev) => {
      const d = ev.datos;
      const activar = d.proposito === 'ACTIVACION';
      const asunto = activar ? '[Cuenta] Active su cuenta del sistema de seguimiento' : '[Cuenta] Código para restablecer su contraseña';
      const vence = new Date(d.venceEn).toLocaleString('es-PE', { timeZone: 'America/Lima', dateStyle: 'short', timeStyle: 'short' });
      const cuerpo = `Hola, ${d.nombre}. Su usuario es ${d.username}. Su código es ${d.codigo} (vence el ${vence}). `
        + `En la pantalla de ingreso elija "${activar ? 'Activar mi cuenta nueva' : '¿Olvidó su contraseña?'}", escriba su usuario, este código y ${activar ? 'la contraseña que usará' : 'su nueva contraseña'}. Si usted no lo pidió, ignore este correo.`;
      db.prepare("INSERT INTO correos (destinatario,asunto,cuerpo,estado,proximoIntento,correlationId,eventoId,creadoEn) VALUES (?,?,?,'PENDIENTE',?,?,?,?)")
        .run(d.correo, asunto, cuerpo, Date.now(), ev.correlationId, ev.eventoId, new Date().toISOString());
      app.log.info('Correo de cuenta en cola de envío', { correlationId: ev.correlationId, evento: ev.tipo, objeto: d.username, proposito: d.proposito });
    },
    'asignacion.pendiente': (ev) => avisar(ev, ['DIRECCION'], 'Caso pendiente de asignación',
      `Una alerta de riesgo ${String(ev.datos.nivel).toLowerCase()} (${ev.datos.alertaId}) todavía no pudo registrarse como caso. El sistema reintentará; revise la asignación.`),
  });

  // Envío de correos con reintentos propios; al agotarlos publica notificacion.fallida (E-04)
  let ocupado = false;
  const timer = setInterval(async () => {
    if (ocupado) return;
    ocupado = true;
    try {
      const pend = db.prepare("SELECT * FROM correos WHERE estado = 'PENDIENTE' AND proximoIntento <= ? LIMIT 20").all(Date.now());
      for (const c of pend) {
        try {
          await correo.enviar({ para: c.destinatario, asunto: c.asunto, cuerpo: c.cuerpo, correlationId: c.correlationId });
          db.prepare("UPDATE correos SET estado = 'ENVIADO', intentos = intentos + 1 WHERE id = ?").run(c.id);
        } catch (e) {
          const intentos = c.intentos + 1;
          if (intentos > REINTENTOS_CORREO.length) {
            db.tx(() => {
              db.prepare("UPDATE correos SET estado = 'FALLIDO', intentos = ?, ultimoError = ? WHERE id = ?").run(intentos, e.message, c.id);
              outbox.agregar('notificacion.fallida', { correoId: c.id, destinatario: c.destinatario, motivo: e.message, eventoOrigen: c.eventoId }, c.correlationId);
            });
            app.log.error('Correo no entregado tras agotar reintentos; el aviso sigue en la bandeja interna (E-04)', { correlationId: c.correlationId, para: c.destinatario, intentos });
          } else {
            const espera = REINTENTOS_CORREO[intentos - 1] * tiempos.busMinutoMs();
            db.prepare('UPDATE correos SET intentos = ?, proximoIntento = ?, ultimoError = ? WHERE id = ?').run(intentos, Date.now() + espera, e.message, c.id);
            app.log.warn('Fallo al enviar correo; se reintentará', { correlationId: c.correlationId, para: c.destinatario, intento: intentos, esperaMs: espera, motivo: e.message });
          }
        }
      }
    } finally { ocupado = false; }
  }, 300);
  timer.unref();

  app.ruta('GET', '/notificaciones', (ctx) => {
    requerirRol(ctx, 'TUTOR', 'DIRECTIVO', 'ORIENTACION', 'DOCENTE');
    const u = ctx.user;
    const dest = u.rol === 'TUTOR' ? u.tutorId : u.rol === 'DIRECTIVO' ? 'DIRECCION' : u.rol === 'ORIENTACION' ? 'ORIENTACION' : u.sub;
    return { body: db.prepare('SELECT id, tipo, mensaje, casoId, leida, creadoEn, correlationId FROM bandeja WHERE destinatarioId = ? ORDER BY id DESC').all(dest) };
  });

  const destinoDe = (u) => (u.rol === 'TUTOR' ? u.tutorId : u.rol === 'DIRECTIVO' ? 'DIRECCION' : u.rol === 'ORIENTACION' ? 'ORIENTACION' : u.sub);
  // Marcar aviso como leído (solo el destinatario puede hacerlo: autorización por objeto)
  app.ruta('PATCH', '/notificaciones/:id/leida', (ctx) => {
    requerirRol(ctx, 'TUTOR', 'DIRECTIVO', 'ORIENTACION', 'DOCENTE');
    const r = db.prepare('UPDATE bandeja SET leida = 1 WHERE id = ? AND destinatarioId = ?').run(Number(ctx.params.id), destinoDe(ctx.user));
    if (!r.changes) throw new HttpError(404, 'Aviso no encontrado');
    return { body: { id: Number(ctx.params.id), leida: true } };
  });

  app.ruta('GET', '/notificaciones/correos', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    // ?tipo=cuenta: correos de activación y recuperación, con el texto (el administrador los revisa en "Cuentas")
    if (ctx.query.tipo === 'cuenta') {
      return { body: db.prepare("SELECT id, destinatario, asunto, cuerpo, estado, intentos, correlationId, creadoEn FROM correos WHERE asunto LIKE '[Cuenta]%' ORDER BY id DESC LIMIT 30").all() };
    }
    return { body: db.prepare('SELECT id, destinatario, asunto, estado, intentos, ultimoError, correlationId, creadoEn FROM correos ORDER BY id DESC LIMIT 100').all() };
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => { clearInterval(timer); outbox.detener(); };
  return app;
}

module.exports = { iniciar };
