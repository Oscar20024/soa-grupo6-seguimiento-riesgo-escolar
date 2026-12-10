'use strict';
// ORQ — Orquestador del proceso P-01 (ORQUESTADOR LIGERO; el diseño objetivo usa Flowable/BPMN 2.0).
// Ejecuta el camino principal del BPMN con estado PERSISTENTE por instancia:
//   lote.procesado → C-01 (SRV-01) → C-02 (SRV-02) → C-03 (SRV-03) → [¿nivel?] → C-04 (SRV-04)
//   → espera tarea humana (intervencion.registrada) o temporizador RN-08 → RN-10 → revisión RN-09.
// Coordinación híbrida: llamadas síncronas con contrato (orquestación) + eventos por el BUS (coreografía).

const { crearApp, HttpError, requerirRol } = require('../../shared/app');
const { abrir } = require('../../shared/db');
const { crearOutbox } = require('../../shared/outbox');
const { registrarConsumidor } = require('../../shared/consumidor');
const { llamar, FalloTransitorio, estadoCircuitos, reiniciarCircuitos } = require('../../shared/cliente');
const { crearProveedorToken } = require('../../shared/tokenServicio');
const tiempos = require('../../config/tiempos');
const reloj = require('./reloj');

const RANGO = { SIN_RIESGO: 0, BAJO: 1, MEDIO: 2, ALTO: 3 };
const ACTIVOS = ['INICIADA', 'EN_ESPERA_DATOS', 'PENDIENTE_ASIGNACION', 'ESPERANDO_ATENCION', 'PLAZO_VENCIDO', 'REVISION_PROGRAMADA'];

