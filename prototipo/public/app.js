'use strict';
// Portal web (capa 1 del APF3): NO contiene reglas de negocio ni accede a bases de datos;
// todo pasa por el API Gateway con el token JWT. El token se guarda solo en memoria.

const S = { token: null, user: null, vista: null, timer: null, hoy: null };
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
  const ROL = { DOCENTE: 'Docente', TUTOR: 'Tutoría', ORIENTACION: 'Orientación', DIRECTIVO: 'Equipo directivo', ADMIN: 'Administración' };
  m.innerHTML = `<div class="grupo">${ROL[S.user.rol]}</div><div class="quien">${esc(S.user.nombre && S.user.nombre !== ROL[S.user.rol] ? S.user.nombre : S.user.sub)}</div>` + MENU[S.user.rol].map(([t, v]) => `<button data-v="${v}">${t}</button>`).join('');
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
  if (!r.ok) return;
  S.hoy = r.data.fechaLima;
  $('#reloj').innerHTML = `Fecha del proceso <b>${esc(r.data.fechaLima)}</b>${r.data.offsetDias ? ` (+${r.data.offsetDias} d)` : ''}`;
}

// ---------------- Login ----------------
async function vistaLogin() {
  $('#menu').hidden = true;
  $('main').classList.add('sin-menu');
  const [r, ayuda] = await Promise.all([api('GET', '/auth/usuarios-demo'), api('GET', '/auth/ayuda')]);
  const usuarios = r.ok ? r.data : [];
  const demo = ayuda.ok && ayuda.data.contrasenaDemo;
  $('#vista').innerHTML = `
    <div class="acceso">
      <section class="lado">
        <h1>Ninguna alerta sin responsable</h1>
        <p>Cada estudiante con riesgo medio o alto recibe un tutor responsable, un plazo de atención y un historial que se puede auditar.</p>
        <ol>
          <li><span>Carga del lote académico<small>Asistencia, tardanzas y calificaciones del periodo</small></span></li>
          <li><span>Evaluación del riesgo<small>Reglas RN-03 a RN-06</small></span></li>
          <li><span>Caso con responsable y plazo<small>3 días hábiles si es alto, 5 si es medio</small></span></li>
          <li><span>Atención del tutor<small>Intervenciones y acuerdos registrados</small></span></li>
          <li><span>Seguimiento quincenal<small>Cierre por mejora o escalamiento</small></span></li>
        </ol>
      </section>
      <section class="form">
        <h2>Ingresar</h2>
        <p class="sub">${demo ? `Elige un perfil de prueba. En esta instalación local la contraseña de todos es <b>${esc(demo)}</b>.` : 'Elige un perfil de prueba y escribe la contraseña de demostración que definió el grupo (variable DEMO_PASSWORD).'}</p>
        <div class="usuarios">${usuarios.map((u) => `<button data-u="${esc(u.username)}">${esc(u.nombre)}<small>${esc(u.username)}</small></button>`).join('')}</div>
        <div class="fila">
          <label>Usuario <input id="lu" autocomplete="username"></label>
          <label>Contraseña <input id="lp" type="password" autocomplete="current-password"></label>
          <button id="lb">Ingresar</button>
        </div>
      </section>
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
    $('#usuario').innerHTML = `<b>${esc(S.user.sub)}</b>`;
    $('#salir').hidden = false;
    pintarMenu();
    await actualizarReloj();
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
// Pensada para docentes sin formación técnica: la tabla ya trae a los estudiantes de la sección
// y solo se escriben números. Por debajo se arma el mismo CSV que recibe SRV-02 (el contrato no cambia).
const ENCABEZADO = 'codigo;dias_clase;inasistencias_injustificadas;tardanzas;areas_c;fecha_corte';
const L = { modo: 'tabla', estudiantes: [], archivo: null, nombreArchivo: '' };

// Traducción de los mensajes técnicos de SRV-02 a lenguaje del docente
const MENSAJES = [
  [/codigo con formato inválido/, 'El código del estudiante no es válido'],
  [/codigo no existe en la sección/, 'Este estudiante no pertenece a la sección elegida'],
  [/^dias_clase debe ser un entero/, 'Los días de clase deben ser un número entero'],
  [/^inasistencias_injustificadas debe ser un entero/, 'Las faltas deben ser un número entero'],
  [/^tardanzas debe ser un entero/, 'Las tardanzas deben ser un número entero'],
  [/^areas_c debe ser un entero/, 'Los cursos con C deben ser un número entero'],
  [/dias_clase debe ser mayor que 0/, 'Los días de clase deben ser más de 0'],
  [/no puede superar dias_clase/, 'Hay más faltas que días de clase'],
  [/areas_c fuera de rango/, 'Los cursos con C deben estar entre 0 y 12'],
  [/fecha_corte/, 'La fecha de corte no es válida (use el calendario)'],
];
const amable = (m) => (MENSAJES.find(([re]) => re.test(m)) || [null, m])[1];

// Validación en el navegador (ayuda inmediata). SRV-02 vuelve a validar: es la regla que manda.
function revisarFila(f, dias) {
  const obs = [];
  for (const [k, n] of [['faltas', 'faltas'], ['tardanzas', 'tardanzas'], ['cursosC', 'cursos con C']]) {
    if (f[k] === '' || f[k] === undefined) obs.push(`Falta escribir ${n}`);
    else if (!/^\d+$/.test(String(f[k]))) obs.push(`${n[0].toUpperCase() + n.slice(1)}: escriba un número entero`);
  }
  if (/^\d+$/.test(String(f.faltas)) && Number(f.faltas) > Number(dias)) obs.push('Hay más faltas que días de clase');
  if (/^\d+$/.test(String(f.cursosC)) && Number(f.cursosC) > 12) obs.push('Máximo 12 cursos');
  return obs;
}

async function cargarEstudiantes() {
  const r = await api('GET', `/estudiantes?seccion=${encodeURIComponent($('#sec').value)}&estado=VIGENTE`);
  L.estudiantes = r.ok ? r.data.map((e) => ({ codigo: e.codigo, nombre: e.nombres, faltas: '0', tardanzas: '0', cursosC: '0' })) : [];
  if (!r.ok) toast(errorTxt(r), true);
}

function pintarTabla() {
  const dias = $('#dias').value;
  $('#datos').innerHTML = `
    <table class="tabla-lote">
      <tr><th>Estudiante</th><th>Faltas sin justificar<small>Solo las no justificadas</small></th><th>Tardanzas</th><th>Cursos con nota C<small>En el periodo</small></th><th></th></tr>
      ${L.estudiantes.map((f, i) => {
        const obs = revisarFila(f, dias);
        return `<tr class="${obs.length ? 'con-obs' : ''}" data-i="${i}">
          <td><b>${esc(f.nombre)}</b><small>${esc(f.codigo)}</small></td>
          <td><input inputmode="numeric" data-k="faltas" value="${esc(f.faltas)}" aria-label="Faltas de ${esc(f.codigo)}"></td>
          <td><input inputmode="numeric" data-k="tardanzas" value="${esc(f.tardanzas)}" aria-label="Tardanzas de ${esc(f.codigo)}"></td>
          <td><input inputmode="numeric" data-k="cursosC" value="${esc(f.cursosC)}" aria-label="Cursos con C de ${esc(f.codigo)}"></td>
          <td class="obs">${obs.length ? esc(obs.join('. ')) : '<span class="listo">Listo</span>'}</td></tr>`;
      }).join('') || '<tr><td colspan="5">No hay estudiantes con matrícula vigente en esta sección.</td></tr>'}
    </table>`;
  $('#datos').querySelectorAll('input[data-k]').forEach((inp) => inp.addEventListener('change', () => {
    const tr = inp.closest('tr');
    L.estudiantes[tr.dataset.i][inp.dataset.k] = inp.value.trim();
    pintarTabla(); actualizarResumen();
    const sig = $(`#datos tr[data-i="${tr.dataset.i}"] input[data-k="${inp.dataset.k}"]`);
    if (sig) sig.focus();
  }));
}

