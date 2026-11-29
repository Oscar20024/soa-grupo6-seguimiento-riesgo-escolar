'use strict';
// Portal web (capa 1 del APF3): NO contiene reglas de negocio ni accede a bases de datos;
// todo pasa por el API Gateway con el token JWT. El token se guarda solo en memoria.

const S = { token: null, user: null, vista: null, timer: null };
const $ = (sel) => document.querySelector(sel);
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const badge = (v) => (v ? `<span class="badge b-${esc(v)}">${esc(v)}</span>` : '');
const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'medium' }) : '');
const cidLink = (c) => (c ? (S.user && S.user.rol === 'ADMIN' ? `<a class="cid" data-cid="${esc(c)}">${esc(c)}</a>` : `<code>${esc(c)}</code>`) : '');
const nuevaClave = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

function toast(msg, error) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = error ? 'error' : '';
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 6000);
}

async function api(metodo, ruta, { body, headers = {} } = {}) {
  const h = { 'content-type': 'application/json', ...headers };
  if (S.token) h.authorization = `Bearer ${S.token}`;
  const r = await fetch(`/api/v1${ruta}`, { method: metodo, headers: h, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (r.status === 401 && S.token) { cerrarSesion(); toast('Sesión vencida: ingrese nuevamente', true); }
  return { ok: r.ok, status: r.status, data, cid: r.headers.get('x-correlation-id'), replay: r.headers.get('idempotent-replayed') };
}
const errorTxt = (r) => `${r.status} · ${r.data && r.data.title ? r.data.title : 'Error'}${r.data && r.data.detail ? ' — ' + r.data.detail : ''} (correlationId ${r.cid})`;

// ---------------- Menú por rol ----------------
const MENU = {
  DOCENTE: [['Carga académica', 'lote'], ['Bandeja', 'bandeja']],
  TUTOR: [['Mis casos', 'casos'], ['Bandeja', 'bandeja'], ['Indicadores', 'indicadores']],
  ORIENTACION: [['Casos derivados', 'casos'], ['Bandeja', 'bandeja']],
  DIRECTIVO: [['Indicadores', 'indicadores'], ['Casos', 'casos'], ['Instancias P-01', 'instancias'], ['Bandeja', 'bandeja'], ['Auditoría', 'auditoria']],
  ADMIN: [['Escenarios de error', 'escenarios'], ['Trazabilidad', 'traza'], ['Monitoreo', 'monitoreo'], ['Auditoría', 'auditoria']],
};

function pintarMenu() {
  const m = $('#menu');
  m.hidden = false;
  $('main').classList.remove('sin-menu');
  m.innerHTML = `<div class="grupo">${esc(S.user.rol)}</div>` + MENU[S.user.rol].map(([t, v]) => `<button data-v="${v}">${t}</button>`).join('');
  m.querySelectorAll('button').forEach((b) => b.addEventListener('click', () => ir(b.dataset.v)));
}

function ir(vista, arg) {
  S.vista = vista;
  clearInterval(S.timer);
  document.querySelectorAll('#menu button').forEach((b) => b.classList.toggle('activo', b.dataset.v === vista));
  VISTAS[vista](arg);
}

async function actualizarReloj() {
  if (!S.token) return;
  const r = await api('GET', '/orq/reloj');
  if (r.ok) $('#reloj').textContent = `Fecha simulada: ${r.data.fechaLima}${r.data.offsetDias ? ` (+${r.data.offsetDias} d)` : ''}`;
}

// ---------------- Login ----------------
async function vistaLogin() {
  $('#menu').hidden = true;
  $('main').classList.add('sin-menu');
  const r = await api('GET', '/auth/usuarios-demo');
  const usuarios = r.ok ? r.data : [];
  $('#vista').innerHTML = `
    <div class="panel login">
      <h2>Ingresar</h2>
      <p class="sub">Usuarios de prueba (ficticios). La contraseña de demostración está en la guía de ejecución.</p>
      <div class="usuarios">${usuarios.map((u) => `<button data-u="${esc(u.username)}">${esc(u.username)}<small>${esc(u.rol)} · ${esc(u.nombre)}</small></button>`).join('')}</div>
      <div class="fila">
        <label>Usuario <input id="lu" autocomplete="username"></label>
        <label>Contraseña <input id="lp" type="password" autocomplete="current-password"></label>
        <button id="lb">Ingresar</button>
      </div>
    </div>`;
  document.querySelectorAll('.usuarios button').forEach((b) => b.addEventListener('click', () => {
    document.querySelectorAll('.usuarios button').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    $('#lu').value = b.dataset.u;
    $('#lp').focus();
  }));
  const entrar = async () => {
    const r2 = await api('POST', '/auth/login', { body: { username: $('#lu').value.trim(), password: $('#lp').value } });
    if (!r2.ok) return toast(errorTxt(r2), true);
    S.token = r2.data.access_token;
    S.user = r2.data.usuario;
    $('#usuario').textContent = `${S.user.sub} · ${S.user.rol}`;
    $('#salir').hidden = false;
    pintarMenu();
    actualizarReloj();
    ir(MENU[S.user.rol][0][1]);
  };
  $('#lb').addEventListener('click', entrar);
  $('#lp').addEventListener('keydown', (e) => e.key === 'Enter' && entrar());
}

function cerrarSesion() {
  S.token = null; S.user = null;
  clearInterval(S.timer);
  $('#usuario').textContent = ''; $('#reloj').textContent = ''; $('#salir').hidden = true;
  vistaLogin();
}

// ---------------- Docente: carga académica ----------------
const ENCABEZADO = 'codigo,dias_clase,inasistencias_injustificadas,tardanzas,areas_c,fecha_corte';
async function ejemplo(tipo) {
  const f = (await api('GET', '/orq/reloj')).data.fechaLima;
  const filas = {
    riesgo: [['E2026-0451', 40, 9, 2, 1], ['E2026-0452', 40, 5, 1, 2], ['E2026-0453', 40, 4, 0, 0], ['E2026-0454', 40, 1, 7, 0],
      ['E2026-0455', 40, 0, 0, 0], ['E2026-0456', 40, 2, 1, 0], ['E2026-0457', 40, 1, 0, 1], ['E2026-0458', 40, 0, 2, 0], ['E2026-0459', 40, 3, 0, 1], ['E2026-0460', 40, 0, 0, 0]],
    mejora: [['E2026-0451', 40, 1, 0, 0], ['E2026-0452', 40, 1, 0, 0], ['E2026-0453', 40, 0, 0, 0], ['E2026-0454', 40, 0, 1, 0],
      ['E2026-0455', 40, 0, 0, 0], ['E2026-0456', 40, 0, 0, 0], ['E2026-0457', 40, 0, 0, 0], ['E2026-0458', 40, 0, 0, 0], ['E2026-0459', 40, 0, 0, 0], ['E2026-0460', 40, 0, 0, 0]],
    errores: [['E2026-0451', 40, 50, 0, 0], ['E9999-0001', 40, 0, 0, 0], ['E2026-0453', 'cuarenta', 0, 0, 0], ['E2026-0454', 40, 0, 0, 0]],
    c3: [['E2026-0461', 40, 10, 0, 0], ['E2026-0462', 40, 0, 0, 2], ['E2026-0463', 40, 0, 0, 0], ['E2026-0464', 40, 2, 0, 0], ['E2026-0465', 40, 12, 0, 3]],
  }[tipo];
  return [ENCABEZADO, ...filas.map((x) => [...x, f].join(','))].join('\n');
}

async function vistaLote() {
  $('#vista').innerHTML = `
    <h2>Carga del lote académico</h2>
    <p class="sub">Actividad BPMN 1-2 · SRV-02 valida cada fila (consultando a SRV-01) y publica <code>lote.procesado</code>; el ORQ inicia P-01 por estudiante.</p>
    <div class="panel">
      <div class="fila" style="margin-bottom:10px">
        <label>Sección <select id="sec"><option>3B</option><option>3C</option></select></label>
        <label>Periodo <input id="per" value="2026-B3" size="9"></label>
        <button class="sec" data-e="riesgo">Ejemplo 3.° B con riesgos</button>
        <button class="sec" data-e="mejora">Ejemplo 3.° B con mejora</button>
        <button class="sec" data-e="c3">Ejemplo 3.° C</button>
        <button class="sec" data-e="errores">Ejemplo con errores (E-02)</button>
      </div>
      <textarea id="csv" spellcheck="false"></textarea>
      <div class="fila" style="margin-top:10px"><button id="enviar">Cargar lote</button></div>
    </div>
    <div id="resultado"></div>`;
  $('#csv').value = await ejemplo('riesgo');
  document.querySelectorAll('[data-e]').forEach((b) => b.addEventListener('click', async () => {
    $('#csv').value = await ejemplo(b.dataset.e);
    $('#sec').value = b.dataset.e === 'c3' ? '3C' : '3B';
  }));
  $('#enviar').addEventListener('click', async () => {
    const r = await api('POST', '/academico/lotes', { body: { seccion: $('#sec').value, periodo: $('#per').value, csv: $('#csv').value } });
    const d = r.data || {};
    const errores = d.errores || [];
    $('#resultado').innerHTML = `
      <div class="panel">
        <h3>${r.ok ? `Lote ${esc(d.loteId)} ${badge('OK')} — ${d.aceptadas} filas aceptadas, ${d.rechazadas} rechazadas` : `Lote rechazado ${badge('ERROR')} HTTP ${r.status}`}</h3>
        <p class="sub">${esc(r.ok ? 'El proceso P-01 continúa de forma asíncrona. Revise Instancias P-01 o la bandeja del tutor.' : d.detail)} · correlationId <code>${esc(r.cid)}</code></p>
        ${errores.length ? `<table><tr><th>Fila</th><th>Código</th><th>Errores</th></tr>${errores.map((e) => `<tr><td>${e.fila}</td><td>${esc(e.codigo)}</td><td>${e.errores.map(esc).join('<br>')}</td></tr>`).join('')}</table>` : ''}
      </div>`;
    toast(r.ok ? `Lote ${d.loteId} aceptado` : errorTxt(r), !r.ok);
  });
}

// ---------------- Casos ----------------
async function vistaCasos() {
  const r = await api('GET', '/casos');
  if (!r.ok) return ($('#vista').innerHTML = `<div class="panel">${esc(errorTxt(r))}</div>`);
  $('#vista').innerHTML = `
    <h2>${S.user.rol === 'TUTOR' ? 'Mis casos' : S.user.rol === 'ORIENTACION' ? 'Casos derivados (escalados)' : 'Casos'}</h2>
    <p class="sub">SRV-04 aplica autorización por objeto: cada rol solo ve los casos con los que tiene relación.</p>
    <div class="panel"><table>
      <tr><th>Caso</th><th>Estudiante</th><th>Nivel</th><th>Estado</th><th>Responsable</th><th>Plazo (RN-08)</th><th>correlationId</th></tr>
      ${r.data.map((c) => `<tr class="click" data-c="${esc(c.casoId)}"><td><b>${esc(c.casoId)}</b></td><td>${esc(c.codigo)}</td><td>${badge(c.nivel)}</td><td>${badge(c.estado)}</td><td>${esc(c.responsableId)}</td><td>${esc((c.plazo || '').slice(0, 10))}</td><td>${cidLink(c.correlationId)}</td></tr>`).join('') || '<tr><td colspan="7">Sin casos.</td></tr>'}
    </table></div>`;
  document.querySelectorAll('tr[data-c]').forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.dataset.cid) ir('caso', tr.dataset.c); }));
}

