'use strict';
// SRV-06 Notificaciones (Infraestructura): avisos por correo y bandeja interna a partir de eventos (coreografía).
// Límite: comunica, pero NO modifica el proceso. Si el correo falla, el aviso sigue visible en la bandeja interna (E-04).
// Mensajes sin datos personales: solo el código del caso y un enlace al portal (sección 11.4).

const { crearApp, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { registrarConsumidor } = require('../../shared/consumidor');
const { crearAdaptadorCorreo } = require('./adaptadorCorreo');
const tiempos = require('../../config/tiempos');

const correoDe = (dest) => `${String(dest).toLowerCase()}@colegio-ficticio.test`;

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
      avisar(ev, d, 'Nuevo caso asignado', `Se registró el caso ${ev.datos.casoId} con riesgo ${ev.datos.nivel}. Plazo de primera atención: ${ev.datos.plazo.slice(0, 10)}.`);
    },
    'recordatorio.plazo': (ev) => avisar(ev, [ev.datos.responsableId, 'DIRECCION'], 'Plazo vencido (RN-10)',
      `El caso ${ev.datos.casoId} superó el plazo de primera atención. Si no se atiende, se escalará automáticamente.`),
    'caso.escalado': (ev) => avisar(ev, ['DIRECCION', 'ORIENTACION'], 'Caso escalado', `El caso ${ev.datos.casoId} fue escalado (${ev.datos.motivo || 'sin motivo'}).`),
    'caso.cerrado': (ev) => avisar(ev, [ev.datos.responsableId], 'Caso cerrado', `El caso ${ev.datos.casoId} fue cerrado con mejora sostenida.`),
    'asignacion.pendiente': (ev) => avisar(ev, ['DIRECCION'], 'Caso pendiente de asignación (E-03)',
      `La alerta ${ev.datos.alertaId} (riesgo ${ev.datos.nivel}) no pudo registrarse como caso. El sistema reintentará; revise la asignación.`),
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

  app.ruta('GET', '/notificaciones/correos', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    return { body: db.prepare('SELECT id, destinatario, asunto, estado, intentos, ultimoError, correlationId, creadoEn FROM correos ORDER BY id DESC LIMIT 100').all() };
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => { clearInterval(timer); outbox.detener(); };
  return app;
}

module.exports = { iniciar };
