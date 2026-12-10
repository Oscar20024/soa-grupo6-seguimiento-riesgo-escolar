'use strict';
// Toque escolar del portal (09/12, decisión 53): avatares animados de estudiantes, sonidos cortos, colores por acción,
// iconos del menú, efecto al pulsar y celebración. Sin dependencias: SVG generado y sonidos sintetizados con Web Audio.
// Todo es decorativo: si el navegador no soporta algo, el portal sigue funcionando igual.
(function () {
  const reducido = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Sonidos (sintetizados, sin archivos) ----------
  let ctx = null;
  let activo = true;
  try { activo = localStorage.getItem('p01-sonido') !== 'no'; } catch { /* sin almacenamiento: sonido activo */ }
  const ultimo = {};
  const NOTAS = {
    ok: [[660, 0, 0.09], [880, 0.08, 0.14]],                                   // ding-ding
    error: [[220, 0, 0.16, 'square'], [185, 0.12, 0.2, 'square']],              // tono grave
    alerta: [[880, 0, 0.12, 'triangle'], [660, 0.14, 0.12, 'triangle'], [880, 0.28, 0.14, 'triangle']], // incidente
    aviso: [[523, 0, 0.12, 'triangle'], [659, 0.1, 0.16, 'triangle']],
    campana: [[1047, 0, 0.35, 'sine'], [1319, 0.02, 0.3, 'sine']],             // aviso nuevo (timbre)
    clic: [[1200, 0, 0.03, 'sine']],
    inicio: [[523, 0, 0.1], [659, 0.09, 0.1], [784, 0.18, 0.1], [1047, 0.27, 0.22]], // arpegio de bienvenida
    fiesta: [[784, 0, 0.08], [988, 0.07, 0.08], [1175, 0.14, 0.08], [1568, 0.21, 0.25]],
  };
  function sonar(tipo) {
    if (!activo || !NOTAS[tipo]) return;
    const ahora = Date.now();
    if (ultimo[tipo] && ahora - ultimo[tipo] < 350) return; // evita ráfagas
    ultimo[tipo] = ahora;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state === 'suspended') ctx.resume();
      const t0 = ctx.currentTime + 0.01;
      const vol = tipo === 'clic' ? 0.025 : 0.07;
      for (const [f, ini, dur, forma] of NOTAS[tipo]) {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = forma || 'sine'; o.frequency.value = f;
        g.gain.setValueAtTime(0.0001, t0 + ini);
        g.gain.exponentialRampToValueAtTime(vol, t0 + ini + 0.012);
        g.gain.exponentialRampToValueAtTime(0.0001, t0 + ini + dur);
        o.connect(g).connect(ctx.destination);
        o.start(t0 + ini); o.stop(t0 + ini + dur + 0.02);
      }
    } catch { /* sin Web Audio: en silencio */ }
  }
  function pintarBotonSonido() {
    const b = document.getElementById('sonido');
    if (!b) return;
    b.textContent = activo ? '🔊' : '🔇';
    b.title = activo ? 'Sonidos activados (clic para silenciar)' : 'Sonidos silenciados (clic para activar)';
    b.setAttribute('aria-pressed', String(activo));
  }
  function alternarSonido() {
    activo = !activo;
    try { localStorage.setItem('p01-sonido', activo ? 'si' : 'no'); } catch { /* ignorar */ }
    pintarBotonSonido();
    if (activo) sonar('ok');
  }

  // ---------- Avatares de estudiantes (generados a partir del código; siempre alegres) ----------
  const FONDOS = ['#ff6b6b', '#ffa94d', '#ffd43b', '#69db7c', '#38d9a9', '#4dabf7', '#748ffc', '#b197fc', '#f783ac', '#20c997', '#ff922b', '#5c7cfa'];
  const PIELES = ['#ffe0bd', '#f1c27d', '#e0ac69', '#c68642', '#8d5524', '#ffdbac'];
  const PELOS = ['#2b2118', '#4a3123', '#7b4b2a', '#b5651d', '#d9a441', '#1f1f1f', '#6d4c41'];
  function hash(txt) { let h = 2166136261; for (const ch of String(txt)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
  function accesorio(n, pelo) {
    switch (n) {
      case 0: return '<g class="acc"><polygon points="20,16 50,6 80,16 50,26" fill="#22324a"/><rect x="38" y="18" width="24" height="7" rx="2" fill="#22324a"/><path d="M78 16 v14" stroke="#ffd43b" stroke-width="2.5"/><circle cx="78" cy="31" r="3" fill="#ffd43b"/></g>'; // birrete
      case 1: return '<g class="acc" fill="none" stroke="#22324a" stroke-width="3"><circle cx="38" cy="50" r="9"/><circle cx="62" cy="50" r="9"/><path d="M47 50h6"/></g>'; // lentes
      case 2: return '<g class="acc"><path d="M50 22 l-14 -8 v16 z M50 22 l14 -8 v16 z" fill="#f03e3e"/><circle cx="50" cy="22" r="4" fill="#c92a2a"/></g>'; // lazo
      case 3: return `<g class="acc"><path d="M26 32 q24 -26 48 0 z" fill="#1c7ed6"/><rect x="58" y="28" width="26" height="6" rx="3" fill="#1864ab"/></g>`; // gorra
      case 4: return '<g class="acc" fill="none" stroke="#495057" stroke-width="5"><path d="M24 50 q0 -32 26 -32 q26 0 26 32"/></g><rect x="17" y="46" width="10" height="16" rx="4" fill="#f03e3e"/><rect x="73" y="46" width="10" height="16" rx="4" fill="#f03e3e"/>'; // audífonos
      default: return `<g class="acc"><rect x="68" y="20" width="6" height="30" rx="2" transform="rotate(30 71 35)" fill="#ffd43b"/><polygon points="80,44 84,50 76,49" fill="#e8b98a" transform="rotate(30 80 47)"/></g>`; // lápiz
    }
  }
  function avatar(codigo, tam = 40, titulo = '') {
    const h = hash(codigo);
    const fondo = FONDOS[h % FONDOS.length];
    const piel = PIELES[(h >>> 4) % PIELES.length];
    const pelo = PELOS[(h >>> 8) % PELOS.length];
    const peinado = (h >>> 12) % 3;
    const boca = (h >>> 14) % 3;
    const acc = (h >>> 16) % 6;
    const ojos = (h >>> 19) % 2;
    const retraso = ((h >>> 21) % 30) / 10; // parpadeos desfasados entre avatares
    const pelos = [
      `<path d="M26 44 q0 -26 24 -26 q24 0 24 26 q-6 -12 -24 -12 q-18 0 -24 12z" fill="${pelo}"/>`,
      `<path d="M25 46 q-2 -30 25 -30 q27 0 25 30 l-6 -10 l-6 6 l-6 -8 l-7 7 l-6 -8 l-7 7 l-6 -6z" fill="${pelo}"/>`,
      `<path d="M24 48 q-2 -32 26 -32 q28 0 26 32 q2 14 -4 22 q2 -24 -22 -30 q-24 6 -22 30 q-6 -8 -4 -22z" fill="${pelo}"/>`,
    ][peinado];
    const bocas = [
      '<path d="M40 64 q10 9 20 0" stroke="#5a2d1a" stroke-width="3" fill="none" stroke-linecap="round"/>',
      '<path d="M40 62 q10 12 20 0 z" fill="#5a2d1a"/><path d="M44 65 q6 4 12 0" fill="#ff8787"/>',
      '<path d="M42 63 q8 6 16 0" stroke="#5a2d1a" stroke-width="3" fill="none" stroke-linecap="round"/><circle cx="34" cy="60" r="4" fill="#ff8787" opacity=".5"/><circle cx="66" cy="60" r="4" fill="#ff8787" opacity=".5"/>',
    ][boca];
    const ojitos = ojos ? '<g class="ojos" fill="#22324a"><circle cx="40" cy="50" r="3.6"/><circle cx="60" cy="50" r="3.6"/></g>'
      : '<g class="ojos" fill="#22324a"><ellipse cx="40" cy="50" rx="3.2" ry="4.4"/><ellipse cx="60" cy="50" rx="3.2" ry="4.4"/><circle cx="41" cy="48.5" r="1.2" fill="#fff"/><circle cx="61" cy="48.5" r="1.2" fill="#fff"/></g>';
    return `<span class="avatar" style="--av:${fondo};--d:${retraso}s;width:${tam}px;height:${tam}px"${titulo ? ` title="${titulo}"` : ''} aria-hidden="true">
      <svg viewBox="0 0 100 100" width="${tam}" height="${tam}"><circle cx="50" cy="50" r="50" fill="${fondo}"/>
      <circle cx="50" cy="50" r="46" fill="none" stroke="#fff" stroke-opacity=".35" stroke-width="3" stroke-dasharray="4 7"/>
      <path d="M22 100 q4 -22 28 -22 q24 0 28 22z" fill="#fff" fill-opacity=".9"/><path d="M42 80 l8 10 l8 -10" fill="#1c3f6e"/>
      <circle cx="50" cy="52" r="24" fill="${piel}"/>${pelos}${ojitos}${bocas}${accesorio(acc, pelo)}</svg></span>`;
  }

  // ---------- Celebración (papelitos de colores) ----------
  function fiesta() {
    sonar('fiesta');
    if (reducido()) return;
    const caja = document.createElement('div');
    caja.className = 'papelitos';
    const simbolos = ['✏️', '📚', '⭐', '🎉', '📐', '🍎'];
    for (let i = 0; i < 46; i++) {
      const p = document.createElement('i');
      if (i % 6 === 0) { p.textContent = simbolos[i % simbolos.length]; p.className = 'emoji'; }
      p.style.left = `${Math.random() * 100}%`;
      p.style.background = i % 6 === 0 ? 'none' : FONDOS[i % FONDOS.length];
      p.style.animationDelay = `${Math.random() * 0.5}s`;
      p.style.animationDuration = `${1.8 + Math.random() * 1.4}s`;
      p.style.setProperty('--giro', `${(Math.random() * 720 - 360) | 0}deg`);
      p.style.setProperty('--x', `${(Math.random() * 160 - 80) | 0}px`);
      caja.append(p);
    }
    document.body.append(caja);
    setTimeout(() => caja.remove(), 3800);
  }

  // ---------- Colores por tipo de acción en los botones ----------
  const COLORES = [
    [/^(enviar|registrar|guardar|asignar|cerrar el caso|cerrar caso|ingresar|confirmar|aceptar)/i, 'c-verde'],
    [/^(derivar|reintentar|reenviar)/i, 'c-naranja'],
    [/^(ver recorrido|seguir|trazab)/i, 'c-morado'],
    [/^(descargar|imprimir|exportar|llenar con datos|completar)/i, 'c-turquesa'],
    [/^(reiniciar|eliminar|borrar|anular|rechazar|desactivar)/i, 'c-rojo'],
    [/^(aprobar|activar|reincorporar|crear|solicitar|empezar|resolver|guardar contraseña)/i, 'c-verde'],
  ];
  function colorear(raiz) {
    raiz.querySelectorAll('button:not([data-color])').forEach((b) => {
      b.dataset.color = '1';
      if (b.closest('#menu, .usuarios, .tira, .est, .avisos, .kpis, .top, .selector, [role=tablist], #confirmar-reinicio') || b.getAttribute('role') === 'tab' || b.classList.contains('kpi') || b.classList.contains('enlace-aviso')) return;
      const t = (b.textContent || '').trim();
      const regla = COLORES.find(([re]) => re.test(t));
      if (regla && !b.classList.contains('sec')) b.classList.add(regla[1]);
      else if (regla) b.classList.add(`${regla[1]}-sec`);
      else if (!b.classList.contains('sec') && !b.classList.contains('peligro')) b.classList.add('c-azul');
    });
  }

  // ---------- Iconos del menú (temas de colegio) ----------
  const ICONOS = { lote: '📝', inicio: '🏫', bandeja: '🔔', casos: '📂', panel: '📊', estudiantes: '🎒', control: '🖥️', traza: '🧭', auditoria: '📜', cuentas: '👥', mesa: '🛟' };
  const COLOR_MENU = { lote: '#1c7ed6', inicio: '#2f9e44', bandeja: '#f08c00', casos: '#7048e8', panel: '#0c8599', estudiantes: '#e8590c', control: '#1c7ed6', traza: '#7048e8', auditoria: '#5f3dc4', cuentas: '#2f9e44', mesa: '#e8590c' };
  function decorarMenu() {
    document.querySelectorAll('#menu button[data-v]:not([data-ic])').forEach((b) => {
      b.dataset.ic = '1';
      b.style.setProperty('--acento', COLOR_MENU[b.dataset.v] || '#1c7ed6');
      b.insertAdjacentHTML('afterbegin', `<span class="ic-menu" aria-hidden="true">${ICONOS[b.dataset.v] || '📘'}</span>`);
    });
  }
  const ICONO_ROL = { docente01: '👩‍🏫', tutor014: '🧑‍🏫', tutor020: '👨‍🏫', orienta01: '💬', director01: '🏫', admin01: '🛠️' };
  function decorarLogin() {
    document.querySelectorAll('.usuarios button[data-u]:not([data-ic])').forEach((b) => {
      b.dataset.ic = '1';
      b.insertAdjacentHTML('afterbegin', `<span class="ic-rol" aria-hidden="true">${ICONO_ROL[b.dataset.u] || '🎓'}</span>`);
    });
    const ilustra = document.querySelector('.ing-marca .ing-ilustra');
    if (ilustra && !ilustra.querySelector('.colegio')) ilustra.insertAdjacentHTML('afterbegin', COLEGIO);
    const lado = document.querySelector('.ing-marca');
    if (lado && !lado.querySelector('.garabatos')) {
      lado.insertAdjacentHTML('beforeend', '<div class="garabatos" aria-hidden="true"><span>✏️</span><span>📚</span><span>🎒</span><span>📐</span><span>🔬</span><span>🧮</span><span>🍎</span><span>🌍</span></div>');
    }
  }


  // ---------- Pizarra del aula en el menú: saludo, fecha, frase del día y un búho ----------
  const FRASES = [
    'Cada estudiante cuenta.', 'Un aviso a tiempo cambia una historia.', 'Acompañar también es enseñar.',
    'Ningún estudiante se queda atrás.', 'Escuchar es el primer paso.', 'Pequeños logros, grandes cambios.',
    'La asistencia de hoy es el futuro de mañana.', 'Juntos, familia y colegio.', 'Preguntar a tiempo evita perder a alguien.',
    'Cada falta cuenta una historia: escúchala.', 'El seguimiento es una forma de cuidado.', 'Hoy es un buen día para aprender.',
  ];
  const BUHO = `<svg class="buho" viewBox="0 0 60 60" width="46" height="46" aria-hidden="true"><ellipse cx="30" cy="38" rx="18" ry="19" fill="#8d6e63"/>
    <ellipse cx="30" cy="42" rx="11" ry="12" fill="#d7ccc8"/><path d="M14 22 l4 -10 l6 8 z M46 22 l-4 -10 l-6 8 z" fill="#6d4c41"/>
    <circle cx="23" cy="28" r="8" fill="#fff"/><circle cx="37" cy="28" r="8" fill="#fff"/>
    <g class="ojos-buho"><circle cx="23" cy="28" r="3.6" fill="#22324a"/><circle cx="37" cy="28" r="3.6" fill="#22324a"/></g>
    <path d="M27 33 l3 5 l3 -5 z" fill="#ffa94d"/><polygon points="12,18 30,10 48,18 30,24" fill="#22324a"/><path d="M46 18 v9" stroke="#ffd43b" stroke-width="2"/><circle cx="46" cy="28" r="2" fill="#ffd43b"/></svg>`;
  function pizarra() {
    const menu = document.getElementById('menu');
    if (!menu || menu.hidden || typeof S === 'undefined' || !S.user) return;
    const hoyTxt = S.hoy || new Date().toISOString().slice(0, 10);
    const clave = `${hoyTxt}|${S.user.sub}|${S.user.rol}`;
    let pz = menu.querySelector('.pizarra');
    if (pz && pz.dataset.k === clave) return;
    const h = new Date().getHours();
    const saludo = h < 12 ? 'Buenos días' : h < 19 ? 'Buenas tardes' : 'Buenas noches';
    const fecha = new Date(`${hoyTxt}T12:00:00Z`);
    const dia = fecha.toLocaleDateString('es-PE', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
    const n = Math.floor(fecha.getTime() / 864e5);
    const html = `${BUHO}<div class="tiza"><small>${saludo} 👋</small><b>${dia.charAt(0).toUpperCase() + dia.slice(1)}</b><em>“${FRASES[n % FRASES.length]}”</em></div><div class="borrador" aria-hidden="true"></div><div class="tizas" aria-hidden="true"><i></i><i></i><i></i></div>`;
    if (!pz) { pz = document.createElement('div'); pz.className = 'pizarra'; pz.setAttribute('aria-label', 'Pizarra del día'); menu.append(pz); }
    pz.dataset.k = clave; pz.innerHTML = html;
  }

  // ---------- Iconos en títulos y avisos ----------
  const ICONOS_TITULO = [
    [/^atender primero/i, '⏰'], [/^estudiantes de/i, '🎒'], [/^en atención o derivados/i, '🤝'], [/^¿por qué se abrió/i, '🔍'],
    [/^plazo y seguimiento/i, '📅'], [/^historial/i, '🗂️'], [/^atenciones registradas/i, '📝'], [/^¿qué hizo con el estudiante/i, '🙋'],
    [/^del dato a la atención/i, '🔎'], [/^casos por sección/i, '🏫'], [/^casos por situación/i, '📌'], [/^requieren atención/i, '🚩'],
    [/^últimos avisos/i, '🔔'], [/^pruebas de contingencia/i, '🧪'], [/^últimos intercambios/i, '💬'], [/^derivar caso/i, '🔀'],
    [/^solicitudes de cuenta/i, '📨'], [/^crear una cuenta/i, '➕'], [/^cuentas del personal/i, '👥'], [/^correos de cuenta/i, '📬'],
    [/^preguntas frecuentes/i, '❓'], [/^crear un ticket/i, '🎫'], [/^consultar un ticket/i, '🔎'], [/^sus tickets/i, '🗂️'],
  ];
  const ICONOS_AVISO = [[/derivad/i, '🔀'], [/cerrad/i, '✅'], [/plazo|recordatorio|vence/i, '⏰'], [/nuevo caso|asignad/i, '📂'], [/atenci/i, '🤝'], [/datos|carga|lote/i, '📝'], [/tutor/i, '🧑‍🏫']];
  function iconosTitulos() {
    document.querySelectorAll('.titulo-seccion:not([data-ic]), .panel h3:not([data-ic])').forEach((h) => {
      h.dataset.ic = '1';
      const regla = ICONOS_TITULO.find(([re]) => re.test((h.textContent || '').trim()));
      if (regla) h.insertAdjacentHTML('afterbegin', `<span class="ic-titulo" aria-hidden="true">${regla[1]}</span>`);
    });
    document.querySelectorAll('.aviso .txt b:not([data-ic])').forEach((b) => {
      b.dataset.ic = '1';
      const regla = ICONOS_AVISO.find(([re]) => re.test(b.textContent || ''));
      b.insertAdjacentHTML('afterbegin', `<span class="ic-aviso" aria-hidden="true">${regla ? regla[1] : '📣'}</span>`);
    });
  }

  // ---------- Números que suben al aparecer (no en el Centro de control, que se refresca cada 2 s) ----------
  function contar() {
    if (reducido()) return;
    document.querySelectorAll('.kpis:not(#kpis-tec) .kpi b:not([data-cont])').forEach((b) => {
      b.dataset.cont = '1';
      const m = (b.textContent || '').trim().match(/^(\d+)(\s*%)?$/);
      if (!m || +m[1] === 0) return;
      const fin = +m[1]; const suf = m[2] || ''; const t0 = performance.now();
      const paso = (t) => { const k = Math.min(1, (t - t0) / 700); b.textContent = `${Math.round(fin * (1 - Math.pow(1 - k, 3)))}${suf}`; if (k < 1) requestAnimationFrame(paso); };
      requestAnimationFrame(paso);
    });
  }

  // ---------- Ilustración del colegio en el ingreso ----------
  const COLEGIO = `<svg class="colegio" viewBox="0 0 260 120" aria-hidden="true">
    <circle cx="225" cy="26" r="14" fill="#ffd43b"/><g stroke="#ffd43b" stroke-width="3" stroke-linecap="round"><path d="M225 4v-2M247 26h2M241 10l2-2M209 10l-2-2"/></g>
    <rect x="40" y="48" width="150" height="62" fill="#e3ecf6"/><polygon points="30,50 115,18 200,50" fill="#b38b3a"/>
    <rect x="100" y="30" width="30" height="16" fill="#fff"/><circle cx="115" cy="38" r="6" fill="#fff" stroke="#14325c" stroke-width="2"/><path d="M115 38v-4M115 38h3" stroke="#14325c" stroke-width="1.5"/>
    <path d="M115 18v-14" stroke="#fff" stroke-width="2"/><rect x="115" y="4" width="18" height="11" fill="#f03e3e"/><rect x="115" y="7.5" width="18" height="4" fill="#fff"/>
    <rect x="102" y="78" width="26" height="32" rx="3" fill="#14325c"/><g fill="#4dabf7"><rect x="54" y="60" width="18" height="16" rx="2"/><rect x="80" y="60" width="14" height="16" rx="2"/><rect x="136" y="60" width="14" height="16" rx="2"/><rect x="158" y="60" width="18" height="16" rx="2"/><rect x="54" y="86" width="18" height="16" rx="2"/><rect x="158" y="86" width="18" height="16" rx="2"/></g>
    <rect x="0" y="108" width="260" height="12" fill="#69db7c"/><circle cx="18" cy="88" r="16" fill="#2f9e44"/><rect x="16" y="96" width="4" height="14" fill="#7b4b2a"/>
    <circle cx="232" cy="90" r="13" fill="#40c057"/><rect x="230" y="98" width="4" height="12" fill="#7b4b2a"/></svg>`;

  // ---------- Efecto al pulsar (onda) y sonido suave en el menú ----------
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest && e.target.closest('button');
    if (!b || b.disabled || reducido() || b.closest('#menu')) return; // en el menú (horizontal en el celular) no se recorta nada
    const r = b.getBoundingClientRect();
    const o = document.createElement('span');
    o.className = 'onda';
    const lado = Math.max(r.width, r.height);
    o.style.width = o.style.height = `${lado}px`;
    o.style.left = `${e.clientX - r.left - lado / 2}px`;
    o.style.top = `${e.clientY - r.top - lado / 2}px`;
    if (getComputedStyle(b).position === 'static') b.style.position = 'relative';
    b.style.clipPath = 'inset(0 round 6px)'; // recorta la onda solo mientras dura, sin cambiar el tamaño del botón
    b.append(o);
    setTimeout(() => { o.remove(); b.style.clipPath = ''; }, 600);
  }, { passive: true });
  document.addEventListener('click', (e) => {
    const b = e.target.closest && e.target.closest('#menu button, .usuarios button');
    if (b) sonar('clic');
  });

  // ---------- Observa los cambios de pantalla para decorar lo nuevo ----------
  function decorar() { colorear(document); decorarMenu(); decorarLogin(); pizarra(); iconosTitulos(); contar(); }
  const obs = new MutationObserver(() => decorar());
  document.addEventListener('DOMContentLoaded', () => {
    const b = document.getElementById('sonido');
    if (b) b.addEventListener('click', alternarSonido);
    pintarBotonSonido();
    decorar();
    obs.observe(document.body, { childList: true, subtree: true });
  });

  window.Escuela = { sonar, avatar, fiesta };
})();