function pintarArchivo() {
  $('#datos').innerHTML = `
    <div class="zona-archivo" id="zona">
      <p><b>Arrastre aquí el archivo</b> o elíjalo desde su computadora.</p>
      <p class="sub">Use la plantilla: ábrala en Excel, complete los números y guárdela como <b>CSV (delimitado por comas o punto y coma)</b>.</p>
      <div class="fila" style="justify-content:center">
        <label class="boton-archivo">Elegir archivo<input type="file" id="arch" accept=".csv,text/csv" hidden></label>
        <button class="sec" id="plantilla">Descargar plantilla de la sección</button>
      </div>
    </div>
    <div id="vista-archivo"></div>`;
  $('#arch').addEventListener('change', (e) => leerArchivo(e.target.files[0]));
  const z = $('#zona');
  z.addEventListener('dragover', (e) => { e.preventDefault(); z.classList.add('encima'); });
  z.addEventListener('dragleave', () => z.classList.remove('encima'));
  z.addEventListener('drop', (e) => { e.preventDefault(); z.classList.remove('encima'); leerArchivo(e.dataTransfer.files[0]); });
  $('#plantilla').addEventListener('click', descargarPlantilla);
  if (L.archivo) previsualizarArchivo();
}

function leerArchivo(f) {
  if (!f) return;
  if (/\.xlsx?$/i.test(f.name)) return toast('Ese archivo es de Excel. En Excel elija Archivo → Guardar como → CSV y súbalo de nuevo.', true);
  const lector = new FileReader();
  lector.onload = () => { L.archivo = String(lector.result).replace(/^﻿/, ''); L.nombreArchivo = f.name; previsualizarArchivo(); actualizarResumen(); };
  lector.readAsText(f, 'utf-8');
}

