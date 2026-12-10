'use strict';
// BUS — Broker de mensajes LIGERO (SIMULA RabbitMQ, sección 9.3 y 10.2 del APF3).
// Implementa lo esencial que el diseño exige al broker:
//  - intercambio "seguimiento.eventos" con enrutamiento por tipo de evento
//  - una cola DURABLE por consumidor (persistida en SQLite): la falla de un consumidor no afecta a los demás
//  - entrega "al menos una vez" con reintentos 1, 5, 15, 30 y 60 "minutos" (escala de demo)
//  - cola de mensajes fallidos (DLQ) y reintento manual desde la DLQ
// En el diseño objetivo esto lo hace RabbitMQ con colas durables y dead-letter exchange.

const { crearApp, HttpError, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const registro = require('../../config/servicios');
const tiempos = require('../../config/tiempos');

// Suscripciones (Tabla 16 del APF3; las marcadas con * se agregaron en el prototipo)
const SUSCRIPCIONES = {
  'lote.procesado': ['orq', 'srv07', 'srv08'],
  'alerta.generada': ['srv07', 'srv08'],
  'caso.asignado': ['srv06', 'srv07', 'srv08'],
  'intervencion.registrada': ['orq', 'srv07', 'srv08'],
  'intervencion.anulada': ['orq', 'srv07', 'srv08'],
  'recordatorio.plazo': ['srv06', 'srv07', 'srv08'], // * srv07 para el indicador "atendidos en plazo"
  'caso.cerrado': ['srv06', 'srv07', 'srv08', 'orq'], // * orq: cierre/derivación manual finaliza la instancia
  'caso.escalado': ['srv06', 'srv07', 'srv08', 'orq'],
  'notificacion.fallida': ['srv08'],
  'asignacion.pendiente': ['srv06', 'srv07', 'srv08'], // * evento de la compensación E-03
  'estudiante.tutor_asignado': ['srv08'], // * auditoría del cambio de tutor (agregado el 02/12)
  // * gestión de cuentas (decisión 59, 09/12): SRV-08 publica; SRV-01 mantiene el catálogo de tutores; SRV-06 envía el código
  'cuenta.creada': ['srv01', 'srv08'],
  'cuenta.desactivada': ['srv01', 'srv08'],
  'cuenta.reactivada': ['srv01', 'srv08'],
  'cuenta.codigo_emitido': ['srv06', 'srv08'],
};

async function iniciar(puerto) {
  const app = crearApp('bus', { silenciar: ['/publicar'] });
  const db = abrir('bus');
  db.exec(`CREATE TABLE cola (id INTEGER PRIMARY KEY AUTOINCREMENT, consumidor TEXT, eventoId TEXT, tipo TEXT,
    correlationId TEXT, sobre TEXT, estado TEXT, intentos INTEGER DEFAULT 0, proximoIntento INTEGER, ultimoError TEXT,
    creadoEn TEXT, entregadoEn TEXT, UNIQUE (consumidor, eventoId))`);

  app.ruta('POST', '/publicar', (ctx) => {
    const ev = ctx.body || {};
    if (!ev.eventoId || !ev.tipo || !ev.correlationId || !ev.datos) throw new HttpError(400, 'Sobre de evento inválido', 'Se requiere eventoId, tipo, correlationId y datos');
    const consumidores = SUSCRIPCIONES[ev.tipo] || [];
    const ins = db.prepare("INSERT OR IGNORE INTO cola (consumidor,eventoId,tipo,correlationId,sobre,estado,proximoIntento,creadoEn) VALUES (?,?,?,?,?,'PENDIENTE',?,?)");
    db.tx(() => consumidores.forEach((c) => ins.run(c, ev.eventoId, ev.tipo, ev.correlationId, JSON.stringify(ev), Date.now(), new Date().toISOString())));
    app.log.info('Evento recibido en seguimiento.eventos', { correlationId: ev.correlationId, evento: ev.tipo, eventoId: ev.eventoId, publicador: ev.publicador, consumidores: consumidores.join(',') });
    return { status: 202, body: { aceptado: true, consumidores } };
  }, { auth: false });

  app.ruta('GET', '/bus/colas', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const resumen = db.prepare('SELECT consumidor, estado, COUNT(*) AS n FROM cola GROUP BY consumidor, estado').all();
    const colas = {};
    for (const r of resumen) {
      colas[r.consumidor] = colas[r.consumidor] || { PENDIENTE: 0, ENTREGADO: 0, DLQ: 0 };
      colas[r.consumidor][r.estado] = r.n;
    }
    const dlq = db.prepare("SELECT id, consumidor, tipo, eventoId, correlationId, intentos, ultimoError FROM cola WHERE estado = 'DLQ' ORDER BY id DESC LIMIT 50").all();
    return { body: { exchange: 'seguimiento.eventos', colas, dlq, suscripciones: SUSCRIPCIONES } };
  });

  app.ruta('POST', '/bus/dlq/reintentar', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const r = db.prepare("UPDATE cola SET estado = 'PENDIENTE', intentos = 0, proximoIntento = ? WHERE estado = 'DLQ'").run(Date.now());
    app.log.warn('Mensajes de la DLQ reenviados manualmente (recuperación manual)', { correlationId: ctx.correlationId, cantidad: r.changes, usuario: ctx.user.sub });
    return { body: { reencolados: r.changes } };
  });

  // Despachador: entrega a cada consumidor por HTTP POST /eventos
  let ocupado = false;
  const timer = setInterval(async () => {
    if (ocupado || app.fallas.caido) return;
    ocupado = true;
    try {
      // Orden FIFO por consumidor: solo se entrega el mensaje pendiente MÁS ANTIGUO de cada cola,
      // así un evento posterior nunca adelanta a uno anterior (p. ej., intervencion.registrada antes que caso.asignado).
      const due = db.prepare(`SELECT c.* FROM cola c WHERE c.estado = 'PENDIENTE' AND c.proximoIntento <= ?
        AND c.id = (SELECT MIN(id) FROM cola x WHERE x.consumidor = c.consumidor AND x.estado = 'PENDIENTE')`).all(Date.now());
      await Promise.all(due.map(async (m) => {
        try {
          const r = await fetch(`${registro.url(m.consumidor)}/eventos`, {
            method: 'POST',
            headers: { 'content-type': 'application/json', 'x-correlation-id': m.correlationId },
            body: m.sobre,
            signal: AbortSignal.timeout(tiempos.busTimeoutMs()),
          });
          if (!r.ok) throw new Error(`HTTP ${r.status}`);
          db.prepare("UPDATE cola SET estado = 'ENTREGADO', intentos = intentos + 1, entregadoEn = ? WHERE id = ?").run(new Date().toISOString(), m.id);
        } catch (e) {
          const intentos = m.intentos + 1;
          const motivo = e.name === 'TimeoutError' ? 'timeout' : String(e.message);
          if (intentos > tiempos.busReintentosMin.length) {
            db.prepare("UPDATE cola SET estado = 'DLQ', intentos = ?, ultimoError = ? WHERE id = ?").run(intentos, motivo, m.id);
            app.log.error('Mensaje enviado a la cola de fallidos (DLQ)', { correlationId: m.correlationId, evento: m.tipo, eventoId: m.eventoId, consumidor: m.consumidor, intentos, motivo });
          } else {
            const espera = tiempos.busReintentosMin[intentos - 1] * tiempos.busMinutoMs();
            db.prepare('UPDATE cola SET intentos = ?, proximoIntento = ?, ultimoError = ? WHERE id = ?').run(intentos, Date.now() + espera, motivo, m.id);
            app.log.warn('Entrega fallida; se reintentará', { correlationId: m.correlationId, evento: m.tipo, consumidor: m.consumidor, intento: intentos, esperaMs: espera, motivo });
          }
        }
      }));
    } finally { ocupado = false; }
  }, 50);
  timer.unref();

  await app.escuchar(puerto);
  app.detenerExtra = () => clearInterval(timer);
  return app;
}

module.exports = { iniciar, SUSCRIPCIONES };
