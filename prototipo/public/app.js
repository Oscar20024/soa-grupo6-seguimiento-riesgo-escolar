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
const sinTildes = (s) => String(s || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase(); // “huaman” encuentra “Huamán”
// Toque escolar (escuela.js, decisión 53): sonidos, avatares y celebración; si no cargó, el portal sigue igual
const E = {
  sonar: (t) => window.Escuela && window.Escuela.sonar(t),
  avatar: (codigo, tam) => (window.Escuela ? window.Escuela.avatar(codigo, tam) : ''),
  fiesta: () => window.Escuela && window.Escuela.fiesta(),
};
const tec = (html) => (S.tecnico ? html : '');
// Quita referencias técnicas (C-04, RN-09, E-03…) de los textos que ven los usuarios no técnicos
const llano = (t) => (S.tecnico ? t : String(t || '').replace(/\s*\((?:C|RN|E)-\d+[^)]*\)/g, '').replace(/\bRN-\d+:\s*/g, '')
  .replace(/\s*(?:desde )?\b(?:IN|LT)-\d+\b/g, '').replace(/\briesgo (ALTO|MEDIO|BAJO)\b/g, (_, n) => `riesgo ${n.toLowerCase()}`)
  .replace(/\b(\d{4}-\d{2}-\d{2})(?:T[\d:.\-+Z]+)?\b/g, (_, f) => dia(f)).replace(/\.\./g, '.'));
// Tutor por su sección (los códigos TUT-0xx son internos)
// Con el catálogo de tutores cargado (dirección), se usa su nombre: puede haber dos tutores en una sección (decisión 59)
const tutor = (id) => {
  const t = S.tutores && S.tutores.find((x) => x.tutorId === id);
  if (t && !/^Tutor de /.test(t.nombre)) return `${t.nombre}${t.activo ? '' : ' (cuenta desactivada)'}`;
  const e = S.estudiantes.find((x) => x.tutorId === id);
  return e ? `tutor de ${SECCION(e.seccion)}${t && !t.activo ? ' (cuenta desactivada)' : ''}` : (id || 'sin tutor');
};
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
  ESCALADO: 'Derivado', CERRADO: 'Cerrado', INFO: 'Información', WARN: 'Advertencia', ERROR: 'Error',
  INICIADA: 'Evaluando', EN_ESPERA_DATOS: 'Esperando datos', ESPERANDO_ATENCION: 'Esperando al tutor', PLAZO_VENCIDO: 'Plazo vencido',
  REVISION_PROGRAMADA: 'Revisión programada', FINALIZADA_SIN_CASO: 'Sin caso', FINALIZADA_NO_APLICA: 'No evaluado',
  FINALIZADA_CASO_EXISTENTE: 'Ya tenía caso', FINALIZADA_CERRADO: 'Caso cerrado', FINALIZADA_ESCALADO: 'Caso derivado',
  ENTREVISTA: 'Entrevista con el estudiante', LLAMADA: 'Llamada a la familia', TUTORIA: 'Tutoría individual',
  REUNION_FAMILIA: 'Reunión con la familia', DERIVACION: 'Atención especializada',
};
const badge = (v) => (v ? `<span class="badge b-${esc(v)}"${S.tecnico ? ` title="${esc(v)}"` : ''}>${esc(ETQ[v] || v)}</span>` : '');
const cidLink = (c) => (c ? (S.user.rol === 'ADMIN' ? `<a class="cid" data-cid="${esc(c)}">${esc(c)}</a>` : `<code>${esc(c)}</code>`) : '');

function toast(msg, error) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = error ? 'error' : '';
  t.hidden = true; void t.offsetWidth; // reinicia la animación de entrada
  t.hidden = false;
  E.sonar(error ? 'error' : 'ok');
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
// 404 "Ruta no publicada en el gateway": el portal es nuevo pero el servidor quedó encendido con la versión anterior
const errorTxt = (r) => (r.status === 404 && r.data && r.data.title === 'Ruta no publicada en el gateway'
  ? 'El servidor sigue encendido con una versión anterior del sistema. Ciérrelo (Ctrl + C) y vuelva a encenderlo con npm start (en el VPS: soa-demo actualizar) y recargue la página.'
  : ([502, 503, 504].includes(r.status) && !/^(Ya|El caso|La sección)/.test((r.data && r.data.detail) || '')
  ? 'Esta parte del sistema no responde en este momento. Se reintentará automáticamente; pruebe de nuevo en unos segundos.'
  : `${(r.data && (r.data.detail || r.data.title)) || 'No se pudo completar la acción'}${S.tecnico ? ` (HTTP ${r.status}, ${r.cid})` : ''}`));

// ---------------- Menú, navegación y refresco ----------------
// Pocas pantallas por rol: solo lo que cada persona usa (revisión del 29/11)
const MENU = {
  DOCENTE: [['Datos del periodo', 'lote']],
  TUTOR: [['Mi sección', 'inicio'], ['Avisos', 'bandeja']],
  ORIENTACION: [['Casos derivados', 'casos'], ['Avisos', 'bandeja']],
  DIRECTIVO: [['Panel', 'panel'], ['Casos', 'casos'], ['Estudiantes', 'estudiantes'], ['Avisos', 'bandeja']],
  ADMIN: [['Centro de control', 'control'], ['Cuentas', 'cuentas'], ['Mesa de ayuda', 'mesa'], ['Trazabilidad', 'traza'], ['Auditoría', 'auditoria']],
};
const ROL = { DOCENTE: 'Docente', TUTOR: 'Tutoría', ORIENTACION: 'Orientación', DIRECTIVO: 'Equipo directivo', ADMIN: 'Administración' };
// Vistas que se actualizan solas. UN solo temporizador a la vez (se limpia al cambiar de vista).
const REFRESCO = { bandeja: 6000, panel: 6000, control: 2000, inicio: 6000, cuentas: 8000, mesa: 8000 };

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
  toast(`Ahora trabaja como ${rolCorto(rol).charAt(0).toLowerCase()}${rolCorto(rol).slice(1)}.`);
}

function ir(vista, arg, desdeHistorial = false) {
  if (!desdeHistorial && S.user) { try { history.pushState({ vista, arg }, ''); } catch { /* sin historial */ } }
  if (vista !== 'caso') S.volverA = null; // al navegar por el menú se olvida el origen anterior
  S.vista = vista; S.arg = arg; S.nav = (S.nav || 0) + 1; S.refrescando = false;
  clearInterval(S.timer); S.timer = null;
  window.scrollTo(0, 0);
  $$('#menu button').forEach((b) => b.classList.toggle('activo', b.dataset.v === vista || (vista === 'caso' && ['casos', 'inicio'].includes(b.dataset.v))));
  // Estado "cargando": el CSS lo muestra solo si la vista tarda más de un instante (sin parpadeo en cargas rápidas)
  const v = $('#vista');
  v.setAttribute('aria-busy', 'true');
  Promise.resolve(VISTAS[vista](arg)).catch((e) => toast(`No se pudo mostrar la pantalla: ${e.message}`, true))
    .finally(() => { if (S.vista === vista) v.removeAttribute('aria-busy'); });
  if (REFRESCO[vista]) {
    // Un solo refresco a la vez: si el anterior sigue en curso (túnel lento), se espera al siguiente turno
    S.timer = setInterval(() => {
      if (S.vista !== vista || document.hidden || S.refrescando) return;
      S.refrescando = true;
      Promise.resolve(VISTAS[vista](arg, true)).catch(() => {}).finally(() => { S.refrescando = false; });
    }, REFRESCO[vista]);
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
    if (el) {
      if (S.noLeidos !== undefined && c > S.noLeidos) { E.sonar('campana'); el.classList.remove('nuevo-aviso'); void el.offsetWidth; el.classList.add('nuevo-aviso'); }
      S.noLeidos = c; el.textContent = c; el.hidden = !c;
    }
  }
}

// ---------------- Sesión ----------------
async function entrarComo(username, password) {
  const r = await api('POST', '/auth/login', { body: { username, password } });
  if (!r.ok) return r;
  S.pwd = password; // solo en memoria: permite cambiar de perfil de prueba durante la demostración
  // Ingreso rápido: la contraseña de los perfiles de prueba se recuerda en memoria mientras la pestaña esté abierta
  if ((S.usuariosDemo || []).some((u) => u.username === username)) S.ultimaClave = password;
  await aplicarSesion(r.data);
  E.sonar('inicio');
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
  $('#ayuda').hidden = false;
  $('#demo').hidden = false;
  $('#reiniciar').hidden = S.user.rol !== 'ADMIN'; // solo el administrador reinicia los datos (auditoría 09/12)
  $('#cambiar').value = S.user.sub;
  S.tecnico = false; // Vista técnica retirada (09/12): nadie ve identificadores técnicos en pantalla
  pintarMenu();
  await actualizarCabecera();
  ir(MENU[S.user.rol][0][1]);
}

// ---------------- Pantalla de ingreso (rediseño 09/12, decisión 59) ----------------
// Ingreso típico con el escudo del colegio: usuario y contraseña (el navegador puede guardarlos y autocompletarlos),
// ingreso rápido con los perfiles de demostración, recuperar o activar la contraseña, solicitar una cuenta
// y Soporte y ayuda (mesa de ayuda con Jira simulado). El selector "Ver como" sigue en la cabecera tras ingresar.
// Escudo ILUSTRATIVO del colegio (dibujo propio, no es el escudo oficial)
function escudo(tam = 88) {
  return `<svg class="escudo" width="${tam}" height="${Math.round(tam * 1.12)}" viewBox="0 0 100 112" role="img" aria-label="Escudo de la I.E. Mayor FAP René García Castellano">
    <path d="M50 4 L92 16 V52 C92 80 72 98 50 108 C28 98 8 80 8 52 V16 Z" fill="#14325c" stroke="#b38b3a" stroke-width="5"/>
    <path d="M50 12 L84 22 V52 C84 75 68 90 50 99 C32 90 16 75 16 52 V22 Z" fill="none" stroke="#e3ecf6" stroke-width="1.2" opacity=".55"/>
    <g fill="#b38b3a"><path d="M50 30 C42 24 30 22 18 25 C26 27 31 30 34 34 C28 33 23 34 18 37 C27 37 33 39 38 43 Z"/>
    <path d="M50 30 C58 24 70 22 82 25 C74 27 69 30 66 34 C72 33 77 34 82 37 C73 37 67 39 62 43 Z"/>
    <circle cx="50" cy="33" r="6"/></g>
    <path d="M28 58 Q39 53 50 58 Q61 53 72 58 V78 Q61 73 50 78 Q39 73 28 78 Z" fill="#fff"/>
    <path d="M50 58 V78" stroke="#14325c" stroke-width="1.6"/>
    <g stroke="#9fb4cf" stroke-width="1.2"><path d="M33 63 H45 M33 67 H45 M33 71 H43 M55 63 H67 M55 67 H67 M57 71 H67"/></g>
    <text x="50" y="94" text-anchor="middle" font-family="Barlow Semi Condensed, Arial Narrow, sans-serif" font-weight="600" font-size="11" fill="#e3ecf6" letter-spacing="1.5">RGC · ICA</text>
  </svg>`;
}

const ACCESO = { panel: 'ingreso', aviso: null, usuario: '' };
const recordarUsuario = { leer: () => { try { return localStorage.getItem('p01-usuario') || ''; } catch { return ''; } },
  guardar: (u) => { try { if (u) localStorage.setItem('p01-usuario', u); else localStorage.removeItem('p01-usuario'); } catch { /* sin almacenamiento */ } } };
const misTickets = { leer: () => { try { return JSON.parse(localStorage.getItem('p01-tickets') || '[]').slice(0, 5); } catch { return []; } },
  agregar: (c) => { try { localStorage.setItem('p01-tickets', JSON.stringify([c, ...misTickets.leer().filter((x) => x !== c)].slice(0, 5))); } catch { /* nada */ } } };
const TIPOS_CUENTA = { DOCENTE: 'Docente', TUTOR: 'Tutor o tutora de aula', ORIENTACION: 'Orientación (psicología)', DIRECTIVO: 'Equipo directivo' };
const CORTO = { docente01: 'Docente', tutor014: 'Tutor 3.° B', tutor020: 'Tutor 3.° C', orienta01: 'Orientación', director01: 'Dirección', admin01: 'Administración' };
const ICONO_PERFIL = { DOCENTE: '👩‍🏫', TUTOR: '🧑‍🏫', ORIENTACION: '💬', DIRECTIVO: '🏫', ADMIN: '🛠️' };

async function vistaLogin() {
  $('#menu').hidden = true;
  $('main').classList.add('sin-menu');
  $('#ayuda').hidden = true;
  const [r, ayuda] = await Promise.all([api('GET', '/auth/usuarios-demo'), api('GET', '/auth/ayuda')]);
  S.usuariosDemo = r.ok ? r.data : [];
  S.claveDemo = ayuda.ok ? ayuda.data.contrasenaDemo : null;
  $('#cambiar').innerHTML = S.usuariosDemo.map((u) => `<option value="${esc(u.username)}">${esc(u.nombre)}</option>`).join('');
  $('#vista').innerHTML = `
    <div class="ingreso">
      <section class="ing-marca">
        ${escudo(92)}
        <p class="ing-colegio">Institución Educativa</p>
        <h1>Mayor FAP René García Castellano</h1>
        <p class="ing-lema">Sistema de seguimiento de estudiantes en riesgo · Ica</p>
        <ul class="ing-puntos">
          <li><span>📋</span>Cada alerta con un responsable y un plazo de atención</li>
          <li><span>🤝</span>Tutoría, orientación y dirección trabajando conectadas</li>
          <li><span>🔒</span>Acceso solo para el personal del colegio, según su función</li>
        </ul>
        <div class="ing-ilustra"></div>
      </section>
      <section class="ing-panel" id="ing-panel" aria-live="polite"></section>
    </div>`;
  panelAcceso(ACCESO.panel);
}