function previsualizarArchivo() {
  const lineas = L.archivo.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const filas = lineas.slice(1).map((l) => l.split(/[;,]/));
  $('#vista-archivo').innerHTML = `<div class="archivo-cargado"><span><b>${esc(L.nombreArchivo)}</b>, ${filas.length} fila${filas.length === 1 ? '' : 's'}. Revise que los datos se vean bien antes de enviar.</span>
    <button class="sec" id="quitar">Quitar archivo</button></div>
    <table class="tabla-lote"><tr><th>Código</th><th>Días de clase</th><th>Faltas sin justificar</th><th>Tardanzas</th><th>Cursos con C</th><th>Fecha de corte</th></tr>
    ${filas.slice(0, 40).map((c) => `<tr data-fila>${[0, 1, 2, 3, 4, 5].map((j) => `<td>${esc(c[j] ?? '')}</td>`).join('')}</tr>`).join('')}</table>`;
  $('#quitar').addEventListener('click', () => { L.archivo = null; pintarArchivo(); actualizarResumen(); });
}

function descargarPlantilla() {
  const f = $('#fecha').value;
  const csv = '﻿' + [ENCABEZADO, ...L.estudiantes.map((e) => [e.codigo, $('#dias').value, '', '', '', f].join(';'))].join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = `plantilla_${$('#sec').value}_${$('#per').value}.csv`;
  a.click();
  URL.revokeObjectURL(a.href);
}

function csvDesdeTabla() {
  const d = $('#dias').value, f = $('#fecha').value;
  return [ENCABEZADO, ...L.estudiantes.map((e) => [e.codigo, d, e.faltas, e.tardanzas, e.cursosC, f].join(';'))].join('\n');
}

function actualizarResumen() {
  const btn = $('#enviar');
  if (L.modo === 'tabla') {
    const conObs = L.estudiantes.filter((f) => revisarFila(f, $('#dias').value).length).length;
    const diasOk = Number($('#dias').value) > 0;
    $('#resumen').innerHTML = !diasOk ? 'Escriba cuántos días de clase tuvo el periodo (paso 1).'
      : conObs ? `<b>${conObs}</b> estudiante${conObs === 1 ? '' : 's'} con datos por corregir (marcados en la tabla).`
        : `<b>${L.estudiantes.length}</b> estudiantes listos para enviar.`;
    btn.disabled = !diasOk || conObs > 0 || !L.estudiantes.length;
  } else {
    $('#resumen').innerHTML = L.archivo ? `Archivo <b>${esc(L.nombreArchivo)}</b> listo. El sistema revisará cada fila al enviarlo.` : 'Elija un archivo para continuar.';
    btn.disabled = !L.archivo;
  }
}

