'use strict';
// Portal web (capa 1 del APF3): NO contiene reglas de negocio ni accede a bases de datos;
// todo pasa por el API Gateway con el token JWT. El token (y, en modo demostración, la contraseña
// de prueba para cambiar de perfil) se guardan solo en memoria.

const S = { token: null, user: null, vista: null, arg: null, timer: null, hoy: null, tecnico: false, pwd: null, nombres: {}, estudiantes: [] };
const $ = (sel) => document.querySelector(sel);
const $$ = (sel) => [...document.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nuevaClave = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());
const fecha = (iso) => (iso ? new Date(iso).toLocaleString('es-PE', { dateStyle: 'short', timeStyle: 'short' }) : '');
const hora = (iso) => (iso ? new Date(iso).toLocaleTimeString('es-PE', { hour12: false }) + '.' + String(new Date(iso).getMilliseconds()).padStart(3, '0') : '');
const dia = (ymd) => (ymd ? new Date(`${String(ymd).slice(0, 10)}T12:00:00`).toLocaleDateString('es-PE', { day: 'numeric', month: 'short' }) : '');
// Fecha de un instante (ISO con hora) en la zona del colegio; dia() es para fechas sin hora (AAAA-MM-DD)
const diaDe = (iso) => (iso ? new Date(iso).toLocaleDateString('es-PE', { day: 'numeric', month: 'short', timeZone: 'America/Lima' }) : '');
const nombre = (codigo) => S.nombres[codigo] || codigo;
const tec = (html) => (S.tecnico ? html : '');
// Quita referencias técnicas (C-04, RN-09, E-03…) de los textos que ven los usuarios no técnicos
const llano = (t) => (S.tecnico ? t : String(t || '').replace(/\s*\((?:C|RN|E)-\d+[^)]*\)/g, '').replace(/\bRN-\d+:\s*/g, '')
  .replace(/\s*(?:desde )?\b(?:IN|LT)-\d+\b/g, '').replace(/\briesgo (ALTO|MEDIO|BAJO)\b/g, (_, n) => `riesgo ${n.toLowerCase()}`)
  .replace(/\b(\d{4}-\d{2}-\d{2})(?:T[\d:.\-+Z]+)?\b/g, (_, f) => dia(f)).replace(/\.\./g, '.'));
// Tutor por su sección (los códigos TUT-0xx son internos)
const tutor = (id) => { const e = S.estudiantes.find((x) => x.tutorId === id); return e ? `tutor de ${SECCION(e.seccion)}` : (id || 'sin tutor'); };
// Motivo de espera del orquestador en lenguaje del usuario
function motivoLlano(m) {
  if (!m || S.tecnico) return m || '';
  if (/SRV-02|indicadores/i.test(m)) return 'La fuente de datos académicos no responde; se reintentará';
  if (/fecha de corte|RN-02|actualizad/i.test(m)) return 'Faltan datos actualizados del periodo';
  if (/SRV-04/.test(m)) return 'El registro de casos no responde; se reintentará';
  if (/SRV-01/.test(m)) return 'El registro de estudiantes no responde; se reintentará';
  if (/SRV-03/.test(m)) return 'La evaluación de riesgo no responde; se reintentará';
  if (/token|srv08/i.test(m)) return 'El servicio de identidad no responde; se reintentará';
  return 'Se reintentará automáticamente';
}

// Vocabulario del usuario (no del sistema)
const ETQ = {
  ALTO: 'Riesgo alto', MEDIO: 'Riesgo medio', BAJO: 'Riesgo bajo', SIN_RIESGO: 'Sin riesgo',
  PENDIENTE_ASIGNACION: 'Pendiente de asignar', ASIGNADO: 'Sin atender', EN_ATENCION: 'En atención', EN_SEGUIMIENTO: 'En seguimiento',
  ESCALADO: 'Derivado', CERRADO: 'Cerrado',
  INICIADA: 'Evaluando', EN_ESPERA_DATOS: 'Esperando datos', ESPERANDO_ATENCION: 'Esperando al tutor', PLAZO_VENCIDO: 'Plazo vencido',
  REVISION_PROGRAMADA: 'Revisión programada', FINALIZADA_SIN_CASO: 'Sin caso', FINALIZADA_NO_APLICA: 'No evaluado',
  FINALIZADA_CASO_EXISTENTE: 'Ya tenía caso', FINALIZADA_CERRADO: 'Caso cerrado', FINALIZADA_ESCALADO: 'Caso derivado',
  ENTREVISTA: 'Entrevista con el estudiante', LLAMADA: 'Llamada a la familia', TUTORIA: 'Tutoría individual',
  REUNION_FAMILIA: 'Reunión con la familia', DERIVACION: 'Atención especializada',
};
const badge = (v) => (v ? `<span class="badge b-${esc(v)}"${S.tecnico ? ` title="${esc(v)}"` : ''}>${esc(ETQ[v] || v)}</span>` : '');
const cidLink = (c) => (c && S.tecnico ? (S.user.rol === 'ADMIN' ? `<a class="cid" data-cid="${esc(c)}">${esc(c)}</a>` : `<code>${esc(c)}</code>`) : '');

function toast(msg, error) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = error ? 'error' : '';
  t.hidden = false;
  clearTimeout(toast.t);
  toast.t = setTimeout(() => { t.hidden = true; }, 5000);
}

async function api(metodo, ruta, { body, headers = {} } = {}) {
  const h = { 'content-type': 'application/json', ...headers };
  if (S.token) h.authorization = `Bearer ${S.token}`;
  const r = await fetch(`/api/v1${ruta}`, { method: metodo, headers: h, body: body ? JSON.stringify(body) : undefined });
  const txt = await r.text();
  let data = null;
  try { data = txt ? JSON.parse(txt) : null; } catch { data = txt; }
  if (r.status === 401 && S.token && ruta !== '/auth/login') { cerrarSesion(); toast('La sesión venció. Vuelva a ingresar.', true); }
  return { ok: r.ok, status: r.status, data, cid: r.headers.get('x-correlation-id'), replay: r.headers.get('idempotent-replayed') };
}
// Lista segura: si un servicio responde con error (caído, sesión vencida, límite), la pantalla recibe [] y no se rompe
const comoLista = (r) => (r && r.ok && Array.isArray(r.data) ? r.data : []);
const errorTxt = (r) => `${(r.data && (r.data.detail || r.data.title)) || 'No se pudo completar la acción'}${S.tecnico ? ` (HTTP ${r.status}, ${r.cid})` : ''}`;

// ---------------- Menú, navegación y refresco ----------------
// Pocas pantallas por rol: solo lo que cada persona usa (revisión del 29/11)
const MENU = {
  DOCENTE: [['Datos del periodo', 'lote']],
  TUTOR: [['Mi sección', 'inicio'], ['Avisos', 'bandeja']],
  ORIENTACION: [['Casos derivados', 'casos'], ['Avisos', 'bandeja']],
  DIRECTIVO: [['Panel', 'panel'], ['Casos', 'casos'], ['Estudiantes', 'estudiantes'], ['Avisos', 'bandeja']],
  ADMIN: [['Centro de control', 'control'], ['Trazabilidad', 'traza'], ['Auditoría', 'auditoria']],
};
const ROL = { DOCENTE: 'Docente', TUTOR: 'Tutoría', ORIENTACION: 'Orientación', DIRECTIVO: 'Equipo directivo', ADMIN: 'Administración' };
// Vistas que se actualizan solas. UN solo temporizador a la vez (se limpia al cambiar de vista).
const REFRESCO = { bandeja: 6000, panel: 6000, control: 2000, inicio: 6000 };

function pintarMenu() {
  const m = $('#menu');
  m.hidden = false;
  $('main').classList.remove('sin-menu');
  // Persona con varios roles (p. ej. docente que también es tutor): elige con cuál trabaja, sin volver a ingresar
  const roles = S.user.roles || [S.user.rol];
  const selector = roles.length > 1 ? `<div class="roles" role="group" aria-label="Rol con el que trabaja"><span>Trabajar como</span>${roles.map((r) =>
    `<button data-rol="${r}" aria-pressed="${r === S.user.rol}">${esc(rolCorto(r))}</button>`).join('')}</div>` : '';
  m.innerHTML = `<div class="grupo">${ROL[S.user.rol]}</div><div class="quien">${esc(S.user.nombre && S.user.nombre !== ROL[S.user.rol] ? S.user.nombre : S.user.sub)}</div>${selector}`
    + MENU[S.user.rol].map(([t, v]) => `<button data-v="${v}">${t}${v === 'bandeja' ? ' <span class="contador" id="noLeidos" hidden></span>' : ''}</button>`).join('');
  m.querySelectorAll('button[data-v]').forEach((b) => b.addEventListener('click', () => ir(b.dataset.v)));
  m.querySelectorAll('button[data-rol]').forEach((b) => b.addEventListener('click', () => cambiarRol(b.dataset.rol)));
}
const rolCorto = (r) => (r === 'TUTOR' && S.user.seccion ? `Tutor de ${SECCION(S.user.seccion)}` : ROL[r]);

async function cambiarRol(rol) {
  if (rol === S.user.rol) return;
  clearInterval(S.timer);
  const r = await api('POST', '/auth/rol', { body: { rol } });
  if (!r.ok) return toast(errorTxt(r), true);
  await aplicarSesion(r.data);
  toast(`Ahora trabaja como ${rolCorto(rol).toLowerCase()}.`);
}

function ir(vista, arg) {
  S.vista = vista; S.arg = arg;
  clearInterval(S.timer); S.timer = null;
  $$('#menu button').forEach((b) => b.classList.toggle('activo', b.dataset.v === vista || (vista === 'caso' && ['casos', 'inicio'].includes(b.dataset.v))));
  // Estado "cargando": el CSS lo muestra solo si la vista tarda más de un instante (sin parpadeo en cargas rápidas)
  const v = $('#vista');
  v.setAttribute('aria-busy', 'true');
  Promise.resolve(VISTAS[vista](arg)).catch((e) => toast(`No se pudo mostrar la pantalla: ${e.message}`, true))
    .finally(() => { if (S.vista === vista) v.removeAttribute('aria-busy'); });
  if (REFRESCO[vista]) {
    S.timer = setInterval(() => { if (S.vista === vista && !document.hidden) Promise.resolve(VISTAS[vista](arg, true)).catch(() => {}); }, REFRESCO[vista]);
  }
}

// Sesión deslizante: el token dura 15 min (sección 11.2); faltando 4 min se renueva sin interrumpir al usuario
const venceEn = (t) => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 - Date.now(); } catch { return 0; } };
async function renovarSesion() {
  if (!S.token || venceEn(S.token) > 4 * 60_000) return;
  const r = await api('POST', '/auth/renovar');
  if (r.ok) S.token = r.data.access_token;
}

async function actualizarCabecera() {
  if (!S.token) return;
  await renovarSesion();
  const r = await api('GET', '/orq/reloj');
  if (r.ok) {
    S.hoy = r.data.fechaLima;
    $('#reloj').innerHTML = `Hoy <b>${esc(dia(r.data.fechaLima))}</b>${r.data.offsetDias ? ` <span title="Reloj adelantado para la demostración">(+${r.data.offsetDias} d)</span>` : ''}`;
  }
  if (!['ADMIN', 'DOCENTE'].includes(S.user.rol)) {
    const n = await api('GET', '/notificaciones');
    const c = comoLista(n).filter((x) => !x.leida).length;
    const el = $('#noLeidos');
    if (el) { el.textContent = c; el.hidden = !c; }
  }
}

// ---------------- Sesión ----------------
async function entrarComo(username, password) {
  const r = await api('POST', '/auth/login', { body: { username, password } });
  if (!r.ok) return r;
  S.pwd = password; // solo en memoria: permite cambiar de perfil de prueba durante la demostración
  await aplicarSesion(r.data);
  return r;
}

// Deja lista la sesión con el token recibido (al ingresar o al cambiar de rol activo)
async function aplicarSesion(data) {
  S.token = data.access_token;
  S.user = data.usuario;
  S.nombres = {};
  S.estudiantes = [];
  if (S.user.rol !== 'ADMIN') {
    const e = await api('GET', '/estudiantes');
    if (e.ok) { S.estudiantes = e.data; e.data.forEach((x) => { S.nombres[x.codigo] = x.nombres; }); }
  }
  $('#usuario').innerHTML = ''; // el selector "Ver como" ya muestra el perfil
  $('#toast').hidden = true;
  $('#salir').hidden = false;
  $('#demo').hidden = false;
  $('#cambiar').value = S.user.sub;
  S.tecnico = S.user.rol === 'ADMIN' || !!S.tecnicoManual;
  $('#tecnico').checked = S.tecnico;
  pintarMenu();
  await actualizarCabecera();
  ir(MENU[S.user.rol][0][1]);
}