async function iniciar(puerto) {
  const app = crearApp('orq');
  const log = app.log;
  const db = abrir('orq');
  db.exec(`
    CREATE TABLE instancias (instanciaId TEXT PRIMARY KEY, correlationId TEXT, loteId TEXT, codigo TEXT, periodo TEXT,
      seccion TEXT, estado TEXT, paso TEXT, tutorId TEXT, nivel TEXT, alertaId TEXT, casoId TEXT, plazo TEXT,
      proximaAccionEn INTEGER, intervenciones INTEGER DEFAULT 0, revisiones INTEGER DEFAULT 0,
      revisionesSinRiesgo INTEGER DEFAULT 0, revisionesSinMejora INTEGER DEFAULT 0, motivoEspera TEXT, detalleRiesgo TEXT,
      creadoEn TEXT, actualizadoEn TEXT, UNIQUE (loteId, codigo));
    CREATE TABLE historial (id INTEGER PRIMARY KEY AUTOINCREMENT, instanciaId TEXT, ts TEXT, tsSimulado TEXT, paso TEXT, resultado TEXT, detalle TEXT);
  `);
  const outbox = crearOutbox(db, { publicador: 'orq', log });
  const token = crearProveedorToken('orq');
  let secuencia = 0;
  const enCurso = new Set();
  let detenido = false; // se activa al reiniciar los datos: las instancias en curso no deben tocar los servicios nuevos

  const leer = (id) => db.prepare('SELECT * FROM instancias WHERE instanciaId = ?').get(id);

  // Persiste el avance de la instancia al terminar cada paso (sección 10.7: recuperación ante caída del ORQ)
  function guardar(inst, cambios, paso, resultado, detalle) {
    Object.assign(inst, cambios, { actualizadoEn: new Date().toISOString() });
    const cols = Object.keys(cambios).concat('actualizadoEn');
    db.tx(() => {
      db.prepare(`UPDATE instancias SET ${cols.map((c) => `${c} = ?`).join(', ')} WHERE instanciaId = ?`)
        .run(...cols.map((c) => inst[c] ?? null), inst.instanciaId);
      if (paso) {
        db.prepare('INSERT INTO historial (instanciaId,ts,tsSimulado,paso,resultado,detalle) VALUES (?,?,?,?,?,?)')
          .run(inst.instanciaId, new Date().toISOString(), new Date(reloj.ahora()).toISOString(), paso, resultado || null, detalle ? JSON.stringify(detalle) : null);
      }
    });
    if (paso) log.info(`P-01 ${paso}: ${resultado}`, { correlationId: inst.correlationId, instanciaId: inst.instanciaId, objeto: inst.codigo, estado: inst.estado, casoId: inst.casoId || undefined });
  }

  async function c(servicio, contrato, metodo, ruta, inst, extra = {}) {
    let t;
    try { t = await token(inst.correlationId); } catch (e) {
      throw new FalloTransitorio('srv08', `no se obtuvo token de servicio (${e.message})`, 1); // SRV-08 no disponible = transitorio
    }
    return llamar({ origen: 'orq', servicio, contrato, metodo, ruta, correlationId: inst.correlationId, token: t, log, cancelado: () => detenido, ...extra });
  }

  // Consulta el estado real del caso en SRV-04 y finaliza la instancia si una persona ya lo escaló o cerró
  async function sincronizarConCaso(inst) {
    try {
      const r = await c('srv04', 'interno', 'GET', `/casos/${inst.casoId}`, inst);
      if (r.status === 200 && ['ESCALADO', 'CERRADO'].includes(r.body.estado)) {
        guardar(inst, { estado: r.body.estado === 'CERRADO' ? 'FINALIZADA_CERRADO' : 'FINALIZADA_ESCALADO', proximaAccionEn: null },
          'Sincronizar con SRV-04', `El caso ya está ${r.body.estado}; la instancia termina`);
        return true;
      }
    } catch { /* se reintentará en la próxima acción programada */ }
    return false;
  }

  function esperarDatos(inst, motivo) {
    guardar(inst, { estado: 'EN_ESPERA_DATOS', motivoEspera: motivo, proximaAccionEn: reloj.ahora() + tiempos.reintentoEsperaMs() },
      'En espera de datos (E-01 / RN-02)', 'EN_ESPERA_DATOS', { motivo, reintentoEnMs: tiempos.reintentoEsperaMs() });
  }

  // ---------- Pasos 4-6 del BPMN: obtener datos, evaluar riesgo ----------
  async function obtenerYEvaluar(inst) {
    // C-01 Obtener datos del estudiante (RN-01)
    let r;
    try { r = await c('srv01', 'C-01', 'GET', `/estudiantes/${encodeURIComponent(inst.codigo)}`, inst); } catch (e) {
      if (e instanceof FalloTransitorio) return esperarDatos(inst, `SRV-01 no disponible: ${e.motivo}`), null;
      throw e;
    }
    if (r.status === 404) return guardar(inst, { estado: 'FINALIZADA_NO_APLICA', proximaAccionEn: null }, 'Obtener datos del estudiante', 'Estudiante inexistente'), null;
    if (r.status !== 200) throw new Error(`C-01 respondió ${r.status}`);
    const est = r.body;
    if (est.estado !== 'VIGENTE' || !est.tutorId) {
      guardar(inst, { estado: 'FINALIZADA_NO_APLICA', proximaAccionEn: null }, 'Obtener datos del estudiante (RN-01)',
        'No se evalúa: sin matrícula vigente o sin tutor', { estadoMatricula: est.estado, tutorId: est.tutorId });
      return null;
    }
    guardar(inst, { tutorId: est.tutorId, seccion: est.seccion, paso: 'C-01' }, 'Obtener datos del estudiante (C-01)', 'OK', { tutorId: est.tutorId, seccion: est.seccion });

    // C-02 Obtener indicadores académicos (RN-02)
    try { r = await c('srv02', 'C-02', 'GET', `/academico/indicadores?estudiante=${encodeURIComponent(inst.codigo)}&periodo=${encodeURIComponent(inst.periodo)}`, inst); } catch (e) {
      if (e instanceof FalloTransitorio) return esperarDatos(inst, `SRV-02 no disponible: ${e.motivo}`), null;
      throw e;
    }
    if (r.status === 404) return esperarDatos(inst, 'Indicadores incompletos (RN-02)'), null;
    if (r.status !== 200) throw new Error(`C-02 respondió ${r.status}`);
    const ind = r.body;
    const antiguedadDias = (reloj.ahora() - Date.parse(`${ind.fechaCorte}T23:59:59-05:00`)) / reloj.DIA;
    if (antiguedadDias > 7) {
      return esperarDatos(inst, `Fecha de corte ${ind.fechaCorte} con más de 7 días (RN-02); se requiere un lote actualizado`), null;
    }
    guardar(inst, { paso: 'C-02' }, 'Obtener indicadores (C-02)', 'OK', { pctInasistencias: ind.pctInasistencias, tardanzas: ind.tardanzas, areasC: ind.areasC, fechaCorte: ind.fechaCorte });

    // C-03 Evaluar riesgo (RN-03 a RN-06)
    try {
      r = await c('srv03', 'C-03', 'POST', '/riesgo/evaluaciones', inst, {
        body: { codigo: inst.codigo, periodo: inst.periodo, indicadores: { pctInasistencias: ind.pctInasistencias, tardanzas: ind.tardanzas, areasC: ind.areasC, fechaCorte: ind.fechaCorte } },
      });
    } catch (e) {
      if (e instanceof FalloTransitorio) return esperarDatos(inst, `SRV-03 no disponible: ${e.motivo}`), null;
      throw e;
    }
    if (![200, 201].includes(r.status)) throw new Error(`C-03 respondió ${r.status}`);
    // Motivo del riesgo (indicadores y reglas activadas) para que el tutor sepa POR QUÉ se abrió el caso
    r.body.detalle = { periodo: inst.periodo, fechaCorte: ind.fechaCorte, diasClase: ind.diasClase, inasistencias: ind.inasistencias,
      pctInasistencias: ind.pctInasistencias, tardanzas: ind.tardanzas, areasC: ind.areasC, reglas: r.body.reglasActivadas, motivos: (r.body.indicadores || []).map((x) => x.detalle) };
    return r.body;
  }

  // ---------- Paso 7: registrar caso y asignar tutor (C-04) con compensación E-03 ----------
  async function registrarCaso(inst) {
    const plazo = reloj.sumarDiasHabiles(reloj.ahora(), inst.nivel === 'ALTO' ? 3 : 5); // RN-08
    let r;
    try {
      r = await c('srv04', 'C-04', 'POST', '/casos', inst, {
        idempotencyKey: inst.alertaId, // misma clave en cada reintento → nunca dos casos (E-06)
        body: { alertaId: inst.alertaId, codigoEstudiante: inst.codigo, nivel: inst.nivel, responsableId: inst.tutorId, plazo, seccion: inst.seccion,
          detalleRiesgo: inst.detalleRiesgo ? JSON.parse(inst.detalleRiesgo) : null },
      });
    } catch (e) {
      if (!(e instanceof FalloTransitorio)) throw e;
      // Compensación (Tabla 22): ninguna alerta media o alta queda sin caso
      const primera = inst.estado !== 'PENDIENTE_ASIGNACION';
      db.tx(() => {
        if (primera) outbox.agregar('asignacion.pendiente', { alertaId: inst.alertaId, codigoEstudiante: inst.codigo, nivel: inst.nivel, motivo: e.motivo }, inst.correlationId);
      });
      guardar(inst, { estado: 'PENDIENTE_ASIGNACION', motivoEspera: `SRV-04: ${e.motivo}`, proximaAccionEn: reloj.ahora() + tiempos.reintentoEsperaMs() },
        'Compensación E-03', 'PENDIENTE_ASIGNACION: se avisa a dirección y se reintentará', { motivo: e.motivo });
      return;
    }
    if (r.status === 409 && r.body && r.body.casoExistente) {
      return guardar(inst, { estado: 'FINALIZADA_CASO_EXISTENTE', casoId: r.body.casoExistente, proximaAccionEn: null },
        'Registrar caso (RN-07)', `Ya existe el caso abierto ${r.body.casoExistente}`);
    }
    if (![200, 201].includes(r.status)) throw new Error(`C-04 respondió ${r.status}: ${r.body && r.body.detail}`);
    guardar(inst, { estado: 'ESPERANDO_ATENCION', paso: 'C-04', casoId: r.body.casoId, plazo: r.body.plazo, motivoEspera: null, proximaAccionEn: Date.parse(r.body.plazo) },
      'Registrar caso y asignar tutor (C-04)', `Caso ${r.body.casoId} ASIGNADO`, { responsableId: inst.tutorId, plazo: r.body.plazo, reintentoIdempotente: r.headers.get('idempotent-replayed') === 'true' });
  }

  // ---------- Ejecución de una instancia según su estado ----------
  async function procesar(id) {
    if (detenido || enCurso.has(id)) return;
    enCurso.add(id);
    const inst = leer(id);
    try {
      if (['INICIADA', 'EN_ESPERA_DATOS'].includes(inst.estado)) {
        const ev = await obtenerYEvaluar(inst);
        if (!ev) return;
        if (RANGO[ev.nivel] <= RANGO.BAJO) {
          return guardar(inst, { estado: 'FINALIZADA_SIN_CASO', nivel: ev.nivel, alertaId: ev.alertaId, proximaAccionEn: null, motivoEspera: null },
            'Evaluar riesgo (C-03)', ev.nivel === 'BAJO' ? 'Riesgo BAJO: alerta informativa, sin caso' : 'Sin riesgo: evaluación registrada', { reglas: ev.reglasActivadas });
        }
        guardar(inst, { nivel: ev.nivel, alertaId: ev.alertaId, paso: 'C-03', detalleRiesgo: JSON.stringify(ev.detalle) }, 'Evaluar riesgo (C-03)', `Riesgo ${ev.nivel}`, { reglas: ev.reglasActivadas, alertaId: ev.alertaId });
        await registrarCaso(inst);
      } else if (inst.estado === 'PENDIENTE_ASIGNACION') {
        await registrarCaso(inst);
      } else if (inst.estado === 'ESPERANDO_ATENCION') {
        // Temporizador RN-08 vencido → recordatorio y aviso (RN-10)
        db.tx(() => outbox.agregar('recordatorio.plazo', { casoId: inst.casoId, responsableId: inst.tutorId, plazo: inst.plazo, codigoEstudiante: inst.codigo }, inst.correlationId));
        guardar(inst, { estado: 'PLAZO_VENCIDO', proximaAccionEn: reloj.ahora() + reloj.DIA }, 'Plazo RN-08 vencido', 'Recordatorio al tutor y aviso a dirección (RN-10)');
      } else if (inst.estado === 'PLAZO_VENCIDO') {
        // 24 h más sin atención → escalamiento automático (RN-10)
        let r;
        try {
          r = await c('srv04', 'interno', 'PATCH', `/casos/${inst.casoId}/estado`, inst, { body: { estado: 'ESCALADO', motivo: 'RN-10' } });
        } catch (e) {
          if (e instanceof FalloTransitorio) return guardar(inst, { proximaAccionEn: reloj.ahora() + tiempos.reintentoEsperaMs() }, 'Escalar caso (RN-10)', `Pendiente: ${e.motivo}`);
          throw e;
        }
        if (r.status === 409) {
          if (await sincronizarConCaso(inst)) return;
          return guardar(inst, { proximaAccionEn: null }, 'Escalar caso (RN-10)', 'Rechazado con 409: el caso ya fue atendido; se espera el evento de intervención');
        }
        if (r.status !== 200) return guardar(inst, { proximaAccionEn: reloj.ahora() + tiempos.reintentoEsperaMs() }, 'Escalar caso (RN-10)', `SRV-04 respondió ${r.status}; se reintentará`);
        guardar(inst, { estado: 'FINALIZADA_ESCALADO', proximaAccionEn: null }, 'Escalar caso (RN-10)', 'Caso ESCALADO automáticamente');
      } else if (inst.estado === 'REVISION_PROGRAMADA') {
        await revisar(inst);
      }
    } catch (e) {
      if (detenido) return; // reinicio de datos en curso: la base de esta instancia ya no existe
      log.error('Error no esperado en la instancia; queda en su último paso confirmado', { correlationId: inst.correlationId, instanciaId: id, error: String(e.message) });
      // Una instancia INICIADA pasa a EN_ESPERA_DATOS para que el temporizador la retome (no queda bloqueada)
      const actual = leer(id);
      guardar(actual, { estado: actual.estado === 'INICIADA' ? 'EN_ESPERA_DATOS' : actual.estado, motivoEspera: `Error: ${e.message}`, proximaAccionEn: reloj.ahora() + tiempos.reintentoEsperaMs() }, 'Error no esperado', `${e.message}; se reintentará`);
    } finally {
      enCurso.delete(id);
    }
  }

  // ---------- Pasos 11-15: revisión quincenal (RN-09) ----------
  async function revisar(inst) {
    const ev = await obtenerYEvaluar({ ...inst, estado: inst.estado });
    // obtenerYEvaluar pudo cambiar el estado a EN_ESPERA_DATOS si faltan datos actualizados: se mantiene en seguimiento
    const actual = leer(inst.instanciaId);
    if (!ev) {
      if (actual.estado === 'EN_ESPERA_DATOS') guardar(actual, { estado: 'REVISION_PROGRAMADA' }, 'Re-evaluar riesgo (RN-09)', 'Revisión pospuesta hasta contar con datos actualizados', { motivo: actual.motivoEspera });
      return;
    }
    if (actual.revisiones === 0) {
      // Primera revisión ejecutada: el caso pasa a EN_SEGUIMIENTO (Tabla 9)
      const r = await c('srv04', 'interno', 'PATCH', `/casos/${inst.casoId}/estado`, inst, { body: { estado: 'EN_SEGUIMIENTO', motivo: 'Primera revisión (RN-09)' } });
      if (r.status !== 200) {
        if (r.status === 409 && (await sincronizarConCaso(actual))) return;
        return guardar(actual, { proximaAccionEn: reloj.ahora() + tiempos.reintentoEsperaMs() }, 'Re-evaluar riesgo (RN-09)', `SRV-04 respondió ${r.status}; se reintentará`);
      }
    }
    const sinRiesgo = RANGO[ev.nivel] <= RANGO.BAJO;
    const sinMejora = !sinRiesgo && RANGO[ev.nivel] >= RANGO[actual.nivel];
    const cambios = {
      revisiones: actual.revisiones + 1,
      revisionesSinRiesgo: sinRiesgo ? actual.revisionesSinRiesgo + 1 : 0,
      revisionesSinMejora: sinMejora ? actual.revisionesSinMejora + 1 : 0,
      nivel: ev.nivel,
      motivoEspera: null,
    };
    guardar(actual, cambios, 'Re-evaluar riesgo (RN-09)', `Revisión ${cambios.revisiones}: riesgo ${ev.nivel}`, { sinRiesgoConsecutivas: cambios.revisionesSinRiesgo, sinMejoraConsecutivas: cambios.revisionesSinMejora });

    const cambiar = async (estado, motivo) => {
      const r = await c('srv04', 'interno', 'PATCH', `/casos/${inst.casoId}/estado`, actual, { body: { estado, motivo } });
      if (r.status !== 200) {
        if (r.status === 409 && (await sincronizarConCaso(actual))) return false;
        guardar(actual, { proximaAccionEn: reloj.ahora() + tiempos.reintentoEsperaMs() }, `Cambiar caso a ${estado}`, `Rechazado por SRV-04 (HTTP ${r.status}); se reintentará`);
      }
      return r.status === 200;
    };
    if (cambios.revisionesSinRiesgo >= 2 && actual.intervenciones >= 1) {
      if (!(await cambiar('CERRADO', 'RN-09: mejora sostenida'))) return;
      return guardar(actual, { estado: 'FINALIZADA_CERRADO', proximaAccionEn: null }, '¿Hay mejora? → Cerrar caso', 'Caso CERRADO por mejora sostenida (RN-09)');
    }
    if (cambios.revisionesSinMejora >= 2) {
      if (!(await cambiar('ESCALADO', 'RN-09: sin mejora en 2 revisiones'))) return;
      return guardar(actual, { estado: 'FINALIZADA_ESCALADO', proximaAccionEn: null }, '¿Hay mejora? → Escalar', 'Caso ESCALADO: dos revisiones sin disminución del riesgo (RN-09)');
    }
    guardar(actual, { proximaAccionEn: reloj.ahora() + 15 * reloj.DIA }, '¿Hay mejora? → En progreso', 'Nueva revisión en 15 días');
  }

  function finalizarPorEvento(ev, estado) {
    const inst = db.prepare(`SELECT * FROM instancias WHERE casoId = ? AND estado IN (${ACTIVOS.map(() => '?').join(',')})`).get(ev.datos.casoId, ...ACTIVOS);
    if (inst) guardar(inst, { estado, proximaAccionEn: null }, `Evento ${ev.tipo}`, `Instancia finalizada (${ev.datos.motivo || 'acción del usuario'})`);
  }

  // ---------- Eventos que inician o reactivan el proceso ----------
  registrarConsumidor(app, db, {
    'lote.procesado': (ev) => {
      const nuevas = [];
      for (const codigo of ev.datos.codigos) {
        const activa = db.prepare(`SELECT * FROM instancias WHERE codigo = ? AND estado IN (${ACTIVOS.map(() => '?').join(',')})`).get(codigo, ...ACTIVOS);
        if (activa) {
          // Ya hay una instancia en curso: usará los datos nuevos en su siguiente paso
          if (activa.estado === 'EN_ESPERA_DATOS') db.prepare('UPDATE instancias SET proximaAccionEn = ? WHERE instanciaId = ?').run(0, activa.instanciaId);
          log.info('Estudiante con instancia P-01 activa: no se crea otra', { correlationId: ev.correlationId, objeto: codigo, instanciaId: activa.instanciaId, estado: activa.estado });
          continue;
        }
        const instanciaId = `P01-${String(++secuencia).padStart(4, '0')}`;
        const corr = `${ev.correlationId}.${codigo}`; // hereda el Correlation ID del lote
        const ahora = new Date().toISOString();
        const r = db.prepare("INSERT OR IGNORE INTO instancias (instanciaId,correlationId,loteId,codigo,periodo,seccion,estado,paso,creadoEn,actualizadoEn) VALUES (?,?,?,?,?,?,'INICIADA','Iniciar evaluación',?,?)")
          .run(instanciaId, corr, ev.datos.loteId, codigo, ev.datos.periodo, ev.datos.seccion, ahora, ahora);
        if (r.changes) {
          db.prepare('INSERT INTO historial (instanciaId,ts,tsSimulado,paso,resultado) VALUES (?,?,?,?,?)').run(instanciaId, ahora, new Date(reloj.ahora()).toISOString(), 'Iniciar evaluación', `Instancia creada desde ${ev.datos.loteId}`);
          log.info('Instancia P-01 creada', { correlationId: corr, instanciaId, objeto: codigo, loteId: ev.datos.loteId });
          nuevas.push(instanciaId);
        }
      }
      // Se confirma el evento al BUS y la ejecución sigue en segundo plano (una instancia tras otra)
      (async () => { for (const id of nuevas) await procesar(id); })();
    },
    'intervencion.registrada': async (ev) => {
      const inst = db.prepare(`SELECT * FROM instancias WHERE casoId = ? AND estado IN (${ACTIVOS.map(() => '?').join(',')})`).get(ev.datos.casoId, ...ACTIVOS);
      if (!inst) {
        // ¿El caso existe pero la instancia aún no lo conoce? (p. ej., E-06 seguido de SRV-04 caído → PENDIENTE_ASIGNACION)
        const ESPERAN_CASO = ACTIVOS.filter((e) => e !== 'EN_ESPERA_DATOS'); // una instancia esperando notas de otro envío no tiene que ver con este caso
        const pendiente = db.prepare(`SELECT * FROM instancias WHERE codigo = ? AND casoId IS NULL AND estado IN (${ESPERAN_CASO.map(() => '?').join(',')})`).get(ev.datos.codigoEstudiante, ...ESPERAN_CASO);
        if (pendiente) throw new HttpError(503, 'Instancia aún sin caso', 'La instancia todavía no confirma el caso; el BUS reintentará la entrega');
        return log.warn('Intervención sin instancia activa asociada', { correlationId: ev.correlationId, casoId: ev.datos.casoId });
      }
      if (['ESPERANDO_ATENCION', 'PLAZO_VENCIDO'].includes(inst.estado) || (inst.estado !== 'REVISION_PROGRAMADA' && inst.proximaAccionEn === null)) {
        // Sin reintentos locales: si SRV-04 falla, se responde error y el BUS reintenta la entrega del evento
        const r = await c('srv04', 'interno', 'PATCH', `/casos/${inst.casoId}/estado`, inst, { reintentos: 0, body: { estado: 'EN_ATENCION', motivo: `Primera intervención ${ev.datos.intervencionId}` } });
        if (r.status !== 200 && r.status !== 409) throw new HttpError(502, 'No se pudo actualizar el caso', `SRV-04 respondió ${r.status}`);
        guardar(inst, { estado: 'REVISION_PROGRAMADA', intervenciones: inst.intervenciones + 1, proximaAccionEn: reloj.ahora() + 15 * reloj.DIA },
          'Realizar primera atención (evento)', `Caso EN_ATENCION; revisión programada en 15 días (RN-09)`, { intervencionId: ev.datos.intervencionId });
      } else {
        guardar(inst, { intervenciones: inst.intervenciones + 1 }, 'Intervención registrada', `Intervención ${ev.datos.intervencionId} (total ${inst.intervenciones + 1})`);
      }
    },
    // Cambios de estado hechos por personas (tutor deriva / directivo escala o cierra): la instancia termina
    'caso.escalado': (ev) => finalizarPorEvento(ev, 'FINALIZADA_ESCALADO'),
    'caso.cerrado': (ev) => finalizarPorEvento(ev, 'FINALIZADA_CERRADO'),
    'intervencion.anulada': (ev) => {
      const inst = db.prepare('SELECT * FROM instancias WHERE casoId = ?').get(ev.datos.casoId);
      if (inst) guardar(inst, { intervenciones: Math.max(0, inst.intervenciones - 1) }, 'Intervención anulada (compensación)', 'No cuenta para el cierre');
    },
  });

  // ---------- Temporizadores (eventos de temporizador del BPMN) ----------
  const tick = () => {
    const due = db.prepare(`SELECT instanciaId FROM instancias WHERE proximaAccionEn IS NOT NULL AND proximaAccionEn <= ?
      AND estado IN ('EN_ESPERA_DATOS','PENDIENTE_ASIGNACION','ESPERANDO_ATENCION','PLAZO_VENCIDO','REVISION_PROGRAMADA')`).all(reloj.ahora());
    for (const d of due) procesar(d.instanciaId);
  };
  const timer = setInterval(tick, 500);
  timer.unref();

  // ---------- Consultas ----------
  // Tabla 24: el administrador no accede a datos de estudiantes (nivel de riesgo, tutor)
  app.ruta('GET', '/orq/instancias', (ctx) => {
    requerirRol(ctx, 'DIRECTIVO');
    const filas = ctx.query.estado
      ? db.prepare('SELECT * FROM instancias WHERE estado = ? ORDER BY creadoEn DESC').all(ctx.query.estado)
      : db.prepare('SELECT * FROM instancias ORDER BY instanciaId DESC LIMIT 200').all();
    return { body: filas };
  });
  app.ruta('GET', '/orq/instancias/:id', (ctx) => {
    requerirRol(ctx, 'DIRECTIVO');
    const i = leer(ctx.params.id);
    if (!i) throw new HttpError(404, 'Instancia no encontrada');
    const h = db.prepare('SELECT ts, tsSimulado, paso, resultado, detalle FROM historial WHERE instanciaId = ? ORDER BY id').all(i.instanciaId);
    return { body: { ...i, historial: h.map((x) => ({ ...x, detalle: x.detalle ? JSON.parse(x.detalle) : null })) } };
  });
  app.ruta('GET', '/orq/reloj', () => ({ body: { ahoraSimulado: new Date(reloj.ahora()).toISOString(), fechaLima: reloj.fechaLima(reloj.ahora()), offsetDias: reloj.offsetDias() } }));
  app.ruta('POST', '/orq/reloj/avanzar', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    const dias = Number((ctx.body || {}).dias);
    if (!(dias > 0 && dias <= 60)) throw new HttpError(400, 'dias debe estar entre 0 y 60');
    reloj.avanzar(dias);
    log.warn('Reloj simulado adelantado (solo demostración)', { correlationId: ctx.correlationId, dias, ahoraSimulado: new Date(reloj.ahora()).toISOString(), usuario: ctx.user.sub });
    tick();
    return { body: { ahoraSimulado: new Date(reloj.ahora()).toISOString(), fechaLima: reloj.fechaLima(reloj.ahora()), offsetDias: reloj.offsetDias() } };
  });
  // Demostración: no esperar el temporizador ni el circuito abierto para ver la reanudación (E-01/E-03)
  app.ruta('POST', '/orq/reintentar', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    reiniciarCircuitos('orq');
    const r = db.prepare("UPDATE instancias SET proximaAccionEn = 0 WHERE estado IN ('EN_ESPERA_DATOS','PENDIENTE_ASIGNACION')").run();
    log.warn('Reintento forzado desde el panel de escenarios (solo demostración)', { correlationId: ctx.correlationId, instancias: r.changes, usuario: ctx.user.sub });
    tick();
    return { body: { instancias: r.changes } };
  });

  app.ruta('GET', '/orq/circuitos', (ctx) => {
    requerirRol(ctx, 'ADMIN');
    return { body: estadoCircuitos('orq') };
  });

  await app.escuchar(puerto);
  app.detenerExtra = () => { detenido = true; clearInterval(timer); outbox.detener(); reloj.reiniciar(); };
  return app;
}

module.exports = { iniciar };