async function vistaLote() {
  const hoy = S.hoy || new Date().toISOString().slice(0, 10);
  $('#vista').innerHTML = `
    <h2>Registrar asistencia y notas del periodo</h2>
    <p class="sub">Con estos datos el sistema identifica a los estudiantes que necesitan apoyo y avisa a su tutor. Usted no tiene que calcular el riesgo.</p>
    <ol class="pasos-lote">
      <li class="panel"><h3>Elija la sección y el periodo</h3>
        <div class="fila">
          <label>Sección <select id="sec"><option value="3B">3.° B</option><option value="3C">3.° C</option></select></label>
          <label>Periodo <select id="per"><option value="2026-B3">2026, tercer bimestre</option><option value="2026-B4">2026, cuarto bimestre</option></select></label>
          <label>Datos hasta el día <input type="date" id="fecha" value="${esc(hoy)}"></label>
          <label>Días de clase del periodo <input id="dias" inputmode="numeric" value="40" size="4"></label>
        </div>
      </li>
      <li class="panel"><h3>Ingrese los datos de cada estudiante</h3>
        <div class="fila entre">
          <div class="selector" role="tablist">
            <button role="tab" id="m-tabla" aria-selected="true">Escribir en la tabla</button>
            <button role="tab" id="m-archivo" aria-selected="false">Subir archivo de Excel (CSV)</button>
          </div>
          <button class="sec ejemplo" id="ejemplo" title="Completa la tabla con datos inventados para probar el sistema">Llenar con datos de ejemplo</button>
        </div>
        <div id="datos"></div>
      </li>
      <li class="panel"><h3>Revise y envíe</h3>
        <div class="envio"><p id="resumen"></p><button id="enviar">Enviar datos del periodo</button></div>
        <div id="resultado"></div>
      </li>
    </ol>`;

  const modo = async (m) => {
    L.modo = m;
    $('#m-tabla').setAttribute('aria-selected', m === 'tabla');
    $('#m-archivo').setAttribute('aria-selected', m === 'archivo');
    if (m === 'tabla') pintarTabla(); else pintarArchivo();
    actualizarResumen();
  };
  const cambiarSeccion = async () => { await cargarEstudiantes(); L.archivo = null; await modo(L.modo); };
  $('#m-tabla').addEventListener('click', () => modo('tabla'));
  $('#m-archivo').addEventListener('click', () => modo('archivo'));
  $('#sec').addEventListener('change', cambiarSeccion);
  $('#dias').addEventListener('change', () => { if (L.modo === 'tabla') pintarTabla(); actualizarResumen(); });
  $('#enviar').addEventListener('click', enviarLote);
  $('#ejemplo').addEventListener('click', () => llenarEjemplo(modo));
  L.modo = 'tabla'; L.archivo = null;
  await cargarEstudiantes();
  await modo('tabla');
}

// Llenado automático SIMULADO: datos inventados y variados para probar el flujo.
// Garantiza al menos un riesgo alto, uno medio y uno bajo; el resto, sin riesgo. Cada clic genera datos distintos.
function llenarEjemplo(modo) {
  const azar = (min, max) => String(min + Math.floor(Math.random() * (max - min + 1)));
  $('#dias').value = '40';
  const orden = L.estudiantes.map((_, i) => i).sort(() => Math.random() - 0.5);
  orden.forEach((idx, pos) => {
    const e = L.estudiantes[idx];
    if (pos === 0) Object.assign(e, { faltas: azar(9, 12), tardanzas: azar(0, 3), cursosC: azar(1, 3) }); //   alto (≥ 20 % de faltas)
    else if (pos === 1) Object.assign(e, { faltas: azar(4, 7), tardanzas: azar(0, 2), cursosC: '0' }); //     medio (10 % a 19 %)
    else if (pos === 2) Object.assign(e, { faltas: azar(0, 2), tardanzas: azar(6, 9), cursosC: '0' }); //     bajo (6 o más tardanzas)
    else Object.assign(e, { faltas: azar(0, 3), tardanzas: azar(0, 4), cursosC: azar(0, 1) }); //            sin riesgo
  });
  modo('tabla');
  toast('Tabla completada con datos de ejemplo inventados. Revísela y presione "Enviar datos del periodo".');
}