async function vistaLogin() {
  $('#menu').hidden = true;
  $('main').classList.add('sin-menu');
  const [r, ayuda] = await Promise.all([api('GET', '/auth/usuarios-demo'), api('GET', '/auth/ayuda')]);
  const usuarios = r.ok ? r.data : [];
  S.usuariosDemo = usuarios;
  $('#cambiar').innerHTML = usuarios.map((u) => `<option value="${esc(u.username)}">${esc(u.nombre)}</option>`).join('');
  const demo = ayuda.ok && ayuda.data.contrasenaDemo;
  $('#vista').innerHTML = `
    <div class="acceso">
      <section class="lado">
        <h1>Ninguna alerta sin responsable</h1>
        <p>Cada estudiante con riesgo medio o alto recibe un tutor responsable, un plazo de atención y un historial que se puede revisar.</p>
        <ol>
          <li><span>El docente registra los datos del periodo<small>Faltas, tardanzas y cursos con nota C</small></span></li>
          <li><span>El sistema evalúa el riesgo<small>Con reglas acordadas por tutoría y orientación</small></span></li>
          <li><span>Se abre un caso con responsable y plazo<small>3 días hábiles si es alto, 5 si es medio</small></span></li>
          <li><span>El tutor atiende y registra acuerdos<small>Entrevistas, llamadas y reuniones con la familia</small></span></li>
          <li><span>Seguimiento cada 15 días<small>Se cierra si mejora o se deriva si no</small></span></li>
        </ol>
      </section>
      <section class="form">
        <h2>Ingresar</h2>
        <p class="sub">${demo ? `Elija su perfil. Contraseña: <b>${esc(demo)}</b>.` : 'Elija su perfil y escriba su contraseña.'}</p>
        <div class="usuarios">${usuarios.map((u) => `<button data-u="${esc(u.username)}">${esc(u.nombre)}<small>${esc(u.username)}${(u.roles || []).length > 1 ? ', también docente' : ''}</small></button>`).join('')}</div>
        <div class="fila">
          <label>Usuario <input id="lu" autocomplete="username"></label>
          <label>Contraseña <input id="lp" type="password" autocomplete="current-password"${demo ? ` value="${esc(demo)}"` : ''}></label>
          <button id="lb">Ingresar</button>
        </div>
      </section>
    </div>`;
  $$('.usuarios button').forEach((b) => b.addEventListener('click', () => {
    $$('.usuarios button').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    $('#lu').value = b.dataset.u;
    if ($('#lp').value) entrar(); else $('#lp').focus();
  }));
  const entrar = async () => {
    const r2 = await entrarComo($('#lu').value.trim(), $('#lp').value);
    if (!r2.ok) toast(r2.status === 429 ? 'Demasiados intentos. Espere unos minutos.' : 'Usuario o contraseña incorrectos.', true);
  };
  $('#lb').addEventListener('click', entrar);
  $('#lp').addEventListener('keydown', (e) => e.key === 'Enter' && entrar());
}

function cerrarSesion() {
  S.token = null; S.user = null; S.pwd = null;
  clearInterval(S.timer);
  $('#usuario').textContent = ''; $('#reloj').textContent = ''; $('#salir').hidden = true; $('#demo').hidden = true; $('#confirmar-reinicio').hidden = true;
  vistaLogin();
}

// ---------------- Docente: datos del periodo ----------------
// Pensada para docentes sin formación técnica: la tabla ya trae a los estudiantes de la sección y solo se
// escriben números. Por debajo se arma el mismo CSV que recibe SRV-02 (el contrato no cambia).
const ENCABEZADO = 'codigo;dias_clase;inasistencias_injustificadas;tardanzas;areas_c;fecha_corte';
const L = { modo: 'tabla', estudiantes: [], archivo: null, nombreArchivo: '', confirmado: false, enviado: false };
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
  [/fecha_corte/, 'La fecha no es válida (use el calendario)'],
];
const amable = (m) => (MENSAJES.find(([re]) => re.test(m)) || [null, m])[1];
const PERIODOS = { '2026-B3': 'tercer bimestre 2026', '2026-B4': 'cuarto bimestre 2026' }; // nombres para el historial de envíos
const SECCION = (s) => (s ? `${s[0]}.° ${s.slice(1)}` : '');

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
  L.estudiantes = r.ok ? r.data.map((e) => ({ codigo: e.codigo, nombre: e.nombres, tutorId: e.tutorId, faltas: '0', tardanzas: '0', cursosC: '0' })) : [];
  if (!r.ok) toast(errorTxt(r), true);
}

function cambioDatos() { L.enviado = false; L.confirmado = false; $('#resultado').innerHTML = ''; }