function panelAcceso(panel, opciones = {}) {
  ACCESO.panel = panel;
  const cont = $('#ing-panel');
  if (!cont) return;
  const volver = '<button type="button" class="enlace volver-ing" data-panel="ingreso">← Volver a iniciar sesión</button>';
  if (panel === 'ingreso') {
    const usuario = ACCESO.usuario || recordarUsuario.leer();
    const clave = S.claveDemo || S.ultimaClave || '';
    cont.innerHTML = `
      <h2>Iniciar sesión</h2>
      <p class="sub">Ingrese con su usuario y contraseña del colegio.</p>
      ${ACCESO.aviso ? `<div class="resultado ok ing-aviso">${esc(ACCESO.aviso)}</div>` : ''}
      <form id="f-ingreso" class="ing-form" novalidate>
        <label>Usuario
          <span class="campo"><span class="ic" aria-hidden="true">👤</span><input id="lu" name="username" autocomplete="username" autocapitalize="none" spellcheck="false" placeholder="Por ejemplo: tutor014" value="${esc(usuario)}"></span></label>
        <label>Contraseña
          <span class="campo"><span class="ic" aria-hidden="true">🔒</span><input id="lp" name="password" type="password" autocomplete="current-password" placeholder="Su contraseña"><button type="button" class="ver-clave" aria-label="Mostrar la contraseña" aria-pressed="false">👁</button></span></label>
        <div class="ing-opciones">
          <label class="check"><input type="checkbox" id="recordar" ${recordarUsuario.leer() ? 'checked' : ''}> Recordar mi usuario en este equipo</label>
          <button type="button" class="enlace" data-panel="recuperar">¿Olvidó su contraseña?</button>
        </div>
        <p id="ing-error" class="ing-error" role="alert" hidden></p>
        <button type="submit" id="lb" class="ancho">Ingresar</button>
      </form>
      ${S.usuariosDemo.length ? `<div class="ing-rapido">
        <div class="ing-sep"><span>Ingreso rápido · perfiles de demostración</span></div>
        <div class="usuarios rapido">${S.usuariosDemo.map((u) => `<button type="button" data-u="${esc(u.username)}" title="${esc(u.nombre)}${(u.roles || []).length > 1 ? ' (también docente)' : ''}">${esc(CORTO[u.username] || u.nombre)}<small>${esc(u.username)}</small></button>`).join('')}</div>
        <p class="nota">${clave ? 'Un clic completa el usuario y la contraseña de prueba e ingresa.' : 'Escriba la contraseña de prueba una vez; después basta un clic en el perfil (se recuerda solo mientras esta pestaña esté abierta).'}</p>
      </div>` : ''}
      <div class="ing-enlaces">
        <button type="button" class="enlace" data-panel="solicitar"><span aria-hidden="true">📝</span> Solicitar una cuenta</button>
        <button type="button" class="enlace" data-panel="activar"><span aria-hidden="true">🔑</span> Activar mi cuenta nueva</button>
        <button type="button" class="enlace" data-panel="soporte"><span aria-hidden="true">🛟</span> Soporte y ayuda</button>
      </div>`;
    ACCESO.aviso = null;
    const lu = $('#lu'), lp = $('#lp');
    if (clave && S.usuariosDemo.some((u) => u.username === usuario)) lp.value = clave;
    const mostrarError = (t) => { const e = $('#ing-error'); e.textContent = t; e.hidden = !t; if (t) E.sonar('error'); };
    $('.ver-clave').addEventListener('click', (ev) => {
      const ver = lp.type === 'password';
      lp.type = ver ? 'text' : 'password';
      ev.currentTarget.setAttribute('aria-pressed', String(ver));
      ev.currentTarget.setAttribute('aria-label', ver ? 'Ocultar la contraseña' : 'Mostrar la contraseña');
      lp.focus();
    });
    $('#f-ingreso').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      mostrarError('');
      const u = lu.value.trim().toLowerCase();
      if (!u) { lu.focus(); return mostrarError('Escriba su usuario.'); }
      if (!lp.value) { lp.focus(); return mostrarError('Escriba su contraseña.'); }
      const b = $('#lb');
      b.disabled = true; b.textContent = 'Ingresando…';
      const r2 = await entrarComo(u, lp.value);
      if (r2.ok) { recordarUsuario.guardar($('#recordar') && $('#recordar').checked ? u : ''); return; }
      b.disabled = false; b.textContent = 'Ingresar';
      mostrarError(r2.status === 429 ? 'Demasiados intentos. Espere un minuto e intente de nuevo.'
        : r2.status === 403 ? ((r2.data && r2.data.detail) || 'Su cuenta está desactivada. Comuníquese con el administrador.')
          : r2.status >= 500 ? 'El servicio de ingreso no responde. Intente en unos segundos.'
            : 'Usuario o contraseña incorrectos. Si su cuenta es nueva, actívela primero con el código que le llegó al correo.');
      lp.select();
    });
    $$('.rapido button[data-u]').forEach((b) => b.addEventListener('click', () => {
      $$('.rapido button').forEach((x) => x.classList.remove('sel'));
      b.classList.add('sel');
      lu.value = b.dataset.u;
      const c = S.claveDemo || S.ultimaClave || lp.value;
      if (c) { lp.value = c; $('#f-ingreso').requestSubmit(); } else { lp.focus(); mostrarError(''); }
    }));
    (lu.value && !lp.value ? lp : lu).focus();
  } else if (panel === 'recuperar' || panel === 'activar') {
    const activar = panel === 'activar';
    const conCodigo = activar || opciones.paso2;
    cont.innerHTML = `${volver}
      <h2>${activar ? 'Activar mi cuenta' : 'Recuperar contraseña'}</h2>
      <p class="sub">${activar ? 'Si el administrador creó su cuenta, le llegó un correo con su usuario y un código de 6 dígitos. Escríbalos y elija su contraseña.'
    : 'Le enviaremos un código de 6 dígitos a su correo registrado. Con ese código podrá elegir una contraseña nueva.'}</p>
      <form id="f-codigo" class="ing-form" novalidate ${conCodigo ? 'hidden' : ''}>
        <label>Usuario <span class="campo"><span class="ic" aria-hidden="true">👤</span><input id="ru" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(opciones.usuario || $('#lu')?.value || ACCESO.usuario || '')}"></span></label>
        <p id="rec-error" class="ing-error" role="alert" hidden></p>
        <button type="submit" class="ancho">Enviar código</button>
        <button type="button" class="enlace" data-ya-tengo>Ya tengo un código</button>
      </form>
      <div id="rec-msg"></div>
      <form id="f-nueva" class="ing-form" novalidate ${conCodigo ? '' : 'hidden'}>
        <label>Usuario <span class="campo"><span class="ic" aria-hidden="true">👤</span><input id="nu" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(opciones.usuario || ACCESO.usuario || '')}"></span></label>
        <label>Código de 6 dígitos <span class="campo"><span class="ic" aria-hidden="true">✉️</span><input id="nc" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="000000" value="${esc(opciones.codigo || '')}"></span></label>
        <label>Contraseña nueva <span class="campo"><span class="ic" aria-hidden="true">🔒</span><input id="np" type="password" autocomplete="new-password" placeholder="Mínimo 8 caracteres, con letras y números"></span></label>
        <div class="fuerza" aria-hidden="true"><i></i></div><small id="fuerza-txt" class="ref">Use al menos 8 caracteres, con letras y números.</small>
        <label>Repita la contraseña <span class="campo"><span class="ic" aria-hidden="true">🔒</span><input id="np2" type="password" autocomplete="new-password"></span></label>
        <p id="nueva-error" class="ing-error" role="alert" hidden></p>
        <button type="submit" class="ancho">Guardar contraseña</button>
        ${activar ? '' : '<button type="button" class="enlace" data-otro-codigo>Pedir otro código</button>'}
      </form>`;
    const err = (id, t) => { const e = $(id); e.textContent = t || ''; e.hidden = !t; if (t) E.sonar('error'); };
    $('[data-ya-tengo]') && $('[data-ya-tengo]').addEventListener('click', () => { $('#nu').value = $('#ru').value.trim(); $('#f-codigo').hidden = true; $('#f-nueva').hidden = false; $('#nc').focus(); });
    $('[data-otro-codigo]') && $('[data-otro-codigo]').addEventListener('click', () => panelAcceso('recuperar', { usuario: $('#nu').value.trim() }));
    $('#f-codigo').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const u = $('#ru').value.trim().toLowerCase();
      if (!u) return err('#rec-error', 'Escriba su usuario.');
      err('#rec-error', '');
      const r2 = await api('POST', '/auth/recuperar', { body: { username: u } });
      if (!r2.ok) return err('#rec-error', errorTxt(r2));
      $('#f-codigo').hidden = true;
      $('#f-nueva').hidden = false;
      $('#nu').value = u;
      const d = r2.data;
      $('#rec-msg').innerHTML = `<div class="resultado ok">📬 ${esc(d.mensaje)}${d.correo ? ` Correo: <b>${esc(d.correo)}</b>.` : ''}</div>
        ${d.codigoDemo ? `<div class="correo-prueba"><b>Correo de prueba (visible solo en la PC del servidor)</b><span>Su código es <code>${esc(d.codigoDemo)}</code></span><button type="button" class="chico" data-usar>Usar este código</button></div>`
    : '<p class="nota">En la demostración por internet el correo es de prueba: el administrador lo ve en <b>Cuentas → Correos de cuenta enviados</b>.</p>'}`;
      $('[data-usar]') && $('[data-usar]').addEventListener('click', () => { $('#nc').value = d.codigoDemo; $('#np').focus(); });
      E.sonar('aviso');
      $('#nc').focus();
    });
    const fuerza = () => {
      const v = $('#np').value;
      const puntos = (v.length >= 8) + (v.length >= 12) + (/[a-z]/.test(v) && /[A-Z]/.test(v)) + /\d/.test(v) + /[^a-zA-Z0-9]/.test(v);
      const nivel = !v ? 0 : puntos <= 2 ? 1 : puntos <= 3 ? 2 : 3;
      $('.fuerza i').style.width = `${[0, 34, 67, 100][nivel]}%`;
      $('.fuerza').dataset.nivel = nivel;
      $('#fuerza-txt').textContent = ['Use al menos 8 caracteres, con letras y números.', 'Contraseña débil.', 'Contraseña aceptable.', 'Contraseña segura.'][nivel];
    };
    $('#np').addEventListener('input', fuerza);
    $('#f-nueva').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const u = $('#nu').value.trim().toLowerCase(), codigo = $('#nc').value.trim(), nueva = $('#np').value;
      if (!u || !/^\d{6}$/.test(codigo)) return err('#nueva-error', 'Escriba su usuario y el código de 6 dígitos.');
      if (nueva !== $('#np2').value) return err('#nueva-error', 'Las dos contraseñas no coinciden.');
      err('#nueva-error', '');
      const r2 = await api('POST', '/auth/restablecer', { body: { username: u, codigo, nueva } });
      if (!r2.ok) return err('#nueva-error', (r2.data && r2.data.detail) || errorTxt(r2));
      ACCESO.usuario = u;
      ACCESO.aviso = `${r2.data.mensaje} Usuario: ${u}.`;
      E.sonar('ok');
      panelAcceso('ingreso');
    });
    (conCodigo ? ($('#nu').value ? $('#nc') : $('#nu')) : $('#ru')).focus();
  } else if (panel === 'solicitar') {
    cont.innerHTML = `${volver}
      <h2>Solicitar una cuenta</h2>
      <p class="sub">Para docentes y tutores nuevos o que vuelven al colegio. El administrador revisa la solicitud; si la aprueba, le llega un correo con su usuario y un código para activar la cuenta.</p>
      <form id="f-solicitud" class="ing-form" novalidate>
        <label>Nombre completo <input id="sn" autocomplete="name" maxlength="80"></label>
        <label>Correo <input id="sc" type="email" autocomplete="email" maxlength="160" placeholder="nombre@colegio.edu.pe"></label>
        <div class="dos">
          <label>Tipo de cuenta <select id="sr">${Object.entries(TIPOS_CUENTA).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
          <label id="ss-l" hidden>Sección de la que es tutor <input id="ss" maxlength="2" placeholder="Por ejemplo: 3B"></label>
        </div>
        <label>Mensaje para el administrador (opcional) <textarea id="sm" maxlength="300" placeholder="Por ejemplo: me incorporo como docente de Matemática en 3.° B y 3.° C."></textarea></label>
        <p id="sol-error" class="ing-error" role="alert" hidden></p>
        <button type="submit" class="ancho">Enviar solicitud</button>
      </form>`;
    const sr = $('#sr');
    sr.addEventListener('change', () => { $('#ss-l').hidden = sr.value !== 'TUTOR'; });
    $('#f-solicitud').addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const body = { nombre: $('#sn').value, correo: $('#sc').value, rol: sr.value, seccion: $('#ss').value, mensaje: $('#sm').value };
      const r2 = await api('POST', '/auth/solicitudes', { body });
      const e = $('#sol-error');
      if (!r2.ok) { e.textContent = (r2.data && r2.data.detail) || errorTxt(r2); e.hidden = false; E.sonar('error'); return; }
      E.sonar('ok');
      cont.innerHTML = `${volver}<div class="ing-exito"><span aria-hidden="true">📨</span><h2>Solicitud enviada</h2>
        <p>Su solicitud <b>${esc(r2.data.numero)}</b> quedó registrada. El administrador del sistema la revisará y recibirá un correo con su usuario y un código para activar la cuenta.</p>
        <button type="button" data-panel="ingreso">Volver a iniciar sesión</button></div>`;
    });
    $('#sn').focus();
  } else if (panel === 'soporte') {
    cont.innerHTML = `${volver}${htmlSoporte()}`;
    conectarSoporte(cont);
  }
}
// Enlaces entre paneles de la pantalla de ingreso
document.addEventListener('click', (e) => {
  const b = e.target.closest('#ing-panel [data-panel]');
  if (b) { e.preventDefault(); panelAcceso(b.dataset.panel); }
});