async function vistaCaso(casoId) {
  const [c, iv] = await Promise.all([api('GET', `/casos/${casoId}`), api('GET', `/casos/${casoId}/intervenciones`)]);
  if (!c.ok) return toast(errorTxt(c), true);
  const caso = c.data;
  const puedeRegistrar = ['TUTOR', 'ORIENTACION'].includes(S.user.rol) && caso.estado !== 'CERRADO';
  const clave = nuevaClave(); // Idempotency-Key generada al abrir el formulario
  $('#vista').innerHTML = `
    <p><a class="cid" id="volver">← Volver</a></p>
    <h2>Caso ${esc(caso.casoId)} ${badge(caso.nivel)} ${badge(caso.estado)}</h2>
    <p class="sub">Estudiante ${esc(caso.codigo)} · responsable ${esc(caso.responsableId)} · plazo ${esc((caso.plazo || '').slice(0, 10))} · versión ${caso.version} · correlationId ${cidLink(caso.correlationId)}</p>
    <div class="dos">
      <div class="panel"><h3>Historial de estados (SRV-04)</h3>
        ${caso.historial.map((h) => `<div class="linea"><b>${esc(h.de || '—')} → ${esc(h.a)}</b><br><small>${fecha(h.en)} · ${esc(h.por)} · ${esc(h.motivo || '')}</small></div>`).join('')}
      </div>
      <div class="panel"><h3>Intervenciones (SRV-05, cifradas en reposo)</h3>
        ${iv.ok && iv.data.length ? iv.data.map((i) => `<div class="linea"><b>${esc(i.intervencionId)} · ${esc(i.tipo)}</b> <small>${esc(i.fecha)} · ${esc(i.registradoPor)}</small><br>${esc(i.descripcion)}${i.acuerdos ? `<br><small>Acuerdos: ${esc(i.acuerdos)}</small>` : ''}</div>`).join('') : '<p class="sub">Sin intervenciones registradas.</p>'}
      </div>
    </div>
    ${puedeRegistrar ? `
    <div class="panel"><h3>Registrar intervención (C-06)</h3>
      <p class="sub">Idempotency-Key del formulario: <code>${esc(clave)}</code> — si presiona "Guardar" dos veces, no se duplica.</p>
      <div class="fila">
        <label>Tipo <select id="it"><option>ENTREVISTA</option><option>LLAMADA</option><option>TUTORIA</option><option>REUNION_FAMILIA</option><option>DERIVACION</option></select></label>
        <label>Fecha <input id="if" value="${esc(($('#reloj').textContent.match(/\d{4}-\d{2}-\d{2}/) || [''])[0])}" size="10"></label>
      </div>
      <label style="margin-top:8px">Descripción <textarea id="id" style="min-height:70px">Entrevista con el estudiante sobre asistencia (dato ficticio).</textarea></label>
      <label style="margin-top:8px">Acuerdos <input id="ia" value="Asistir a tutoría semanal"></label>
      <div class="fila" style="margin-top:10px"><button id="guardar">Guardar</button>${S.user.rol === 'TUTOR' && caso.estado !== 'ESCALADO' ? '<button class="sec" id="escalar">Derivar / escalar caso</button>' : ''}</div>
    </div>` : ''}
    ${S.user.rol === 'DIRECTIVO' ? `<div class="panel"><h3>Escalar caso (equipo directivo)</h3>
      <p class="sub">El cierre y los estados de atención los controla el orquestador (RN-09). Envíe una versión antigua para comprobar el control de concurrencia (409).</p><div class="fila">
      <label>If-Match (versión) <select id="ne"><option value="${caso.version}">${caso.version} (actual)</option><option value="${caso.version - 1}">${caso.version - 1} (desactualizada)</option></select></label>
      <button id="cambiar" class="sec">Escalar caso</button></div></div>` : ''}`;
  $('#volver').addEventListener('click', () => ir('casos'));
  if ($('#guardar')) $('#guardar').addEventListener('click', async () => {
    const r = await api('POST', `/casos/${caso.casoId}/intervenciones`, {
      body: { tipo: $('#it').value, fecha: $('#if').value, descripcion: $('#id').value, acuerdos: $('#ia').value },
      headers: { 'idempotency-key': clave, 'x-correlation-id': caso.correlationId }, // continúa la operación de negocio del caso
    });
    toast(r.ok ? `Intervención ${r.data.intervencionId} registrada${r.replay ? ' (respuesta repetida: no se duplicó)' : ''}` : errorTxt(r), !r.ok);
    if (r.ok) setTimeout(() => S.vista === 'caso' && vistaCaso(caso.casoId), 1200);
  });
  if ($('#escalar')) $('#escalar').addEventListener('click', async () => {
    const r = await api('PATCH', `/casos/${caso.casoId}/estado`, { body: { estado: 'ESCALADO', motivo: 'Derivación del tutor a orientación' }, headers: { 'x-correlation-id': caso.correlationId } });
    toast(r.ok ? 'Caso escalado' : errorTxt(r), !r.ok);
    if (r.ok) vistaCaso(caso.casoId);
  });
  if ($('#cambiar')) $('#cambiar').addEventListener('click', async () => {
    const r = await api('PATCH', `/casos/${caso.casoId}/estado`, { body: { estado: 'ESCALADO', motivo: 'Escalamiento del equipo directivo' }, headers: { 'if-match': $('#ne').value, 'x-correlation-id': caso.correlationId } });
    toast(r.ok ? `Estado: ${r.data.estado}` : errorTxt(r), !r.ok);
    if (r.ok) vistaCaso(caso.casoId);
  });
}