async function enviarLote() {
  const csv = L.modo === 'tabla' ? csvDesdeTabla() : L.archivo;
  $('#enviar').disabled = true;
  const r = await api('POST', '/academico/lotes', { body: { seccion: $('#sec').value, periodo: $('#per').value, csv } });
  $('#enviar').disabled = false;
  const d = r.data || {};
  const errores = d.errores || [];
  const total = csv.split('\n').filter((l) => l.trim()).length - 1;
  const filaTexto = (e) => (L.modo === 'tabla' ? (L.estudiantes[e.fila - 2] || {}).nombre || e.codigo : `Fila ${e.fila} (${e.codigo || 'sin código'})`);
  if (r.ok) {
    $('#resultado').innerHTML = `<div class="resultado ok"><h4>Datos registrados</h4>
      <p>Se registraron ${d.aceptadas} estudiante${d.aceptadas === 1 ? '' : 's'} de ${esc($('#sec').selectedOptions[0].text)}. El sistema está evaluando el riesgo; si alguien necesita atención, su tutor recibirá un aviso.</p>
      ${errores.length ? `<p>${errores.length} fila(s) no se registraron:</p><ul>${errores.map((e) => `<li><b>${esc(filaTexto(e))}</b>: ${e.errores.map((m) => esc(amable(m))).join('. ')}</li>`).join('')}</ul>` : ''}
      <p class="ref">Código de seguimiento de esta carga: ${cidLink(r.cid)} (${esc(d.loteId)})</p></div>`;
    toast(`Datos registrados: ${d.aceptadas} estudiantes`);
  } else if (r.status === 422 && errores.length) {
    $('#resultado').innerHTML = `<div class="resultado error"><h4>No se registró la carga</h4>
      <p>${errores.length} de ${total} filas tienen datos por corregir y el sistema solo acepta la carga si los errores son pocos (5 % como máximo). Corrija estas filas y vuelva a enviar:</p>
      <ul>${errores.map((e) => `<li><b>${esc(filaTexto(e))}</b>: ${e.errores.map((m) => esc(amable(m))).join('. ')}</li>`).join('')}</ul>
      <p class="ref">Código de seguimiento: ${cidLink(r.cid)}</p></div>`;
  } else {
    $('#resultado').innerHTML = `<div class="resultado error"><h4>No se pudo enviar</h4><p>${esc(r.status === 503 ? 'El sistema no está disponible en este momento. Sus datos siguen en la pantalla; intente de nuevo en unos minutos.' : (d.detail || 'Revise los datos e intente nuevamente.'))}</p><p class="ref">Código de seguimiento: ${cidLink(r.cid)}</p></div>`;
  }
  $('#resultado').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

// ---------------- Casos ----------------
const NIVEL = { ALTO: 'Alto', MEDIO: 'Medio', BAJO: 'Bajo', SIN_RIESGO: 'Sin riesgo' };
// Plazo de primera atención (RN-08) contado desde la fecha del proceso (reloj simulado)
function plazoTexto(c) {
  const fin = (c.plazo || '').slice(0, 10);
  if (!['ASIGNADO', 'PENDIENTE_ASIGNACION'].includes(c.estado)) return { texto: c.estado === 'ESCALADO' ? 'Escalado' : 'Atendido', clase: '' };
  if (!fin || !S.hoy) return { texto: fin, clase: '' };
  const dias = Math.round((Date.parse(fin) - Date.parse(S.hoy)) / 86400000);
  const corta = new Date(`${fin}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' });
  if (dias < 0) return { texto: `Vencido el ${corta}`, clase: 'vencido' };
  if (dias === 0) return { texto: 'Vence hoy', clase: 'vencido' };
  return { texto: `Vence en ${dias} día${dias === 1 ? '' : 's'} (${corta})`, clase: dias <= 2 ? 'pronto' : '' };
}
async function vistaCasos() {
  const r = await api('GET', '/casos');
  if (!r.ok) return ($('#vista').innerHTML = `<div class="panel">${esc(errorTxt(r))}</div>`);
  $('#vista').innerHTML = `
    <h2>${S.user.rol === 'TUTOR' ? 'Mis casos' : S.user.rol === 'ORIENTACION' ? 'Casos derivados (escalados)' : 'Casos'}</h2>
    <p class="sub">Solo aparecen los casos con los que tienes relación (SRV-04 aplica autorización por objeto). La banda de color indica el nivel de riesgo.</p>
    <div class="tiras">${r.data.map((c) => {
      const p = plazoTexto(c);
      return `<button class="tira ${esc(c.nivel)}" data-c="${esc(c.casoId)}">
        <div class="banda"></div>
        <div class="codigo">${esc(c.casoId)}<small>${esc(c.codigo)}</small></div>
        <div class="dato">Riesgo ${esc(NIVEL[c.nivel] || c.nivel).toLowerCase()}<b>Tutor ${esc(c.responsableId)}</b></div>
        <div class="dato">Estado<b>${badge(c.estado)}</b></div>
        <div class="dato plazo">Primera atención<b class="${p.clase}">${esc(p.texto)}</b></div>
      </button>`;
    }).join('') || '<div class="vacio">No tienes casos asignados. Cuando se cargue un lote con estudiantes en riesgo, aparecerán aquí.</div>'}</div>`;
  document.querySelectorAll('.tira[data-c]').forEach((t) => t.addEventListener('click', () => ir('caso', t.dataset.c)));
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