// ---------------- Soporte y ayuda (pantalla de ingreso y menú "Ayuda") ----------------
const PREGUNTAS = [
  ['¿Cómo ingreso por primera vez?', 'El administrador crea su cuenta (o aprueba su solicitud) y le llega un correo con su usuario y un código de 6 dígitos. En la pantalla de ingreso elija <b>Activar mi cuenta nueva</b>, escriba ese código y elija su contraseña.'],
  ['Olvidé mi contraseña', 'En la pantalla de ingreso elija <b>¿Olvidó su contraseña?</b>, escriba su usuario y le enviaremos un código a su correo registrado. El código vence en 15 minutos y sirve una sola vez.'],
  ['Soy docente nuevo o vuelvo al colegio', 'Use <b>Solicitar una cuenta</b>. Si ya tenía una cuenta y fue desactivada, pida al administrador que la <b>reincorpore</b>: conservará su usuario e historial.'],
  ['Soy tutor nuevo y no veo a mis estudiantes', 'El equipo directivo debe asignarle los estudiantes de su sección en <b>Estudiantes → Cambiar tutor</b>. Desde ese momento los nuevos casos le llegarán a usted.'],
  ['Mi cuenta dice que está desactivada', 'El administrador desactiva las cuentas de quienes dejan el colegio o salen de licencia. Escriba un ticket con la categoría <b>Cuentas y permisos</b> para que la revisen.'],
  ['¿Quién puede ver los datos de los estudiantes?', 'Solo el personal del colegio y según su función: el tutor ve su sección, orientación los casos derivados y el equipo directivo todo el proceso. Cada acceso queda registrado en la auditoría.'],
];
const CATEGORIAS_TICKET = { ACCESO: 'Acceso y contraseña', CUENTA: 'Cuentas y permisos', DATOS: 'Datos de estudiantes o secciones', ERROR: 'Error del sistema', MEJORA: 'Sugerencia de mejora', OTRO: 'Otro' };
const ESTADO_TICKET = { POR_HACER: 'Por hacer', EN_CURSO: 'En curso', RESUELTO: 'Resuelto' };
const chipTicket = (e) => `<span class="ticket-estado t-${esc(e)}">${esc(ESTADO_TICKET[e] || e)}</span>`;

function htmlSoporte(ancha = false) {
  const conSesion = !!S.user;
  return `<h2>Soporte y ayuda</h2>
    <p class="sub">Respuestas rápidas y mesa de ayuda del colegio. Los tickets se registran en la mesa de ayuda (integración con Jira <b>simulada</b> en este prototipo).</p>
    <div class="soporte${ancha ? ' ancha' : ''}">
      <div class="panel"><h3>Preguntas frecuentes</h3>
        ${PREGUNTAS.map(([p, r]) => `<details class="faq"><summary>${p}</summary><p>${r}</p></details>`).join('')}
      </div>
      <div class="panel"><h3>Crear un ticket</h3>
        <form id="f-ticket" class="ing-form" novalidate>
          ${conSesion ? `<p class="nota">Se registrará a nombre de <b>${esc(S.user.sub)}</b>.</p>` : `<label>Su nombre <input id="tn" maxlength="60" autocomplete="name"></label>`}
          <label>Correo de contacto ${conSesion ? '(opcional)' : ''} <input id="tc" type="email" maxlength="160" autocomplete="email"></label>
          <div class="dos">
            <label>Categoría <select id="tk">${Object.entries(CATEGORIAS_TICKET).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
            <label>Prioridad <select id="tp"><option value="BAJA">Baja</option><option value="MEDIA" selected>Media</option><option value="ALTA">Alta (no puedo trabajar)</option></select></label>
          </div>
          <label>Asunto <input id="ta" maxlength="120" placeholder="Resuma el problema en una línea"></label>
          <label>Descripción <textarea id="td" maxlength="2000" placeholder="¿Qué intentaba hacer? ¿Qué pasó? Si aparece un mensaje, cópielo aquí."></textarea></label>
          <p id="t-error" class="ing-error" role="alert" hidden></p>
          <button type="submit">Crear ticket</button>
        </form>
        <div id="t-res"></div>
      </div>
      <div class="panel"><h3>Consultar un ticket</h3>
        <form id="f-consulta" class="fila" novalidate><label>Clave del ticket <input id="tq" placeholder="SOP-1001" maxlength="12" autocapitalize="characters"></label><button type="submit" class="sec">Consultar</button></form>
        <div id="tq-res"></div>
        <div id="mis-tickets"></div>
      </div>
    </div>`;
}

function conectarSoporte(raiz) {
  const mostrarTicket = (t) => `<div class="ticket-card"><div><code>${esc(t.clave)}</code> ${chipTicket(t.estado)}</div><b>${esc(t.asunto)}</b>
    <small class="ref">${esc(t.categoriaTexto || CATEGORIAS_TICKET[t.categoria] || '')} · creado el ${esc(fecha(t.creadoEn))}${t.actualizadoEn !== t.creadoEn ? ` · actualizado el ${esc(fecha(t.actualizadoEn))}` : ''}</small>
    ${t.comentario ? `<p class="respuesta">💬 ${esc(t.comentario)}</p>` : ''}</div>`;
  const pintarMios = async () => {
    const claves = misTickets.leer();
    const caja = raiz.querySelector('#mis-tickets');
    if (!caja || !claves.length) return;
    const rs = await Promise.all(claves.map((c) => api('GET', `/soporte/tickets/${encodeURIComponent(c)}`)));
    const ok = rs.filter((x) => x.ok).map((x) => x.data);
    caja.innerHTML = ok.length ? `<h3>Sus tickets en este equipo</h3>${ok.map(mostrarTicket).join('')}` : '';
  };
  raiz.querySelector('#f-ticket').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const form = ev.currentTarget;
    const b = form.querySelector('button[type=submit]');
    const body = { solicitante: raiz.querySelector('#tn') ? raiz.querySelector('#tn').value : '', contacto: raiz.querySelector('#tc').value.trim(),
      categoria: raiz.querySelector('#tk').value, prioridad: raiz.querySelector('#tp').value, asunto: raiz.querySelector('#ta').value, descripcion: raiz.querySelector('#td').value };
    b.disabled = true;
    const r = await api('POST', '/soporte/tickets', { body });
    b.disabled = false;
    const e = raiz.querySelector('#t-error');
    if (!r.ok) { e.textContent = (r.data && r.data.detail) || errorTxt(r); e.hidden = false; E.sonar('error'); return; }
    e.hidden = true;
    misTickets.agregar(r.data.clave);
    form.reset();
    raiz.querySelector('#t-res').innerHTML = `<div class="resultado ok">🎫 Ticket <b>${esc(r.data.clave)}</b> creado en la mesa de ayuda. Guarde la clave para consultar su estado.</div>`;
    E.sonar('ok');
    pintarMios();
  });
  raiz.querySelector('#f-consulta').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const c = raiz.querySelector('#tq').value.trim().toUpperCase();
    const caja = raiz.querySelector('#tq-res');
    if (!/^SOP-\d{1,6}$/.test(c)) { caja.innerHTML = '<p class="ing-error">Escriba una clave como SOP-1001.</p>'; return; }
    const r = await api('GET', `/soporte/tickets/${encodeURIComponent(c)}`);
    caja.innerHTML = r.ok ? mostrarTicket(r.data) : `<p class="ing-error">${esc(r.status === 404 ? 'No existe un ticket con esa clave.' : errorTxt(r))}</p>`;
  });
  pintarMios();
}

async function vistaAyuda() {
  $('#vista').innerHTML = htmlSoporte(true);
  conectarSoporte($('#vista'));
}