// ---------------- Bandeja ----------------
async function vistaBandeja() {
  const r = await api('GET', '/notificaciones');
  $('#vista').innerHTML = `<h2>Bandeja interna</h2><p class="sub">SRV-06 reacciona a los eventos del BUS (coreografía). Los mensajes no incluyen datos personales.</p>
    <div class="panel"><table><tr><th>Fecha</th><th>Tipo</th><th>Mensaje</th><th>correlationId</th></tr>
    ${(r.data || []).map((n) => `<tr><td>${fecha(n.creadoEn)}</td><td>${esc(n.tipo)}</td><td>${esc(n.mensaje)}</td><td>${cidLink(n.correlationId)}</td></tr>`).join('') || '<tr><td colspan="4">Sin avisos.</td></tr>'}</table></div>`;
  S.timer = setInterval(() => S.vista === 'bandeja' && vistaBandeja(), 5000);
}

// ---------------- Indicadores ----------------
async function vistaIndicadores() {
  const r = await api('GET', '/reportes/indicadores');
  if (!r.ok) return ($('#vista').innerHTML = `<div class="panel">${esc(errorTxt(r))}</div>`);
  const d = r.data;
  const kpi = (v, t) => `<div class="kpi"><b>${v ?? '—'}</b><span>${t}</span></div>`;
  $('#vista').innerHTML = `<h2>Indicadores del proceso</h2><p class="sub">SRV-07 · ${esc(d.nota)}</p>
    <div class="kpis">${kpi(d.totalCasos, 'Casos registrados')}${kpi(d.pctAtendidosEnPlazo != null ? d.pctAtendidosEnPlazo + ' %' : null, 'Atendidos dentro del plazo')}
    ${kpi(d.tiempoPromedioPrimeraAtencionMin, 'Min. promedio hasta primera atención (tiempo real de demo)')}${kpi(d.casosEscalados, 'Casos escalados')}</div>
    <div class="dos"><div class="panel"><h3>Casos por estado</h3>${Object.entries(d.casosPorEstado).map(([k, v]) => `<p>${badge(k)} ${v}</p>`).join('') || '—'}</div>
    ${d.alertasPorNivel ? `<div class="panel"><h3>Alertas por nivel</h3>${Object.entries(d.alertasPorNivel).map(([k, v]) => `<p>${badge(k)} ${v}</p>`).join('') || '—'}</div>` : ''}</div>`;
  S.timer = setInterval(() => S.vista === 'indicadores' && vistaIndicadores(), 5000);
}