function pintarTabla() {
  const dias = $('#dias').value;
  $('#datos').innerHTML = `<div class="desliza"><table class="tabla-lote">
      <tr><th>Estudiante</th><th>Faltas sin justificar<small>Solo las no justificadas</small></th><th>Tardanzas</th><th>Cursos con nota C<small>En el periodo</small></th><th></th></tr>
      ${L.estudiantes.map((f, i) => {
        const obs = revisarFila(f, dias);
        const sinTutor = !f.tutorId;
        return `<tr class="${obs.length ? 'con-obs' : ''}" data-i="${i}">
          <td><b>${esc(f.nombre)}</b><small>${esc(f.codigo)}</small></td>
          <td><input inputmode="numeric" data-k="faltas" value="${esc(f.faltas)}" aria-label="Faltas de ${esc(f.nombre)}"></td>
          <td><input inputmode="numeric" data-k="tardanzas" value="${esc(f.tardanzas)}" aria-label="Tardanzas de ${esc(f.nombre)}"></td>
          <td><input inputmode="numeric" data-k="cursosC" value="${esc(f.cursosC)}" aria-label="Cursos con C de ${esc(f.nombre)}"></td>
          <td class="obs">${obs.length ? esc(obs.join('. ')) : sinTutor ? '<span class="aviso-fila">Sin tutor asignado: no se evaluará hasta que dirección le asigne uno</span>' : '<span class="listo">Listo</span>'}</td></tr>`;
      }).join('') || '<tr><td colspan="5">No hay estudiantes con matrícula vigente en esta sección.</td></tr>'}
    </table></div>`;
  $$('#datos input[data-k]').forEach((inp) => inp.addEventListener('change', () => {
    const tr = inp.closest('tr');
    L.estudiantes[tr.dataset.i][inp.dataset.k] = inp.value.trim();
    cambioDatos(); pintarTabla(); actualizarResumen();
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
  if (/\.xlsx?$/i.test(f.name)) return toast('Ese archivo es de Excel. En Excel elija Archivo, Guardar como, CSV, y súbalo de nuevo.', true);
  const lector = new FileReader();
  lector.onload = () => { L.archivo = String(lector.result).replace(/^﻿/, ''); L.nombreArchivo = f.name; cambioDatos(); previsualizarArchivo(); actualizarResumen(); };
  lector.readAsText(f, 'utf-8');
}

function previsualizarArchivo() {
  const lineas = L.archivo.replace(/\r/g, '').split('\n').filter((l) => l.trim());
  const filas = lineas.slice(1).map((l) => l.split(/[;,]/));
  $('#vista-archivo').innerHTML = `<div class="archivo-cargado"><span><b>${esc(L.nombreArchivo)}</b>, ${filas.length} fila${filas.length === 1 ? '' : 's'}. Revise que los datos se vean bien antes de enviar.</span>
    <button class="sec" id="quitar">Quitar archivo</button></div>
    <div class="desliza"><table class="tabla-lote"><tr><th>Fila</th><th>Estudiante</th><th>Días de clase</th><th>Faltas sin justificar</th><th>Tardanzas</th><th>Cursos con C</th><th>Fecha</th></tr>
    ${filas.slice(0, 40).map((c, i) => `<tr data-fila="${i + 2}"><td>${i + 2}</td><td>${esc(S.nombres[c[0]] || c[0] || '')}<small>${esc(c[0] || '')}</small></td>${[1, 2, 3, 4, 5].map((j) => `<td>${esc(c[j] ?? '')}</td>`).join('')}</tr>`).join('')}</table></div>`;
  $('#quitar').addEventListener('click', () => { L.archivo = null; cambioDatos(); pintarArchivo(); actualizarResumen(); });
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

const csvDesdeTabla = () => [ENCABEZADO, ...L.estudiantes.map((e) => [e.codigo, $('#dias').value, e.faltas, e.tardanzas, e.cursosC, $('#fecha').value].join(';'))].join('\n');

function actualizarResumen() {
  const btn = $('#enviar');
  if (L.modo === 'tabla') {
    const conObs = L.estudiantes.filter((f) => revisarFila(f, $('#dias').value).length).length;
    const diasOk = Number($('#dias').value) > 0;
    const todoCero = L.estudiantes.length && L.estudiantes.every((f) => +f.faltas === 0 && +f.tardanzas === 0 && +f.cursosC === 0);
    $('#resumen').innerHTML = L.enviado ? 'Datos enviados. Si cambia algún número podrá enviar una actualización.'
      : !diasOk ? 'Escriba cuántos días de clase tuvo el periodo (paso 1).'
        : conObs ? `<b>${conObs}</b> estudiante${conObs === 1 ? '' : 's'} con datos por corregir (marcados en la tabla).`
          : todoCero ? `<b>${L.estudiantes.length}</b> estudiantes, todos con 0 faltas, 0 tardanzas y 0 cursos con C. Verifique que sea correcto antes de enviar.`
            : `<b>${L.estudiantes.length}</b> estudiantes listos para enviar.`;
    btn.disabled = L.enviado || !diasOk || conObs > 0 || !L.estudiantes.length;
  } else {
    $('#resumen').innerHTML = L.enviado ? 'Archivo enviado.' : L.archivo ? `Archivo <b>${esc(L.nombreArchivo)}</b> listo. El sistema revisará cada fila al enviarlo.` : 'Elija un archivo para continuar.';
    btn.disabled = L.enviado || !L.archivo;
  }
}

async function vistaLote() {
  $('#vista').innerHTML = `
    <h2>Registrar datos del periodo</h2>
    <p class="sub">Con estos datos el sistema identifica a los estudiantes que necesitan apoyo y avisa a su tutor. Usted no tiene que calcular el riesgo.</p>
    <ol class="pasos-lote">
      <li class="panel"><h3>Elija la sección y el periodo</h3>
        <div class="fila">
          <label>Sección <select id="sec"><option value="3B">3.° B</option><option value="3C">3.° C</option></select></label>
          <label>Periodo <select id="per"></select></label>
          <label>Datos hasta <input id="fechaTxt" readonly class="solo-lectura"><input type="hidden" id="fecha"></label>
          <label>Días de clase dictados <input id="dias" inputmode="numeric" size="4"></label>
        </div>
        <p class="ayuda" id="ayuda-dias"></p>
      </li>
      <li class="panel"><h3>Ingrese los datos de cada estudiante</h3>
        <div class="fila entre">
          <div class="selector" role="tablist">
            <button role="tab" id="m-tabla" aria-selected="true">Escribir en la tabla</button>
            <button role="tab" id="m-archivo" aria-selected="false">Subir archivo de Excel (CSV)</button>
          </div>
          <button class="sec ejemplo" id="ejemplo" title="Completa la tabla automáticamente">Llenar con datos de ejemplo</button>
        </div>
        <div id="datos"></div>
      </li>
      <li class="panel"><h3>Revise y envíe</h3>
        <div class="envio"><p id="resumen"></p><button id="enviar">Enviar datos del periodo</button></div>
        <div id="resultado"></div>
      </li>
    </ol>
    <h3 class="titulo-seccion">Sus envíos anteriores</h3><div id="envios"></div>`;
  const modo = (m) => {
    L.modo = m;
    $('#m-tabla').setAttribute('aria-selected', m === 'tabla');
    $('#m-archivo').setAttribute('aria-selected', m === 'archivo');
    if (m === 'tabla') pintarTabla(); else pintarArchivo();
    actualizarResumen();
  };
  $('#m-tabla').addEventListener('click', () => modo('tabla'));
  $('#m-archivo').addEventListener('click', () => modo('archivo'));
  $('#sec').addEventListener('change', async () => { await cargarEstudiantes(); L.archivo = null; cambioDatos(); modo(L.modo); });
  $('#per').addEventListener('change', () => { aplicarPeriodo(); cambioDatos(); if (L.modo === 'tabla') pintarTabla(); actualizarResumen(); });
  $('#dias').addEventListener('change', () => { cambioDatos(); if (L.modo === 'tabla') pintarTabla(); actualizarResumen(); });
  $('#enviar').addEventListener('click', enviarLote);
  $('#ejemplo').addEventListener('click', () => llenarEjemplo(modo));
  Object.assign(L, { modo: 'tabla', archivo: null, enviado: false, confirmado: false });
  // Calendario escolar (SRV-02): la fecha de corte y los días de clase se calculan solos
  const hoy = S.hoy || new Date().toISOString().slice(0, 10);
  const per = await api('GET', `/academico/periodos?hoy=${encodeURIComponent(hoy)}`);
  L.periodos = per.ok && Array.isArray(per.data) ? per.data.filter((p) => p.iniciado) : [];
  if (!L.periodos.length) {
    // Sin calendario (por ejemplo, el servidor no se reinició tras actualizar): valores por defecto editables
    L.periodos = [{ id: '2026-B4', nombre: 'Cuarto bimestre 2026', fechaCorte: hoy, diasClase: '', inicio: null, sinCalendario: true, actual: true }];
  }
  $('#per').innerHTML = L.periodos.map((p) => `<option value="${esc(p.id)}"${p.actual ? ' selected' : ''}>${esc(p.nombre)}</option>`).join('');
  aplicarPeriodo();
  await cargarEstudiantes();
  modo('tabla');
  pintarEnvios();
}

function aplicarPeriodo() {
  const p = (L.periodos || []).find((x) => x.id === $('#per').value);
  if (!p) return;
  $('#fecha').value = p.fechaCorte;
  $('#fechaTxt').value = p.fechaCorte === S.hoy ? `Hoy, ${dia(p.fechaCorte)}` : `${dia(p.fechaCorte)} (fin del periodo)`;
  $('#dias').value = p.diasClase;
  if (p.sinCalendario) {
    $('#ayuda-dias').innerHTML = 'No se pudo consultar el calendario escolar. Si acaba de actualizar el sistema, reinicie el servidor (Ctrl + C y npm start). Mientras tanto, escriba cuántos días de clase se dictaron.';
    return;
  }
  $('#ayuda-dias').innerHTML = `Calculado con el calendario escolar: <b>${p.diasClase} días de clase</b> desde el ${esc(dia(p.inicio))} (lunes a viernes, sin feriados). Si se suspendieron clases algún día, corrija el número. `
    + `Envíe los datos <b>acumulados cada semana</b>: así una racha de faltas se detecta en días, sin esperar al fin del periodo. Con ${p.diasClase} días, ${Math.ceil(p.diasClase * 0.1)} faltas sin justificar ya son riesgo medio y ${Math.ceil(p.diasClase * 0.2)}, riesgo alto.`;
}

// Llenado automático SIMULADO: al menos un riesgo alto, uno medio y uno bajo; el resto sin riesgo.
function llenarEjemplo(modo) {
  const azar = (min, max) => String(min + Math.floor(Math.random() * (Math.max(max, min) - min + 1)));
  const d = Math.max(1, Number($('#dias').value) || 1);
  const pct = (x) => Math.round(d * x);
  const orden = L.estudiantes.map((_, i) => i).filter((i) => L.estudiantes[i].tutorId).sort(() => Math.random() - 0.5);
  L.estudiantes.forEach((e) => Object.assign(e, { faltas: azar(0, Math.floor(d * 0.08)), tardanzas: azar(0, 4), cursosC: azar(0, 1) }));
  if (orden[0] !== undefined) Object.assign(L.estudiantes[orden[0]], { faltas: azar(Math.ceil(d * 0.22), pct(0.3)), tardanzas: azar(0, 3), cursosC: azar(1, 3) });
  if (orden[1] !== undefined) Object.assign(L.estudiantes[orden[1]], { faltas: azar(Math.ceil(d * 0.11), Math.floor(d * 0.18)), tardanzas: azar(0, 2), cursosC: '0' });
  if (orden[2] !== undefined) Object.assign(L.estudiantes[orden[2]], { faltas: azar(0, Math.floor(d * 0.06)), tardanzas: azar(6, 9), cursosC: '0' });
  cambioDatos();
  modo('tabla');
  toast('Tabla completada. Revísela y presione "Enviar datos del periodo".');
}

function resultadoLote(l, cargando, nota) {
  const lista = (cods) => cods.map((c) => esc(nombre(c))).join(', ');
  const evaluados = l.alto.length + l.medio.length + l.bajo.length;
  return `<div class="resultado-lote">
    <div class="cifras">
      <div class="c-alto"><b>${l.alto.length}</b><span>riesgo alto</span></div>
      <div class="c-medio"><b>${l.medio.length}</b><span>riesgo medio</span></div>
      <div class="c-bajo"><b>${l.bajo.length}</b><span>riesgo bajo</span></div>
      <div><b>${cargando && !evaluados ? '…' : l.sinAlerta}</b><span>sin alerta nueva</span></div>
    </div>
    ${nota ? '<p class="ref">Los estudiantes que ya tenían un caso abierto siguen con su seguimiento; los nuevos datos se usan en su próxima revisión.</p>' : ''}
    ${l.alto.length || l.medio.length ? `<p><b>Se abrió un caso y se avisó a su tutor:</b> ${lista([...l.alto, ...l.medio])}.</p>` : ''}
    ${l.bajo.length ? `<p><b>En observación, sin caso:</b> ${lista(l.bajo)}.</p>` : ''}
    ${cargando ? '<p class="ref">El sistema sigue evaluando; esta información se completa sola en unos segundos.</p>' : ''}
  </div>`;
}

async function enviarLote() {
  const sec = $('#sec').value, per = $('#per').value;
  if (!L.confirmado) {
    const previos = await api('GET', '/reportes/lotes');
    const prev = previos.ok && previos.data.find((x) => x.seccion === sec && x.periodo === per);
    if (prev) {
      $('#resultado').innerHTML = `<div class="resultado aviso"><h4>Ya envió datos de ${SECCION(sec)} para el ${PERIODOS[per]}</h4>
        <p>El envío anterior fue el ${esc(fecha(prev.ocurridoEn))}. Si envía de nuevo, los números nuevos reemplazan a los anteriores y el sistema vuelve a evaluar.</p>
        <div class="fila"><button id="confirmar">Enviar actualización</button><button class="sec" id="cancelar">Cancelar</button></div></div>`;
      $('#confirmar').addEventListener('click', () => { L.confirmado = true; enviarLote(); });
      $('#cancelar').addEventListener('click', () => { $('#resultado').innerHTML = ''; });
      return;
    }
  }
  const csv = L.modo === 'tabla' ? csvDesdeTabla() : L.archivo;
  const total = csv.split('\n').filter((l) => l.trim()).length - 1;
  $('#enviar').disabled = true;
  $('#resultado').innerHTML = '<p class="ref">Enviando…</p>';
  const r = await api('POST', '/academico/lotes', { body: { seccion: sec, periodo: per, csv } });
  L.confirmado = false;
  const d = r.data || {};
  const errores = d.errores || [];
  const filaTexto = (e) => (L.modo === 'tabla' ? (L.estudiantes[e.fila - 2] || {}).nombre || e.codigo : `Fila ${e.fila} (${nombre(e.codigo) || 'sin código'})`);
  if (r.ok) {
    L.enviado = true;
    actualizarResumen();
    const pintar = (l, cargando) => {
      $('#resultado').innerHTML = `<div class="resultado ok"><h4>Datos registrados: ${d.aceptadas} estudiante${d.aceptadas === 1 ? '' : 's'} de ${SECCION(sec)}</h4>
        ${l ? resultadoLote(l, cargando, true) : '<p class="ref">El sistema está evaluando el riesgo…</p>'}
        ${errores.length ? `<p>${errores.length} fila(s) no se registraron:</p><ul>${errores.map((e) => `<li><b>${esc(filaTexto(e))}</b>: ${e.errores.map((m) => esc(amable(m))).join('. ')}</li>`).join('')}</ul>` : ''}
        ${tec(`<p class="ref">Carga ${esc(d.loteId)}, correlationId ${cidLink(r.cid)}</p>`)}</div>`;
    };
    pintar(null, true);
    // El resultado llega por eventos (consistencia eventual): se consulta unos segundos hasta que se estabiliza
    let anterior = '';
    let estable = false;
    for (let i = 0; i < 12; i++) {
      await new Promise((ok) => setTimeout(ok, 1200));
      if (S.vista !== 'lote') return;
      const q = await api('GET', '/reportes/lotes');
      const l = q.ok && q.data.find((x) => x.loteId === d.loteId);
      if (!l) continue;
      const firma = JSON.stringify([l.alto, l.medio, l.bajo]);
      estable = firma === anterior && (l.alto.length + l.medio.length + l.bajo.length) > 0;
      pintar(l, !estable);
      if (estable) { pintarEnvios(); break; }
      anterior = firma;
    }
    if (!estable && S.vista === 'lote') {
      const nota = document.createElement('p');
      nota.className = 'aviso-fila';
      nota.textContent = 'Algunos estudiantes siguen en evaluación (por ejemplo, porque un servicio no responde y el sistema está reintentando). El resultado se completará en "Mis cargas".';
      const cont = $('#resultado .resultado');
      if (cont) cont.appendChild(nota);
    }
  } else if (r.status === 422 && errores.length) {
    $('#enviar').disabled = false;
    $('#resultado').innerHTML = `<div class="resultado error"><h4>No se registró la carga</h4>
      <p>${errores.length} de ${total} filas tienen datos por corregir. El sistema solo acepta la carga si los errores son pocos (5 % como máximo). Corrija estas filas y vuelva a enviar:</p>
      <ul>${errores.map((e) => `<li><b>${esc(filaTexto(e))}</b>: ${e.errores.map((m) => esc(amable(m))).join('. ')}</li>`).join('')}</ul>
      ${tec(`<p class="ref">HTTP 422, correlationId ${cidLink(r.cid)}</p>`)}</div>`;
    errores.forEach((e) => { const tr = $(`#datos tr[data-fila="${e.fila}"]`); if (tr) tr.classList.add('con-obs'); });
  } else {
    $('#enviar').disabled = false;
    $('#resultado').innerHTML = `<div class="resultado error"><h4>No se pudo enviar</h4><p>${esc(r.status === 503 ? 'El sistema no está disponible en este momento. Sus datos siguen en la pantalla; intente de nuevo en unos minutos.' : errorTxt(r))}</p></div>`;
  }
}

async function pintarEnvios() {
  const r = await api('GET', '/reportes/lotes');
  if (!$('#envios')) return;
  $('#envios').innerHTML = comoLista(r).slice(0, 6).map((l) => `<div class="panel envio-ant"><div><b>${SECCION(l.seccion)}, ${esc(PERIODOS[l.periodo] || l.periodo)}</b>
    <span class="ref"> enviado el ${esc(fecha(l.ocurridoEn))}, ${l.total} estudiantes${tec(`, ${esc(l.loteId)}`)}</span></div>${resultadoLote(l, false)}</div>`).join('')
    || '<div class="vacio">Aún no ha enviado datos en este periodo.</div>';
}

// ---------------- Casos ----------------
function plazoTexto(c) {
  const fin = (c.plazo || '').slice(0, 10);
  if (c.estado === 'ESCALADO') return { texto: 'Derivado a orientación', clase: '' };
  if (c.estado === 'CERRADO') return { texto: 'Cerrado', clase: '' };
  if (c.estado !== 'ASIGNADO') return { texto: 'Atendido', clase: 'ok' };
  if (!fin || !S.hoy) return { texto: dia(fin), clase: '' };
  const dias = Math.round((Date.parse(fin) - Date.parse(S.hoy)) / 86400000);
  if (dias < 0) return { texto: `Venció el ${dia(fin)}`, clase: 'vencido' };
  if (dias === 0) return { texto: 'Vence hoy', clase: 'pronto' };
  return { texto: `Vence en ${dias} día${dias === 1 ? '' : 's'} (${dia(fin)})`, clase: dias <= 2 ? 'pronto' : '' };
}
const urgencia = (c) => (c.estado === 'ASIGNADO' ? Date.parse(c.plazo || 0) : 9e15);

function tira(c) {
  const p = plazoTexto(c);
  return `<button class="tira ${esc(c.nivel)}" data-c="${esc(c.casoId)}">
    <div class="banda"></div>
    <div class="codigo">${esc(nombre(c.codigo))}<small>${SECCION(c.seccion)}, caso ${esc(c.casoId)}</small></div>
    <div class="dato">Nivel<b>${badge(c.nivel)}</b></div>
    <div class="dato">Situación<b>${badge(c.estado)}</b></div>
    <div class="dato plazo">Primera atención<b class="${p.clase}">${esc(p.texto)}</b></div>
  </button>`;
}
const enlazarTiras = () => $$('.tira[data-c]').forEach((t) => t.addEventListener('click', () => ir('caso', t.dataset.c)));

// Tutor: una sola pantalla con lo que debe hacer hoy y el estado visual de toda su sección
async function vistaInicio(_, refresco) {
  const r = await api('GET', '/casos');
  if (S.vista !== 'inicio') return; // el usuario ya cambió de pantalla mientras esto cargaba
  if (!r.ok || !Array.isArray(r.data)) {
    // Si ya hay una lista en pantalla, se conserva hasta que el servicio vuelva; si no, se explica qué pasa
    if (refresco && $('#vista').dataset.firma) return;
    $('#vista').dataset.firma = '';
    $('#vista').innerHTML = `<h2>Mi sección</h2><div class="resultado aviso"><b>No se pudieron cargar los casos en este momento.</b><br>${esc(errorTxt(r))}. La pantalla se actualizará sola cuando el servicio responda.</div>`;
    return;
  }
  const casos = [...r.data].sort((a, b) => urgencia(a) - urgencia(b));
  const firma = JSON.stringify(casos.map((c) => c.estado + c.casoId)) + S.hoy;
  if (refresco && $('#vista').dataset.firma === firma) return;
  $('#vista').dataset.firma = firma;
  const pendientes = casos.filter((c) => c.estado === 'ASIGNADO');
  const pronto = pendientes.filter((c) => ['pronto', 'vencido'].includes(plazoTexto(c).clase));
  const atencion = casos.filter((c) => ['EN_ATENCION', 'EN_SEGUIMIENTO'].includes(c.estado));
  const derivados = casos.filter((c) => c.estado === 'ESCALADO');
  const porCodigo = {};
  casos.forEach((c) => { if (!porCodigo[c.codigo] || c.estado !== 'CERRADO') porCodigo[c.codigo] = c; });
  const vigentes = S.estudiantes.filter((e) => e.estado === 'VIGENTE');
  const seccion = SECCION((vigentes[0] || {}).seccion);
  $('#vista').innerHTML = `<h2>Mi sección ${esc(seccion)}</h2>
    <p class="sub">${pendientes.length ? `Tiene <b>${pendientes.length}</b> caso${pendientes.length === 1 ? '' : 's'} esperando su primera atención${pronto.length ? `; <b>${pronto.length}</b> vence${pronto.length === 1 ? '' : 'n'} en 2 días o menos` : ''}.` : 'No tiene casos pendientes de primera atención.'}</p>
    <div class="kpis">
      <div class="kpi"><b class="${pendientes.length ? 'naranja' : ''}">${pendientes.length}</b><span>Sin atender</span></div>
      <div class="kpi"><b class="${pronto.length ? 'rojo' : ''}">${pronto.length}</b><span>Vencen pronto</span></div>
      <div class="kpi"><b class="${atencion.length ? 'verde' : ''}">${atencion.length}</b><span>En atención</span></div>
      <div class="kpi"><b>${derivados.length}</b><span>Derivados a orientación</span></div>
    </div>
    ${pendientes.length ? `<h3 class="titulo-seccion">Atender primero</h3><div class="tiras">${pendientes.map(tira).join('')}</div>` : ''}
    <h3 class="titulo-seccion">Estudiantes de ${esc(seccion)}</h3>
    <div class="leyenda"><span class="l-ALTO">Riesgo alto</span><span class="l-MEDIO">Riesgo medio</span><span class="l-ok">En atención</span><span class="l-no">Sin caso abierto</span></div>
    <div class="grilla-est">${vigentes.map((e) => {
      const c = porCodigo[e.codigo];
      const clase = !c ? 'no' : ['EN_ATENCION', 'EN_SEGUIMIENTO', 'CERRADO'].includes(c.estado) ? 'ok' : c.nivel;
      return `<button class="est ${clase}" ${c ? `data-c="${esc(c.casoId)}"` : 'disabled'}><b>${esc(e.nombres)}</b><span>${c ? `${esc(ETQ[c.estado])}${c.estado === 'ASIGNADO' ? `, ${esc(plazoTexto(c).texto.toLowerCase())}` : ''}` : 'Sin caso abierto'}</span></button>`;
    }).join('')}</div>
    ${atencion.length || derivados.length ? `<h3 class="titulo-seccion">En atención o derivados</h3><div class="tiras">${[...atencion, ...derivados].map(tira).join('')}</div>` : ''}`;
  enlazarTiras();
  $$('.est[data-c]').forEach((b) => b.addEventListener('click', () => ir('caso', b.dataset.c)));
}

const FILTROS_ESTADO = [['', 'Todos'], ['ASIGNADO', 'Sin atender'], ['SEGUIMIENTO', 'En atención o seguimiento'], ['ESCALADO', 'Derivados'], ['CERRADO', 'Cerrados']];

async function vistaCasos(filtro = {}) {
  const r = await api('GET', '/casos');
  if (!r.ok) return ($('#vista').innerHTML = `<div class="panel">${esc(errorTxt(r))}</div>`);
  const titulo = S.user.rol === 'TUTOR' ? 'Mis casos' : S.user.rol === 'ORIENTACION' ? 'Casos derivados a orientación' : 'Casos';
  const secciones = [...new Set(r.data.map((c) => c.seccion).filter(Boolean))].sort();
  $('#vista').innerHTML = `<h2>${titulo}</h2>
    <p class="sub">${S.user.rol === 'TUTOR' ? 'Casos de su sección. La banda de color indica el nivel de riesgo.' : S.user.rol === 'ORIENTACION' ? 'Casos que un tutor o la dirección derivó para atención especializada.' : 'Todos los casos abiertos en la institución.'}</p>
    <div class="filtros">
      <label>Buscar <input id="q" placeholder="Nombre o código del estudiante" value="${esc(filtro.q || '')}"></label>
      <label>Situación <select id="fe">${FILTROS_ESTADO.map(([v, t]) => `<option value="${v}"${filtro.estado === v ? ' selected' : ''}>${t}</option>`).join('')}</select></label>
      <label>Nivel <select id="fn"><option value="">Todos</option><option value="ALTO">Alto</option><option value="MEDIO">Medio</option></select></label>
      ${secciones.length > 1 ? `<label>Sección <select id="fs"><option value="">Todas</option>${secciones.map((s) => `<option value="${s}">${SECCION(s)}</option>`).join('')}</select></label>` : ''}
      ${S.user.rol === 'DIRECTIVO' ? '<button class="sec" id="exportar" title="Descarga la lista filtrada para abrirla en Excel">Descargar lista (Excel)</button>' : ''}
    </div>
    <div class="tiras" id="lista"></div>`;
  let lista = [];
  const pintar = () => {
    const q = $('#q').value.trim().toLowerCase(), fe = $('#fe').value, fn = $('#fn').value, fs = $('#fs') ? $('#fs').value : '';
    lista = r.data.filter((c) => (!q || nombre(c.codigo).toLowerCase().includes(q) || c.codigo.toLowerCase().includes(q))
      && (!fe || (fe === 'SEGUIMIENTO' ? ['EN_ATENCION', 'EN_SEGUIMIENTO'].includes(c.estado) : c.estado === fe))
      && (!fn || c.nivel === fn) && (!fs || c.seccion === fs)).sort((a, b) => urgencia(a) - urgencia(b));
    $('#lista').innerHTML = lista.map(tira).join('') || `<div class="vacio">${r.data.length ? 'Ningún caso coincide con los filtros.' : S.user.rol === 'ORIENTACION' ? 'No hay casos derivados por ahora.' : 'No hay casos. Aparecerán cuando el sistema detecte estudiantes en riesgo.'}</div>`;
    enlazarTiras();
  };
  ['#q', '#fe', '#fn', '#fs'].forEach((s) => $(s) && $(s).addEventListener('input', pintar));
  if ($('#exportar')) $('#exportar').addEventListener('click', () => descargarCsv(`casos_${S.hoy || 'hoy'}.csv`,
    ['Caso', 'Código', 'Estudiante', 'Sección', 'Nivel', 'Situación', 'Responsable', 'Plazo primera atención', 'Abierto el'],
    lista.map((c) => [c.casoId, c.codigo, nombre(c.codigo), SECCION(c.seccion), ETQ[c.nivel] || c.nivel, ETQ[c.estado] || c.estado, tutor(c.responsableId), plazoTexto(c).texto, (c.creadoEn || '').slice(0, 10)])));
  pintar();
}

// CSV con punto y coma y BOM: Excel en español lo abre con columnas y tildes correctas
function descargarCsv(nombreArchivo, cabecera, filas) {
  const celda = (v) => { const t = String(v ?? ''); return /[;"\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t; };
  const csv = '\ufeff' + [cabecera, ...filas].map((f) => f.map(celda).join(';')).join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
  a.download = nombreArchivo;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  toast(`Se descargó ${nombreArchivo} (${filas.length} fila${filas.length === 1 ? '' : 's'}).`);
}

// ---------------- Equipo directivo: estudiantes y tutores ----------------
// Cierra el hueco de RN-01: un estudiante sin tutor no se evalúa, y la dirección es quien asigna el tutor.
async function vistaEstudiantes(filtro = {}) {
  const [e, cs, tt] = await Promise.all([api('GET', '/estudiantes'), api('GET', '/casos'), api('GET', '/tutores')]);
  if (!e.ok) return ($('#vista').innerHTML = `<div class="panel">${esc(errorTxt(e))}</div>`);
  S.estudiantes = e.data; e.data.forEach((x) => { S.nombres[x.codigo] = x.nombres; });
  const tutores = tt.ok ? tt.data : [];
  const casoDe = {};
  comoLista(cs).forEach((c) => { if (!casoDe[c.codigo] || c.estado !== 'CERRADO') casoDe[c.codigo] = c; });
  const sinTutor = e.data.filter((x) => x.estado === 'VIGENTE' && !x.tutorId);
  const secciones = [...new Set(e.data.map((x) => x.seccion))].sort();
  $('#vista').innerHTML = `<h2>Estudiantes</h2>
    <p class="sub">Matrícula, tutor y situación de cada estudiante. Solo se evalúa el riesgo de quienes tienen matrícula vigente y tutor asignado.</p>
    ${sinTutor.length ? `<div class="resultado aviso" style="margin-bottom:16px"><b>${sinTutor.length} estudiante${sinTutor.length === 1 ? '' : 's'} sin tutor:</b> ${sinTutor.map((x) => esc(x.nombres)).join(', ')}. Mientras no tenga tutor, sus faltas y notas no se evalúan. Asígnelo en la tabla.</div>` : ''}
    <div class="filtros">
      <label>Buscar <input id="q" placeholder="Nombre o código" value="${esc(filtro.q || '')}"></label>
      <label>Sección <select id="fs"><option value="">Todas</option>${secciones.map((s) => `<option value="${s}">${SECCION(s)}</option>`).join('')}</select></label>
      <button class="sec" id="exportar">Descargar lista (Excel)</button>
    </div>
    <div class="panel desliza"><table class="tabla-est"><thead><tr><th>Estudiante</th><th>Sección</th><th>Matrícula</th><th>Tutor</th><th>Situación</th></tr></thead><tbody id="filas"></tbody></table></div>`;
  let lista = [];
  const pintar = () => {
    const q = $('#q').value.trim().toLowerCase(), fs = $('#fs').value;
    lista = e.data.filter((x) => (!q || x.nombres.toLowerCase().includes(q) || x.codigo.toLowerCase().includes(q)) && (!fs || x.seccion === fs));
    $('#filas').innerHTML = lista.map((x) => {
      const c = casoDe[x.codigo];
      const opciones = tutores.filter((t) => t.seccion === x.seccion);
      const celdaTutor = x.tutorId ? esc(tutor(x.tutorId))
        : x.estado !== 'VIGENTE' ? '<span class="ref">No aplica</span>'
          : `<span class="asignar"><select data-cod="${esc(x.codigo)}" aria-label="Tutor para ${esc(x.nombres)}">${opciones.map((t) => `<option value="${esc(t.tutorId)}">${esc(t.nombre)}</option>`).join('')}</select><button class="chico" data-asignar="${esc(x.codigo)}">Asignar</button></span>`;
      return `<tr class="${!x.tutorId && x.estado === 'VIGENTE' ? 'falta-tutor' : ''}${c ? ' click' : ''}" ${c ? `data-c="${esc(c.casoId)}"` : ''}>
        <td><b>${esc(x.nombres)}</b><small class="bloque">${esc(x.codigo)}</small></td><td>${SECCION(x.seccion)}</td>
        <td>${x.estado === 'VIGENTE' ? 'Vigente' : '<span class="ref">Retirado</span>'}</td><td>${celdaTutor}</td>
        <td>${c ? `${badge(c.nivel)} ${badge(c.estado)}` : '<span class="ref">Sin caso</span>'}</td></tr>`;
    }).join('') || '<tr><td colspan="5">Ningún estudiante coincide con la búsqueda.</td></tr>';
    $$('#filas tr[data-c]').forEach((t) => t.addEventListener('click', (ev) => { if (ev.target.closest('.asignar')) return; S.volverA = 'estudiantes'; ir('caso', t.dataset.c); }));
    $$('[data-asignar]').forEach((b) => b.addEventListener('click', async () => {
      const cod = b.dataset.asignar;
      const sel = $(`select[data-cod="${cod}"]`);
      b.disabled = true;
      const r2 = await api('PATCH', `/estudiantes/${encodeURIComponent(cod)}/tutor`, { body: { tutorId: sel.value, motivo: 'Asignación desde el portal de dirección' } });
      if (!r2.ok) { b.disabled = false; return toast(errorTxt(r2), true); }
      const est = e.data.find((x) => x.codigo === cod);
      toast(`Tutor asignado a ${est.nombres}. Su riesgo se evaluará con el próximo envío de datos de ${SECCION(est.seccion)}.`);
      vistaEstudiantes({ q: $('#q').value });
    }));
  };
  $('#q').addEventListener('input', pintar);
  $('#fs').addEventListener('input', pintar);
  $('#exportar').addEventListener('click', () => descargarCsv(`estudiantes_${S.hoy || 'hoy'}.csv`, ['Código', 'Estudiante', 'Sección', 'Matrícula', 'Tutor', 'Nivel', 'Situación'],
    lista.map((x) => { const c = casoDe[x.codigo]; return [x.codigo, x.nombres, SECCION(x.seccion), x.estado === 'VIGENTE' ? 'Vigente' : 'Retirado', x.tutorId ? tutor(x.tutorId) : 'Sin tutor', c ? ETQ[c.nivel] : '', c ? ETQ[c.estado] : 'Sin caso']; })));
  pintar();
}

const quien = (p) => (/^svc-/.test(p) ? 'el sistema' : p);

// Ruta del caso: los estados del proceso P-01 (Tabla 9) como una línea de avance con la fecha de cada paso
function rutaCaso(caso) {
  const cuando = (estado) => { const h = caso.historial.find((x) => x.a === estado); return h ? h.en : null; };
  const derivado = cuando('ESCALADO');
  const pasos = [
    { e: 'ASIGNADO', t: 'Caso abierto', d: `Tutor responsable avisado` },
    { e: 'EN_ATENCION', t: 'Primera atención', d: caso.estado === 'ASIGNADO' ? `Plazo: ${dia(caso.plazo)}` : 'Registrada por el tutor' },
    { e: 'EN_SEGUIMIENTO', t: 'Seguimiento', d: 'Revisión cada 15 días' },
    { e: 'CERRADO', t: 'Cerrado', d: 'Mejora sostenida' },
  ];
  let lista = pasos;
  if (derivado) {
    // La derivación corta el camino normal: se muestran los pasos alcanzados, la derivación y su cierre
    lista = pasos.filter((p) => p.e !== 'CERRADO' && cuando(p.e));
    lista.push({ e: 'ESCALADO', t: 'Derivado a orientación', d: 'Atención especializada' });
    lista.push({ e: 'CERRADO', t: 'Cerrado', d: 'Por orientación' });
  }
  const orden = lista.map((p) => p.e);
  const actual = orden.indexOf(caso.estado);
  return `<ol class="ruta" aria-label="Avance del caso">${lista.map((p, i) => {
    const f = cuando(p.e);
    const clase = i < actual ? 'hecho' : i === actual ? (caso.estado === 'CERRADO' ? 'hecho fin' : 'actual') : '';
    const vencido = p.e === 'EN_ATENCION' && caso.estado === 'ASIGNADO' && plazoTexto(caso).clase === 'vencido';
    return `<li class="${clase}${vencido ? ' vencido' : ''}"${i === actual ? ' aria-current="step"' : ''}><b>${p.t}</b><small>${f ? esc(diaDe(f)) : esc(p.d)}</small></li>`;
  }).join('')}</ol>`;
}

async function vistaCaso(casoId) {
  const [c, iv] = await Promise.all([api('GET', `/casos/${casoId}`), api('GET', `/casos/${casoId}/intervenciones`)]);
  if (!c.ok) return toast(errorTxt(c), true);
  const caso = c.data;
  const d = caso.detalleRiesgo;
  const p = plazoTexto(caso);
  const esTutor = S.user.rol === 'TUTOR', esOri = S.user.rol === 'ORIENTACION', esDir = S.user.rol === 'DIRECTIVO';
  const puedeRegistrar = (esTutor || esOri) && caso.estado !== 'CERRADO';
  const clave = nuevaClave(); // Idempotency-Key: se conserva mientras el formulario esté abierto (doble clic = misma clave)
  const atenciones = iv.ok ? iv.data : [];
  const cerradoPorOri = caso.historial.find((h) => h.a === 'CERRADO' && h.de === 'ESCALADO');
  const puedeCerrar = esOri && caso.estado === 'ESCALADO';
  $('#vista').innerHTML = `
    <p><a class="cid" id="volver">← Volver</a></p>
    <div class="cabeza-caso"><div><h2>${esc(nombre(caso.codigo))}</h2>
      <p class="sub">${SECCION(caso.seccion)}, código ${esc(caso.codigo)}, caso ${esc(caso.casoId)}, responsable: ${esc(tutor(caso.responsableId))}</p></div>
      <div class="estado-caso">${badge(caso.nivel)} ${badge(caso.estado)}<button class="sec chico no-imprimir" id="imprimir" title="Imprimir o guardar la ficha como PDF">Imprimir ficha</button></div></div>
    ${rutaCaso(caso)}
    <div class="dos">
      <div class="panel"><h3>¿Por qué se abrió este caso?</h3>
        ${d ? `<ul class="motivos">${(d.motivos || []).map((m) => `<li>${esc(m)}</li>`).join('')}</ul>
          <div class="mini-cifras"><div><b>${d.inasistencias}</b><span>faltas sin justificar de ${d.diasClase} días</span></div><div><b>${d.tardanzas}</b><span>tardanzas</span></div><div><b>${d.areasC}</b><span>cursos con nota C</span></div></div>
          <p class="ref">Datos registrados hasta el ${esc(dia(d.fechaCorte))}${tec(`. Reglas activadas: ${esc((d.reglas || []).join(', '))}`)}</p>` : '<p class="sub">Sin detalle disponible.</p>'}
      </div>
      <div class="panel"><h3>Plazo y seguimiento</h3>
        <p class="plazo-grande ${p.clase}">${esc(p.texto)}</p>
        <p class="sub">${caso.estado === 'ASIGNADO' ? `El tutor debe registrar la primera atención hasta el ${esc(dia(caso.plazo))}${dia(caso.plazo).endsWith('.') ? '' : '.'} Si vence, se avisa a dirección y, un día después, el caso se deriva automáticamente.`
          : caso.estado === 'ESCALADO' ? 'Orientación está a cargo de la atención especializada. Cuando termine, orientación cierra el caso con un resumen del resultado.'
            : caso.estado === 'CERRADO' ? (cerradoPorOri ? `Orientación cerró el caso: ${esc(cerradoPorOri.motivo || '')}` : 'El estudiante mostró mejora sostenida en dos revisiones seguidas.')
              : 'El sistema revisa los datos cada 15 días. El caso se cierra solo tras dos revisiones sin riesgo y al menos una atención registrada.'}</p>
      </div>
    </div>
    <div class="dos">
      <div class="panel"><h3>Historial</h3>
        ${caso.historial.map((h) => `<div class="linea"><b>${h.de ? `${esc(ETQ[h.de] || h.de)} → ` : ''}${esc(ETQ[h.a] || h.a)}</b><br><small>${esc(fecha(h.en))}, por ${esc(quien(h.por))}${h.motivo ? `. ${esc(llano(h.motivo))}` : ''}</small></div>`).join('')}
      </div>
      <div class="panel"><h3>Atenciones registradas</h3>
        ${atenciones.length ? atenciones.map((i) => `<div class="linea"><b>${esc(ETQ[i.tipo] || i.tipo)}</b> <small>${esc(dia(i.fecha))}, ${esc(i.registradoPor)}</small><br>${esc(i.descripcion)}${i.acuerdos ? `<br><small>Acuerdos: ${esc(i.acuerdos)}</small>` : ''}${i.proximaRevision ? `<br><small>Próxima revisión sugerida: ${esc(dia(i.proximaRevision))}</small>` : ''}</div>`).join('') : '<p class="sub">Todavía no hay atenciones registradas.</p>'}
      </div>
    </div>
    ${puedeRegistrar ? `<div class="panel" id="acciones"><h3>¿Qué hizo con el estudiante?</h3>
      ${(esTutor && caso.estado !== 'ESCALADO') || puedeCerrar ? `<div class="selector" role="tablist" style="margin-bottom:14px"><button role="tab" id="t-reg" aria-selected="true">Registrar atención</button><button role="tab" id="t-der" aria-selected="false">${puedeCerrar ? 'Cerrar caso' : 'Derivar a orientación'}</button></div>` : ''}
      <div id="f-reg">
        <div class="fila">
          <label>Tipo de atención <select id="it">${(esOri ? ['DERIVACION', 'ENTREVISTA', 'REUNION_FAMILIA', 'LLAMADA'] : ['ENTREVISTA', 'LLAMADA', 'TUTORIA', 'REUNION_FAMILIA']).map((t) => `<option value="${t}">${ETQ[t]}</option>`).join('')}</select></label>
          <label>Fecha <input type="date" id="if" value="${esc(S.hoy || '')}"></label>
        </div>
        <label class="ancho">Qué se conversó o hizo <textarea id="id" placeholder="Por ejemplo: se conversó con el estudiante sobre sus faltas; indica problemas de transporte."></textarea></label>
        <label class="ancho">Acuerdos <input id="ia" placeholder="Por ejemplo: la familia se compromete a enviar al estudiante a tiempo"></label>
        <div class="fila"><button id="guardar">Guardar atención</button></div>
      </div>
      ${esTutor ? `<div id="f-der" hidden>
        <p class="sub">Use esta opción si el caso supera lo que se puede atender en tutoría. Orientación recibirá un aviso.</p>
        <label class="ancho">Motivo de la derivación <textarea id="dm" placeholder="Por ejemplo: el estudiante manifiesta problemas familiares que requieren apoyo psicológico."></textarea></label>
        <div class="fila"><button class="peligro" id="derivar">Derivar a orientación</button></div>
      </div>` : ''}
      ${puedeCerrar ? `<div id="f-der" hidden>
        <p class="sub">Cierre el caso cuando la atención especializada haya terminado. El tutor y la dirección recibirán un aviso y el resumen queda en el historial.</p>
        <label class="ancho">Resultado de la atención <textarea id="cm" placeholder="Por ejemplo: tras cuatro sesiones el estudiante retomó la asistencia regular; la familia continúa con apoyo externo."></textarea></label>
        <div class="fila"><button id="cerrar">Cerrar caso</button></div>
      </div>` : ''}
    </div>` : ''}
    ${esDir && !['ESCALADO', 'CERRADO'].includes(caso.estado) ? `<div class="panel"><h3>Derivar caso</h3>
      <p class="sub">El cierre lo decide el sistema con las revisiones quincenales. La dirección puede derivar el caso a orientación.</p>
      <label class="ancho">Motivo <input id="dm" placeholder="Motivo de la derivación"></label>
      ${tec(`<label>If-Match (versión del caso) <select id="ne"><option value="${caso.version}">${caso.version} (actual)</option><option value="${caso.version - 1}">${caso.version - 1} (desactualizada, para probar el 409)</option></select></label>`)}
      <div class="fila" style="margin-top:10px"><button class="peligro" id="derivar">Derivar a orientación</button></div></div>` : ''}
    ${tec(`<details class="tecnico"><summary>Detalles técnicos</summary><p>Caso ${esc(caso.casoId)}, versión ${caso.version}, alerta ${esc(caso.alertaId)}. Correlation ID ${cidLink(caso.correlationId)}. Idempotency-Key de este formulario: <code>${esc(clave)}</code>.</p></details>`)}`;
  $('#volver').addEventListener('click', () => { const v = S.volverA; S.volverA = null; ir(v || MENU[S.user.rol].find(([, x]) => ['inicio', 'casos'].includes(x))[1]); });
  if ($('#t-reg')) {
    const tab = (reg) => { $('#t-reg').setAttribute('aria-selected', reg); $('#t-der').setAttribute('aria-selected', !reg); $('#f-reg').hidden = !reg; $('#f-der').hidden = reg; };
    $('#t-reg').addEventListener('click', () => tab(true));
    $('#t-der').addEventListener('click', () => tab(false));
  }
  $('#imprimir').addEventListener('click', () => window.print());
  if ($('#cerrar')) $('#cerrar').addEventListener('click', async () => {
    const motivo = $('#cm').value.trim();
    if (motivo.length < 10) return toast('Escriba el resultado de la atención (al menos 10 caracteres).', true);
    if (!atenciones.some((a) => a.registradoPor === S.user.sub)) return toast('Registre al menos una atención de orientación antes de cerrar el caso.', true);
    $('#cerrar').disabled = true;
    const r = await api('PATCH', `/casos/${caso.casoId}/estado`, { body: { estado: 'CERRADO', motivo }, headers: { 'x-correlation-id': caso.correlationId, 'if-match': String(caso.version) } });
    toast(r.ok ? 'Caso cerrado. El tutor y la dirección recibieron un aviso.' : r.status === 409 ? 'El caso cambió mientras lo veía; se recargó.' : errorTxt(r), !r.ok);
    vistaCaso(caso.casoId);
  });
  if ($('#guardar')) $('#guardar').addEventListener('click', async () => {
    const b = $('#guardar');
    if ($('#id').value.trim().length < 10) return toast('Describa brevemente qué se conversó o hizo (al menos 10 caracteres).', true);
    b.disabled = true; b.textContent = 'Guardando…';
    const r = await api('POST', `/casos/${caso.casoId}/intervenciones`, {
      body: { tipo: $('#it').value, fecha: $('#if').value, descripcion: $('#id').value.trim(), acuerdos: $('#ia').value.trim()},
      headers: { 'idempotency-key': clave, 'x-correlation-id': caso.correlationId },
    });
    if (!r.ok) { b.disabled = false; b.textContent = 'Guardar atención'; return toast(errorTxt(r), true); }
    toast(r.replay ? 'Esa atención ya estaba guardada; no se duplicó.' : 'Atención guardada.');
    setTimeout(() => S.vista === 'caso' && vistaCaso(caso.casoId), 900);
  });
  if ($('#derivar')) $('#derivar').addEventListener('click', async () => {
    const motivo = $('#dm').value.trim();
    if (motivo.length < 5) return toast('Escriba el motivo de la derivación.', true);
    $('#derivar').disabled = true;
    const h = { 'x-correlation-id': caso.correlationId };
    if ($('#ne')) h['if-match'] = $('#ne').value;
    const r = await api('PATCH', `/casos/${caso.casoId}/estado`, { body: { estado: 'ESCALADO', motivo }, headers: h });
    $('#derivar').disabled = false;
    toast(r.ok ? 'Caso derivado. Orientación y dirección recibieron un aviso.' : r.status === 409 ? `El caso cambió mientras lo veía; se recargó. ${S.tecnico ? '(HTTP 409, concurrencia optimista)' : ''}` : errorTxt(r), !r.ok);
    vistaCaso(caso.casoId);
  });
}

// ---------------- Avisos ----------------
async function vistaBandeja(_, refresco) {
  const r = await api('GET', '/notificaciones');
  if (S.vista !== 'bandeja') return;
  const avisos = comoLista(r);
  if (refresco && $('#vista').dataset.firma === JSON.stringify(avisos.map((a) => a.id + ':' + a.leida))) return;
  $('#vista').dataset.firma = JSON.stringify(avisos.map((a) => a.id + ':' + a.leida));
  const puedeAbrir = ['TUTOR', 'ORIENTACION', 'DIRECTIVO'].includes(S.user.rol);
  $('#vista').innerHTML = `<h2>Avisos</h2><p class="sub">${avisos.filter((a) => !a.leida).length} sin leer.${puedeAbrir ? ' Haga clic en un aviso para abrir el caso.' : ''}</p>
    <div class="avisos">${avisos.map((n) => `<button class="aviso ${n.leida ? '' : 'nuevo'}" data-id="${n.id}" data-c="${esc(n.casoId || '')}">
      <span class="punto"></span><span class="txt"><b>${esc(llano(n.tipo))}</b>${esc(llano(n.mensaje))}</span><span class="cuando">${esc(fecha(n.creadoEn))}</span></button>`).join('')
      || `<div class="vacio">${S.user.rol === 'DOCENTE' ? 'Aquí recibirá avisos si alguna de sus cargas necesita corrección.' : 'No tiene avisos. Le llegarán cuando se le asigne un caso o un plazo esté por vencer.'}</div>`}</div>`;
  $$('.aviso').forEach((a) => a.addEventListener('click', async () => {
    if (a.classList.contains('nuevo')) { await api('PATCH', `/notificaciones/${a.dataset.id}/leida`); actualizarCabecera(); }
    if (puedeAbrir && a.dataset.c) { S.volverA = 'bandeja'; ir('caso', a.dataset.c); } else vistaBandeja();
  }));
}

// ---------------- Panel del equipo directivo ----------------
function barras(obj, etiqueta) {
  const max = Math.max(1, ...Object.values(obj));
  return Object.entries(obj).map(([k, v]) => `<div class="barra"><span>${esc(etiqueta(k))}</span><div><i class="b-${esc(k)}" style="width:${(v / max) * 100}%"></i></div><b>${v}</b></div>`).join('') || '<p class="sub">Sin datos todavía.</p>';
}

async function vistaPanel(_, refresco) {
  const [r, cs, ins, av] = await Promise.all([api('GET', '/reportes/indicadores'), api('GET', '/casos'), api('GET', '/orq/instancias'), api('GET', '/notificaciones')]);
  if (!r.ok) return ($('#vista').innerHTML = `<div class="panel">${esc(errorTxt(r))}</div>`);
  const d = r.data;
  const casos = comoLista(cs);
  const inst = comoLista(ins);
  const firma = JSON.stringify([casos.map((c) => c.estado), inst.map((i) => i.estado), comoLista(av).length, S.hoy, S.estudiantes.map((e) => e.tutorId)]);
  if (refresco && $('#vista').dataset.firma === firma) return;
  $('#vista').dataset.firma = firma;
  const pronto = casos.filter((c) => c.estado === 'ASIGNADO' && plazoTexto(c).clase === 'pronto');
  const vencidos = casos.filter((c) => c.estado === 'ASIGNADO' && plazoTexto(c).clase === 'vencido');
  const abiertos = casos.filter((c) => c.estado !== 'CERRADO').length;
  const sinTutor = S.estudiantes.filter((e) => e.estado === 'VIGENTE' && !e.tutorId);
  const esperando = inst.filter((i) => ['EN_ESPERA_DATOS', 'PENDIENTE_ASIGNACION'].includes(i.estado)).length;
  // Embudo del proceso P-01: de los estudiantes evaluados a los casos atendidos
  const evaluados = new Set(inst.filter((i) => i.nivel).map((i) => i.codigo)).size;
  const conAlerta = new Set(inst.filter((i) => ['ALTO', 'MEDIO', 'BAJO'].includes(i.nivel)).map((i) => i.codigo)).size;
  const embudo = [
    ['Estudiantes evaluados', evaluados, ''], ['Con alerta de riesgo', conAlerta, 'MEDIO'], ['Con caso abierto', casos.length, 'ALTO'],
    ['Atendidos por su tutor', casos.filter((c) => ['EN_ATENCION', 'EN_SEGUIMIENTO', 'CERRADO'].includes(c.estado)).length, 'EN_ATENCION'],
    ['Derivados a orientación', casos.filter((c) => c.estado === 'ESCALADO').length, 'ESCALADO'],
  ];
  const maxE = Math.max(1, embudo[0][1]);
  const fila = (c) => `<tr class="click" data-c="${esc(c.casoId)}"><td><b>${esc(nombre(c.codigo))}</b><small class="bloque">${SECCION(c.seccion)}</small></td><td>${badge(c.nivel)}</td><td>${esc(tutor(c.responsableId))}</td><td class="${plazoTexto(c).clase}">${esc(plazoTexto(c).texto)}</td></tr>`;
  $('#vista').innerHTML = `<h2>Panel de seguimiento</h2><p class="sub">Situación de los estudiantes en riesgo en toda la institución. Se actualiza solo.</p>
    ${sinTutor.length ? `<button class="resultado aviso enlace-aviso" id="ir-sin-tutor"><b>${sinTutor.length} estudiante${sinTutor.length === 1 ? '' : 's'} sin tutor asignado</b>: no se evalúa su riesgo hasta que la dirección le asigne uno. Asignar ahora</button>` : ''}
    ${esperando ? `<div class="resultado aviso" style="margin-bottom:16px"><b>${esperando} estudiante${esperando === 1 ? '' : 's'} esperando datos del sistema académico.</b> El sistema reintentará automáticamente.</div>` : ''}
    <div class="kpis">
      <button class="kpi" data-f=""><b>${abiertos}</b><span>Casos abiertos</span></button>
      <button class="kpi" data-f="ASIGNADO"><b class="${vencidos.length ? 'rojo' : ''}">${vencidos.length}</b><span>Vencidos sin atender</span></button>
      <div class="kpi"><b class="verde">${d.pctAtendidosEnPlazo != null ? d.pctAtendidosEnPlazo + ' %' : '—'}</b><span>Atendidos dentro del plazo</span></div>
      <button class="kpi" data-f="ESCALADO"><b>${d.casosEscalados}</b><span>Derivados a orientación</span></button>
    </div>
    <div class="dos">
      <div class="panel"><h3>Del dato a la atención</h3>
        ${embudo.map(([t, v, k]) => `<div class="embudo"><span>${t}</span><div><i class="b-${k}" style="width:${Math.max(4, (v / maxE) * 100)}%">${v}</i></div></div>`).join('')}
      </div>
      <div class="panel"><h3>Casos por sección</h3>${barras(d.casosPorSeccion || {}, (k) => SECCION(k) || k)}
        <h3 style="margin-top:18px">Casos por situación</h3>${barras(d.casosPorEstado, (k) => ETQ[k] || k)}</div>
    </div>
    <div class="dos">
      <div class="panel"><h3>Requieren atención de la dirección</h3>
        ${vencidos.length || pronto.length ? `<div class="desliza"><table><tr><th>Estudiante</th><th>Nivel</th><th>Responsable</th><th>Plazo</th></tr>${[...vencidos, ...pronto].map(fila).join('')}</table></div>` : '<p class="sub">Ningún caso vencido ni por vencer en los próximos 2 días.</p>'}
      </div>
      <div class="panel"><h3>Últimos avisos</h3>
        ${comoLista(av).slice(0, 4).map((n) => `<div class="linea"><b>${esc(llano(n.tipo))}</b><br><small>${esc(llano(n.mensaje))}</small></div>`).join('') || '<p class="sub">Sin avisos.</p>'}
      </div>
    </div>`;
  $$('.kpi[data-f]').forEach((k) => k.addEventListener('click', () => ir('casos', { estado: k.dataset.f })));
  if ($('#ir-sin-tutor')) $('#ir-sin-tutor').addEventListener('click', () => ir('estudiantes'));
  $$('tr[data-c]').forEach((t) => t.addEventListener('click', () => { S.volverA = 'panel'; ir('caso', t.dataset.c); }));
}

// ---------------- Auditoría ----------------
const ACCIONES = { LOGIN: 'Inicio de sesión', ACCESO_API: 'Acceso a una función', TOKEN_SERVICIO: 'Credencial de servicio', DEMO_FALLA_SIMULADA: 'Falla simulada (demostración)',
  'EVENTO lote.procesado': 'Datos del periodo procesados', 'EVENTO alerta.generada': 'Alerta de riesgo generada', 'EVENTO caso.asignado': 'Caso abierto y asignado',
  'EVENTO intervencion.registrada': 'Atención registrada', 'EVENTO caso.escalado': 'Caso derivado', 'EVENTO caso.cerrado': 'Caso cerrado',
  'EVENTO recordatorio.plazo': 'Recordatorio de plazo', 'EVENTO estudiante.tutor_asignado': 'Tutor asignado a un estudiante', RENOVAR_SESION: 'Renovación de sesión', CAMBIO_ROL: 'Cambio de rol activo', 'EVENTO asignacion.pendiente': 'Caso pendiente de asignar', 'EVENTO notificacion.fallida': 'Aviso por correo no entregado' };
const RESULTADOS = { OK: 'Correcto', FALLIDO: 'Fallido', BLOQUEADO: 'Bloqueado', REGISTRADO: 'Registrado', NO_AUTENTICADO: 'Sin sesión', DENEGADO_ROL: 'Denegado', DENEGADO_OBJETO: 'Denegado', RECHAZADO: 'Rechazado' };
const actorLlano = (a) => (/^(srv\d+|orq|bus|gateway|svc-)/.test(a) ? 'Sistema' : a);
async function vistaAuditoria() {
  const r = await api('GET', '/auditoria?limit=200');
  $('#vista').innerHTML = `<h2>Bitácora de auditoría</h2><p class="sub">Quién hizo qué, sobre qué y cuándo. Los registros no se pueden modificar ni borrar.</p>
    <div class="panel desliza"><table><tr><th>Fecha</th><th>Quién</th><th>Acción</th><th>Sobre</th><th>Resultado</th>${tec('<th>correlationId</th>')}</tr>
    ${comoLista(r).map((a) => `<tr><td>${esc(fecha(a.ts))}</td><td>${esc(S.tecnico ? a.actor : actorLlano(a.actor))}</td><td>${esc(S.tecnico ? a.accion : ACCIONES[a.accion] || a.accion)}</td><td>${esc(S.tecnico ? a.objeto || '' : /^CS-/.test(a.objeto || '') ? `Caso ${a.objeto}` : /^(LT|AL|IN)-/.test(a.objeto || '') ? '' : a.objeto || '')}</td><td>${esc(S.tecnico ? a.resultado || '' : RESULTADOS[a.resultado] || a.resultado || '')}</td>${tec(`<td>${cidLink(a.correlationId)}</td>`)}</tr>`).join('')}</table></div>`;
}

// ---------------- Administración: centro de control ----------------
// Una sola pantalla para la sustentación: diagrama en vivo de los componentes, indicadores técnicos,
// fallas simuladas, reloj del proceso y últimos intercambios.
const NODOS = {
  portal: { x: 500, y: 40, t: 'Portal web' }, gateway: { x: 500, y: 125, t: 'API Gateway' },
  orq: { x: 290, y: 225, t: 'ORQ orquestador' }, bus: { x: 710, y: 225, t: 'BUS mensajería' },
  srv01: { x: 75, y: 370, t: 'SRV-01 Estudiantes' }, srv02: { x: 196, y: 370, t: 'SRV-02 Académico' }, srv03: { x: 317, y: 370, t: 'SRV-03 Riesgo' },
  srv04: { x: 438, y: 370, t: 'SRV-04 Casos' }, srv05: { x: 559, y: 370, t: 'SRV-05 Intervenc.' }, srv06: { x: 680, y: 370, t: 'SRV-06 Notificac.' },
  srv07: { x: 801, y: 370, t: 'SRV-07 Reportes' }, srv08: { x: 922, y: 370, t: 'SRV-08 Identidad' },
};
const idDe = (servicio) => (servicio || '').split('-')[0];
const VENTANA_MS = 60000;
const FALLAS = [
  ['srv02', 'consultaIndicadoresCaida', 'Fuente académica caída', 'E-01'],
  ['srv04', 'respuestaPerdida', 'Respuesta perdida al crear caso', 'E-06'],
  ['srv04', 'caido', 'Servicio de casos caído', 'E-03'],
  ['bus', 'caido', 'Mensajería (BUS) caída', 'E-07'],
  ['srv06', 'caido', 'Notificaciones caídas', 'E-04'],
  ['srv06', 'correoCaido', 'Correo caído', 'E-04'],
];
// Qué simula cada falla, qué hace el sistema y cómo se recupera (se muestra en la tarjeta de falla activa)
const FALLA_INFO = {
  'srv02.consultaIndicadoresCaida': {
    accion: 'Como docente, envíe los datos de una sección.',
    simula: 'El servicio académico no entrega las faltas y notas de los estudiantes.',
    respuesta: 'El orquestador reintenta 3 veces esperando cada vez más (2, 4 y 8 s). Si sigue sin respuesta, abre el circuito para no saturarlo y deja el proceso “en espera de datos”. El docente no ve un error: sus datos quedan registrados.',
    recuperar: 'Desmarque la falla y pulse “Reintentar ahora”: los procesos siguen desde donde se quedaron.',
    despues: 'Ahora pulse “Reintentar ahora”: los procesos en espera siguen desde donde se quedaron.' },
  'srv04.respuestaPerdida': {
    accion: 'Como docente, envíe datos que abran un caso nuevo.',
    simula: 'El servicio de casos crea el caso, pero su respuesta llega tarde (resultado desconocido).',
    respuesta: 'El orquestador no sabe si el caso se creó: reintenta con la misma clave de idempotencia y el servicio devuelve el mismo caso. No se duplica.',
    recuperar: 'Afecta a una sola solicitud y se desactiva sola.',
    despues: 'Busque el caso en Trazabilidad: se reintentó con la misma clave y no se duplicó.' },
  'srv04.caido': {
    accion: 'Envíe datos como docente o entre como tutor.',
    simula: 'El servicio de casos no responde.',
    respuesta: 'Los procesos no pueden abrir casos: reintentos, circuito abierto y espera. Las pantallas muestran un aviso en vez de fallar.',
    recuperar: 'Desmarque la falla y pulse “Reintentar ahora”.',
    despues: 'Ahora pulse “Reintentar ahora” para reanudar los procesos que quedaron en espera.' },
  'bus.caido': {
    accion: 'Registre una atención como tutor o envíe datos como docente.',
    simula: 'La mensajería (BUS) no recibe ni entrega eventos.',
    respuesta: 'Cada servicio guarda sus eventos en su propia bandeja de salida (outbox) y los publica cuando el BUS vuelve. No se pierde ningún aviso.',
    recuperar: 'Desmarque la falla: los eventos pendientes salen solos.',
    despues: 'Los eventos guardados en las outbox ya se están enviando; no hace falta hacer nada.' },
  'srv06.caido': {
    accion: 'Haga una acción que genere avisos (enviar datos, registrar atención).',
    simula: 'El servicio de notificaciones no recibe los eventos.',
    respuesta: 'El BUS reintenta la entrega varias veces; si se agotan, el mensaje pasa a la cola de fallidos (DLQ) para recuperarlo después.',
    recuperar: 'Desmarque la falla y pulse “Reenviar DLQ” si hay mensajes fallidos.',
    despues: 'El BUS vuelve a entregar solo; si hay mensajes en la DLQ, pulse “Reenviar DLQ”.' },
  'srv06.correoCaido': {
    accion: 'Haga una acción que genere avisos.',
    simula: 'El servidor de correo no acepta mensajes.',
    respuesta: 'El aviso sigue llegando a la bandeja del portal; el correo se reintenta y, si se agotan los intentos, se registra como no entregado.',
    recuperar: 'Desmarque la falla: los correos pendientes se reintentan solos.',
    despues: 'Los correos pendientes se reintentan solos.' },
};

// Traduce un registro técnico a un aviso legible (o null si no es parte de una falla o recuperación)
function avisoDeLog(l) {
  const n = (id) => (NODOS[idDe(id)] ? NODOS[idDe(id)].t : id || '');
  const m = l.mensaje || '';
  if (m === 'Fallo transitorio, se reintentará') return { tipo: 'error', titulo: `Reintento ${l.intento}: ${n(l.servicio)} no obtuvo respuesta de ${n(l.destino)}`, detalle: `${l.motivo || ''}. Vuelve a intentar en ${Math.round((l.esperaMs || 0) / 1000)} s.` };
  if (m === 'Fallo transitorio, reintentos agotados') return { tipo: 'error', titulo: `Reintentos agotados con ${n(l.destino)}`, detalle: 'El proceso queda en espera y se retomará solo cuando el servicio vuelva.' };
  if (m === 'Interruptor de circuito ABIERTO') return { tipo: 'error', titulo: `Circuito abierto: ${n(l.servicio)} deja de llamar a ${n(l.destino)}`, detalle: 'Se pausa por un minuto para no saturar a un servicio que ya está caído.' };
  if (/^BUS no disponible/.test(m)) return { tipo: 'espera', titulo: `Mensajería caída: ${n(l.servicio)} guarda el evento`, detalle: `“${l.evento || 'evento'}” queda en su bandeja de salida (outbox) y se enviará cuando el BUS vuelva.` };
  if (m === 'Entrega fallida; se reintentará') return { tipo: 'error', titulo: `El BUS no pudo entregar un evento a ${n(l.consumidor)}`, detalle: `“${l.evento || ''}”: se reintentará más tarde.` };
  if (/cola de fallidos/.test(m)) return { tipo: 'error', titulo: `Evento enviado a la cola de fallidos (DLQ)`, detalle: `Destino: ${n(l.consumidor)}. Se puede recuperar con “Reenviar DLQ”.` };
  if (m === 'Fallo al enviar correo; se reintentará') return { tipo: 'espera', titulo: 'Correo no enviado; se reintentará', detalle: 'El aviso ya está en la bandeja del portal.' };
  if (/^Correo no entregado/.test(m)) return { tipo: 'error', titulo: 'Correo no entregado tras agotar los intentos', detalle: 'El aviso sigue en la bandeja del portal.' };
  if (/^Falla simulada: respuesta demorada/.test(m)) return { tipo: 'error', titulo: 'Caso creado, pero la respuesta no llega a tiempo', detalle: 'Resultado desconocido: el orquestador reintentará con la misma clave para no duplicarlo.' };
  if (/^Reintento forzado/.test(m)) return { tipo: 'ok', titulo: 'Reintento solicitado', detalle: 'Los procesos en espera vuelven a intentarlo ahora.' };
  if (/^Mensajes de la DLQ reenviados/.test(m)) return { tipo: 'ok', titulo: 'Mensajes fallidos reenviados', detalle: 'El BUS vuelve a entregarlos.' };
  return null;
}

// Avisos flotantes animados (esquina inferior derecha)
function aviso(tipo, titulo, detalle) {
  let caja = $('#avisos-vivo');
  if (!caja) { caja = document.createElement('div'); caja.id = 'avisos-vivo'; caja.setAttribute('aria-live', 'polite'); document.body.append(caja); }
  const icono = { error: '!', espera: '⏳', ok: '✓', info: 'i' }[tipo] || 'i';
  const el = document.createElement('div');
  el.className = `aviso-vivo ${tipo}`;
  el.innerHTML = `<span class="ic">${icono}</span><div><b>${esc(titulo)}</b>${detalle ? `<small>${esc(detalle)}</small>` : ''}</div>`;
  caja.prepend(el);
  while (caja.children.length > 4) caja.lastChild.remove();
  setTimeout(() => { el.classList.add('sale'); setTimeout(() => el.remove(), 400); }, tipo === 'error' ? 9000 : 7000);
}

async function vistaControl(_, refresco) {
  if (!refresco || !$('#arq')) {
    $('#vista').innerHTML = `<h2>Centro de control</h2>
      <p class="sub">Los componentes del sistema en tiempo real. Las líneas se iluminan cuando dos componentes intercambian una solicitud (azul) o un evento (naranja); en rojo, las fallas. Haga una acción con otro perfil (selector <b>Ver como</b> u otra pestaña) y observe.</p>
      <div id="alerta-falla"></div>
      <div class="kpis" id="kpis-tec"></div>
      <div class="control">
        <div>
          <div class="panel lienzo"><svg id="arq" viewBox="0 0 1000 420" role="img" aria-label="Diagrama de componentes"></svg></div>
          <div class="panel"><h3>Últimos intercambios</h3>
            <p class="sub">Registro resumido (logs) de los mensajes entre componentes: quién habló con quién y con qué resultado. El detalle completo está en <b>Trazabilidad</b>.</p>
            <label class="ancho" style="margin:0 0 10px">Seguir una operación (Correlation ID, opcional) <input id="cf" placeholder="c-xxxx-xxxx-xxxx"></label>
            <div id="feed" class="feed"></div></div>
        </div>
        <div>
          <div class="panel"><h3>Simular fallas</h3><p class="sub">Marque una falla y haga la acción que se indica: arriba aparecerá lo que hace el sistema, paso a paso.</p><div id="fallas"></div>
            <div class="fila" style="margin-top:12px"><button class="sec" id="reintentar">Reintentar ahora</button><button class="sec" id="dlq">Reenviar DLQ</button></div></div>
          <div class="panel"><h3>Reloj del proceso</h3><p class="sub" id="fecha-sim"></p>
            <div class="fila"><button class="sec" data-d="1">+1 día</button><button class="sec" data-d="4">+4 días</button><button class="sec" data-d="15">+15 días</button></div>
            <p class="ref">El proceso tiene plazos de días: primera atención en 3 días hábiles (riesgo alto) o 5 (medio), derivación a orientación un día después de vencer y revisión cada 15 días. Estos botones adelantan la fecha del sistema para ver esos plazos sin esperar (RN-09, RN-10).</p></div>
        </div>
      </div>`;
    const f = await api('GET', '/demo/fallas');
    $('#fallas').innerHTML = FALLAS.map(([s, k, t, e]) => `<label class="falla"><input type="checkbox" data-s="${s}" data-k="${k}" ${f.data && f.data[s] && f.data[s][k] ? 'checked' : ''}><span>${t}</span><small>${e}</small></label>`).join('');
    $$('#fallas input').forEach((c) => c.addEventListener('change', async () => {
      const r = await api('PUT', `/demo/fallas/${c.dataset.s}`, { body: { [c.dataset.k]: c.checked } });
      if (!r.ok) { toast(errorTxt(r), true); c.checked = !c.checked; return; }
      const info = FALLA_INFO[`${c.dataset.s}.${c.dataset.k}`] || {};
      const nombre = c.nextElementSibling.textContent;
      if (c.checked) aviso('error', `Falla activada: ${nombre}`, `Ahora: ${info.accion || 'haga una acción con otro perfil'}`);
      else { S.recuperacion = { nombre, info, t: Date.now() }; aviso('ok', `Falla desactivada: ${nombre}`, info.despues || ''); }
      vistaControl(null, true);
    }));
    $$('[data-d]').forEach((b) => b.addEventListener('click', async () => {
      const r = await api('POST', '/orq/reloj/avanzar', { body: { dias: Number(b.dataset.d) } });
      toast(r.ok ? `Fecha del proceso: ${dia(r.data.fechaLima)}` : errorTxt(r), !r.ok);
      actualizarCabecera(); $('#fecha-sim').innerHTML = `Fecha del proceso: <b>${esc(dia(r.data.fechaLima))}</b>`;
    }));
    $('#reintentar').addEventListener('click', async () => { const r = await api('POST', '/orq/reintentar'); if (!r.ok) return toast(errorTxt(r), true); aviso('ok', `${r.data.instancias} proceso(s) reanudados`, r.data.instancias ? 'Siguen desde el paso donde se quedaron; ningún dato se perdió.' : 'No había procesos en espera. Si acaba de enviar datos, espere unos 20 s a que terminen los reintentos.'); });
    $('#dlq').addEventListener('click', async () => { const r = await api('POST', '/bus/dlq/reintentar'); if (!r.ok) return toast(errorTxt(r), true); aviso('ok', `${r.data.reencolados} mensaje(s) reenviados desde la DLQ`, ''); });
    S.avisosVistos = null; // al abrir la pantalla no se repiten avisos viejos
    $('#cf').addEventListener('change', () => vistaControl(null, true));
  }
  $('#fecha-sim').innerHTML = `Fecha del proceso: <b>${esc(dia(S.hoy))}</b>`;
  const cf = $('#cf').value.trim();
  const [lg, reg, met, colas, circ, fa] = await Promise.all([
    api('GET', cf ? `/obs/logs?correlationId=${encodeURIComponent(cf)}&limit=600` : `/obs/logs?limit=1500&ultimosMs=${VENTANA_MS}`),
    api('GET', '/registro'), api('GET', '/obs/metricas'), api('GET', '/bus/colas'), api('GET', '/orq/circuitos'), api('GET', '/demo/fallas')]);
  if (S.vista !== 'control') return;
  const activas = FALLAS.filter(([sv, k]) => fa.ok && fa.data && fa.data[sv] && fa.data[sv][k]);
  S.fallaDesde = S.fallaDesde || {};
  for (const [sv, k] of FALLAS) { const id = `${sv}.${k}`; if (activas.some(([a, b]) => a === sv && b === k)) S.fallaDesde[id] = S.fallaDesde[id] || Date.now() - 3000; else delete S.fallaDesde[id]; }
  $$('#fallas input').forEach((c) => { const on = activas.some(([sv, k]) => sv === c.dataset.s && k === c.dataset.k); c.checked = on; c.closest('.falla').classList.toggle('activa', on); });

  // Indicadores técnicos (Tabla 26 del APF3)
  const sv = Object.values((met.data || {}).servicios || {});
  const total = sv.reduce((a, s) => a + s.solicitudes, 0), e5 = sv.reduce((a, s) => a + s.errores5xx, 0);
  const activos = comoLista(reg).filter((x) => x.estado === 'OK').length;
  const c = colas.ok ? Object.values(colas.data.colas) : [];
  const pend = c.reduce((a, x) => a + x.PENDIENTE, 0), dlq = c.reduce((a, x) => a + x.DLQ, 0);
  const abiertos = Object.values(circ.data || {}).filter((x) => x.estado !== 'CERRADO').length;
  $('#kpis-tec').innerHTML = [
    [`${activos}/${comoLista(reg).length || 11}`, 'Componentes disponibles', activos < comoLista(reg).length ? 'rojo' : 'verde'],
    [total, 'Solicitudes atendidas', ''], [`${total ? Math.round((e5 / total) * 1000) / 10 : 0} %`, 'Errores del servidor (5xx)', e5 / Math.max(total, 1) > 0.02 ? 'rojo' : ''],
    [colas.ok ? pend : '—', 'Mensajes en cola', pend ? 'naranja' : ''], [colas.ok ? dlq : '—', 'Mensajes fallidos (DLQ)', dlq ? 'rojo' : ''],
    [abiertos, 'Circuitos abiertos', abiertos ? 'rojo' : ''],
  ].map(([v, t, k]) => `<div class="kpi"><b class="${k}">${esc(v)}</b><span>${t}</span></div>`).join('');

  // Diagrama: intercambios del último minuto; los recientes se animan y los antiguos se desvanecen
  const ahora = Date.now();
  const logs = comoLista(lg).filter((l) => cf || ahora - Date.parse(l.ts) < VENTANA_MS);
  const aristas = {};
  const feed = [];
  const sumar = (a, b, tipo, falla, l, txt) => {
    if (!NODOS[a] || !NODOS[b] || a === b) return;
    const k = `${a}>${b}>${tipo}`;
    const edad = ahora - Date.parse(l.ts);
    aristas[k] = aristas[k] || { a, b, tipo, n: 0, falla: false, edad };
    aristas[k].n++; aristas[k].edad = Math.min(aristas[k].edad, edad); if (falla && edad < 15000) aristas[k].falla = true;
    feed.push({ ts: l.ts, a, b, tipo, falla, txt });
  };
  for (const l of logs) {
    if (l.usuario === S.user.sub) continue; // la propia consulta de esta pantalla no es tráfico del proceso
    if (l.servicio === 'gateway' && /^GET \/api\/v1\/(orq\/reloj|notificaciones|reportes|estudiantes|auth|orq\/instancias|casos$)/.test(l.operacion || '')) continue; // sondeo de pantallas
    const s = idDe(l.servicio);
    if (l.servicio === 'gateway' && l.destino && l.destino !== '-') { sumar('portal', 'gateway', 'sync', l.resultado >= 500, l, l.operacion.replace('/api/v1', '')); sumar('gateway', l.destino, 'sync', l.resultado >= 500, l, `${l.operacion.replace('/api/v1', '')} → ${l.resultado}`); }
    if (l.mensaje === 'Llamada a servicio') sumar(s, l.destino, 'sync', false, l, `${l.contrato && l.contrato !== 'interno' ? l.contrato + ' ' : ''}${l.operacion} → ${l.resultado}`);
    if (/^Fallo transitorio/.test(l.mensaje || '')) sumar(s, l.destino, 'sync', true, l, `${l.contrato || ''} ${l.operacion}: ${l.motivo}`);
    if (l.mensaje === 'Evento publicado en el BUS') sumar(s, 'bus', 'evt', false, l, `publica ${l.evento}`);
    if (/BUS no disponible/.test(l.mensaje || '')) sumar(s, 'bus', 'evt', true, l, `${l.evento} queda en la outbox`);
    if (l.mensaje === 'Solicitud atendida' && l.operacion === 'POST /eventos') sumar('bus', s, 'evt', l.resultado >= 400, l, `entrega evento → ${l.resultado}`);
    if (/Entrega fallida|DLQ/.test(l.mensaje || '')) sumar('bus', l.consumidor, 'evt', true, l, `${l.evento}: ${l.motivo || 'a la DLQ'}`);
  }
  const caidos = new Set(comoLista(reg).filter((x) => x.estado !== 'OK').map((x) => x.id));
  const base = [['portal', 'gateway'], ['gateway', 'orq'], ['gateway', 'bus'], ['orq', 'bus'], ['srv02', 'srv01'], ...['srv01', 'srv02', 'srv03', 'srv04'].map((s) => ['orq', s]), ...['srv02', 'srv03', 'srv04', 'srv05', 'srv06', 'srv07', 'srv08'].map((s) => ['bus', s])]
    .map(([a, b]) => `<line x1="${NODOS[a].x}" y1="${NODOS[a].y}" x2="${NODOS[b].x}" y2="${NODOS[b].y}" class="arista-base"/>`).join('');
  const linea = (e) => {
    const A = NODOS[e.a], B = NODOS[e.b];
    const op = cf ? 1 : Math.max(0.2, 1 - e.edad / VENTANA_MS);
    return `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}" class="arista ${e.tipo} ${e.falla ? 'falla' : ''} ${e.edad < 8000 ? 'viva' : ''}" style="stroke-width:${Math.min(2 + Math.log2(1 + e.n) * 1.5, 8)};opacity:${op.toFixed(2)}"/>`;
  };
  $('#arq').innerHTML = base + Object.values(aristas).map(linea).join('')
    + Object.entries(NODOS).map(([id, n]) => `<g class="nodo ${caidos.has(id) ? 'caido' : ''} ${activas.some(([sv]) => sv === id) ? 'con-falla' : ''} ${['orq', 'bus', 'gateway', 'portal'].includes(id) ? 'infra' : ''}">${activas.some(([sv]) => sv === id) ? `<rect class="halo" x="${n.x - 64}" y="${n.y - 28}" width="128" height="56" rx="10"/><text class="etq-falla" x="${n.x}" y="${n.y + (n.y > 300 ? 42 : -34)}">FALLA SIMULADA</text>` : ''}<rect x="${n.x - 56}" y="${n.y - 20}" width="112" height="40" rx="6"/><text x="${n.x}" y="${n.y + (n.t.includes(' ') ? -2 : 5)}">${esc(n.t.split(' ')[0])}${n.t.includes(' ') ? `<tspan x="${n.x}" dy="14" class="sub-nodo">${esc(n.t.split(' ').slice(1).join(' '))}</tspan>` : ''}</text></g>`).join('');
  $('#feed').innerHTML = feed.slice(-12).reverse().map((f) => `<div class="intercambio ${f.tipo} ${f.falla ? 'falla' : ''}"><b>${esc(NODOS[f.a].t.split(' ')[0])} → ${esc(NODOS[f.b].t.split(' ')[0])}</b> ${esc(f.txt)}<small>${esc(hora(f.ts))}</small></div>`).join('')
    || '<p class="sub">Sin actividad en el último minuto. Cargue datos como docente o registre una atención como tutor.</p>';

  // Avisos en vivo: cada reintento, circuito, outbox, DLQ o recuperación aparece una sola vez
  const eventos = comoLista(lg).map((l) => ({ l, a: avisoDeLog(l) })).filter((x) => x.a).sort((x, y) => x.l.ts.localeCompare(y.l.ts));
  const clave = (x) => `${x.l.ts}|${x.l.servicio}|${x.l.mensaje}|${x.l.destino || x.l.consumidor || ''}|${x.l.intento || ''}`;
  if (!S.avisosVistos) S.avisosVistos = new Set(eventos.map(clave));
  else for (const x of eventos) if (!S.avisosVistos.has(clave(x))) { S.avisosVistos.add(clave(x)); aviso(x.a.tipo, x.a.titulo, x.a.detalle); }

  // Tarjeta grande de falla activa (o de recuperación reciente)
  const desde = activas.length ? Math.min(...Object.values(S.fallaDesde)) : (S.recuperacion ? S.recuperacion.t - 5000 : Date.now() - 45000);
  const recientes = eventos.filter((x) => Date.parse(x.l.ts) >= desde && Date.now() - Date.parse(x.l.ts) < 60000).slice(-5).reverse();
  const reintentos = eventos.filter((x) => /^Fallo transitorio/.test(x.l.mensaje)).length;
  const fichas = `<div class="fichas"><span><b>${reintentos}</b> reintentos fallidos (último minuto)</span><span><b>${abiertos}</b> circuitos abiertos</span><span><b>${colas.ok ? pend : '—'}</b> mensajes en cola</span><span><b>${colas.ok ? dlq : '—'}</b> en la DLQ</span></div>`;
  const vivo = recientes.length ? `<ol class="vivo-lista">${recientes.map((x) => `<li class="${x.a.tipo}"><b>${esc(x.a.titulo)}</b> <small>${esc(hora(x.l.ts))}</small></li>`).join('')}</ol>` : '<p class="sub">Todavía no hay reacciones del sistema: haga la acción indicada.</p>';
  let html = '';
  if (activas.length) {
    html = activas.map(([sv, k, t, e]) => { const i = FALLA_INFO[`${sv}.${k}`] || {}; return `<section class="alerta-falla">
      <header><span class="pulso"></span><b>Falla simulada activa: ${esc(t)}</b><span class="cod">${esc(e)} · ${esc(NODOS[sv] ? NODOS[sv].t : sv)}</span><span class="en-vivo">EN VIVO</span></header>
      <div class="pasos3"><div><h4>Qué simula</h4><p>${esc(i.simula || '')}</p><p class="haga"><b>Ahora:</b> ${esc(i.accion || '')}</p></div>
        <div><h4>Respuesta prevista del sistema</h4><p>${esc(i.respuesta || '')}</p></div>
        <div><h4>Para recuperarlo</h4><p>${esc(i.recuperar || '')}</p></div></div>
      ${fichas}<h4>Lo que está pasando ahora</h4>${vivo}</section>`; }).join('');
  } else if (S.recuperacion && Date.now() - S.recuperacion.t < 60000) {
    html = `<section class="alerta-falla recuperada"><header><span class="pulso"></span><b>Falla desactivada: ${esc(S.recuperacion.nombre)}</b><span class="en-vivo">RECUPERACIÓN</span></header>
      <p>${esc(S.recuperacion.info.despues || '')}</p>${fichas}${recientes.length ? `<h4>Últimas reacciones</h4>${vivo}` : ''}</section>`;
  }
  const caja = $('#alerta-falla');
  const firma = html.replace(/<small>[^<]*<\/small>/g, '');
  if (caja.dataset.firma !== firma) {
    const primera = !caja.dataset.firma;
    caja.innerHTML = html; caja.dataset.firma = firma;
    if (primera && html) caja.querySelectorAll('.alerta-falla').forEach((x) => x.classList.add('entra'));
  }
}

// ---------------- Administración: trazabilidad ----------------
async function vistaTraza(cid) {
  $('#vista').innerHTML = `<h2>Reconstrucción de una operación</h2>
    <p class="sub">Une los registros de todos los componentes y la bitácora por Correlation ID. Con el ID de una carga se ve todo el lote (búsqueda por prefijo).</p>
    <div class="panel fila"><label style="flex:1">Correlation ID <input id="qc" value="${esc(cid || '')}" placeholder="c-xxxx-xxxx-xxxx"></label>
      <label class="switch"><input type="checkbox" id="soloNeg" checked> ocultar accesos repetitivos</label><button id="buscar">Buscar</button></div>
    <div id="res"></div>`;
  const buscar = async () => {
    const q = $('#qc').value.trim();
    if (!q) return;
    const [l, a] = await Promise.all([api('GET', `/obs/logs?correlationId=${encodeURIComponent(q)}&limit=1000`), api('GET', `/auditoria?correlationId=${encodeURIComponent(q)}&limit=500`)]);
    let items = [...comoLista(l).map((x) => ({ ...x, tipo: x.nivel })), ...comoLista(a).map((x) => ({ ts: x.ts, servicio: 'srv08-bitacora', tipo: 'AUD', mensaje: `${x.accion}, ${x.actor}, ${x.objeto || ''}, ${x.resultado || ''}`, correlationId: x.correlationId }))];
    if ($('#soloNeg').checked) items = items.filter((x) => !(x.mensaje === 'Solicitud atendida' && x.servicio !== 'gateway'));
    items.sort((x, y) => x.ts.localeCompare(y.ts));
    const t0 = items.length ? Date.parse(items[0].ts) : 0;
    const servicios = [...new Set(items.map((x) => x.servicio))];
    const extra = (x) => ['operacion', 'contrato', 'destino', 'resultado', 'intento', 'motivo', 'duracionMs', 'evento', 'estado', 'casoId', 'idempotencyKey', 'usuario']
      .filter((k) => x[k] !== undefined && x[k] !== '-').map((k) => `${k}=${esc(x[k])}`).join(', ');
    $('#res').innerHTML = `<div class="panel"><h3>${items.length} registros de ${servicios.length} componentes</h3><p class="sub">${servicios.map(esc).join(', ')}</p>
      ${items.map((x) => `<div class="linea ${x.tipo}"><span class="t-rel">+${Date.parse(x.ts) - t0} ms</span> <b>${esc(x.servicio)}</b> ${badge(x.tipo === 'AUD' ? 'AUDITORÍA' : x.tipo)} ${esc(x.mensaje)}<br><small>${esc(hora(x.ts))}${x.correlationId !== q ? `, <code>${esc(x.correlationId)}</code>` : ''}${extra(x) ? `, ${extra(x)}` : ''}</small></div>`).join('')}</div>`;
  };
  $('#buscar').addEventListener('click', buscar);
  $('#soloNeg').addEventListener('change', buscar);
  if (cid) return buscar();
  const a = await api('GET', '/auditoria?limit=300');
  const vistos = new Map();
  for (const x of comoLista(a)) if (x.correlationId && /^EVENTO/.test(x.accion) && !vistos.has(x.correlationId)) vistos.set(x.correlationId, x);
  $('#res').innerHTML = `<div class="panel"><h3>Operaciones recientes</h3><div class="desliza"><table><tr><th>Fecha</th><th>Último evento</th><th>Objeto</th><th>correlationId</th></tr>
    ${[...vistos.values()].slice(0, 25).map((x) => `<tr><td>${esc(fecha(x.ts))}</td><td>${esc(x.accion.replace('EVENTO ', ''))}</td><td>${esc(x.objeto || '')}</td><td>${cidLink(x.correlationId)}</td></tr>`).join('') || '<tr><td colspan="4">Sin operaciones todavía.</td></tr>'}</table></div></div>`;
}

const VISTAS = {
  lote: vistaLote, inicio: vistaInicio, casos: vistaCasos, caso: vistaCaso, bandeja: vistaBandeja, panel: vistaPanel, estudiantes: vistaEstudiantes,
  auditoria: vistaAuditoria, control: vistaControl, traza: vistaTraza,
};

// ---------------- Cabecera: modo demostración ----------------
document.addEventListener('click', (e) => {
  const c = e.target.closest('a.cid[data-cid]');
  if (c) { e.preventDefault(); ir('traza', c.dataset.cid); }
});
$('#salir').addEventListener('click', cerrarSesion);
// Reiniciar los datos de demostración (botón flotante abajo a la derecha)
$('#reiniciar').addEventListener('click', () => { $('#confirmar-reinicio').hidden = !$('#confirmar-reinicio').hidden; });
$('#no-reiniciar').addEventListener('click', () => { $('#confirmar-reinicio').hidden = true; });
$('#si-reiniciar').addEventListener('click', async () => {
  $('#confirmar-reinicio').hidden = true;
  $('#cubierta').hidden = false;
  clearInterval(S.timer);
  const r = await api('POST', '/demo/reiniciar');
  if (r.ok) {
    const e = await api('GET', '/estudiantes');
    if (e.ok && S.user.rol !== 'ADMIN') { S.estudiantes = e.data; S.nombres = {}; e.data.forEach((x) => { S.nombres[x.codigo] = x.nombres; }); }
    await actualizarCabecera();
    ir(MENU[S.user.rol][0][1]);
  }
  $('#cubierta').hidden = true;
  toast(r.ok ? 'Datos iniciales restablecidos.' : errorTxt(r), !r.ok);
});
$('#cambiar').addEventListener('change', async (e) => {
  const u = e.target.value;
  if (!S.pwd || u === (S.user && S.user.sub)) return;
  clearInterval(S.timer);
  const r = await entrarComo(u, S.pwd);
  if (!r.ok) { toast('No se pudo cambiar de perfil; ingrese con su contraseña.', true); cerrarSesion(); }
});
$('#tecnico').addEventListener('change', (e) => { S.tecnico = e.target.checked; S.tecnicoManual = e.target.checked; if (S.vista) ir(S.vista, S.arg); });
// Con la pestaña oculta solo se renueva la sesión (el navegador espacia los temporizadores, pero quedan 4 min de margen)
setInterval(() => { if (!S.token) return; if (document.hidden) renovarSesion(); else actualizarCabecera(); }, 10000);
vistaLogin();