function cerrarSesion() {
  S.token = null; S.user = null; S.pwd = null; S.ultimaCuenta = null; S.tutores = null;
  ACCESO.panel = 'ingreso'; ACCESO.usuario = '';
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
const SECCION = (s) => (s ? `${s[0]}.°\u00a0${s.slice(1)}` : ''); // espacio irrompible: “3.° C” no se parte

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
          <td><span class="persona">${E.avatar(f.codigo, 34)}<span><b>${esc(f.nombre)}</b><small>${esc(f.codigo)}</small></span></span></td>
          <td><input inputmode="numeric" data-k="faltas" value="${esc(f.faltas)}" aria-label="Faltas de ${esc(f.nombre)}"></td>
          <td><input inputmode="numeric" data-k="tardanzas" value="${esc(f.tardanzas)}" aria-label="Tardanzas de ${esc(f.nombre)}"></td>
          <td><input inputmode="numeric" data-k="cursosC" value="${esc(f.cursosC)}" aria-label="Cursos con C de ${esc(f.nombre)}"></td>
          <td class="obs">${obs.length ? esc(obs.join('. ')) : sinTutor ? '<span class="aviso-fila">Sin tutor asignado: no se evaluará hasta que dirección le asigne uno</span>' : '<span class="listo">Listo</span>'}</td></tr>`;
      }).join('') || '<tr><td colspan="5">No hay estudiantes con matrícula vigente en esta sección.</td></tr>'}
    </table></div>`;
  $$('#datos input[data-k]').forEach((inp) => inp.addEventListener('change', () => {
    const tr = inp.closest('tr');
    const f = L.estudiantes[tr.dataset.i];
    f[inp.dataset.k] = inp.value.trim();
    cambioDatos(); actualizarResumen();
    // Solo se actualiza la fila: el foco sigue donde el usuario lo dejó (Tab) y los avatares no vuelven a animarse
    const obs = revisarFila(f, $('#dias').value);
    tr.classList.toggle('con-obs', obs.length > 0);
    tr.querySelector('td.obs').innerHTML = obs.length ? esc(obs.join('. ')) : !f.tutorId ? '<span class="aviso-fila">Sin tutor asignado: no se evaluará hasta que dirección le asigne uno</span>' : '<span class="listo">Listo</span>';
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
  $('#sec').dataset.prev = $('#sec').value;
  $('#sec').addEventListener('change', async () => {
    const escritos = L.modo === 'tabla' ? L.estudiantes.some((f) => [f.faltas, f.tardanzas, f.cursosC].some((v) => v && v !== '0')) : !!L.archivo;
    if (escritos && !L.enviado && !window.confirm('Hay datos sin enviar en esta sección. Si cambia de sección se borrarán. ¿Desea continuar?')) { $('#sec').value = $('#sec').dataset.prev; return; }
    $('#sec').dataset.prev = $('#sec').value;
    await cargarEstudiantes(); L.archivo = null; cambioDatos(); modo(L.modo);
  });
  $('#per').addEventListener('change', () => { aplicarPeriodo(); cambioDatos(); if (L.modo === 'tabla') pintarTabla(); actualizarResumen(); });
  $('#dias').addEventListener('change', () => { cambioDatos(); if (L.modo === 'tabla') pintarTabla(); actualizarResumen(); });
  $('#enviar').addEventListener('click', enviarLote);
  $('#ejemplo').addEventListener('click', () => llenarEjemplo(modo));
  Object.assign(L, { modo: 'tabla', archivo: null, enviado: false, confirmado: false });
  // Calendario escolar (SRV-02): la fecha de corte y los días de clase se calculan solos
  const hoy = S.hoy || new Date().toISOString().slice(0, 10);
  const per = await api('GET', `/academico/periodos?hoy=${encodeURIComponent(hoy)}`);
  // Solo el periodo en curso: datos de un periodo ya cerrado tienen fecha de corte antigua y RN-02 no los evalúa
  L.periodos = per.ok && Array.isArray(per.data) ? (per.data.filter((p) => p.actual).length ? per.data.filter((p) => p.actual) : per.data.filter((p) => p.iniciado)) : [];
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
// El alto y el medio caen primero en estudiantes que no tuvieron alerta media o alta en envíos anteriores de la sección
// (es decir, sin caso abierto): así cada envío de la demostración abre casos nuevos para el tutor.
async function llenarEjemplo(modo) {
  const azar = (min, max) => String(min + Math.floor(Math.random() * (Math.max(max, min) - min + 1)));
  const d = Math.max(1, Number($('#dias').value) || 1);
  const pct = (x) => Math.round(d * x);
  const sec = $('#sec').value;
  const previos = await api('GET', '/reportes/lotes');
  const conCaso = new Set(comoLista(previos).filter((l) => l.seccion === sec).flatMap((l) => [...(l.alto || []), ...(l.medio || [])]));
  const orden = L.estudiantes.map((_, i) => i).filter((i) => L.estudiantes[i].tutorId).sort(() => Math.random() - 0.5)
    .sort((a, b) => Number(conCaso.has(L.estudiantes[a].codigo)) - Number(conCaso.has(L.estudiantes[b].codigo)));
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
    ${l.alto.length || l.medio.length ? `<p><b>Con riesgo medio o alto, se avisó a su tutor</b> (caso nuevo, o seguimiento del caso que ya tenía abierto): ${lista([...l.alto, ...l.medio])}.</p>` : ''}
    ${l.bajo.length ? `<p><b>En observación, sin caso:</b> ${lista(l.bajo)}.</p>` : ''}
    ${cargando ? '<p class="ref">El sistema sigue evaluando; esta información se completa sola en unos segundos.</p>' : ''}
  </div>`;
}

async function enviarLote() {
  if (L.enviando) return; // doble clic: una sola carga
  L.enviando = true;
  try { await enviarLoteSeguro(); } finally { L.enviando = false; }
}
async function enviarLoteSeguro() {
  const sec = $('#sec').value, per = $('#per').value;
  if (!L.confirmado) {
    const previos = await api('GET', '/reportes/lotes');
    const prev = previos.ok && previos.data.find((x) => x.seccion === sec && x.periodo === per);
    if (prev) {
      $('#resultado').innerHTML = `<div class="resultado aviso"><h4>Ya envió datos de ${SECCION(sec)} para el ${PERIODOS[per]}</h4>
        <p>El envío anterior fue el ${esc(fecha(prev.ocurridoEn).replace(/\.$/, ""))}. Si envía de nuevo, los números nuevos reemplazan a los anteriores y el sistema vuelve a evaluar.</p>
        <div class="fila"><button id="confirmar">Enviar actualización</button><button class="sec" id="cancelar">Cancelar</button></div></div>`;
      $('#confirmar').addEventListener('click', (ev) => { ev.target.disabled = true; L.confirmado = true; enviarLote(); });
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
    E.fiesta();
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
      estable = firma === anterior && (l.alto.length + l.medio.length + l.bajo.length) > 0 && l.alto.length + l.medio.length + l.bajo.length + l.sinAlerta >= l.total;
      pintar(l, !estable);
      if (estable) { pintarEnvios(); break; }
      anterior = firma;
    }
    if (!estable && S.vista === 'lote') {
      const nota = document.createElement('p');
      nota.className = 'aviso-fila';
      nota.textContent = 'Algunos estudiantes siguen en evaluación (por ejemplo, porque un servicio no responde y el sistema está reintentando). El resultado se completará en "Sus envíos anteriores".';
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
    <div class="codigo persona">${E.avatar(c.codigo, 46)}<span>${esc(nombre(c.codigo))}<small>${SECCION(c.seccion)}, caso ${esc(c.casoId)}</small></span></div>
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
    $('#vista').innerHTML = `<h2>Mi sección</h2><div class="resultado aviso"><b>No se pudieron cargar los casos en este momento.</b><br>${esc(errorTxt(r))} La pantalla se actualizará sola cuando el servicio responda.</div>`;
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
    ${pendientes.length ? '' : '<div class="todo-al-dia" role="status"><span aria-hidden="true">🌟</span><div><b>¡Todo al día!</b> Ningún caso espera su primera atención. ¡Buen trabajo!</div></div>'}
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
      return `<button class="est ${clase}" ${c ? `data-c="${esc(c.casoId)}"` : 'disabled'}>${E.avatar(e.codigo, 40)}<b>${esc(e.nombres)}</b><span>${c ? `${esc(ETQ[c.estado])}${c.estado === 'ASIGNADO' ? `, ${esc(plazoTexto(c).texto.toLowerCase())}` : ''}` : 'Sin caso abierto'}</span></button>`;
    }).join('')}</div>
    ${atencion.length || derivados.length ? `<h3 class="titulo-seccion">En atención o derivados</h3><div class="tiras">${[...atencion, ...derivados].map(tira).join('')}</div>` : ''}`;
  enlazarTiras();
  $$('.est[data-c]').forEach((b) => b.addEventListener('click', () => ir('caso', b.dataset.c)));
}

const FILTROS_ESTADO = [['', 'Todos'], ['ASIGNADO', 'Sin atender'], ['VENCIDO', 'Plazo vencido'], ['SEGUIMIENTO', 'En atención o seguimiento'], ['ESCALADO', 'Derivados'], ['CERRADO', 'Cerrados']];

async function vistaCasos(filtro = {}) {
  const nav = S.nav;
  const r = await api('GET', '/casos');
  if (nav !== S.nav) return; // el usuario ya cambió de pantalla
  if (!r.ok) return ($('#vista').innerHTML = `<h2>Casos</h2><div class="resultado aviso"><b>No se pudieron cargar los casos en este momento.</b><br>${esc(errorTxt(r))}</div>`);
  const titulo = S.user.rol === 'TUTOR' ? 'Mis casos' : S.user.rol === 'ORIENTACION' ? 'Casos derivados a orientación' : 'Casos';
  const secciones = [...new Set(r.data.map((c) => c.seccion).filter(Boolean))].sort();
  $('#vista').innerHTML = `<h2>${titulo}</h2>
    <p class="sub">${S.user.rol === 'TUTOR' ? 'Casos de su sección. La banda de color indica el nivel de riesgo.' : S.user.rol === 'ORIENTACION' ? 'Casos que un tutor o la dirección derivó para atención especializada.' : 'Todos los casos de la institución, abiertos y cerrados.'}</p>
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
    const q = sinTildes($('#q').value.trim()), fe = $('#fe').value, fn = $('#fn').value, fs = $('#fs') ? $('#fs').value : '';
    lista = r.data.filter((c) => (!q || sinTildes(nombre(c.codigo)).includes(q) || sinTildes(c.codigo).includes(q))
      && (!fe || (fe === 'SEGUIMIENTO' ? ['EN_ATENCION', 'EN_SEGUIMIENTO'].includes(c.estado) : fe === 'VENCIDO' ? c.estado === 'ASIGNADO' && plazoTexto(c).clase === 'vencido' : c.estado === fe))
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
  const nav = S.nav;
  const [e, cs, tt] = await Promise.all([api('GET', '/estudiantes'), api('GET', '/casos'), api('GET', '/tutores')]);
  if (nav !== S.nav) return;
  if (!e.ok) return ($('#vista').innerHTML = `<h2>Estudiantes</h2><div class="resultado aviso"><b>No se pudo cargar la lista de estudiantes en este momento.</b><br>${esc(errorTxt(e))}</div>`);
  S.estudiantes = e.data; e.data.forEach((x) => { S.nombres[x.codigo] = x.nombres; });
  const tutores = tt.ok ? tt.data : [];
  S.tutores = tutores;
  const casoDe = {};
  comoLista(cs).forEach((c) => { if (!casoDe[c.codigo] || c.estado !== 'CERRADO') casoDe[c.codigo] = c; });
  const sinTutor = e.data.filter((x) => x.estado === 'VIGENTE' && !x.tutorId);
  // Estudiantes cuyo tutor tiene la cuenta desactivada (dejó el colegio o está de licencia): hay que pasarlos a otro tutor
  const inactivos = new Set(tutores.filter((t) => !t.activo).map((t) => t.tutorId));
  const conTutorInactivo = e.data.filter((x) => x.estado === 'VIGENTE' && inactivos.has(x.tutorId));
  const secciones = [...new Set(e.data.map((x) => x.seccion))].sort();
  $('#vista').innerHTML = `<h2>Estudiantes</h2>
    <p class="sub">Matrícula, tutor y situación de cada estudiante. Solo se evalúa el riesgo de quienes tienen matrícula vigente y tutor asignado.</p>
    ${sinTutor.length ? `<div class="resultado aviso" style="margin-bottom:16px"><b>${sinTutor.length} estudiante${sinTutor.length === 1 ? '' : 's'} sin tutor:</b> ${sinTutor.map((x) => esc(x.nombres)).join(', ')}. Mientras no tenga tutor, sus faltas y notas no se evalúan. Asígnelo en la tabla.</div>` : ''}
    ${conTutorInactivo.length ? `<div class="resultado aviso" style="margin-bottom:16px"><b>${conTutorInactivo.length} estudiante${conTutorInactivo.length === 1 ? ' tiene' : 's tienen'} un tutor con la cuenta desactivada.</b> Sus nuevos casos le llegarían a alguien que ya no ingresa: use <b>Cambiar</b> para pasarlos a otro tutor de su sección. Los casos que ya están abiertos conservan su responsable.</div>` : ''}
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
      const opciones = tutores.filter((t) => t.seccion === x.seccion && t.activo);
      const otros = opciones.filter((t) => t.tutorId !== x.tutorId);
      const celdaTutor = x.tutorId ? `<span class="tutor-celda${inactivos.has(x.tutorId) ? ' tutor-off' : ''}">${esc(tutor(x.tutorId))}</span>${x.estado === 'VIGENTE' && otros.length
        ? ` <button class="chico sec" data-cambiar="${esc(x.codigo)}">Cambiar</button><span class="asignar" data-panel-cambio="${esc(x.codigo)}" hidden><select data-cod="${esc(x.codigo)}" aria-label="Nuevo tutor para ${esc(x.nombres)}">${otros.map((t) => `<option value="${esc(t.tutorId)}">${esc(t.nombre)}</option>`).join('')}</select><button class="chico" data-asignar="${esc(x.codigo)}">Guardar</button></span>` : ''}`
        : x.estado !== 'VIGENTE' ? '<span class="ref">No aplica</span>'
          : `<span class="asignar"><select data-cod="${esc(x.codigo)}" aria-label="Tutor para ${esc(x.nombres)}">${opciones.map((t) => `<option value="${esc(t.tutorId)}">${esc(t.nombre)}</option>`).join('')}</select><button class="chico" data-asignar="${esc(x.codigo)}">Asignar</button></span>`;
      return `<tr class="${!x.tutorId && x.estado === 'VIGENTE' ? 'falta-tutor' : ''}${c ? ' click' : ''}" ${c ? `data-c="${esc(c.casoId)}"` : ''}>
        <td><span class="persona">${E.avatar(x.codigo, 34)}<span><b>${esc(x.nombres)}</b><small class="bloque">${esc(x.codigo)}</small></span></span></td><td>${SECCION(x.seccion)}</td>
        <td>${x.estado === 'VIGENTE' ? 'Vigente' : '<span class="ref">Retirado</span>'}</td><td>${celdaTutor}</td>
        <td>${c ? `${badge(c.nivel)} ${badge(c.estado)}` : '<span class="ref">Sin caso</span>'}</td></tr>`;
    }).join('') || '<tr><td colspan="5">Ningún estudiante coincide con la búsqueda.</td></tr>';
    $$('[data-cambiar]').forEach((b) => b.addEventListener('click', (ev) => { ev.stopPropagation(); const p = $(`[data-panel-cambio="${b.dataset.cambiar}"]`); p.hidden = !p.hidden; b.hidden = !p.hidden; }));
    $$('#filas tr[data-c]').forEach((t) => t.addEventListener('click', (ev) => { if (ev.target.closest('.asignar, [data-cambiar]')) return; S.volverA = 'estudiantes'; ir('caso', t.dataset.c); }));
    $$('[data-asignar]').forEach((b) => b.addEventListener('click', async () => {
      const cod = b.dataset.asignar;
      const sel = $(`select[data-cod="${cod}"]`);
      b.disabled = true;
      const r2 = await api('PATCH', `/estudiantes/${encodeURIComponent(cod)}/tutor`, { body: { tutorId: sel.value, motivo: sel.closest('[data-panel-cambio]') ? 'Cambio de tutor desde el portal de dirección' : 'Asignación desde el portal de dirección' } });
      if (!r2.ok) { b.disabled = false; return toast(errorTxt(r2), true); }
      const est = e.data.find((x) => x.codigo === cod);
      toast(est.tutorId ? `${est.nombres} ahora tiene como tutor a ${tutor(sel.value)}. Los casos nuevos le llegarán a ese tutor.`
        : `Tutor asignado a ${est.nombres}. Su riesgo se evaluará con el próximo envío de datos de ${SECCION(est.seccion)}.`);
      vistaEstudiantes({ q: $('#q').value });
    }));
  };
  $('#q').addEventListener('input', pintar);
  $('#fs').addEventListener('input', pintar);
  $('#exportar').addEventListener('click', () => descargarCsv(`estudiantes_${S.hoy || 'hoy'}.csv`, ['Código', 'Estudiante', 'Sección', 'Matrícula', 'Tutor', 'Nivel', 'Situación'],
    lista.map((x) => { const c = casoDe[x.codigo]; return [x.codigo, x.nombres, SECCION(x.seccion), x.estado === 'VIGENTE' ? 'Vigente' : 'Retirado', x.tutorId ? tutor(x.tutorId) : 'Sin tutor', c ? ETQ[c.nivel] : '', c ? ETQ[c.estado] : 'Sin caso']; })));
  pintar();
}

const cargo = (u) => ((S.usuariosDemo || []).find((x) => x.username === u) || {}).nombre || u; // “tutor014” → “Tutor de 3.° B”
const quien = (p) => (/^svc-/.test(p) ? 'el sistema' : cargo(p));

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

// Abrir un caso cuenta como haber visto sus avisos, se llegue por la lista, por las tiras o por la bandeja (09/12)
async function marcarAvisosDelCaso(casoId) {
  if (!['TUTOR', 'ORIENTACION', 'DIRECTIVO'].includes(S.user.rol)) return;
  const n = await api('GET', '/notificaciones');
  const pendientes = comoLista(n).filter((a) => !a.leida && a.casoId === casoId);
  if (!pendientes.length) return;
  await Promise.all(pendientes.map((a) => api('PATCH', `/notificaciones/${a.id}/leida`)));
  actualizarCabecera();
}

async function vistaCaso(casoId) {
  const nav = S.nav;
  const [c, iv] = await Promise.all([api('GET', `/casos/${casoId}`), api('GET', `/casos/${casoId}/intervenciones`)]);
  if (nav !== S.nav) return; // el usuario ya está en otra pantalla
  if (!c.ok) return toast(errorTxt(c), true);
  const caso = c.data;
  marcarAvisosDelCaso(casoId).catch(() => {}); // no bloquea la pantalla
  const d = caso.detalleRiesgo;
  const p = plazoTexto(caso);
  const esTutor = S.user.rol === 'TUTOR', esOri = S.user.rol === 'ORIENTACION', esDir = S.user.rol === 'DIRECTIVO';
  const puedeRegistrar = (esTutor || esOri) && caso.estado !== 'CERRADO';
  const clave = nuevaClave(); // Idempotency-Key: se conserva mientras el formulario esté abierto (doble clic = misma clave)
  const atenciones = iv.ok ? iv.data : [];
  const cerradoPorOri = caso.historial.find((h) => h.a === 'CERRADO' && h.de === 'ESCALADO');
  const puedeCerrar = esOri && caso.estado === 'ESCALADO';
  $('#vista').innerHTML = `
    <p class="no-imprimir"><button class="sec chico" id="volver">← Volver</button></p>
    <div class="cabeza-caso"><div class="persona">${E.avatar(caso.codigo, 72)}<div><h2>${esc(nombre(caso.codigo))}</h2>
      <p class="sub">${SECCION(caso.seccion)}, código ${esc(caso.codigo)}, caso ${esc(caso.casoId)}, responsable: ${esc(tutor(caso.responsableId))}</p></div></div>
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
        ${atenciones.length ? atenciones.map((i) => `<div class="linea"><b>${esc(ETQ[i.tipo] || i.tipo)}</b> <small>${esc(dia(i.fecha))}, ${esc(cargo(i.registradoPor))}</small><br>${esc(i.descripcion)}${i.acuerdos ? `<br><small>Acuerdos: ${esc(i.acuerdos)}</small>` : ''}${i.proximaRevision ? `<br><small>Próxima revisión sugerida: ${esc(dia(i.proximaRevision))}</small>` : ''}</div>`).join('') : '<p class="sub">Todavía no hay atenciones registradas.</p>'}
      </div>
    </div>
    ${puedeRegistrar ? `<div class="panel" id="acciones"><h3>¿Qué hizo con el estudiante?</h3>
      ${(esTutor && caso.estado !== 'ESCALADO') || puedeCerrar ? `<div class="selector" role="tablist" style="margin-bottom:14px"><button role="tab" id="t-reg" aria-selected="true">Registrar atención</button><button role="tab" id="t-der" aria-selected="false">${puedeCerrar ? 'Cerrar caso' : 'Derivar a orientación'}</button></div>` : ''}
      <div id="f-reg">
        <div class="fila">
          <label>Tipo de atención <select id="it">${(esOri ? ['DERIVACION', 'ENTREVISTA', 'REUNION_FAMILIA', 'LLAMADA'] : ['ENTREVISTA', 'LLAMADA', 'TUTORIA', 'REUNION_FAMILIA']).map((t) => `<option value="${t}">${ETQ[t]}</option>`).join('')}</select></label>
          <label>Fecha <input type="date" id="if" value="${esc(S.hoy || '')}" max="${esc(S.hoy || '')}"></label>
        </div>
        <label class="ancho">Qué se conversó o hizo <textarea id="id" placeholder="Por ejemplo: se conversó con el estudiante sobre sus faltas; indica problemas de transporte."></textarea></label>
        <label class="ancho">Acuerdos <input id="ia" placeholder="Por ejemplo: la familia se compromete a enviar al estudiante a tiempo"></label>
        <div class="fila"><button id="guardar">Guardar atención</button></div>
      </div>
      ${esTutor ? `<div id="f-der" hidden>
        <p class="sub">Use esta opción si el caso supera lo que se puede atender en tutoría. Orientación recibirá un aviso.</p>
        <label class="ancho">Motivo de la derivación <textarea id="dm" placeholder="Por ejemplo: el estudiante manifiesta problemas familiares que requieren apoyo psicológico."></textarea></label>
        <div class="fila"><button class="c-naranja" id="derivar">Derivar a orientación</button></div>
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
      <div class="fila" style="margin-top:10px"><button class="c-naranja" id="derivar">Derivar a orientación</button></div></div>` : ''}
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
    if (r.ok) E.fiesta();
    vistaCaso(caso.casoId);
  });
  if ($('#guardar')) $('#guardar').addEventListener('click', async () => {
    const b = $('#guardar');
    if (!$('#if').value) return toast('Indique la fecha de la atención.', true);
    if (S.hoy && $('#if').value > S.hoy) return toast('La fecha de la atención no puede ser posterior a hoy.', true);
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
    if (motivo.length < 10) return toast('Escriba el motivo de la derivación (al menos 10 caracteres).', true);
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
  if (!r.ok) {
    if (refresco && $('#vista').dataset.firma === 'error') return;
    $('#vista').dataset.firma = 'error';
    return ($('#vista').innerHTML = `<h2>Avisos</h2><div class="resultado aviso"><b>No se pudieron cargar los avisos en este momento.</b><br>${esc(errorTxt(r))} La pantalla se actualizará sola.</div>`);
  }
  const avisos = comoLista(r);
  const cont = $('#noLeidos'); const sinLeer = avisos.filter((a) => !a.leida).length;
  if (cont) { S.noLeidos = sinLeer; cont.textContent = sinLeer; cont.hidden = !sinLeer; }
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
  const nav = S.nav;
  const [r, cs, ins, av] = await Promise.all([api('GET', '/reportes/indicadores'), api('GET', '/casos'), api('GET', '/orq/instancias'), api('GET', '/notificaciones')]);
  if (nav !== S.nav || S.vista !== 'panel') return; // otra pantalla o refresco tardío
  if (!r.ok || !cs.ok) {
    // Sin datos confiables no se muestran ceros: aviso claro y el panel vuelve solo cuando el servicio responde
    if (refresco && $('#vista').dataset.firma === 'error') return;
    $('#vista').dataset.firma = 'error';
    return ($('#vista').innerHTML = `<h2>Panel de seguimiento</h2><div class="resultado aviso"><b>No se pudieron cargar los datos del panel en este momento.</b><br>${esc(errorTxt(!r.ok ? r : cs))} La pantalla se actualizará sola cuando el servicio responda.</div>`);
  }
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
    ['Estudiantes evaluados', evaluados, ''], ['Con alerta de riesgo', conAlerta, 'MEDIO'], ['Con caso (abierto o cerrado)', casos.length, 'ALTO'],
    ['En atención, seguimiento o cerrados', casos.filter((c) => ['EN_ATENCION', 'EN_SEGUIMIENTO', 'CERRADO'].includes(c.estado)).length, 'EN_ATENCION'],
    ['Derivados a orientación', casos.filter((c) => c.estado === 'ESCALADO').length, 'ESCALADO'],
  ];
  const maxE = Math.max(1, embudo[0][1]);
  const fila = (c) => `<tr class="click" data-c="${esc(c.casoId)}"><td><span class="persona">${E.avatar(c.codigo, 32)}<span><b>${esc(nombre(c.codigo))}</b><small class="bloque">${SECCION(c.seccion)}</small></span></span></td><td>${badge(c.nivel)}</td><td>${esc(tutor(c.responsableId))}</td><td class="${plazoTexto(c).clase}">${esc(plazoTexto(c).texto)}</td></tr>`;
  $('#vista').innerHTML = `<h2>Panel de seguimiento</h2><p class="sub">Situación de los estudiantes en riesgo en toda la institución. Se actualiza solo.</p>
    ${sinTutor.length ? `<button class="resultado aviso enlace-aviso" id="ir-sin-tutor"><b>${sinTutor.length} estudiante${sinTutor.length === 1 ? '' : 's'} sin tutor asignado</b>: no se evalúa su riesgo hasta que la dirección le asigne uno. Asignar ahora</button>` : ''}
    ${esperando ? `<div class="resultado aviso" style="margin-bottom:16px"><b>${esperando} estudiante${esperando === 1 ? '' : 's'} esperando datos del sistema académico.</b> El sistema reintentará automáticamente.</div>` : ''}
    <div class="kpis">
      <button class="kpi" data-f=""><b>${abiertos}</b><span>Casos abiertos</span></button>
      <button class="kpi" data-f="VENCIDO"><b class="${vencidos.length ? 'rojo' : ''}">${vencidos.length}</b><span>Vencidos sin atender</span></button>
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
const ACCIONES = { LOGIN: 'Inicio de sesión', ACCESO_API: 'Acceso a una función', TOKEN_SERVICIO: 'Credencial de servicio', DEMO_FALLA_SIMULADA: 'Prueba de contingencia',
  'EVENTO lote.procesado': 'Datos del periodo procesados', 'EVENTO alerta.generada': 'Alerta de riesgo generada', 'EVENTO caso.asignado': 'Caso abierto y asignado',
  'EVENTO intervencion.registrada': 'Atención registrada', 'EVENTO caso.escalado': 'Caso derivado', 'EVENTO caso.cerrado': 'Caso cerrado',
  'EVENTO recordatorio.plazo': 'Recordatorio de plazo', 'EVENTO estudiante.tutor_asignado': 'Tutor asignado a un estudiante', RENOVAR_SESION: 'Renovación de sesión', CAMBIO_ROL: 'Cambio de rol activo', 'EVENTO asignacion.pendiente': 'Caso pendiente de asignar', 'EVENTO notificacion.fallida': 'Aviso por correo no entregado' };
const RESULTADOS = { OK: 'Correcto', FALLIDO: 'Fallido', BLOQUEADO: 'Bloqueado', REGISTRADO: 'Registrado', NO_AUTENTICADO: 'Sin sesión', DENEGADO_ROL: 'Denegado', DENEGADO_OBJETO: 'Denegado', RECHAZADO: 'Rechazado' };
const actorLlano = (a) => (/^(srv\d+|orq|bus|gateway|svc-)/.test(a) ? 'Sistema' : a);
async function vistaAuditoria() {
  const nav = S.nav;
  const r = await api('GET', '/auditoria?limit=200');
  if (nav !== S.nav) return;
  $('#vista').innerHTML = `<h2>Bitácora de auditoría</h2><p class="sub">Quién hizo qué, sobre qué y cuándo. Los registros no se pueden modificar ni borrar.</p>
    <div class="panel desliza"><table><tr><th>Fecha</th><th>Quién</th><th>Acción</th><th>Sobre</th><th>Resultado</th>${tec('<th>correlationId</th>')}</tr>
    ${comoLista(r).map((a) => `<tr><td>${esc(fecha(a.ts))}</td><td>${esc(S.tecnico ? a.actor : actorLlano(a.actor))}</td><td>${esc(S.tecnico ? a.accion : ACCIONES[a.accion] || a.accion)}</td><td>${esc(S.tecnico ? a.objeto || '' : /^CS-/.test(a.objeto || '') ? `Caso ${a.objeto}` : /^(LT|AL|IN)-/.test(a.objeto || '') ? '' : a.objeto || '')}</td><td>${esc(S.tecnico ? a.resultado || '' : RESULTADOS[a.resultado] || a.resultado || '')}</td>${tec(`<td>${cidLink(a.correlationId)}</td>`)}</tr>`).join('')}</table></div>`;
}

// ---------------- Administración: centro de control ----------------
// Una sola pantalla para la sustentación: diagrama en vivo de los componentes, indicadores técnicos,
// fallas simuladas y últimos intercambios.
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
  ['srv02', 'consultaIndicadoresCaida', 'No llegan las notas y asistencia', 'E-01'],
  ['srv04', 'respuestaPerdida', 'Respuesta lenta al abrir un caso', 'E-06'],
  ['srv04', 'caido', 'Registro de casos no disponible', 'E-03'],
  ['bus', 'caido', 'Mensajería interna caída', 'E-07'],
  ['srv06', 'caido', 'Avisos no disponibles', 'E-04'],
  ['srv06', 'correoCaido', 'Correo no disponible', 'E-04'],
];
// Qué simula cada falla, qué hace el sistema y cómo se recupera (se muestra en la tarjeta de falla activa)
const FALLA_INFO = {
  'srv02.consultaIndicadoresCaida': {
    accion: 'Entre como docente y envíe los datos de una sección.',
    simula: 'El sistema no puede leer las faltas y notas de los estudiantes, como si esa información no estuviera disponible.',
    respuesta: 'Vuelve a intentarlo varias veces. Si sigue sin poder, espera sin perder nada. El docente no ve ningún error.',
    recuperar: 'Quite la marca y pulse “Reintentar ahora”.',
    despues: 'Pulse “Reintentar ahora” para continuar con lo que quedó pendiente.' },
  'srv04.respuestaPerdida': {
    accion: 'Entre como docente y envíe datos que abran un caso nuevo.',
    simula: 'El caso se abre, pero la confirmación tarda demasiado en llegar.',
    respuesta: 'El sistema vuelve a pedirlo y comprueba que el caso ya existe: no se abre dos veces.',
    recuperar: 'Ocurre una sola vez y se quita sola.',
    despues: 'Puede comprobar en la lista de casos que no hay casos repetidos.' },
  'srv04.caido': {
    accion: 'Entre como docente y envíe datos, o entre como tutor.',
    simula: 'No se pueden abrir ni consultar casos.',
    respuesta: 'Lo pendiente queda en espera, sin perderse. Las pantallas muestran un aviso en lugar de fallar.',
    recuperar: 'Quite la marca y pulse “Reintentar ahora”.',
    despues: 'Pulse “Reintentar ahora” para continuar con lo que quedó pendiente.' },
  'bus.caido': {
    accion: 'Entre como tutor y registre una atención, o envíe datos como docente.',
    simula: 'Las partes del sistema no pueden avisarse entre sí.',
    respuesta: 'Cada aviso se guarda y se envía apenas la mensajería vuelve. No se pierde ninguno.',
    recuperar: 'Quite la marca: los avisos guardados salen solos.',
    despues: 'Los avisos guardados ya se están enviando. No hace falta hacer nada.' },
  'srv06.caido': {
    accion: 'Haga algo que genere avisos, como enviar datos o registrar una atención.',
    simula: 'Los avisos para tutores y dirección no se pueden entregar.',
    respuesta: 'El sistema vuelve a intentarlo más tarde. Los que no se entregan quedan guardados para reenviarlos.',
    recuperar: 'Quite la marca y, si hace falta, pulse “Reenviar avisos no entregados”.',
    despues: 'Si quedaron avisos sin entregar, pulse “Reenviar avisos no entregados”.' },
  'srv06.correoCaido': {
    accion: 'Haga algo que genere avisos.',
    simula: 'No se pueden enviar correos.',
    respuesta: 'El aviso igual aparece en el portal y el correo se vuelve a intentar.',
    recuperar: 'Quite la marca: los correos se reintentan solos.',
    despues: 'Los correos pendientes se vuelven a intentar solos.' },
};

// Traduce un registro técnico a un aviso en lenguaje simple (o null si no es parte de una falla o recuperación)
const conA = (x) => String(x).replace(/^el /, 'al ').replace(/^(la|las|los) /, 'a $1 '); // “a el registro” → “al registro”
const NOMBRE_SIMPLE = { orq: 'el sistema', bus: 'la mensajería interna', gateway: 'el portal', portal: 'el portal', srv01: 'el registro de estudiantes',
  srv02: 'las notas y asistencia', srv03: 'la evaluación de riesgo', srv04: 'el registro de casos', srv05: 'el registro de atenciones',
  srv06: 'los avisos', srv07: 'los reportes', srv08: 'el control de acceso' };
function avisoDeLog(l) {
  const n = (id) => NOMBRE_SIMPLE[idDe(id)] || 'otra parte del sistema';
  const m = l.mensaje || '';
  if (m === 'Fallo transitorio, se reintentará') return { tipo: 'error', titulo: `Intento ${l.intento}: no se pudo acceder ${conA(n(l.destino))}`, detalle: 'El sistema lo vuelve a intentar en unos segundos.' };
  if (m === 'Fallo transitorio, reintentos agotados') return { tipo: 'espera', titulo: 'Queda en espera', detalle: `Se retomará apenas se pueda acceder ${conA(n(l.destino))}.` };
  if (m === 'Interruptor de circuito ABIERTO') return { tipo: 'espera', titulo: 'Pausa para no saturar', detalle: 'El sistema espera un momento antes de volver a intentarlo.' };
  if (/^BUS no disponible/.test(m)) return { tipo: 'espera', titulo: 'Aviso guardado para después', detalle: 'Se enviará cuando la mensajería vuelva.' };
  if (m === 'Entrega fallida; se reintentará') return { tipo: 'error', titulo: `No se pudo entregar un mensaje ${conA(n(l.consumidor))}`, detalle: 'Se volverá a intentar.' };
  if (/cola de fallidos/.test(m)) return { tipo: 'error', titulo: 'Aviso sin entregar', detalle: 'Quedó guardado para reenviarlo.' };
  if (m === 'Fallo al enviar correo; se reintentará') return { tipo: 'espera', titulo: 'Correo pendiente', detalle: 'El aviso ya está en el portal; el correo se reintentará.' };
  if (/^Correo no entregado/.test(m)) return { tipo: 'error', titulo: 'Correo no enviado', detalle: 'El aviso sigue disponible en el portal.' };
  if (/^Falla simulada: respuesta demorada/.test(m)) return { tipo: 'espera', titulo: 'La confirmación del caso tarda', detalle: 'El sistema lo comprobará para no abrirlo dos veces.' };
  if (/^Mensajes de la DLQ reenviados/.test(m)) return { tipo: 'ok', titulo: 'Avisos reenviados', detalle: '' };
  return null;
}

// Avisos flotantes animados (esquina inferior derecha)
function aviso(tipo, titulo, detalle) {
  if (S.vista === 'control' && document.querySelector('#alerta-falla .alerta-falla') && tipo !== 'ok') { E.sonar(tipo === 'error' ? 'alerta' : 'aviso'); return; } // la tarjeta ya lo cuenta en “Lo que va ocurriendo”
  let caja = $('#avisos-vivo');
  if (!caja) { caja = document.createElement('div'); caja.id = 'avisos-vivo'; caja.setAttribute('aria-live', 'polite'); document.body.append(caja); }
  const icono = { error: '!', espera: '⏳', ok: '✓', info: 'i' }[tipo] || 'i';
  const el = document.createElement('div');
  el.className = `aviso-vivo ${tipo}`;
  el.innerHTML = `<span class="ic">${icono}</span><div><b>${esc(titulo)}</b>${detalle ? `<small>${esc(detalle)}</small>` : ''}</div>`;
  caja.prepend(el);
  E.sonar({ error: 'alerta', espera: 'aviso', ok: 'ok', info: 'aviso' }[tipo] || 'aviso');
  while (caja.children.length > 4) caja.lastChild.remove();
  setTimeout(() => { el.classList.add('sale'); setTimeout(() => el.remove(), 400); }, tipo === 'error' ? 9000 : 7000);
}

async function vistaControl(_, refresco) {
  if (!refresco || !$('#arq')) {
    $('#vista').innerHTML = `<h2>Centro de control</h2>
      <p class="sub">Así funciona el sistema por dentro, en tiempo real. Las líneas se iluminan cuando dos partes se comunican: en azul cuando una le pide algo a otra, en naranja cuando avisa algo y en rojo cuando hay un problema. Haga una acción con otro perfil (selector <b>Ver como</b> u otra pestaña) y observe.</p>
      <div id="alerta-falla"></div>
      <div class="kpis" id="kpis-tec"></div>
      <div class="control">
        <div>
          <div class="panel lienzo"><svg id="arq" viewBox="0 0 1000 420" role="img" aria-label="Diagrama de componentes"></svg></div>
          <div class="panel"><h3>Últimos intercambios</h3>
            <p class="sub">Lista de los últimos mensajes entre las partes del sistema. El detalle completo está en <b>Trazabilidad</b>.</p>
            <label class="ancho" style="margin:0 0 10px">Seguir una operación (Correlation ID, opcional) <input id="cf" placeholder="c-xxxx-xxxx-xxxx"></label>
            <div id="feed" class="feed"></div></div>
        </div>
        <div>
          <div class="panel"><h3>Pruebas de contingencia</h3><p class="sub">Marque un problema para provocarlo y haga lo que se indica: arriba verá cómo responde el sistema.</p><div id="fallas"></div>
            <div class="fila" style="margin-top:12px"><button class="sec" id="reintentar">Reintentar ahora</button><button class="sec" id="dlq">Reenviar avisos no entregados</button></div></div>
        </div>
      </div>`;
    const f = await api('GET', '/demo/fallas');
    $('#fallas').innerHTML = FALLAS.map(([s, k, t, e]) => `<label class="falla"><input type="checkbox" data-s="${s}" data-k="${k}" ${f.data && f.data[s] && f.data[s][k] ? 'checked' : ''}><span>${t}</span><small>${e}</small></label>`).join('');
    $$('#fallas input').forEach((c) => c.addEventListener('change', async () => {
      const r = await api('PUT', `/demo/fallas/${c.dataset.s}`, { body: { [c.dataset.k]: c.checked } });
      if (!r.ok) { toast(errorTxt(r), true); c.checked = !c.checked; return; }
      const info = FALLA_INFO[`${c.dataset.s}.${c.dataset.k}`] || {};
      const nombre = c.nextElementSibling.textContent;
      if (c.checked) aviso('error', `Incidente en curso: ${nombre}`, info.accion || '');
      else { S.recuperacion = { nombre, info, t: Date.now() }; aviso('ok', `Incidente resuelto: ${nombre}`, info.despues || ''); }
      vistaControl(null, true);
    }));
    $('#reintentar').addEventListener('click', async () => { const r = await api('POST', '/orq/reintentar'); if (!r.ok) return toast(errorTxt(r), true); aviso('ok', r.data.instancias ? `Se retomaron ${r.data.instancias} evaluaciones pendientes` : 'No había nada pendiente', r.data.instancias ? 'Siguen donde se quedaron. No se perdió ningún dato.' : 'Si acaba de enviar datos, espere unos 20 segundos y vuelva a pulsar.'); });
    $('#dlq').addEventListener('click', async () => { const r = await api('POST', '/bus/dlq/reintentar'); if (!r.ok) return toast(errorTxt(r), true); if (!r.data.reencolados) aviso('ok', 'No había avisos por reenviar', ''); else toast(`Se reenvió ${r.data.reencolados === 1 ? '1 aviso' : `${r.data.reencolados} avisos`}.`); });
    S.avisosVistos = null; // al abrir la pantalla no se repiten avisos viejos
    $('#cf').addEventListener('change', () => vistaControl(null, true));
  }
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
    [`${activos}/${comoLista(reg).length || 11}`, 'Partes del sistema funcionando', activos < comoLista(reg).length ? 'rojo' : 'verde', 'Componentes disponibles'],
    [total, 'Operaciones atendidas', '', 'Solicitudes atendidas'], [`${total ? Math.round((e5 / total) * 1000) / 10 : 0} %`, 'Operaciones con error', e5 / Math.max(total, 1) > 0.02 ? 'rojo' : '', 'Errores del servidor (5xx)'],
    [colas.ok ? pend : '—', 'Avisos esperando envío', pend ? 'naranja' : '', 'Mensajes en cola del BUS'], [colas.ok ? dlq : '—', 'Avisos no entregados', dlq ? 'rojo' : '', 'Mensajes fallidos (DLQ)'],
    [abiertos, 'Pausas de protección', abiertos ? 'rojo' : '', 'Circuitos abiertos (circuit breaker)'],
  ].map(([v, t, k, tecnico]) => `<div class="kpi"${tecnico ? ` title="${esc(tecnico)}"` : ''}><b class="${k}">${esc(v)}</b><span>${t}</span></div>`).join('');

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
    + Object.entries(NODOS).map(([id, n]) => `<g class="nodo ${caidos.has(id) ? 'caido' : ''} ${activas.some(([sv]) => sv === id) ? 'con-falla' : ''} ${['orq', 'bus', 'gateway', 'portal'].includes(id) ? 'infra' : ''}">${activas.some(([sv]) => sv === id) ? `<rect class="halo" x="${n.x - 64}" y="${n.y - 28}" width="128" height="56" rx="10"/><text class="etq-falla" x="${n.x}" y="${n.y + (n.y > 300 ? 42 : -34)}">CON FALLA</text>` : ''}<rect x="${n.x - 56}" y="${n.y - 20}" width="112" height="40" rx="6"/><text x="${n.x}" y="${n.y + (n.t.includes(' ') ? -2 : 5)}">${esc(n.t.split(' ')[0])}${n.t.includes(' ') ? `<tspan x="${n.x}" dy="14" class="sub-nodo">${esc(n.t.split(' ').slice(1).join(' '))}</tspan>` : ''}</text></g>`).join('');
  $('#feed').innerHTML = feed.slice(-12).reverse().map((f) => `<div class="intercambio ${f.tipo} ${f.falla ? 'falla' : ''}"><b>${esc(NODOS[f.a].t.split(' ')[0])} → ${esc(NODOS[f.b].t.split(' ')[0])}</b> ${esc(f.txt)}<small>${esc(hora(f.ts))}</small></div>`).join('')
    || '<p class="sub">Sin actividad en el último minuto. Cargue datos como docente o registre una atención como tutor.</p>';

  // Avisos en vivo: cada reintento, circuito, outbox, DLQ o recuperación aparece una sola vez
  const eventos = comoLista(lg).map((l) => ({ l, a: avisoDeLog(l) })).filter((x) => x.a).sort((x, y) => x.l.ts.localeCompare(y.l.ts));
  const clave = (x) => `${x.l.ts}|${x.l.servicio}|${x.l.mensaje}|${x.l.destino || x.l.consumidor || ''}|${x.l.intento || ''}`;
  if (!S.avisosVistos) S.avisosVistos = new Set(eventos.map(clave));
  else for (const x of eventos) if (!S.avisosVistos.has(clave(x))) { S.avisosVistos.add(clave(x)); aviso(x.a.tipo, x.a.titulo, x.a.detalle); }

  // Tarjeta grande del incidente en curso (o de la recuperación reciente), en lenguaje simple
  const recientes = eventos.filter((x) => x.a.tipo !== 'ok').filter((x) => Date.parse(x.l.ts) >= (activas.length ? Math.min(...Object.values(S.fallaDesde)) : (S.recuperacion ? S.recuperacion.t - 5000 : Date.now() - 45000)) && Date.now() - Date.parse(x.l.ts) < 60000).slice(-4).reverse();
  const intentos = eventos.filter((x) => /^Fallo transitorio, se reintentará/.test(x.l.mensaje)).length;
  const resumen = [intentos ? `${intentos} intento${intentos === 1 ? '' : 's'} sin respuesta` : '', colas.ok && pend ? `${pend} aviso${pend === 1 ? '' : 's'} esperando` : '', colas.ok && dlq ? `${dlq} aviso${dlq === 1 ? '' : 's'} sin entregar` : ''].filter(Boolean);
  const fichas = resumen.length ? `<div class="fichas">${resumen.map((t) => `<span>${esc(t)}</span>`).join('')}</div>` : '';
  const vivo = recientes.length ? `<ol class="vivo-lista">${recientes.map((x) => `<li class="${x.a.tipo}"><b>${esc(x.a.titulo)}</b> <span>${esc(x.a.detalle || '')}</span></li>`).join('')}</ol>` : '<p class="sub">Todavía nada: haga lo que se indica arriba.</p>';
  let html = '';
  if (activas.length) {
    html = activas.map(([sv, k, t]) => { const i = FALLA_INFO[`${sv}.${k}`] || {}; return `<section class="alerta-falla">
      <header><span class="pulso"></span><b>Incidente en curso: ${esc(t)}</b><span class="en-vivo">EN VIVO</span></header>
      <div class="pasos3"><div><h4>Qué está pasando</h4><p>${esc(i.simula || '')}</p></div>
        <div><h4>Qué hace el sistema</h4><p>${esc(i.respuesta || '')}</p></div>
        <div><h4>Cómo se soluciona</h4><p>${esc(i.recuperar || '')}</p></div></div>
      <p class="haga"><b>Para verlo:</b> ${esc(i.accion || '')}</p>
      <h4>Lo que va ocurriendo</h4>${vivo}${fichas}</section>`; }).join('');
  } else if (S.recuperacion && Date.now() - S.recuperacion.t < 60000) {
    html = `<section class="alerta-falla recuperada"><header><span class="pulso"></span><b>Incidente resuelto: ${esc(S.recuperacion.nombre)}</b><span class="en-vivo">LISTO</span></header>
      <p>${esc(S.recuperacion.info.despues || '')}</p>${fichas}</section>`;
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
// La operación se elige de una lista legible (estudiante, caso o carga) y se filtra escribiendo;
// no hace falta escribir el Correlation ID, aunque sigue visible y se puede pegar si se tiene.
const ETAPAS = { // en el orden del proceso
  'EVENTO estudiante.tutor_asignado': ['Tutor asignado', 'ASIGNADO'], 'EVENTO lote.procesado': ['Datos procesados', 'INFO'],
  'EVENTO alerta.generada': ['Alerta', 'MEDIO'], 'EVENTO asignacion.pendiente': ['Pendiente de asignar', 'PENDIENTE_ASIGNACION'],
  'EVENTO caso.asignado': ['Caso abierto', 'ASIGNADO'], 'EVENTO recordatorio.plazo': ['Recordatorio', 'PLAZO_VENCIDO'],
  'EVENTO intervencion.registrada': ['Atención', 'EN_ATENCION'], 'EVENTO caso.escalado': ['Derivado', 'ESCALADO'], 'EVENTO caso.cerrado': ['Cerrado', 'CERRADO'],
};
const etapa = (accion) => ETAPAS[accion] || [(ACCIONES[accion] || accion).replace(/^EVENTO /, ''), 'INFO'];
const chipEtapa = (accion) => { const [t, k] = etapa(accion); return `<span class="badge b-${k}">${esc(t)}</span>`; };

function operacionesDeAuditoria(registros) {
  const ops = new Map();
  for (const x of [...registros].sort((a, b) => a.ts.localeCompare(b.ts))) {
    if (!x.correlationId || !/^EVENTO /.test(x.accion)) continue;
    const [lote, sufijo] = x.correlationId.split('.');
    const op = ops.get(x.correlationId) || { cid: x.correlationId, lote, codigo: sufijo || '', casos: new Set(), pasos: [], ts: x.ts };
    if (!op.codigo && /^E\d{4}-\d+/.test(x.objeto || '')) op.codigo = x.objeto;
    if (/^CS-/.test(x.objeto || '')) op.casos.add(x.objeto);
    if (op.pasos[op.pasos.length - 1] !== x.accion) op.pasos.push(x.accion);
    op.ts = x.ts;
    ops.set(x.correlationId, op);
  }
  const lista = [...ops.values()];
  // Eventos casi simultáneos pueden llegar en otro orden: se muestran en el orden lógico del proceso
  const ORDEN = Object.keys(ETAPAS);
  const pos = (a) => (ORDEN.includes(a) ? ORDEN.indexOf(a) : ORDEN.length);
  for (const op of lista) op.pasos = [...new Set(op.pasos)].sort((a, b) => pos(a) - pos(b));
  for (const op of lista) if (!op.codigo) op.estudiantes = new Set(lista.filter((o) => o.lote === op.lote && o.cid !== op.cid && o.codigo).map((o) => o.codigo)).size;
  return lista.sort((a, b) => b.ts.localeCompare(a.ts));
}
const quienOp = (op) => (op.codigo
  ? `Estudiante <b>${esc(op.codigo)}</b>${op.casos.size ? `, caso ${[...op.casos].map(esc).join(', ')}` : ''}`
  : op.pasos.includes('EVENTO lote.procesado') ? `Carga de notas y asistencia${op.estudiantes ? ` (${op.estudiantes} ${op.estudiantes === 1 ? 'estudiante' : 'estudiantes'} con alerta)` : ''}` : 'Operación del sistema');

async function vistaTraza(cid) {
  if (cid) return recorridoTraza(cid);
  $('#vista').innerHTML = `<h2>Trazabilidad</h2>
    <p class="sub">Elija una operación para ver su recorrido completo por todas las partes del sistema. Puede filtrar la lista escribiendo el código del estudiante, el número de caso o lo que pasó; no hace falta escribir ningún identificador.</p>
    <div class="panel"><label class="ancho" style="margin:0">Filtrar <input id="qc" type="search" placeholder="Ej.: 0461, CS-1206, derivado, carga" autocomplete="off"></label></div>
    <div id="res"><div class="vacio cargando">Cargando operaciones…</div></div>`;
  const a = await api('GET', '/auditoria?limit=1000');
  if (S.vista !== 'traza' || S.arg) return;
  if (!a.ok) { $('#res').innerHTML = `<div class="vacio error">No se pudieron cargar las operaciones: ${esc(errorTxt(a))}</div>`; return; }
  const ops = operacionesDeAuditoria(comoLista(a));
  const texto = (op) => [op.codigo, ...op.casos, op.cid, ...op.pasos.map((p) => etapa(p)[0]), op.codigo ? 'estudiante' : 'carga'].join(' ').toLowerCase();
  const coincide = (q) => (q ? ops.filter((op) => texto(op).includes(q.toLowerCase())) : ops);
  const pintar = () => {
    const q = $('#qc').value.trim();
    const vis = coincide(q);
    $('#res').innerHTML = !ops.length ? '<div class="vacio">Todavía no hay operaciones. Cargue los datos del periodo como docente y su recorrido aparecerá aquí.</div>'
      : `<div class="panel desliza"><table><tr><th>Cuándo</th><th>Operación</th><th>Qué pasó, en orden</th><th></th></tr>
      ${vis.slice(0, 60).map((op) => `<tr class="click" data-cid="${esc(op.cid)}"><td style="white-space:nowrap">${esc(fecha(op.ts))}</td><td>${quienOp(op)}</td><td>${op.pasos.map(chipEtapa).join(' → ')}</td><td style="text-align:right"><button class="sec" style="white-space:nowrap">Ver recorrido</button></td></tr>`).join('')
        || `<tr><td colspan="4">Ninguna operación coincide con “${esc(q)}”.</td></tr>`}</table>
      ${vis.length > 60 ? `<p class="ref">Se muestran las 60 más recientes de ${vis.length}. Escriba algo en el filtro para ver otras.</p>` : ''}</div>`;
    $$('#res tr[data-cid]').forEach((tr) => tr.addEventListener('click', () => ir('traza', tr.dataset.cid)));
  };
  $('#qc').addEventListener('input', pintar);
  $('#qc').addEventListener('keydown', (e) => {
    if (e.key !== 'Enter') return;
    const q = $('#qc').value.trim();
    const vis = coincide(q);
    if (vis.length === 1) ir('traza', vis[0].cid);
    else if (/^c-[0-9a-f]{4}-/i.test(q)) ir('traza', q); // también se puede pegar un Correlation ID completo
  });
  pintar();
}

async function recorridoTraza(cid) {
  $('#vista').innerHTML = `<div class="fila entre"><h2 style="margin:0">Recorrido de una operación</h2><button class="sec" id="volver">← Volver a la lista</button></div>
    <div id="resumen"></div>
    <div class="panel fila entre"><p class="ref" style="margin:0">Identificador de la operación (Correlation ID): <code>${esc(cid)}</code>. Aquí se unen los registros de todas las partes del sistema y de la bitácora.</p>
      <label class="switch"><input type="checkbox" id="soloNeg" checked> ocultar accesos repetitivos</label></div>
    <div id="res"></div>`;
  $('#volver').addEventListener('click', () => ir('traza'));
  const buscar = async () => {
    const [l, a] = await Promise.all([api('GET', `/obs/logs?correlationId=${encodeURIComponent(cid)}&limit=1000`), api('GET', `/auditoria?correlationId=${encodeURIComponent(cid)}&limit=500`)]);
    if (S.vista !== 'traza' || S.arg !== cid) return;
    const op = operacionesDeAuditoria(comoLista(a)).find((o) => o.cid === cid);
    $('#resumen').innerHTML = op ? `<div class="panel"><h3 style="margin-top:0">${quienOp(op)}</h3><p style="margin:0">${op.pasos.map(chipEtapa).join(' → ')}</p></div>` : '';
    let items = [...comoLista(l).map((x) => ({ ...x, tipo: x.nivel })), ...comoLista(a).map((x) => ({ ts: x.ts, servicio: 'srv08-bitacora', tipo: 'AUD', mensaje: `${x.accion}, ${x.actor}, ${x.objeto || ''}, ${x.resultado || ''}`, correlationId: x.correlationId }))];
    if ($('#soloNeg').checked) items = items.filter((x) => !(x.mensaje === 'Solicitud atendida' && x.servicio !== 'gateway'));
    items.sort((x, y) => x.ts.localeCompare(y.ts));
    const t0 = items.length ? Date.parse(items[0].ts) : 0;
    const servicios = [...new Set(items.map((x) => x.servicio))];
    const extra = (x) => ['operacion', 'contrato', 'destino', 'resultado', 'intento', 'motivo', 'duracionMs', 'evento', 'estado', 'casoId', 'idempotencyKey', 'usuario']
      .filter((k) => x[k] !== undefined && x[k] !== '-').map((k) => `${k}=${esc(x[k])}`).join(', ');
    $('#res').innerHTML = !items.length ? '<div class="vacio">No hay registros para esta operación. Puede que ya no estén en memoria (se borran al reiniciar los datos).</div>'
      : `<div class="panel"><h3>${items.length} registros de ${servicios.length} componentes</h3><p class="sub">${servicios.map(esc).join(', ')}</p>
      ${items.map((x) => `<div class="linea ${x.tipo}"><span class="t-rel">+${Date.parse(x.ts) - t0} ms</span> <b>${esc(x.servicio)}</b> ${badge(x.tipo === 'AUD' ? 'AUDITORÍA' : ['INFO', 'WARN', 'ERROR'].includes(x.tipo) ? x.tipo : 'INFO')} ${esc(x.mensaje)}<br><small>${esc(hora(x.ts))}${x.correlationId !== cid ? `, <code>${esc(x.correlationId)}</code>` : ''}${extra(x) ? `, ${extra(x)}` : ''}</small></div>`).join('')}</div>`;
  };
  $('#soloNeg').addEventListener('change', buscar);
  return buscar();
}


// ---------------- Administración: cuentas del personal (decisión 59) ----------------
const ESTADO_CUENTA = { ACTIVA: ['Activa', 'ok'], PENDIENTE_ACTIVACION: ['Por activar', 'pend'], DESACTIVADA: ['Desactivada', 'off'] };
const chipCuenta = (e) => `<span class="cuenta-estado ce-${ESTADO_CUENTA[e] ? ESTADO_CUENTA[e][1] : 'off'}">${esc(ESTADO_CUENTA[e] ? ESTADO_CUENTA[e][0] : e)}</span>`;
const rolCuenta = (u) => (u.rol === 'TUTOR' ? `Tutor de ${SECCION(u.seccion)}` : ROL[u.rol] || u.rol);

async function vistaCuentas(_, refresco) {
  const nav = S.nav;
  const [us, so, co, tt] = await Promise.all([api('GET', '/usuarios'), api('GET', '/usuarios/solicitudes'), api('GET', '/notificaciones/correos?tipo=cuenta'), api('GET', '/tutores')]);
  if (nav !== S.nav) return;
  if (!us.ok) return ($('#vista').innerHTML = `<h2>Cuentas del personal</h2><div class="resultado aviso"><b>No se pudo cargar la lista de cuentas.</b><br>${esc(errorTxt(us))}</div>`);
  const cuentas = us.data, solicitudes = comoLista(so), correos = comoLista(co);
  const secciones = [...new Set([...comoLista(tt).map((t) => t.seccion), '3B', '3C'])].sort();
  const pend = solicitudes.filter((s) => s.estado === 'PENDIENTE');
  const n = (e) => cuentas.filter((u) => u.estadoCuenta === e).length;
  const firma = JSON.stringify([cuentas, solicitudes, correos.map((c) => c.id + c.estado)]);
  if (refresco && firma === S.firmaCuentas) return;
  // No se repinta mientras el administrador escribe o tiene abierto un formulario de esta pantalla
  if (refresco && ((document.activeElement && document.activeElement.closest('#vista form')) || $('#vista form.en-edicion:not([hidden])') || ($('#cn') && $('#cn').value))) return;
  S.firmaCuentas = firma;
  $('#vista').innerHTML = `<h2>Cuentas del personal</h2>
    <p class="sub">Cree cuentas para docentes y tutores nuevos, revise las solicitudes que llegan desde la pantalla de ingreso, y desactive o reincorpore a quienes salen o vuelven al colegio. Las contraseñas nunca se ven: cada persona elige la suya con un código que le llega por correo.</p>
    <div class="kpis kpis-cuentas">
      <div class="kpi k-ok"><b>${n('ACTIVA')}</b><span>Cuentas activas</span></div>
      <div class="kpi k-pend"><b>${n('PENDIENTE_ACTIVACION')}</b><span>Por activar</span></div>
      <div class="kpi k-off"><b>${n('DESACTIVADA')}</b><span>Desactivadas</span></div>
      <div class="kpi k-sol"><b>${pend.length}</b><span>Solicitudes por revisar</span></div>
    </div>
    <div class="dos cuentas-arriba">
      <div class="panel"><h3>Solicitudes de cuenta</h3>
        ${pend.length ? pend.map((s) => `<div class="solicitud" data-sol="${s.id}">
          <div class="sol-cab"><span class="ic-perfil" aria-hidden="true">${ICONO_PERFIL[s.rol] || '🎓'}</span><div><b>${esc(s.nombre)}</b><small class="bloque ref">${esc(TIPOS_CUENTA[s.rol] || s.rol)}${s.seccion ? ` · ${SECCION(s.seccion)}` : ''} · ${esc(s.correo)} · ${esc(fecha(s.creadoEn))}</small></div></div>
          ${s.mensaje ? `<p class="sol-msg">“${esc(s.mensaje)}”</p>` : ''}
          <div class="fila"><button class="chico" data-aprobar="${s.id}">Aprobar y crear cuenta</button><button class="chico sec" data-rechazar="${s.id}">Rechazar</button></div>
          <form class="fila rechazo en-edicion" data-motivo="${s.id}" hidden><label>Motivo del rechazo <input maxlength="200" placeholder="Por ejemplo: no figura en la plana docente"></label><button class="chico peligro" type="submit">Rechazar solicitud</button></form>
        </div>`).join('') : '<p class="ref">No hay solicitudes pendientes. Las personas pueden pedir una cuenta con <b>Solicitar una cuenta</b> en la pantalla de ingreso.</p>'}
        ${solicitudes.length > pend.length ? `<details class="faq"><summary>Solicitudes ya resueltas (${solicitudes.length - pend.length})</summary>${solicitudes.filter((s) => s.estado !== 'PENDIENTE').map((s) => `<p class="ref">SOL-${s.id} · ${esc(s.nombre)} · <b>${s.estado === 'APROBADA' ? `aprobada (${esc(s.username)})` : `rechazada: ${esc(s.motivo || '')}`}</b></p>`).join('')}</details>` : ''}
      </div>
      <div class="panel"><h3>Crear una cuenta</h3>
        <form id="f-cuenta" class="ing-form" novalidate>
          <label>Nombre completo <input id="cn" maxlength="80" placeholder="Nombres y apellidos"></label>
          <label>Correo (opcional) <input id="cc" type="email" maxlength="160" placeholder="Si lo deja vacío: usuario@seguimiento.local"></label>
          <div class="dos">
            <label>Tipo de cuenta <select id="cr">${Object.entries(TIPOS_CUENTA).map(([k, v]) => `<option value="${k}"${k === 'TUTOR' ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
            <label id="cs-l">Sección <select id="cs">${secciones.map((s) => `<option value="${s}">${SECCION(s)}</option>`).join('')}</select></label>
          </div>
          <p class="nota">El usuario se genera solo (por ejemplo <code>tutor021</code>). La persona recibe un correo con un código para activar su cuenta y elegir su contraseña.</p>
          <p id="c-error" class="ing-error" role="alert" hidden></p>
          <button type="submit">Crear cuenta</button>
        </form>
        <div id="c-res">${S.ultimaCuenta || ''}</div>
      </div>
    </div>
    <div class="panel"><h3>Cuentas del personal</h3>
      <div class="desliza"><table class="tabla-cuentas"><thead><tr><th>Persona</th><th>Usuario</th><th>Función</th><th>Estado</th><th>Acciones</th></tr></thead><tbody>
      ${cuentas.map((u) => `<tr class="${u.activo ? '' : 'inactiva'}">
        <td><span class="persona"><span class="ic-perfil" aria-hidden="true">${ICONO_PERFIL[u.rol] || '🎓'}</span><span><b>${esc(u.nombre)}</b><small class="bloque ref">${esc(u.correo || '')}</small></span></span></td>
        <td><code>${esc(u.username)}</code>${u.demo ? ' <span class="etq-demo" title="Perfil de demostración">prueba</span>' : ''}</td>
        <td>${esc(rolCuenta(u))}${u.roles.length > 1 ? '<small class="bloque ref">también docente</small>' : ''}</td>
        <td>${chipCuenta(u.estadoCuenta)}${u.motivoEstado && !u.activo ? `<small class="bloque ref">${esc(u.motivoEstado)}</small>` : ''}</td>
        <td class="acciones">${u.username === S.user.sub ? '<span class="ref">Su cuenta</span>' : u.activo
    ? `<button class="chico sec" data-codigo="${esc(u.username)}">${u.estadoCuenta === 'PENDIENTE_ACTIVACION' ? 'Reenviar código' : 'Enviar código'}</button><button class="chico sec" data-desactivar="${esc(u.username)}">Desactivar</button>
          <form class="fila rechazo en-edicion" data-desact="${esc(u.username)}" hidden><label>Motivo <input maxlength="200" placeholder="Por ejemplo: dejó el colegio"></label><button class="chico peligro" type="submit">Desactivar cuenta</button></form>`
    : `<button class="chico" data-reincorporar="${esc(u.username)}">Reincorporar</button>`}</td></tr>`).join('')}
      </tbody></table></div>
      <p class="nota">Al desactivar a un tutor, sus estudiantes siguen asignados a él hasta que el equipo directivo los pase a otro tutor (<b>Estudiantes → Cambiar</b>). Reincorporar devuelve el acceso con el mismo usuario e historial.</p>
    </div>
    <div class="panel"><h3>Correos de cuenta enviados</h3>
      <p class="sub">Servidor de correo <b>de prueba</b>: en la demostración los códigos de activación y de recuperación se pueden leer aquí. En producción llegarían solo al correo de la persona.</p>
      ${correos.length ? `<div class="correos">${correos.slice(0, 8).map((c) => `<div class="correo"><div><b>${esc(c.asunto.replace('[Cuenta] ', ''))}</b> <span class="ref">para ${esc(c.destinatario)} · ${esc(fecha(c.creadoEn))} · ${c.estado === 'ENVIADO' ? 'enviado' : c.estado === 'FALLIDO' ? 'no entregado' : 'en cola'}</span></div><p>${esc(c.cuerpo).replace(/(\d{6})/, '<code class="codigo">$1</code>')}</p></div>`).join('')}</div>` : '<p class="ref">Todavía no se enviaron correos de cuenta.</p>'}
    </div>`;
  const cr = $('#cr');
  cr.addEventListener('change', () => { $('#cs-l').hidden = cr.value !== 'TUTOR'; });
  const resultadoCuenta = (d, origen) => {
    S.ultimaCuenta = `<div class="resultado ok cuenta-creada"><b>✅ Cuenta ${esc(d.usuario.username)} creada${origen ? ` (${esc(origen)})` : ''}.</b>
      ${esc(d.usuario.nombre)} · ${esc(rolCuenta(d.usuario))}. Se envió un correo a <b>${esc(d.usuario.correo)}</b> con el código <code class="codigo">${esc(d.codigo)}</code> (vence el ${esc(fecha(d.venceEn))}).
      <br>La persona entra a <b>Activar mi cuenta nueva</b>, escribe su usuario, este código y elige su contraseña.${d.usuario.rol === 'TUTOR' ? ' Después, el equipo directivo le asigna sus estudiantes en <b>Estudiantes</b>.' : ''}</div>`;
    E.sonar('ok');
    vistaCuentas();
  };
  $('#f-cuenta').addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const r = await api('POST', '/usuarios', { body: { nombre: $('#cn').value, correo: $('#cc').value, rol: cr.value, seccion: $('#cs').value } });
    if (!r.ok) { const e = $('#c-error'); e.textContent = (r.data && r.data.detail) || errorTxt(r); e.hidden = false; E.sonar('error'); return; }
    resultadoCuenta(r.data);
  });
  $$('[data-aprobar]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await api('PATCH', `/usuarios/solicitudes/${b.dataset.aprobar}`, { body: { decision: 'APROBAR' } });
    if (!r.ok) { b.disabled = false; return toast(errorTxt(r), true); }
    resultadoCuenta(r.data, `solicitud SOL-${b.dataset.aprobar}`);
  }));
  $$('[data-rechazar]').forEach((b) => b.addEventListener('click', () => { const f = $(`form[data-motivo="${b.dataset.rechazar}"]`); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }));
  $$('form[data-motivo]').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const r = await api('PATCH', `/usuarios/solicitudes/${f.dataset.motivo}`, { body: { decision: 'RECHAZAR', motivo: f.querySelector('input').value } });
    if (!r.ok) return toast(errorTxt(r), true);
    toast('Solicitud rechazada.');
    vistaCuentas();
  }));
  $$('[data-desactivar]').forEach((b) => b.addEventListener('click', () => { const f = $(`form[data-desact="${b.dataset.desactivar}"]`); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('input').focus(); }));
  $$('form[data-desact]').forEach((f) => f.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const r = await api('PATCH', `/usuarios/${f.dataset.desact}/estado`, { body: { activo: false, motivo: f.querySelector('input').value } });
    if (!r.ok) return toast(errorTxt(r), true);
    toast(`Cuenta ${f.dataset.desact} desactivada. Ya no puede ingresar.`);
    vistaCuentas();
  }));
  $$('[data-reincorporar]').forEach((b) => b.addEventListener('click', async () => {
    const r = await api('PATCH', `/usuarios/${b.dataset.reincorporar}/estado`, { body: { activo: true } });
    if (!r.ok) return toast(errorTxt(r), true);
    toast(`Cuenta ${b.dataset.reincorporar} reincorporada. Puede volver a ingresar con su contraseña.`);
    vistaCuentas();
  }));
  $$('[data-codigo]').forEach((b) => b.addEventListener('click', async () => {
    b.disabled = true;
    const r = await api('POST', `/usuarios/${b.dataset.codigo}/codigo`);
    b.disabled = false;
    if (!r.ok) return toast(errorTxt(r), true);
    toast(`Código enviado a ${r.data.correo}. Aparece abajo, en Correos de cuenta enviados.`);
    setTimeout(() => S.vista === 'cuentas' && vistaCuentas(), 900);
  }));
}