// ---------------- Instancias del orquestador ----------------
async function vistaInstancias() {
  const r = await api('GET', '/orq/instancias');
  $('#vista').innerHTML = `<h2>Instancias del proceso P-01 (ORQ)</h2><p class="sub">Estado persistente por estudiante; se actualiza cada 3 s.</p>
    <div class="panel"><table><tr><th>Instancia</th><th>Estudiante</th><th>Estado</th><th>Nivel</th><th>Caso</th><th>Detalle</th><th>correlationId</th></tr>
    ${(r.data || []).map((i) => `<tr class="click" data-i="${esc(i.instanciaId)}"><td><b>${esc(i.instanciaId)}</b><br><small>${esc(i.loteId)}</small></td><td>${esc(i.codigo)}</td><td>${badge(i.estado)}</td><td>${badge(i.nivel)}</td><td>${esc(i.casoId || '')}</td><td><small>${esc(i.motivoEspera || '')}${i.revisiones ? `Revisiones: ${i.revisiones}` : ''}</small></td><td>${cidLink(i.correlationId)}</td></tr>`).join('') || '<tr><td colspan="7">Sin instancias. Cargue un lote.</td></tr>'}</table></div>`;
  document.querySelectorAll('tr[data-i]').forEach((tr) => tr.addEventListener('click', (e) => { if (!e.target.dataset.cid) ir('instancia', tr.dataset.i); }));
  S.timer = setInterval(() => S.vista === 'instancias' && vistaInstancias(), 3000);
}

