'use strict';
// OBS — Colector de logs y métricas (SIMULA Grafana Loki + Prometheus de la banda transversal del APF3).
// Recibe los registros estructurados de todos los componentes y permite:
//  - reconstruir una operación filtrando por Correlation ID (sección 12.6)
//  - calcular indicadores técnicos: volumen, tasa de errores 5xx y p95 de tiempo de respuesta (Tabla 26)

const { crearApp, requerirRol } = require('../../shared/app');
const { crearLogger } = require('../../shared/log');

const MAX = 50_000;

async function iniciar(puerto) {
  const log = crearLogger('obs', { enviarAObs: false });
  const app = crearApp('obs', { log, silenciar: ['/logs'] });
  const logs = [];
  const inicio = Date.now();

  app.ruta('POST', '/logs', (ctx) => {
    const lote = Array.isArray(ctx.body) ? ctx.body : [];
    logs.push(...lote);
    if (logs.length > MAX) logs.splice(0, logs.length - MAX);
    return { status: 202, body: { recibidos: lote.length } };
  }, { auth: false });

  app.ruta('GET', '/obs/logs', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const { correlationId, servicio, nivel } = ctx.query;
    const lim = Math.min(Number(ctx.query.limit || 300), 2000);
    let r = logs;
    if (correlationId) r = r.filter((l) => l.correlationId && l.correlationId.startsWith(correlationId));
    if (servicio) r = r.filter((l) => l.servicio === servicio);
    if (nivel) r = r.filter((l) => l.nivel === nivel);
    // ultimosMs: solo los registros recientes (el centro de control pide el último minuto y no todo el búfer)
    if (Number(ctx.query.ultimosMs) > 0) { const desde = new Date(Date.now() - Number(ctx.query.ultimosMs)).toISOString(); r = r.filter((l) => l.ts >= desde); }
    r = [...r].sort((a, b) => a.ts.localeCompare(b.ts));
    return { body: correlationId ? r.slice(0, lim) : r.slice(-lim) };
  });

  app.ruta('GET', '/obs/metricas', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const porServicio = {};
    for (const l of logs) {
      if (l.mensaje !== 'Solicitud atendida') continue;
      const s = (porServicio[l.servicio] = porServicio[l.servicio] || { solicitudes: 0, errores5xx: 0, errores4xx: 0, duraciones: [] });
      s.solicitudes++;
      if (l.resultado >= 500) s.errores5xx++;
      else if (l.resultado >= 400) s.errores4xx++;
      s.duraciones.push(l.duracionMs || 0);
    }
    const out = {};
    for (const [k, s] of Object.entries(porServicio)) {
      const d = s.duraciones.sort((a, b) => a - b);
      out[k] = {
        solicitudes: s.solicitudes, errores5xx: s.errores5xx, errores4xx: s.errores4xx,
        tasaError5xxPct: Math.round((s.errores5xx / s.solicitudes) * 1000) / 10,
        p95Ms: d[Math.min(d.length - 1, Math.floor(d.length * 0.95))] || 0,
        alerta: s.errores5xx / s.solicitudes > 0.02 ? 'Tasa de errores > 2 % (umbral Tabla 26)' : null,
      };
    }
    const reintentos = logs.filter((l) => /reintentar/.test(l.mensaje || '')).length;
    return { body: { desde: new Date(inicio).toISOString(), totalRegistros: logs.length, reintentosRegistrados: reintentos, servicios: out } };
  });

  await app.escuchar(puerto);
  return app;
}

module.exports = { iniciar };