// ---------------- Administración: mesa de ayuda (tablero tipo Jira, integración SIMULADA) ----------------
const PRIORIDAD = { ALTA: 'Alta', MEDIA: 'Media', BAJA: 'Baja' };
async function vistaMesa(_, refresco) {
  const nav = S.nav;
  const r = await api('GET', '/soporte/tickets');
  if (nav !== S.nav) return;
  if (!r.ok) return ($('#vista').innerHTML = `<h2>Mesa de ayuda</h2><div class="resultado aviso"><b>No se pudo cargar la mesa de ayuda.</b><br>${esc(errorTxt(r))}</div>`);
  const firma = JSON.stringify(r.data);
  if (refresco && (firma === S.firmaMesa || (document.activeElement && document.activeElement.closest('#vista form')) || $('#vista form[data-res]:not([hidden])'))) return;
  S.firmaMesa = firma;
  const col = (estado, titulo) => {
    const lista = r.data.filter((t) => t.estado === estado);
    return `<div class="jira-col" data-estado="${estado}"><h3>${titulo} <span class="contador-col">${lista.length}</span></h3>
      ${lista.map((t) => `<article class="jira-card p-${esc(t.prioridad)}">
        <div class="jira-cab"><code>${esc(t.clave)}</code><span class="prio">${esc(PRIORIDAD[t.prioridad] || t.prioridad)}</span></div>
        <b>${esc(t.asunto)}</b>
        <p>${esc(t.descripcion)}</p>
        <small class="ref">${esc(t.categoriaTexto || '')} · ${esc(t.solicitante || '')}${t.contacto ? ` · ${esc(t.contacto)}` : ''} · ${esc(fecha(t.creadoEn))}</small>
        ${t.comentario ? `<p class="respuesta">💬 ${esc(t.comentario)}</p>` : ''}
        <div class="fila">${estado === 'POR_HACER' ? `<button class="chico" data-mover="${esc(t.clave)}" data-a="EN_CURSO">Empezar</button>` : ''}
          ${estado !== 'RESUELTO' ? `<button class="chico sec" data-resolver="${esc(t.clave)}">Resolver</button>` : `<button class="chico sec" data-mover="${esc(t.clave)}" data-a="EN_CURSO">Reabrir</button>`}</div>
        <form class="rechazo" data-res="${esc(t.clave)}" hidden><label>Respuesta para quien lo pidió <textarea maxlength="300" placeholder="Qué se hizo para resolverlo"></textarea></label><button class="chico" type="submit">Resolver ticket</button></form>
      </article>`).join('') || '<p class="ref vacio-col">Sin tickets</p>'}</div>`;
  };
  $('#vista').innerHTML = `<h2>Mesa de ayuda</h2>
    <p class="sub">Tickets de <b>Soporte y ayuda</b> enviados desde el portal o la pantalla de ingreso. El tablero imita el flujo de Jira Service Management (proyecto <b>SOP</b>: Por hacer → En curso → Resuelto).</p>
    <div class="jira-barra"><span class="jira-logo" aria-hidden="true">◆</span><b>Jira Service Management</b><span class="etq-demo">integración simulada</span><span class="ref">Proyecto SOP · ${r.data.length} ticket${r.data.length === 1 ? '' : 's'}</span></div>
    <div class="jira-tablero">${col('POR_HACER', 'Por hacer')}${col('EN_CURSO', 'En curso')}${col('RESUELTO', 'Resuelto')}</div>`;
  const mover = async (clave, estado, comentario) => {
    const x = await api('PATCH', `/soporte/tickets/${clave}`, { body: { estado, comentario } });
    if (!x.ok) return toast((x.data && x.data.detail) || errorTxt(x), true);
    toast(`${clave}: ${ESTADO_TICKET[estado].toLowerCase()}.`);
    vistaMesa();
  };
  $$('[data-mover]').forEach((b) => b.addEventListener('click', () => mover(b.dataset.mover, b.dataset.a)));
  $$('[data-resolver]').forEach((b) => b.addEventListener('click', () => { const f = $(`form[data-res="${b.dataset.resolver}"]`); f.hidden = !f.hidden; if (!f.hidden) f.querySelector('textarea').focus(); }));
  $$('form[data-res]').forEach((f) => f.addEventListener('submit', (ev) => { ev.preventDefault(); mover(f.dataset.res, 'RESUELTO', f.querySelector('textarea').value); }));
}