async function vistaInstancia(id) {
  const r = await api('GET', `/orq/instancias/${id}`);
  const i = r.data;
  $('#vista').innerHTML = `<p><a class="cid" id="volver">← Volver</a></p><h2>${esc(i.instanciaId)} ${badge(i.estado)}</h2>
    <p class="sub">Estudiante ${esc(i.codigo)} · caso ${esc(i.casoId || '—')} · correlationId ${cidLink(i.correlationId)}</p>
    <div class="panel"><h3>Historial de la instancia (pasos del BPMN)</h3>${i.historial.map((h) => `<div class="linea"><b>${esc(h.paso)}</b> — ${esc(h.resultado)}<br><small>${fecha(h.ts)} · fecha simulada ${esc((h.tsSimulado || '').slice(0, 10))}${h.detalle ? ' · ' + esc(JSON.stringify(h.detalle)) : ''}</small></div>`).join('')}</div>`;
  $('#volver').addEventListener('click', () => ir('instancias'));
}

// ---------------- Auditoría ----------------
async function vistaAuditoria() {
  const r = await api('GET', '/auditoria?limit=200');
  $('#vista').innerHTML = `<h2>Bitácora de auditoría (SRV-08)</h2><p class="sub">Solo agregado: la base de datos rechaza UPDATE y DELETE. Quién, qué, sobre qué objeto, cuándo y con qué resultado.</p>
    <div class="panel"><table><tr><th>#</th><th>Fecha</th><th>Actor</th><th>Acción</th><th>Objeto</th><th>Resultado</th><th>correlationId</th></tr>
    ${(r.data || []).map((a) => `<tr><td>${a.id}</td><td>${fecha(a.ts)}</td><td>${esc(a.actor)}</td><td>${esc(a.accion)}</td><td>${esc(a.objeto || '')}</td><td>${esc(a.resultado || '')}</td><td>${cidLink(a.correlationId)}</td></tr>`).join('')}</table></div>`;
}

