'use strict';
// SRV-07 Reportes (Aplicación): proyección de lectura alimentada por eventos (consistencia eventual).
// Límite: consolida información, pero NUNCA escribe en los datos de otros servicios.

const { crearApp, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { registrarConsumidor } = require('../../shared/consumidor');

async function iniciar(puerto) {
  const app = crearApp('srv07-reportes');
  const db = abrir('srv07');
  db.exec(`
    CREATE TABLE alertas (alertaId TEXT PRIMARY KEY, codigo TEXT, nivel TEXT, ocurridoEn TEXT, correlationId TEXT);
    CREATE TABLE casos (casoId TEXT PRIMARY KEY, codigo TEXT, seccion TEXT, nivel TEXT, responsableId TEXT, estado TEXT,
      asignadoEn TEXT, primeraAtencionEn TEXT, plazoVencido INTEGER DEFAULT 0, plazo TEXT, correlationId TEXT);
    CREATE TABLE lotes (loteId TEXT PRIMARY KEY, seccion TEXT, periodo TEXT, cargadoPor TEXT, total INTEGER, correlationId TEXT, ocurridoEn TEXT);
    CREATE TABLE contadores (tipo TEXT PRIMARY KEY, n INTEGER);
  `);
  const contar = db.prepare('INSERT INTO contadores VALUES (?,1) ON CONFLICT(tipo) DO UPDATE SET n = n + 1');
  // Los eventos de un caso vienen de publicadores distintos (SRV-04 y SRV-05, cada uno con su outbox), así que
  // intervencion.registrada puede llegar ANTES que caso.asignado. Si el caso aún no existe en la proyección se crea
  // una fila mínima y caso.asignado la completa después sin pisar el estado ya conocido (hallazgo de la auditoría del 02/12).
  const asegurarCaso = db.prepare('INSERT OR IGNORE INTO casos (casoId, estado) VALUES (?, ?)');

  registrarConsumidor(app, db, {
    '*': (ev) => {
      contar.run(ev.tipo);
      const d = ev.datos;
      switch (ev.tipo) {
        case 'lote.procesado':
          db.prepare('INSERT OR IGNORE INTO lotes VALUES (?,?,?,?,?,?,?)').run(d.loteId, d.seccion, d.periodo, d.cargadoPor || null, (d.codigos || []).length, ev.correlationId, ev.ocurridoEn); break;
        case 'alerta.generada':
          db.prepare('INSERT OR IGNORE INTO alertas VALUES (?,?,?,?,?)').run(d.alertaId, d.codigoEstudiante, d.nivel, ev.ocurridoEn, ev.correlationId); break;
        case 'caso.asignado':
          db.prepare(`INSERT INTO casos (casoId,codigo,seccion,nivel,responsableId,estado,asignadoEn,plazo,correlationId) VALUES (?,?,?,?,?,'ASIGNADO',?,?,?)
            ON CONFLICT(casoId) DO UPDATE SET codigo = excluded.codigo, seccion = excluded.seccion, nivel = excluded.nivel, responsableId = excluded.responsableId,
              asignadoEn = excluded.asignadoEn, plazo = excluded.plazo, correlationId = excluded.correlationId`)
            .run(d.casoId, d.codigoEstudiante, d.seccion || null, d.nivel, d.responsableId, ev.ocurridoEn, d.plazo || null, ev.correlationId); break;
        case 'intervencion.registrada':
          asegurarCaso.run(d.casoId, 'ASIGNADO');
          db.prepare("UPDATE casos SET primeraAtencionEn = COALESCE(primeraAtencionEn, ?), estado = CASE WHEN estado = 'ASIGNADO' THEN 'EN_ATENCION' ELSE estado END WHERE casoId = ?")
            .run(ev.ocurridoEn, d.casoId); break;
        case 'recordatorio.plazo':
          asegurarCaso.run(d.casoId, 'ASIGNADO');
          db.prepare('UPDATE casos SET plazoVencido = 1 WHERE casoId = ? AND primeraAtencionEn IS NULL').run(d.casoId); break;
        case 'caso.escalado':
          asegurarCaso.run(d.casoId, 'ESCALADO');
          db.prepare("UPDATE casos SET estado = 'ESCALADO' WHERE casoId = ?").run(d.casoId); break;
        case 'caso.cerrado':
          asegurarCaso.run(d.casoId, 'CERRADO');
          db.prepare("UPDATE casos SET estado = 'CERRADO' WHERE casoId = ?").run(d.casoId); break;
        default: break;
      }
    },
  });

  // Indicadores del proceso (Tabla 5 del APF3)
  app.ruta('GET', '/reportes/indicadores', (ctx) => {
    requerirRol(ctx, 'DIRECTIVO', 'TUTOR');
    const filtro = ctx.user.rol === 'TUTOR' ? ' WHERE responsableId = ?' : '';
    const p = ctx.user.rol === 'TUTOR' ? [ctx.user.tutorId] : [];
    const casos = db.prepare('SELECT * FROM casos' + filtro).all(...p);
    const atendidos = casos.filter((c) => c.primeraAtencionEn);
    const enPlazo = atendidos.filter((c) => !c.plazoVencido).length;
    const minutos = atendidos.map((c) => (Date.parse(c.primeraAtencionEn) - Date.parse(c.asignadoEn)) / 60000);
    const porEstado = {};
    casos.forEach((c) => { porEstado[c.estado] = (porEstado[c.estado] || 0) + 1; });
    const alertas = ctx.user.rol === 'TUTOR' ? null : db.prepare('SELECT nivel, COUNT(*) AS n FROM alertas GROUP BY nivel').all();
    return {
      body: {
        generadoEn: new Date().toISOString(),
        nota: 'Proyección alimentada por eventos: puede tener segundos de retraso (consistencia eventual)',
        alertasPorNivel: alertas && Object.fromEntries(alertas.map((a) => [a.nivel, a.n])),
        totalCasos: casos.length,
        casosPorEstado: porEstado,
        // Atendidos a tiempo sobre todos los casos cuya primera atención ya se resolvió (atendidos) o venció sin atención
        pctAtendidosEnPlazo: (() => { const base = atendidos.length + casos.filter((c) => c.plazoVencido && !c.primeraAtencionEn).length; return base ? Math.round((enPlazo / base) * 100) : null; })(),
        tiempoPromedioPrimeraAtencionMin: minutos.length ? Math.round((minutos.reduce((a, b) => a + b, 0) / minutos.length) * 10) / 10 : null,
        casosEscalados: porEstado.ESCALADO || 0,
        casosPorSeccion: Object.fromEntries([...new Set(casos.map((c) => c.seccion || '—'))].map((s) => [s, casos.filter((c) => (c.seccion || '—') === s).length])),
        vencidosSinAtender: casos.filter((c) => c.plazoVencido && !c.primeraAtencionEn && c.estado === 'ASIGNADO').map((c) => ({ casoId: c.casoId, codigo: c.codigo, seccion: c.seccion, plazo: c.plazo })),
        eventosProcesados: ctx.user.rol === 'TUTOR' ? undefined : Object.fromEntries(db.prepare('SELECT tipo, n FROM contadores').all().map((x) => [x.tipo, x.n])),
      },
    };
  });

  // Resultado de cada carga para el docente: alertas generadas por el lote (se relacionan por el prefijo del Correlation ID)
  app.ruta('GET', '/reportes/lotes', (ctx) => {
    requerirRol(ctx, 'DOCENTE', 'DIRECTIVO');
    const lotes = ctx.user.rol === 'DOCENTE'
      ? db.prepare('SELECT * FROM lotes WHERE cargadoPor = ? ORDER BY ocurridoEn DESC LIMIT 30').all(ctx.user.sub)
      : db.prepare('SELECT * FROM lotes ORDER BY ocurridoEn DESC LIMIT 30').all();
    return {
      body: lotes.map((l) => {
        const al = db.prepare('SELECT codigo, nivel FROM alertas WHERE correlationId LIKE ?').all(`${l.correlationId}.%`);
        const por = (n) => al.filter((a) => a.nivel === n).map((a) => a.codigo);
        return { ...l, alto: por('ALTO'), medio: por('MEDIO'), bajo: por('BAJO'), sinAlerta: Math.max(0, l.total - al.length) };
      }),
    };
  });

  await app.escuchar(puerto);
  return app;
}

module.exports = { iniciar };
