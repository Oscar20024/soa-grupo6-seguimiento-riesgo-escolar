'use strict';
// Datos iniciales de demostración: se generan PASANDO POR EL FLUJO REAL (gateway → SRV-02 → BUS → ORQ → SRV-01..04 → SRV-06),
// no con inserciones directas, así cada caso tiene su trazabilidad completa. Se desactiva con SEMILLA=0 (las pruebas lo hacen).

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function sembrar(puerto) {
  const base = `http://127.0.0.1:${puerto}/api/v1`;
  const login = async (u) => {
    const r = await fetch(`${base}/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `semilla-${u}` },
      body: JSON.stringify({ username: u, password: process.env.DEMO_PASSWORD }) });
    return (await r.json()).access_token;
  };
  const api = async (tok, metodo, ruta, body, headers = {}) => {
    const r = await fetch(base + ruta, { method: metodo, headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}`, ...headers }, body: body ? JSON.stringify(body) : undefined });
    return { status: r.status, body: await r.json().catch(() => null) };
  };
  const docente = await login('docente01');
  const admin = await login('admin01');
  const hoy = (await api(admin, 'GET', '/orq/reloj')).body.fechaLima;
  // Periodo actual y días de clase según el calendario escolar de SRV-02
  const per = ((await api(docente, 'GET', `/academico/periodos?hoy=${hoy}`)).body || []).find((p) => p.actual) || { id: '2026-B4', diasClase: 25 };
  const dias = Math.max(per.diasClase, 10);
  // filas: [codigo, % de faltas, tardanzas, cursos con C]
  const csv = (filas) => ['codigo;dias_clase;inasistencias_injustificadas;tardanzas;areas_c;fecha_corte',
    ...filas.map(([c, p, t, a]) => [c, dias, Math.round(dias * p), t, a, hoy].join(';'))].join('\n');

  // 3.° B: dos riesgos altos, uno medio, uno bajo; el resto sin riesgo
  await api(docente, 'POST', '/academico/lotes', { seccion: '3B', periodo: per.id, csv: csv([
    ['E2026-0451', 0.4, 2, 1], ['E2026-0452', 0.2, 1, 2], ['E2026-0453', 0.13, 0, 0], ['E2026-0454', 0.04, 7, 0],
    ['E2026-0455', 0, 1, 0], ['E2026-0456', 0.06, 0, 0], ['E2026-0457', 0.04, 3, 0], ['E2026-0458', 0, 0, 1], ['E2026-0459', 0.04, 2, 0]]) });
  // 3.° C: un alto, uno medio que sube a alto (RN-06); el estudiante sin tutor (RN-01) no se evalúa
  await api(docente, 'POST', '/academico/lotes', { seccion: '3C', periodo: per.id, csv: csv([
    ['E2026-0461', 0.36, 0, 3], ['E2026-0462', 0.16, 1, 2], ['E2026-0463', 0, 0, 0], ['E2026-0464', 0.08, 4, 0], ['E2026-0465', 0.3, 0, 0],
    ['E2026-0466', 0.04, 2, 0], ['E2026-0467', 0.04, 6, 0], ['E2026-0468', 0, 1, 1], ['E2026-0469', 0.08, 0, 0], ['E2026-0470', 0.04, 3, 0]]) });

  // Espera a que el orquestador registre los casos y el tutor de 3.° B atiende uno (queda EN_ATENCION)
  const tutor = await login('tutor014');
  let casos = [];
  for (let i = 0; i < 60 && casos.length < 3; i++) { await sleep(250); casos = (await api(tutor, 'GET', '/casos')).body || []; }
  const c = casos.find((x) => x.codigo === 'E2026-0452');
  if (c) {
    await api(tutor, 'POST', `/casos/${c.casoId}/intervenciones`, { tipo: 'REUNION_FAMILIA', fecha: hoy,
      descripcion: 'Reunión con la madre de familia por inasistencias recientes.', acuerdos: 'Control semanal de asistencia y tutoría los jueves' },
    { 'idempotency-key': 'semilla-intervencion-1', 'x-correlation-id': c.correlationId });
  }
  // 3.° C: la dirección deriva un caso a orientación y orientación registra su atención especializada
  const director = await login('director01');
  let casosC = [];
  for (let i = 0; i < 60 && casosC.length < 2; i++) { await sleep(250); casosC = ((await api(director, 'GET', '/casos')).body || []).filter((x) => x.seccion === '3C'); }
  const d = casosC.find((x) => x.codigo === 'E2026-0462');
  if (d) {
    await api(director, 'PATCH', `/casos/${d.casoId}/estado`, { estado: 'ESCALADO', motivo: 'El estudiante manifiesta dificultades familiares que requieren apoyo psicológico' }, { 'x-correlation-id': d.correlationId });
    const ori = await login('orienta01');
    await sleep(500);
    await api(ori, 'POST', `/casos/${d.casoId}/intervenciones`, { tipo: 'DERIVACION', fecha: hoy,
      descripcion: 'Primera sesión de orientación con el estudiante; se acuerda seguimiento semanal.', acuerdos: 'Sesión semanal los martes' },
    { 'idempotency-key': 'semilla-orientacion-1', 'x-correlation-id': d.correlationId });
  }
  console.log(`[semilla] Datos de demostración cargados por el flujo real (${casos.length} casos en 3.° B, ${casosC.length} en 3.° C)`);
}

module.exports = { sembrar };