// ---------------- Admin: escenarios de error ----------------
const ESCENARIOS = [
  ['srv02', 'consultaIndicadoresCaida', 'E-01 · Fuente académica no responde', 'C-02 devuelve 503: el ORQ reintenta (2-4-8 s), abre el circuito y deja la instancia EN_ESPERA_DATOS; reanuda sola al restablecerse.'],
  ['srv04', 'respuestaPerdida', 'E-06 · Respuesta perdida en C-04', 'SRV-04 crea el caso pero responde tarde: el ORQ agota el timeout de 3 s y reintenta con la misma Idempotency-Key → un solo caso. (Se desactiva sola tras una solicitud.)'],
  ['srv04', 'caido', 'E-03 · SRV-04 Gestión de Casos caído', 'Compensación: la instancia pasa a PENDIENTE_ASIGNACION, se avisa a dirección (asignacion.pendiente) y el ORQ reintenta cada 30 s.'],
  ['bus', 'caido', 'E-07 · BUS no disponible', 'Los eventos quedan en la outbox de cada servicio y se publican al recuperarse; el tutor puede seguir registrando intervenciones.'],
  ['srv06', 'caido', 'E-04a · SRV-06 Notificaciones caído', 'El BUS reintenta la entrega 1-5-15-30-60 "min" (escala de demo) y luego envía el mensaje a la DLQ; los demás consumidores no se afectan.'],
  ['srv06', 'correoCaido', 'E-04b · Servidor de correo (mock) caído', 'El aviso queda en la bandeja interna; el correo se reintenta y, al agotar reintentos, se publica notificacion.fallida.'],
  ['srv01', 'caido', 'SRV-01 Estudiantes caído', 'La carga de lotes responde 503 (no se puede validar) y el ORQ deja instancias en espera.'],
];

async function vistaEscenarios() {
  const [f, reloj] = await Promise.all([api('GET', '/demo/fallas'), api('GET', '/orq/reloj')]);
  $('#vista').innerHTML = `<h2>Escenarios de error (demostración)</h2>
    <p class="sub">Activa fallas simuladas para comprobar las respuestas del diseño (Tabla 23 del APF3). Cada cambio queda en la bitácora.</p>
    <div class="panel">${ESCENARIOS.map(([s, k, t, d]) => `<div class="escenario"><div><b>${t}</b> <small class="mono">${s}.${k}</small><p>${d}</p></div>
      <label class="switch"><input type="checkbox" data-s="${s}" data-k="${k}" ${f.data && f.data[s] && f.data[s][k] ? 'checked' : ''}> activa</label></div>`).join('')}</div>
    <div class="dos">
      <div class="panel"><h3>Reloj simulado (RN-08, RN-09, RN-10)</h3><p class="sub">Fecha simulada: <b>${esc(reloj.data.fechaLima)}</b>. Adelantar días dispara recordatorios, escalamientos y revisiones.</p>
        <div class="fila"><button class="sec" data-d="1">+1 día</button><button class="sec" data-d="4">+4 días</button><button class="sec" data-d="15">+15 días</button></div></div>
      <div class="panel"><h3>Cola de mensajes fallidos (DLQ)</h3><p class="sub">Recuperación manual: reenviar los mensajes de la DLQ a sus consumidores.</p><button id="dlq" class="sec">Reintentar DLQ</button></div>
    </div>`;
  document.querySelectorAll('input[data-s]').forEach((c) => c.addEventListener('change', async () => {
    const r = await api('PUT', `/demo/fallas/${c.dataset.s}`, { body: { [c.dataset.k]: c.checked } });
    toast(r.ok ? `${c.dataset.s}.${c.dataset.k} = ${c.checked}` : errorTxt(r), !r.ok);
  }));
  document.querySelectorAll('[data-d]').forEach((b) => b.addEventListener('click', async () => {
    const r = await api('POST', '/orq/reloj/avanzar', { body: { dias: Number(b.dataset.d) } });
    toast(r.ok ? `Fecha simulada: ${r.data.fechaLima}` : errorTxt(r), !r.ok);
    actualizarReloj(); vistaEscenarios();
  }));
  $('#dlq').addEventListener('click', async () => {
    const r = await api('POST', '/bus/dlq/reintentar');
    toast(r.ok ? `${r.data.reencolados} mensaje(s) reencolados` : errorTxt(r), !r.ok);
  });
}

