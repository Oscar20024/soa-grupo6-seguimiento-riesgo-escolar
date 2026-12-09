'use strict';
// Pruebas de extremo a extremo: cubren las 4 pruebas mínimas de la pauta (sección 6)
// y los escenarios de error E-01, E-02, E-03, E-04, E-05, E-06, E-07 del APF3.
// Se ejecutan con los tiempos acelerados (ESCALA_TIEMPO) para que la suite dure segundos.

process.env.ESCALA_TIEMPO = '0.05';
process.env.INTERNAL_PORT_BASE = '5100';
process.env.LOG_STDOUT = '0';
process.env.SEMILLA = '0'; // las pruebas parten de cero
process.env.RATE_LIMIT_POR_MIN = '100000'; // las pruebas consultan el estado cada 100 ms
process.env.DATA_DIR = require('node:path').join(require('node:os').tmpdir(), `soa-g6-test-${process.pid}`);

const test = require('node:test');
const assert = require('node:assert/strict');
const { iniciarSistema } = require('../start');

const PUERTO = 5099;
const BASE = `http://127.0.0.1:${PUERTO}/api/v1`;
let sistema;
const tokens = {};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function api(metodo, ruta, { como, body, headers = {} } = {}) {
  const h = { 'content-type': 'application/json', ...headers };
  if (como) h.authorization = `Bearer ${tokens[como]}`;
  const r = await fetch(BASE + ruta, { method: metodo, headers: h, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text();
  let b; try { b = JSON.parse(t); } catch { b = t; }
  return { status: r.status, body: b, headers: r.headers };
}

async function esperar(fn, desc, ms = 15000) {
  const fin = Date.now() + ms;
  let ultimo;
  while (Date.now() < fin) {
    ultimo = await fn();
    if (ultimo) return ultimo;
    await sleep(100);
  }
  throw new Error(`Tiempo agotado esperando: ${desc}`);
}

async function fechaCorte() {
  return (await api('GET', '/orq/reloj', { como: 'admin01' })).body.fechaLima;
}

// filas: [codigo, dias, inasistencias, tardanzas, areasC]
async function lote(seccion, filas) {
  const f = await fechaCorte();
  const csv = ['codigo,dias_clase,inasistencias_injustificadas,tardanzas,areas_c,fecha_corte', ...filas.map((x) => [...x, f].join(','))].join('\n');
  return api('POST', '/academico/lotes', { como: 'docente01', body: { seccion, periodo: '2026-B3', csv } });
}

async function instancia(codigo, estado) {
  const r = await api('GET', '/orq/instancias', { como: 'director01' });
  return r.body.find((i) => i.codigo === codigo && (!estado || i.estado === estado));
}
const falla = (servicio, cfg) => api('PUT', `/demo/fallas/${servicio}`, { como: 'admin01', body: cfg });
const sinRiesgo = (codigos) => codigos.map((c) => [c, 40, 0, 0, 0]);

test.before(async () => {
  sistema = await iniciarSistema({ puerto: PUERTO });
  for (const u of ['docente01', 'tutor014', 'tutor020', 'orienta01', 'director01', 'admin01']) {
    const r = await api('POST', '/auth/login', { body: { username: u, password: process.env.DEMO_PASSWORD } });
    assert.equal(r.status, 200, `login ${u}`);
    tokens[u] = r.body.access_token;
  }
});
test.after(async () => { await sistema.detener(); });

let casoAlto; // caso de E2026-0451

test('PRUEBA 1 · Flujo exitoso: lote → evaluación → caso → aviso → intervención → seguimiento', async () => {
  const r = await lote('3B', [
    ['E2026-0451', 40, 9, 2, 1], // 22.5 % → ALTO (RN-03)
    ['E2026-0452', 40, 5, 1, 2], // MEDIO + MEDIO → ALTO (RN-06)
    ['E2026-0453', 40, 4, 0, 0], // 10 % → MEDIO
    ['E2026-0454', 40, 1, 7, 0], // 7 tardanzas → BAJO (sin caso)
    ...sinRiesgo(['E2026-0455', 'E2026-0456', 'E2026-0457', 'E2026-0458', 'E2026-0459']),
    ['E2026-0460', 40, 0, 0, 0], // RETIRADO → RN-01
  ]);
  assert.equal(r.status, 202);
  assert.equal(r.body.aceptadas, 10);

  const i1 = await esperar(() => instancia('E2026-0451', 'ESPERANDO_ATENCION'), 'caso de 0451');
  assert.equal(i1.nivel, 'ALTO');
  assert.equal((await esperar(() => instancia('E2026-0452', 'ESPERANDO_ATENCION'), '0452')).nivel, 'ALTO');
  assert.equal((await esperar(() => instancia('E2026-0453', 'ESPERANDO_ATENCION'), '0453')).nivel, 'MEDIO');
  assert.ok(await esperar(() => instancia('E2026-0454', 'FINALIZADA_SIN_CASO'), '0454 bajo'));
  assert.ok(await esperar(() => instancia('E2026-0460', 'FINALIZADA_NO_APLICA'), '0460 retirado'));

  const casos = await api('GET', '/casos', { como: 'tutor014' });
  assert.equal(casos.status, 200);
  casoAlto = casos.body.find((c) => c.codigo === 'E2026-0451');
  assert.equal(casoAlto.estado, 'ASIGNADO');
  assert.equal(casoAlto.responsableId, 'TUT-014');

  // Coreografía: aviso al tutor y copia a dirección por riesgo alto
  await esperar(async () => (await api('GET', '/notificaciones', { como: 'tutor014' })).body.some((n) => n.casoId === casoAlto.casoId), 'aviso tutor');
  await esperar(async () => (await api('GET', '/notificaciones', { como: 'director01' })).body.some((n) => n.casoId === casoAlto.casoId), 'aviso dirección');

  // Tarea humana C-06 (el portal reenvía el Correlation ID del caso)
  const key = 'form-test-0001';
  const body = { tipo: 'ENTREVISTA', fecha: await fechaCorte(), descripcion: 'Entrevista inicial con el estudiante (dato ficticio)', acuerdos: 'Asistir a tutoría semanal' };
  const iv = await api('POST', `/casos/${casoAlto.casoId}/intervenciones`, { como: 'tutor014', body, headers: { 'idempotency-key': key, 'x-correlation-id': casoAlto.correlationId } });
  assert.equal(iv.status, 201);
  // Doble clic en "Guardar": misma clave → misma respuesta, sin duplicar
  const iv2 = await api('POST', `/casos/${casoAlto.casoId}/intervenciones`, { como: 'tutor014', body, headers: { 'idempotency-key': key, 'x-correlation-id': casoAlto.correlationId } });
  assert.equal(iv2.body.intervencionId, iv.body.intervencionId);
  assert.equal(iv2.headers.get('idempotent-replayed'), 'true');

  await esperar(() => instancia('E2026-0451', 'REVISION_PROGRAMADA'), 'ORQ reactivado por intervencion.registrada');
  const det = await api('GET', `/casos/${casoAlto.casoId}`, { como: 'tutor014' });
  assert.equal(det.body.estado, 'EN_ATENCION');
  const lista = await api('GET', `/casos/${casoAlto.casoId}/intervenciones`, { como: 'tutor014' });
  assert.equal(lista.body.length, 1);
  // Confidencialidad: en la base de SRV-05 la descripción está cifrada
  const cif = await api('GET', `/evidencia/cifrado/${iv.body.intervencionId}`, { como: 'admin01' });
  assert.ok(!String(cif.body.descripcionCifrada).includes('Entrevista'));
});

test('PRUEBA 2 · Validación de datos: lote inválido (E-02) e intervención incompleta', async () => {
  const r = await lote('3B', [['E2026-0451', 40, 50, 0, 0], ['E9999-0001', 40, 0, 0, 0], ['X', 'a', 0, 0, 0], ['E2026-0452', 40, 0, 0, 0]]);
  assert.equal(r.status, 422);
  assert.equal(r.headers.get('content-type'), 'application/problem+json');
  assert.equal(r.body.errores.length, 3);
  assert.ok(r.body.correlationId);

  const iv = await api('POST', `/casos/${casoAlto.casoId}/intervenciones`, { como: 'tutor014', body: { tipo: 'OTRO', fecha: 'ayer' }, headers: { 'idempotency-key': 'form-x' } });
  assert.equal(iv.status, 400);
  assert.ok(iv.body.errores.length >= 2);
});

test('PRUEBA 2b · Seguridad: sin token, rol no permitido y autorización por objeto', async () => {
  assert.equal((await api('GET', '/casos')).status, 401);
  assert.equal((await api('GET', '/casos', { como: 'docente01' })).status, 403);
  assert.equal((await api('GET', `/casos/${casoAlto.casoId}`, { como: 'tutor020' })).status, 403);
  // El directivo no puede cerrar: CERRADO lo decide RN-09 en el orquestador
  assert.equal((await api('PATCH', `/casos/${casoAlto.casoId}/estado`, { como: 'director01', body: { estado: 'CERRADO' } })).status, 403);
  // Concurrencia optimista: versión desactualizada → 409
  const t = await api('PATCH', `/casos/${casoAlto.casoId}/estado`, { como: 'director01', body: { estado: 'ESCALADO' }, headers: { 'if-match': '0' } });
  assert.equal(t.status, 409);
  // El administrador no ve datos de estudiantes
  assert.equal((await api('GET', '/orq/instancias', { como: 'admin01' })).status, 403);
});

test('PRUEBA 3a · Indisponibilidad E-01: la fuente académica no responde → en espera de datos → reanuda', async () => {
  await falla('srv02', { consultaIndicadoresCaida: true });
  const r = await lote('3C', [['E2026-0461', 40, 10, 0, 0], ...sinRiesgo(['E2026-0462', 'E2026-0463', 'E2026-0464', 'E2026-0465'])]);
  assert.equal(r.status, 202);
  const esp = await esperar(() => instancia('E2026-0461', 'EN_ESPERA_DATOS'), 'EN_ESPERA_DATOS');
  assert.match(esp.motivoEspera, /SRV-02/);
  await falla('srv02', { consultaIndicadoresCaida: false });
  await esperar(() => instancia('E2026-0461', 'ESPERANDO_ATENCION'), 'reanudación automática', 20000);
});

test('PRUEBA 3b · E-06 respuesta perdida en C-04: el reintento con la misma Idempotency-Key no duplica el caso', async () => {
  await falla('srv04', { respuestaPerdida: true });
  await lote('3C', [['E2026-0463', 40, 10, 0, 0]]);
  const i = await esperar(() => instancia('E2026-0463', 'ESPERANDO_ATENCION'), 'caso 0463', 20000);
  const casos = (await api('GET', '/casos', { como: 'director01' })).body.filter((c) => c.codigo === 'E2026-0463');
  assert.equal(casos.length, 1);
  // Los logs llegan al colector en lotes cada 200 ms
  const logs = await esperar(async () => {
    const l = (await api('GET', `/obs/logs?correlationId=${encodeURIComponent(i.correlationId)}`, { como: 'admin01' })).body;
    return l.some((x) => /misma Idempotency-Key/.test(x.mensaje)) && l;
  }, 'log del reintento idempotente');
  assert.ok(logs.some((l) => l.contrato === 'C-04' && /timeout/.test(l.motivo || '')), 'debe registrarse el timeout');
});

test('PRUEBA 3c · E-03 SRV-04 caído: compensación PENDIENTE_ASIGNACION, aviso a dirección y recuperación', async () => {
  await falla('srv04', { caido: true });
  await lote('3C', [['E2026-0464', 40, 10, 0, 0]]);
  await esperar(() => instancia('E2026-0464', 'PENDIENTE_ASIGNACION'), 'compensación', 20000);
  await esperar(async () => (await api('GET', '/notificaciones', { como: 'director01' })).body.some((n) => /pendiente de asignación/i.test(n.tipo)), 'aviso a dirección');
  await falla('srv04', { caido: false });
  await esperar(() => instancia('E2026-0464', 'ESPERANDO_ATENCION'), 'caso registrado tras recuperación', 25000);
});

test('PRUEBA 3d · E-07 BUS caído: el evento queda en la outbox y se entrega al recuperarse', async () => {
  const caso = (await api('GET', '/casos', { como: 'tutor014' })).body.find((c) => c.codigo === 'E2026-0452');
  await falla('bus', { caido: true });
  const iv = await api('POST', `/casos/${caso.casoId}/intervenciones`, { como: 'tutor014', body: { tipo: 'LLAMADA', fecha: await fechaCorte(), descripcion: 'Llamada a la familia (dato ficticio)' }, headers: { 'idempotency-key': 'form-bus-1', 'x-correlation-id': caso.correlationId } });
  assert.equal(iv.status, 201); // el tutor no se ve afectado
  await sleep(1000);
  assert.equal((await instancia('E2026-0452')).estado, 'ESPERANDO_ATENCION');
  await falla('bus', { caido: false });
  await esperar(() => instancia('E2026-0452', 'REVISION_PROGRAMADA'), 'evento entregado tras recuperar el BUS');
});

test('PRUEBA 3e · E-04 SRV-06 caído: reintentos del BUS → DLQ → reenvío manual; correo caído → notificacion.fallida', async () => {
  await falla('srv06', { caido: true });
  await lote('3B', [['E2026-0455', 40, 10, 0, 0]]); // 0455 estaba sin riesgo; ahora MEDIO
  await esperar(() => instancia('E2026-0455', 'ESPERANDO_ATENCION'), 'caso 0455');
  const colas = await esperar(async () => { const r = await api('GET', '/bus/colas', { como: 'admin01' }); return r.body.dlq.some((m) => m.consumidor === 'srv06') && r.body; }, 'mensaje en DLQ', 20000);
  assert.ok(colas.dlq.length >= 1);
  await falla('srv06', { caido: false, correoCaido: true });
  const re = await api('POST', '/bus/dlq/reintentar', { como: 'admin01' });
  assert.ok(re.body.reencolados >= 1);
  // El aviso llega a la bandeja interna aunque el correo falle
  await esperar(async () => (await api('GET', '/notificaciones', { como: 'tutor014' })).body.some((n) => n.mensaje.includes('CS-') && /riesgo medio/.test(n.mensaje)), 'bandeja interna');
  await esperar(async () => (await api('GET', '/notificaciones/correos', { como: 'admin01' })).body.some((c) => c.estado === 'FALLIDO'), 'correo FALLIDO', 20000);
  await esperar(async () => (await api('GET', '/auditoria', { como: 'admin01' })).body.some((a) => a.accion === 'EVENTO notificacion.fallida'), 'notificacion.fallida auditada');
  await falla('srv06', { correoCaido: false });
});

test('PRUEBA 4 · Trazabilidad: reconstrucción de la operación por Correlation ID (logs + bitácora + historial)', async () => {
  const logs = (await api('GET', `/obs/logs?correlationId=${encodeURIComponent(casoAlto.correlationId)}`, { como: 'admin01' })).body;
  const servicios = new Set(logs.map((l) => l.servicio));
  for (const s of ['orq', 'srv01-estudiantes', 'srv02-academico', 'srv03-riesgo', 'srv04-casos', 'srv05-intervenciones', 'srv06-notificaciones', 'bus', 'gateway']) {
    assert.ok(servicios.has(s), `falta ${s} en la traza`);
  }
  const aud = (await api('GET', `/auditoria?correlationId=${encodeURIComponent(casoAlto.correlationId)}`, { como: 'admin01' })).body;
  assert.ok(aud.some((a) => a.accion === 'EVENTO caso.asignado'));
  assert.ok(aud.some((a) => a.accion === 'EVENTO intervencion.registrada'));
  const inst = await instancia('E2026-0451');
  const h = (await api('GET', `/orq/instancias/${inst.instanciaId}`, { como: 'director01' })).body.historial;
  assert.ok(h.length >= 5);
  // El lote completo se reconstruye con el prefijo del Correlation ID del lote
  const prefijo = casoAlto.correlationId.split('.')[0];
  const delLote = (await api('GET', `/obs/logs?correlationId=${encodeURIComponent(prefijo)}&limit=2000`, { como: 'admin01' })).body;
  assert.ok(new Set(delLote.map((l) => l.correlationId)).size >= 10);
  const met = await api('GET', '/obs/metricas', { como: 'admin01' });
  assert.ok(met.body.servicios['srv04-casos'].solicitudes > 0);
});

test('E-05 / RN-10: plazo vencido → recordatorio → escalamiento automático (reloj simulado)', async () => {
  await api('POST', '/orq/reloj/avanzar', { como: 'admin01', body: { dias: 6 } });
  await esperar(() => instancia('E2026-0461', 'PLAZO_VENCIDO'), 'recordatorio RN-10');
  await esperar(async () => (await api('GET', '/notificaciones', { como: 'director01' })).body.some((n) => /Plazo de primera atención vencido/.test(n.tipo)), 'aviso de plazo');
  await api('POST', '/orq/reloj/avanzar', { como: 'admin01', body: { dias: 2 } });
  await esperar(() => instancia('E2026-0461', 'FINALIZADA_ESCALADO'), 'escalamiento');
  const casos = (await api('GET', '/casos', { como: 'orienta01' })).body;
  assert.ok(casos.some((c) => c.codigo === 'E2026-0461' && c.estado === 'ESCALADO'), 'orientación ve el caso escalado');
});

test('RN-09: dos revisiones sin riesgo con intervención documentada → caso CERRADO', async () => {
  // Revisión 1 (día 15+): requiere un lote con fecha de corte reciente (RN-02)
  await api('POST', '/orq/reloj/avanzar', { como: 'admin01', body: { dias: 8 } });
  await lote('3B', [['E2026-0451', 40, 1, 0, 0]]);
  await esperar(async () => { const i = await instancia('E2026-0451'); return i.revisiones >= 1 && i; }, 'revisión 1', 20000);
  await api('POST', '/orq/reloj/avanzar', { como: 'admin01', body: { dias: 15 } });
  await lote('3B', [['E2026-0451', 40, 1, 0, 0]]);
  await esperar(() => instancia('E2026-0451', 'FINALIZADA_CERRADO'), 'cierre RN-09', 20000);
  const det = await api('GET', `/casos/${casoAlto.casoId}`, { como: 'tutor014' });
  assert.equal(det.body.estado, 'CERRADO');
  assert.deepEqual(det.body.historial.map((h) => h.a), ['ASIGNADO', 'EN_ATENCION', 'EN_SEGUIMIENTO', 'CERRADO']);
});

// ---- Agregadas en la auditoría del 02/12/2026 (portal v0.4) ----

test('Orientación cierra un caso derivado (ESCALADO → CERRADO) con motivo; otros roles no pueden', async () => {
  const caso = (await api('GET', '/casos', { como: 'orienta01' })).body.find((c) => c.codigo === 'E2026-0461');
  assert.ok(caso, 'caso derivado de 0461');
  const sinMotivo = await api('PATCH', `/casos/${caso.casoId}/estado`, { como: 'orienta01', body: { estado: 'CERRADO' } });
  assert.equal(sinMotivo.status, 400);
  const director = await api('PATCH', `/casos/${caso.casoId}/estado`, { como: 'director01', body: { estado: 'CERRADO', motivo: 'Intento de cierre por dirección' } });
  assert.equal(director.status, 403);
  const ok = await api('PATCH', `/casos/${caso.casoId}/estado`, { como: 'orienta01', body: { estado: 'CERRADO', motivo: 'Tras cuatro sesiones retomó la asistencia regular' } });
  assert.equal(ok.status, 200);
  // Después de cerrarlo, orientación todavía puede ver el caso y sus atenciones (el portal lo recarga), pero ya no modificarlo
  const visto = await api('GET', `/casos/${caso.casoId}`, { como: 'orienta01' });
  assert.equal(visto.status, 200, 'orientación ve el caso que cerró');
  assert.equal(visto.body.estado, 'CERRADO');
  assert.equal((await api('GET', `/casos/${caso.casoId}/intervenciones`, { como: 'orienta01' })).status, 200);
  assert.equal((await api('PATCH', `/casos/${caso.casoId}/estado`, { como: 'orienta01', body: { estado: 'CERRADO', motivo: 'Segundo intento de cierre del caso' } })).status, 403);
  await esperar(async () => (await api('GET', '/notificaciones', { como: 'tutor020' })).body.some((n) => n.casoId === caso.casoId && /orientación/.test(n.tipo)), 'aviso al tutor del cierre');
});

test('RN-01: la dirección asigna tutor a un estudiante sin tutor y el siguiente lote lo evalúa', async () => {
  assert.equal((await api('PATCH', '/estudiantes/E2026-0465/tutor', { como: 'docente01', body: { tutorId: 'TUT-020' } })).status, 403);
  assert.equal((await api('PATCH', '/estudiantes/E2026-0465/tutor', { como: 'director01', body: { tutorId: 'TUT-014' } })).status, 422, 'tutor de otra sección');
  const r = await api('PATCH', '/estudiantes/E2026-0465/tutor', { como: 'director01', body: { tutorId: 'TUT-020' } });
  assert.equal(r.status, 200);
  await lote('3C', [['E2026-0465', 40, 12, 0, 0]]);
  const i = await esperar(() => instancia('E2026-0465', 'ESPERANDO_ATENCION'), 'caso de 0465 tras asignar tutor');
  assert.equal(i.tutorId, 'TUT-020');
  const aud = (await api('GET', '/auditoria?limit=300', { como: 'admin01' })).body;
  assert.ok(aud.some((a) => a.accion === 'EVENTO estudiante.tutor_asignado' && a.objeto === 'E2026-0465'));
});

test('Sesión: renovación del token y proyección de reportes coherente con SRV-04', async () => {
  const r = await api('POST', '/auth/renovar', { como: 'tutor014' });
  assert.equal(r.status, 200);
  assert.ok(r.body.access_token && r.body.usuario.sub === 'tutor014');
  assert.equal((await api('POST', '/auth/renovar')).status, 401);
  // SRV-07 recibe eventos de varios publicadores; aunque lleguen desordenados, sus cifras deben coincidir con SRV-04
  await esperar(async () => {
    const casos = (await api('GET', '/casos', { como: 'director01' })).body;
    const ind = (await api('GET', '/reportes/indicadores', { como: 'director01' })).body;
    const porEstado = {};
    casos.forEach((c) => { porEstado[c.estado] = (porEstado[c.estado] || 0) + 1; });
    return JSON.stringify(Object.entries(porEstado).sort()) === JSON.stringify(Object.entries(ind.casosPorEstado).sort());
  }, 'SRV-07 coherente con SRV-04');
});

test('Varios roles por persona: el tutor también es docente; un docente que no es tutor no puede actuar como tutor', async () => {
  const login = await api('POST', '/auth/login', { body: { username: 'tutor020', password: process.env.DEMO_PASSWORD } });
  assert.equal(login.body.usuario.rol, 'TUTOR', 'ingresa con su primer rol');
  assert.deepEqual(login.body.usuario.roles, ['TUTOR', 'DOCENTE']);
  // Cambia a docente sin volver a ingresar: puede registrar datos y ya no ve los casos de tutoría
  tokens.tutor020docente = (await api('POST', '/auth/rol', { como: 'tutor020', body: { rol: 'DOCENTE' } })).body.access_token;
  assert.ok(tokens.tutor020docente);
  const f = await fechaCorte();
  const csv = `codigo;dias_clase;inasistencias_injustificadas;tardanzas;areas_c;fecha_corte\nE2026-0466;40;0;0;0;${f}`;
  assert.equal((await api('POST', '/academico/lotes', { como: 'tutor020docente', body: { seccion: '3C', periodo: '2026-B3', csv } })).status, 202);
  assert.equal((await api('GET', '/casos', { como: 'tutor020docente' })).status, 403, 'como docente no ve casos');
  assert.equal((await api('POST', '/academico/lotes', { como: 'tutor020', body: { seccion: '3C', periodo: '2026-B3', csv } })).status, 403, 'como tutor no carga datos');
  // docente01 no es tutor: no puede tomar ese rol
  const neg = await api('POST', '/auth/rol', { como: 'docente01', body: { rol: 'TUTOR' } });
  assert.equal(neg.status, 403);
  const aud = (await api('GET', '/auditoria?limit=50', { como: 'admin01' })).body;
  assert.ok(aud.some((a) => a.accion === 'CAMBIO_ROL' && a.actor === 'tutor020' && a.resultado === 'OK'));
  assert.ok(aud.some((a) => a.accion === 'CAMBIO_ROL' && a.actor === 'docente01' && a.resultado === 'DENEGADO_ROL'));
});
