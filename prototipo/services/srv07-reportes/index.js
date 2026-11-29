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
    CREATE TABLE alertas (alertaId TEXT PRIMARY KEY, codigo TEXT, nivel TEXT, ocurridoEn TEXT);
    CREATE TABLE casos (casoId TEXT PRIMARY KEY, codigo TEXT, nivel TEXT, responsableId TEXT, estado TEXT,
      asignadoEn TEXT, primeraAtencionEn TEXT, plazoVencido INTEGER DEFAULT 0);
    CREATE TABLE contadores (tipo TEXT PRIMARY KEY, n INTEGER);
  `);
  const contar = db.prepare('INSERT INTO contadores VALUES (?,1) ON CONFLICT(tipo) DO UPDATE SET n = n + 1');

  registrarConsumidor(app, db, {
    '*': (ev) => {
      contar.run(ev.tipo);
      const d = ev.datos;
      switch (ev.tipo) {
        case 'alerta.generada':
          db.prepare('INSERT OR IGNORE INTO alertas VALUES (?,?,?,?)').run(d.alertaId, d.codigoEstudiante, d.nivel, ev.ocurridoEn); break;
        case 'caso.asignado':
          db.prepare("INSERT OR IGNORE INTO casos (casoId,codigo,nivel,responsableId,estado,asignadoEn) VALUES (?,?,?,?,'ASIGNADO',?)")
            .run(d.casoId, d.codigoEstudiante, d.nivel, d.responsableId, ev.ocurridoEn); break;
        case 'intervencion.registrada':
          db.prepare("UPDATE casos SET primeraAtencionEn = COALESCE(primeraAtencionEn, ?), estado = CASE WHEN estado = 'ASIGNADO' THEN 'EN_ATENCION' ELSE estado END WHERE casoId = ?")
            .run(ev.ocurridoEn, d.casoId); break;
        case 'recordatorio.plazo':
          db.prepare('UPDATE casos SET plazoVencido = 1 WHERE casoId = ? AND primeraAtencionEn IS NULL').run(d.casoId); break;
        case 'caso.escalado':
          db.prepare("UPDATE casos SET estado = 'ESCALADO' WHERE casoId = ?").run(d.casoId); break;
        case 'caso.cerrado':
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
        pctAtendidosEnPlazo: atendidos.length ? Math.round((enPlazo / atendidos.length) * 100) : null,
        tiempoPromedioPrimeraAtencionMin: minutos.length ? Math.round((minutos.reduce((a, b) => a + b, 0) / minutos.length) * 10) / 10 : null,
        casosEscalados: porEstado.ESCALADO || 0,
        eventosProcesados: ctx.user.rol === 'TUTOR' ? undefined : Object.fromEntries(db.prepare('SELECT tipo, n FROM contadores').all().map((x) => [x.tipo, x.n])),
      },
    };
  });

  await app.escuchar(puerto);
  return app;
}

module.exports = { iniciar };