// ---------------- Admin: trazabilidad ----------------
async function vistaTraza(cid) {
  $('#vista').innerHTML = `<h2>Reconstrucción de una operación</h2>
    <p class="sub">Filtra los registros de todos los componentes (OBS) y la bitácora (SRV-08) por Correlation ID. Use el ID de un lote para ver todo el lote (búsqueda por prefijo).</p>
    <div class="panel fila"><label style="flex:1">Correlation ID <input id="qc" value="${esc(cid || '')}" placeholder="c-xxxx-xxxx-xxxx"></label>
      <label class="switch"><input type="checkbox" id="soloNeg"> ocultar logs de acceso</label><button id="buscar">Buscar</button></div>
    <div id="res"></div>`;
  const buscar = async () => {
    const q = $('#qc').value.trim();
    if (!q) return;
    const [l, a] = await Promise.all([api('GET', `/obs/logs?correlationId=${encodeURIComponent(q)}&limit=1000`), api('GET', `/auditoria?correlationId=${encodeURIComponent(q)}&limit=500`)]);
    let items = [...(l.data || []).map((x) => ({ ...x, tipo: x.nivel })), ...(a.data || []).map((x) => ({ ts: x.ts, servicio: 'srv08-bitacora', tipo: 'AUD', mensaje: `${x.accion} · ${x.actor} · ${x.objeto || ''} · ${x.resultado || ''}`, correlationId: x.correlationId }))];
    if ($('#soloNeg').checked) items = items.filter((x) => x.mensaje !== 'Solicitud atendida');
    items.sort((x, y) => x.ts.localeCompare(y.ts));
    const servicios = [...new Set(items.map((x) => x.servicio))];
    const extra = (x) => ['operacion', 'contrato', 'destino', 'resultado', 'intento', 'motivo', 'duracionMs', 'evento', 'estado', 'casoId', 'idempotencyKey', 'usuario']
      .filter((k) => x[k] !== undefined && x[k] !== '-').map((k) => `${k}=${esc(x[k])}`).join(' · ');
    $('#res').innerHTML = `<div class="panel"><h3>${items.length} registros · ${servicios.length} componentes</h3><p class="sub">${servicios.map(esc).join(' · ')}</p>
      ${items.map((x) => `<div class="linea ${x.tipo}"><b>${esc(x.servicio)}</b> ${badge(x.tipo === 'AUD' ? 'AUDITORÍA' : x.tipo)} ${esc(x.mensaje)}<br><small>${esc(x.ts)} · ${x.correlationId !== q ? `<code>${esc(x.correlationId)}</code> · ` : ''}${extra(x)}</small></div>`).join('')}</div>`;
  };
  $('#buscar').addEventListener('click', buscar);
  $('#soloNeg').addEventListener('change', buscar);
  if (cid) return buscar();
  // Operaciones recientes tomadas de la bitácora (el administrador no ve datos de estudiantes, solo identificadores)
  const a = await api('GET', '/auditoria?limit=300');
  const vistos = new Map();
  for (const x of a.data || []) if (x.correlationId && /^EVENTO/.test(x.accion) && !vistos.has(x.correlationId)) vistos.set(x.correlationId, x);
  $('#res').innerHTML = `<div class="panel"><h3>Operaciones recientes</h3><table><tr><th>Fecha</th><th>Último evento</th><th>Objeto</th><th>correlationId</th></tr>
    ${[...vistos.values()].slice(0, 25).map((x) => `<tr><td>${fecha(x.ts)}</td><td>${esc(x.accion.replace('EVENTO ', ''))}</td><td>${esc(x.objeto || '')}</td><td>${cidLink(x.correlationId)}</td></tr>`).join('') || '<tr><td colspan="4">Sin operaciones todavía.</td></tr>'}</table></div>`;
}