const VISTAS = {
  lote: vistaLote, inicio: vistaInicio, casos: vistaCasos, caso: vistaCaso, bandeja: vistaBandeja, panel: vistaPanel, estudiantes: vistaEstudiantes,
  auditoria: vistaAuditoria, control: vistaControl, traza: vistaTraza, cuentas: vistaCuentas, mesa: vistaMesa, ayuda: vistaAyuda,
};

// ---------------- Cabecera: modo demostración ----------------
document.addEventListener('click', (e) => {
  const c = e.target.closest('a.cid[data-cid]');
  if (c) { e.preventDefault(); ir('traza', c.dataset.cid); }
});
$('#salir').addEventListener('click', cerrarSesion);
$('#ayuda').addEventListener('click', () => S.user && ir('ayuda'));
$('#marca-escudo').innerHTML = escudo(36);
// Atrás / Adelante del navegador: se navega entre pantallas del portal sin salir ni perder la sesión
window.addEventListener('popstate', (e) => {
  if (!S.user) return;
  if (e.state && e.state.vista && MENU[S.user.rol].some(([, v]) => v === e.state.vista) || (e.state && ['caso', 'ayuda'].includes(e.state.vista))) ir(e.state.vista, e.state.arg, true);
  else { try { history.pushState({ vista: S.vista, arg: S.arg }, ''); } catch { /* nada */ } }
});
// Reiniciar los datos de demostración (botón “↺ Reiniciar” de la cabecera)
$('#reiniciar').addEventListener('click', () => { $('#confirmar-reinicio').hidden = !$('#confirmar-reinicio').hidden; });
$('#no-reiniciar').addEventListener('click', () => { $('#confirmar-reinicio').hidden = true; });
$('#si-reiniciar').addEventListener('click', async () => {
  $('#confirmar-reinicio').hidden = true;
  $('#cubierta').hidden = false;
  clearInterval(S.timer);
  const r = await api('POST', '/demo/reiniciar');
  if (r.ok) {
    const e = S.user.rol !== 'ADMIN' ? await api('GET', '/estudiantes') : { ok: false }; // el administrador no lee datos de estudiantes
    if (e.ok) { S.estudiantes = e.data; S.nombres = {}; e.data.forEach((x) => { S.nombres[x.codigo] = x.nombres; }); }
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
// Con la pestaña oculta solo se renueva la sesión (el navegador espacia los temporizadores, pero quedan 4 min de margen)
setInterval(() => { if (!S.token) return; if (document.hidden) renovarSesion(); else actualizarCabecera(); }, 10000);
vistaLogin();