// ---------------- Admin: monitoreo ----------------
async function vistaMonitoreo() {
  const [reg, met, colas, circ, correos] = await Promise.all([api('GET', '/registro'), api('GET', '/obs/metricas'), api('GET', '/bus/colas'), api('GET', '/orq/circuitos'), api('GET', '/notificaciones/correos')]);
  $('#vista').innerHTML = `<h2>Monitoreo</h2><p class="sub">Indicadores técnicos (Tabla 26 del APF3). Se actualiza cada 5 s.</p>
    <div class="panel"><h3>Registro de servicios</h3><table><tr><th>Servicio</th><th>Tipo</th><th>Versión</th><th>Contratos</th><th>Salud</th></tr>
      ${(reg.data || []).map((s) => `<tr><td>${esc(s.nombre)}</td><td>${esc(s.tipo)}</td><td>${esc(s.version)}</td><td>${esc((s.contratos || []).join(', '))}</td><td>${badge(s.estado)}</td></tr>`).join('')}</table></div>
    <div class="panel"><h3>Solicitudes por componente</h3><table><tr><th>Componente</th><th>Solicitudes</th><th>4xx</th><th>5xx</th><th>% 5xx</th><th>p95 (ms)</th><th>Alerta</th></tr>
      ${Object.entries((met.data || {}).servicios || {}).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v.solicitudes}</td><td>${v.errores4xx}</td><td>${v.errores5xx}</td><td>${v.tasaError5xxPct}</td><td>${v.p95Ms}</td><td>${v.alerta ? badge('WARN') + ' ' + esc(v.alerta) : ''}</td></tr>`).join('')}</table></div>
    <div class="dos">
      <div class="panel"><h3>Colas del BUS</h3>${colas.ok ? `<table><tr><th>Consumidor</th><th>Pendientes</th><th>Entregados</th><th>DLQ</th></tr>${Object.entries(colas.data.colas).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v.PENDIENTE}</td><td>${v.ENTREGADO}</td><td>${v.DLQ ? badge('DLQ') + ' ' + v.DLQ : 0}</td></tr>`).join('')}</table>` : `<p>${badge('NO_RESPONDE')} ${esc(errorTxt(colas))}</p>`}</div>
      <div class="panel"><h3>Interruptores de circuito del ORQ</h3><table><tr><th>Destino</th><th>Estado</th><th>Fallos</th></tr>${Object.entries(circ.data || {}).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${badge(v.estado)}</td><td>${v.fallosConsecutivos}</td></tr>`).join('')}</table></div>
    </div>
    <div class="panel"><h3>Correos (adaptador simulado)</h3><table><tr><th>Destinatario</th><th>Asunto</th><th>Estado</th><th>Intentos</th><th>Error</th></tr>
      ${(correos.data || []).slice(0, 15).map((c) => `<tr><td>${esc(c.destinatario)}</td><td>${esc(c.asunto)}</td><td>${badge(c.estado)}</td><td>${c.intentos}</td><td><small>${esc(c.ultimoError || '')}</small></td></tr>`).join('')}</table></div>`;
  S.timer = setInterval(() => S.vista === 'monitoreo' && vistaMonitoreo(), 5000);
}

const VISTAS = {
  lote: vistaLote, casos: vistaCasos, caso: vistaCaso, bandeja: vistaBandeja, indicadores: vistaIndicadores,
  instancias: vistaInstancias, instancia: vistaInstancia, auditoria: vistaAuditoria, escenarios: vistaEscenarios,
  traza: vistaTraza, monitoreo: vistaMonitoreo,
};

document.addEventListener('click', (e) => {
  const c = e.target.closest('a.cid[data-cid]');
  if (c) { e.preventDefault(); ir('traza', c.dataset.cid); }
});
$('#salir').addEventListener('click', cerrarSesion);
setInterval(actualizarReloj, 10000);
vistaLogin();
