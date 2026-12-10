'use strict';
// Capturas anotadas del portal para el manual (recuadros y flechas rojas numeradas).
// Playwright: instalado en el proyecto (npm i -D playwright) o global. CHROME_PATH permite usar el Chrome del sistema.
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const path = require('path');
const fs = require('fs');

const BASE = 'http://localhost:3000';
const PWD = process.env.DEMO_PASSWORD || 'demo2026';
const OUT = path.join(__dirname, 'img');
fs.mkdirSync(OUT, { recursive: true });
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------- API directa (para generar tráfico mientras se mira el Centro de control) ----------
async function token(u) {
  const r = await fetch(`${BASE}/api/v1/auth/login`, { method: 'POST', headers: { 'content-type': 'application/json', 'x-forwarded-for': `manual-${u}` }, body: JSON.stringify({ username: u, password: PWD }) });
  return (await r.json()).access_token;
}
async function api(tok, metodo, ruta, body) {
  const r = await fetch(`${BASE}/api/v1${ruta}`, { method: metodo, headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` }, body: body ? JSON.stringify(body) : undefined });
  return { status: r.status, body: await r.json().catch(() => null) };
}
async function cargarLote(seccion, filas) {
  const t = await token('docente01');
  const hoy = (await api(t, 'GET', '/orq/reloj')).body.fechaLima;
  const per = ((await api(t, 'GET', `/academico/periodos?hoy=${hoy}`)).body || []).find((p) => p.actual);
  const d = Math.max(per.diasClase, 10);
  const csv = ['codigo;dias_clase;inasistencias_injustificadas;tardanzas;areas_c;fecha_corte', ...filas.map(([c, p, ta, a]) => [c, d, Math.round(d * p), ta, a, per.fechaCorte].join(';'))].join('\n');
  return api(t, 'POST', '/academico/lotes', { seccion, periodo: per.id, csv });
}

// ---------- Anotaciones dentro de la página ----------
function anotar(items) {
  const viejo = document.getElementById('__anot');
  if (viejo) viejo.remove();
  const W = document.documentElement.scrollWidth, H = document.documentElement.scrollHeight;
  const cont = document.createElement('div');
  cont.id = '__anot';
  Object.assign(cont.style, { position: 'absolute', left: 0, top: 0, width: W + 'px', height: H + 'px', pointerEvents: 'none', zIndex: 2147483000 });
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('width', W); svg.setAttribute('height', H);
  svg.style.position = 'absolute'; svg.style.left = 0; svg.style.top = 0;
  svg.innerHTML = '<defs><marker id="pk" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e0161e"/></marker></defs>';
  cont.appendChild(svg);
  const fijo = (el) => { for (let e = el; e; e = e.parentElement) if (getComputedStyle(e).position === 'fixed') return true; return false; };
  for (const it of items) {
    const el = typeof it.sel === 'string' ? document.querySelectorAll(it.sel)[it.i || 0] : null;
    if (!el) { console.warn('sin elemento', it.sel); continue; }
    const r = el.getBoundingClientRect();
    const sx = fijo(el) ? 0 : window.scrollX, sy = fijo(el) ? 0 : window.scrollY;
    const p = it.pad ?? 5;
    const x = r.left + sx - p, y = r.top + sy - p, w = r.width + 2 * p, h = r.height + 2 * p;
    const caja = document.createElement('div');
    Object.assign(caja.style, { position: 'absolute', left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', border: '3px solid #e0161e', borderRadius: '8px', boxShadow: '0 0 0 2px rgba(255,255,255,.85), 0 0 14px rgba(224,22,30,.25)', boxSizing: 'border-box' });
    cont.appendChild(caja);
    const d = it.d ?? 56;
    const lado = it.lado || 'l';
    const cx = x + w / 2, cy = y + h / 2;
    let bx, by, ax, ay;
    if (lado === 'l') { bx = x - d; by = cy + (it.dy || 0); ax = x - 2; ay = cy + (it.dy || 0) * 0.3; }
    if (lado === 'r') { bx = x + w + d; by = cy + (it.dy || 0); ax = x + w + 2; ay = cy + (it.dy || 0) * 0.3; }
    if (lado === 't') { bx = cx + (it.dx || 0); by = y - d; ax = cx + (it.dx || 0) * 0.3; ay = y - 2; }
    if (lado === 'b') { bx = cx + (it.dx || 0); by = y + h + d; ax = cx + (it.dx || 0) * 0.3; ay = y + h + 2; }
    if (lado === 'in') { bx = x + 4; by = y + 4; }
    if (lado === 'esq') { bx = x + w - 6 + (it.dx || 0); by = y + 6 + (it.dy || 0); }
    bx = Math.max(18, Math.min(W - 18, bx)); by = Math.max(18, by);
    if (lado !== 'in' && lado !== 'esq') {
      const L = Math.hypot(ax - bx, ay - by) || 1;
      const sx2 = bx + ((ax - bx) / L) * 17, sy2 = by + ((ay - by) / L) * 17;
      const ln = document.createElementNS(NS, 'line');
      Object.entries({ x1: sx2, y1: sy2, x2: ax, y2: ay, stroke: '#e0161e', 'stroke-width': 3.5, 'marker-end': 'url(#pk)', 'stroke-linecap': 'round' }).forEach(([k, v]) => ln.setAttribute(k, v));
      svg.appendChild(ln);
    }
    const b = document.createElement('div');
    b.textContent = it.n;
    Object.assign(b.style, { position: 'absolute', left: bx - 16 + 'px', top: by - 16 + 'px', width: '32px', height: '32px', borderRadius: '50%', background: '#e0161e', color: '#fff',
      font: '700 17px/32px "Fira Sans", sans-serif', textAlign: 'center', border: '2.5px solid #fff', boxShadow: '0 2px 6px rgba(0,0,0,.35)', boxSizing: 'content-box' });
    cont.appendChild(b);
  }
  document.body.appendChild(cont);
}

async function main() {
  const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined, args: ['--lang=es-PE'], env: { ...process.env, LANG: 'es_PE.UTF-8', LANGUAGE: 'es' } });
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1.6, locale: 'es-PE', timezoneId: 'America/Lima' });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (m.type() === 'warning' || m.type() === 'error') console.log('[pagina]', m.text()); });
  await page.route(/fonts\.(googleapis|gstatic)\.com/, (r) => r.abort());
  const FUENTE = ':root{--texto:"Fira Sans",sans-serif !important;--titulo:"Fira Sans",sans-serif !important}h1,h2,h3,.titulo-seccion,.kpi b,.tira .codigo,.plazo-grande{letter-spacing:-.01em}#toast{display:none!important}';

  async function foto(nombre, items, { clip, full, vclip, css = '', conReiniciar } = {}) {
    const tag = await page.addStyleTag({ content: FUENTE + css + '' });
    await sleep(120);
    await page.evaluate(anotar, items || []);
    await sleep(150);
    let opts = { path: path.join(OUT, nombre + '.jpg'), type: 'jpeg', quality: 86 };
    if (clip) {
      const c = await page.evaluate(({ sels, m }) => {
        let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
        for (const s of sels) {
          const els = s === '__anot' ? [...document.querySelectorAll('#__anot > div')] : s.endsWith('*') ? [...document.querySelectorAll(s.slice(0, -1))] : [...document.querySelectorAll(s)].slice(0, 1);
          for (const e of els) { const r = e.getBoundingClientRect(); x1 = Math.min(x1, r.left + scrollX); y1 = Math.min(y1, r.top + scrollY); x2 = Math.max(x2, r.right + scrollX); y2 = Math.max(y2, r.bottom + scrollY); }
        }
        const W = document.documentElement.scrollWidth;
        return { x: Math.max(0, x1 - m), y: Math.max(0, y1 - m), width: Math.min(W, x2 + m) - Math.max(0, x1 - m), height: y2 - y1 + 2 * m };
      }, { sels: [...clip, '__anot'], m: 24 });
      opts = { ...opts, clip: c, fullPage: true };
    } else if (vclip) {
      const c = await page.evaluate((sels) => {
        let x1 = 1e9, y1 = 1e9, x2 = -1e9, y2 = -1e9;
        for (const e of sels.flatMap((s) => [...document.querySelectorAll(s)])) { const r = e.getBoundingClientRect(); x1 = Math.min(x1, r.left); y1 = Math.min(y1, r.top); x2 = Math.max(x2, r.right); y2 = Math.max(y2, r.bottom); }
        return { x: Math.max(0, x1 - 30), y: Math.max(0, y1 - 30), width: Math.min(innerWidth, x2 + 30) - Math.max(0, x1 - 30), height: Math.min(innerHeight, y2 + 30) - Math.max(0, y1 - 30) };
      }, [...vclip, '#__anot > div']);
      opts.clip = c;
    } else if (full) opts.fullPage = true;
    await page.screenshot(opts);
    await page.evaluate(() => { const a = document.getElementById('__anot'); if (a) a.remove(); });
    await tag.evaluate((n) => n.remove());
    console.log('foto', nombre);
  }
  const esperar = (sel, ms = 15000) => page.waitForSelector(sel, { timeout: ms, state: 'attached' });
  async function verComo(u, sel) {
    await page.selectOption('#cambiar', u);
    if (sel) await esperar(sel);
    await sleep(900);
  }

  // Datos limpios
  const adm = await token('admin01');
  await api(adm, 'POST', '/demo/reiniciar');
  await sleep(1500);

  // ===== Ingreso (pantalla típica con escudo, decisión 59) =====
  await page.goto(BASE);
  await esperar('.usuarios button');
  await sleep(500);
  // Recuperar contraseña: en la PC del servidor el código se muestra para probar (por el túnel solo llega al correo)
  await page.click('button.enlace[data-panel="recuperar"]');
  await page.fill('#ru', 'tutor014');
  await page.click('#f-codigo button[type=submit]');
  await esperar('#rec-msg .resultado');
  await sleep(400);
  if (await page.$('[data-usar]')) await page.click('[data-usar]');
  await page.fill('#np', 'Clave2026nueva');
  await page.dispatchEvent('#np', 'input');
  await foto('29_ingreso_recuperar', [
    { sel: '#rec-msg .resultado', n: 1, lado: 'r', d: 40 },
    { sel: '.correo-prueba', n: 2, lado: 'r', d: 40 },
    { sel: '#nc', n: 3, lado: 'r', d: 40 },
    { sel: '#np', n: 4, lado: 'r', d: 40 },
    { sel: '#f-nueva button[type=submit]', n: 5, lado: 'r', d: 40 },
  ], { clip: ['.ing-panel'] });
  // Solicitar una cuenta (queda pendiente para la pantalla Cuentas)
  await page.click('.volver-ing');
  await page.click('button.enlace[data-panel="solicitar"]');
  await page.fill('#sn', 'Lucía Paredes Tutor de prueba');
  await page.fill('#sc', 'lucia.prueba@seguimiento.local');
  await page.selectOption('#sr', 'TUTOR');
  await page.fill('#ss', '3C');
  await page.fill('#sm', 'Me incorporo como tutora de 3.° C en reemplazo por licencia.');
  await foto('30_ingreso_solicitar', [
    { sel: '#sn', n: 1, lado: 'r', d: 40 },
    { sel: '#sc', n: 2, lado: 'r', d: 40 },
    { sel: '#sr', n: 3, lado: 'l', d: 40 },
    { sel: '#ss', n: 4, lado: 'r', d: 40 },
    { sel: '#f-solicitud button[type=submit]', n: 5, lado: 'r', d: 40 },
  ], { clip: ['.ing-panel'] });
  await page.click('#f-solicitud button[type=submit]');
  await esperar('.ing-exito');
  await page.click('.ing-exito button');
  // Soporte y ayuda (ticket a la mesa de ayuda con Jira simulado)
  await page.click('button.enlace[data-panel="soporte"]');
  await page.click('details.faq summary');
  await page.fill('#tn', 'Lucía Paredes');
  await page.fill('#tc', 'lucia.prueba@seguimiento.local');
  await page.selectOption('#tk', 'CUENTA');
  await page.fill('#ta', 'Necesito acceso como tutora de 3.° C');
  await page.fill('#td', 'Envié la solicitud de cuenta y quiero saber cuándo podré ingresar.');
  await page.click('#f-ticket button[type=submit]');
  await esperar('#t-res .resultado');
  await esperar('#mis-tickets .ticket-card');
  await sleep(400);
  await foto('31_ingreso_soporte', [
    { sel: 'details.faq', n: 1, lado: 'r', d: 40 },
    { sel: '#tk', n: 2, lado: 'l', d: 40 },
    { sel: '#t-res .resultado', n: 3, lado: 'r', d: 40 },
    { sel: '#f-consulta', n: 4, lado: 'r', d: 40 },
    { sel: '#mis-tickets .ticket-card', n: 5, lado: 'r', d: 40 },
  ], { clip: ['.ing-panel'] });
  await page.click('.volver-ing');
  await esperar('#f-ingreso');
  await page.fill('#lu', 'docente01');
  await page.fill('#lp', PWD);
  await foto('01_ingreso', [
    { sel: '.ing-marca .escudo', n: 1, lado: 'r', d: 50 },
    { sel: '#lu', n: 2, lado: 'r', d: 40 },
    { sel: '#lp', n: 3, lado: 'r', d: 40 },
    { sel: '.ing-opciones', n: 4, lado: 'r', d: 40 },
    { sel: '#lb', n: 5, lado: 'r', d: 40 },
    { sel: '.rapido', n: 6, lado: 'r', d: 40 },
    { sel: '.ing-enlaces', n: 7, lado: 'b', d: 30 },
  ], { clip: ['.ingreso'] });

  // ===== Docente =====
  await page.click('#lb');
  await esperar('#per option');
  await sleep(1200);
  await foto('02_comunes', [
    { sel: '#reloj', n: 1, lado: 'b', d: 50 },
    { sel: '#cambiar', n: 2, lado: 'b', d: 50 },
    { sel: '#salir', n: 3, lado: 'b', d: 50, dx: -20 },
    { sel: '#menu', n: 4, lado: 'r', d: 40, pad: 2 },
    { sel: '#sonido', n: 5, lado: 'b', d: 50 },
  ]);
  await foto('03_docente_paso1', [
    { sel: 'label:has(#sec)', n: 1, lado: 't', d: 30 },
    { sel: 'label:has(#per)', n: 2, lado: 't', d: 30 },
    { sel: 'label:has(#fechaTxt)', n: 3, lado: 't', d: 30 },
    { sel: 'label:has(#dias)', n: 4, lado: 't', d: 30 },
    { sel: '#ayuda-dias', n: 5, lado: 'l', d: 40 },
  ], { clip: ['.pasos-lote > li:nth-child(1)'], css: '.pasos-lote>li:nth-child(1) h3{margin-bottom:44px}' });
  await foto('04_docente_paso2', [
    { sel: '#m-tabla', n: 1, lado: 't', d: 30 },
    { sel: '#m-archivo', n: 2, lado: 't', d: 30 },
    { sel: '#ejemplo', n: 3, lado: 't', d: 30 },
    { sel: '#datos tr[data-i="0"] input[data-k="faltas"]', n: 4, lado: 'l', d: 50 },
    { sel: '#datos tr[data-i="0"] td.obs', n: 5, lado: 'r', d: 30 },
  ], { clip: ['.pasos-lote > li:nth-child(2) h3', '#datos tr[data-i="3"]'], css: '.pasos-lote>li:nth-child(2) h3{margin-bottom:46px}' });

  await page.click('#ejemplo');
  await sleep(500);
  // Error de escritura para mostrar la validación inmediata
  await page.fill('#datos tr[data-i="2"] input[data-k="tardanzas"]', 'tres');
  await page.dispatchEvent('#datos tr[data-i="2"] input[data-k="tardanzas"]', 'change');
  await sleep(400);
  await foto('05_docente_validacion', [
    { sel: '#datos tr.con-obs', n: 1, lado: 'l', d: 40, pad: 2 },
    { sel: '#resumen', n: 2, lado: 'l', d: 40 },
    { sel: '#enviar', n: 3, lado: 'r', d: 40 },
  ], { clip: ['#datos', '.pasos-lote > li:nth-child(3)'] });
  await page.fill('#datos tr[data-i="2"] input[data-k="tardanzas"]', '1');
  await page.dispatchEvent('#datos tr[data-i="2"] input[data-k="tardanzas"]', 'change');
  await sleep(300);
  await page.click('#enviar');
  await esperar('#confirmar');
  await foto('06_docente_reenvio', [
    { sel: '#resultado .resultado.aviso h4', n: 1, lado: 'l', d: 40 },
    { sel: '#confirmar', n: 2, lado: 'b', d: 40 },
    { sel: '#cancelar', n: 3, lado: 'b', d: 40 },
  ], { clip: ['.pasos-lote > li:nth-child(3)'] });
  await page.click('#confirmar');
  await esperar('#resultado .resultado.ok .cifras');
  await sleep(9000);
  await foto('07_docente_resultado', [
    { sel: '#resultado .cifras', n: 1, lado: 'l', d: 40 },
    { sel: '#resultado .resultado-lote > p', n: 2, lado: 'l', d: 40, i: 1 },
    { sel: '.titulo-seccion', n: 3, lado: 'l', d: 40 },
  ], { clip: ['.pasos-lote > li:nth-child(3)', '#envios .envio-ant'] });

  await page.click('#m-archivo');
  await sleep(300);
  await foto('08_docente_archivo', [
    { sel: '#zona', n: 1, lado: 'l', d: 40, pad: 2 },
    { sel: '.boton-archivo', n: 2, lado: 'b', d: 40 },
    { sel: '#plantilla', n: 3, lado: 'b', d: 40 },
  ], { clip: ['.pasos-lote > li:nth-child(2)'] });
  await page.setInputFiles('#arch', path.resolve(__dirname, '../../../prototipo/datos/lote_con_errores_E-02.csv'));
  await sleep(500);
  await page.click('#enviar');
  const conf = await page.waitForSelector('#confirmar', { timeout: 4000 }).catch(() => null);
  if (conf) await page.click('#confirmar');
  await esperar('#resultado .resultado.error');
  await foto('09_docente_rechazo', [
    { sel: '#resultado .resultado.error h4', n: 1, lado: 'l', d: 40 },
    { sel: '#resultado .resultado.error ul', n: 2, lado: 'l', d: 40 },
  ], { clip: ['#vista-archivo', '.pasos-lote > li:nth-child(3)'] });

  // ===== Tutor =====
  await verComo('tutor014', '.grilla-est');
  await foto('10_tutor_seccion', [
    { sel: '.kpis', n: 1, lado: 'esq', pad: 4 },
    { sel: '.tiras .tira', n: 2, lado: 't', d: 22, dx: 140 },
    { sel: '.tiras .tira .plazo', n: 3, lado: 'esq' },
    { sel: '.leyenda', n: 4, lado: 'l', d: 36 },
    { sel: '.grilla-est', n: 5, lado: 'l', d: 36 },
    { sel: '#menu button[data-v="bandeja"]', n: 6, lado: 'b', d: 34 },
    { sel: '#menu .roles', n: 7, lado: 'r', d: 40, pad: 3 },
  ], { full: true });
  await page.click('.tiras .tira');
  await esperar('.cabeza-caso');
  await sleep(500);
  await foto('11_tutor_caso', [
    { sel: '#volver', n: 1, lado: 'r', d: 40 },
    { sel: '.estado-caso', n: 2, lado: 'l', d: 40 },
    { sel: '.motivos', n: 3, lado: 'l', d: 34 },
    { sel: '.mini-cifras', n: 4, lado: 'l', d: 34 },
    { sel: '.plazo-grande', n: 5, lado: 'r', d: 40 },
    { sel: '.dos .panel', n: 6, lado: 'l', d: 34, i: 2 },
    { sel: 'ol.ruta', n: 7, lado: 'l', d: 34, pad: 4 },
    { sel: '#imprimir', n: 8, lado: 'b', d: 34 },
  ], { clip: ['#volver', '.dos*'] });
  await page.fill('#id', 'Entrevista con el estudiante: indica que falta por problemas de transporte desde su casa.');
  await page.fill('#ia', 'Coordinar con la familia el horario de movilidad; control semanal de asistencia.');
  await foto('12_tutor_registrar', [
    { sel: '#t-reg', n: 1, lado: 't', d: 30 },
    { sel: '#t-der', n: 2, lado: 't', d: 30 },
    { sel: '#it', n: 3, lado: 'l', d: 40 },
    { sel: '#if', n: 4, lado: 'r', d: 40 },
    { sel: '#id', n: 5, lado: 'l', d: 40 },
    { sel: '#ia', n: 6, lado: 'l', d: 40 },
    { sel: '#guardar', n: 7, lado: 'r', d: 40 },
  ], { clip: ['#acciones'], css: '#acciones h3{margin-bottom:44px}' });
  await page.click('#t-der');
  await page.fill('#dm', 'El estudiante manifiesta problemas familiares que requieren apoyo psicológico.');
  await foto('13_tutor_derivar', [
    { sel: '#t-der', n: 1, lado: 't', d: 30 },
    { sel: '#dm', n: 2, lado: 'l', d: 40 },
    { sel: '#derivar', n: 3, lado: 'r', d: 40 },
  ], { clip: ['#acciones'], css: '#acciones h3{margin-bottom:44px}' });
  await page.click('#t-reg');
  await page.click('#guardar');
  await sleep(2500);
  await page.waitForFunction(() => document.querySelector('.estado-caso') && /En atención/.test(document.querySelector('.estado-caso').textContent), null, { timeout: 15000 }).catch(() => {});
  await foto('14_tutor_atendido', [
    { sel: '.estado-caso', n: 1, lado: 'b', d: 36 },
    { sel: '.dos .panel', n: 2, lado: 'l', d: 34, i: 2 },
    { sel: '.dos .panel', n: 3, lado: 'esq', i: 3 },
  ], { clip: ['.cabeza-caso', '.dos*'] });
  await page.click('#menu button[data-v="bandeja"]');
  await esperar('.avisos .aviso');
  await sleep(400);
  await foto('15_avisos', [
    { sel: '#vista > p.sub', n: 1, lado: 'r', d: 40 },
    { sel: '.aviso.nuevo .punto', n: 2, lado: 'l', d: 36, pad: 6 },
    { sel: '.aviso .txt', n: 3, lado: 'b', d: 30 },
    { sel: '.aviso .cuando', n: 4, lado: 't', d: 28 },
  ], { clip: ['#vista h2', '.avisos .aviso:nth-child(4)'] });

  // ===== Orientación =====
  await verComo('orienta01', '.tiras .tira');
  await foto('16_orientacion_lista', [
    { sel: 'label:has(#q)', n: 1, lado: 't', d: 30 },
    { sel: 'label:has(#fe)', n: 2, lado: 't', d: 30 },
    { sel: 'label:has(#fn)', n: 3, lado: 't', d: 30 },
    { sel: '.tiras .tira', n: 4, lado: 'l', d: 36 },
  ], { clip: ['#vista h2', '.tiras'], css: '.filtros{margin-top:44px}' });
  await page.click('.tiras .tira');
  await esperar('.cabeza-caso');
  await sleep(400);
  await foto('17_orientacion_caso', [
    { sel: '.dos .panel', n: 1, lado: 'l', d: 34, i: 2 },
    { sel: '.dos .panel', n: 2, lado: 'esq', i: 3 },
    { sel: '#it', n: 3, lado: 'l', d: 40 },
  ], { clip: ['.dos*', '#acciones'] });

  if (await page.$('#t-der')) {
    await page.click('#t-der');
    if (await page.$('#cm')) await page.fill('#cm', 'Tras cuatro sesiones el estudiante retomó la asistencia regular y la familia acompaña el proceso.');
    await sleep(200);
    await foto('17b_orientacion_cerrar', [
      { sel: '#t-der', n: 1, lado: 't', d: 30 },
      { sel: '#cm', n: 2, lado: 'l', d: 40 },
      { sel: '#cerrar', n: 3, lado: 'r', d: 40 },
    ], { clip: ['#acciones'], css: '#acciones h3{margin-bottom:44px}' });
  }

  // ===== Equipo directivo =====
  // Cuenta de tutor nuevo para 3.° C (llega al catálogo de SRV-01 por el evento cuenta.creada): habilita "Cambiar" en Estudiantes
  await api(adm, 'POST', '/usuarios', { nombre: 'Rosa Medina Tutor de prueba', rol: 'TUTOR', seccion: '3C' });
  await sleep(1500);
  await verComo('director01', '.embudo');
  await foto('18_directivo_panel', [
    { sel: '.kpis', n: 1, lado: 'l', d: 36, pad: 4 },
    { sel: '#ir-sin-tutor', n: 6, lado: 'esq' },
    { sel: '.dos .panel', n: 2, lado: 'l', d: 34, i: 0 },
    { sel: '.dos .panel', n: 3, lado: 'esq', i: 1 },
    { sel: '.dos .panel', n: 4, lado: 'l', d: 34, i: 2 },
    { sel: '.dos .panel', n: 5, lado: 'esq', i: 3 },
  ], { full: true });
  await page.click('#menu button[data-v="casos"]');
  await esperar('.tiras .tira');
  await sleep(300);
  await foto('19_directivo_casos', [
    { sel: '.filtros', n: 1, lado: 'l', d: 36, pad: 4 },
    { sel: '#fs', n: 2, lado: 'esq', dy: -10 },
    { sel: '.tira .banda', n: 3, lado: 'l', d: 36, pad: 2 },
    { sel: '.tira .dato', n: 4, lado: 'esq', i: 1 },
    { sel: '#exportar', n: 5, lado: 'esq' },
  ], { clip: ['#vista h2', '.tiras .tira:nth-child(3)'] });
  // Estudiantes (asignar tutor)
  await page.click('#menu button[data-v="estudiantes"]');
  await esperar('#filas tr');
  await sleep(500);
  await foto('19b_directivo_estudiantes', [
    { sel: 'label:has(#q)', n: 1, lado: 't', d: 30 },
    { sel: 'label:has(#fs)', n: 2, lado: 't', d: 30 },
    { sel: '#exportar', n: 3, lado: 't', d: 30 },
    { sel: '.asignar:not([hidden])', n: 4, lado: 'l', d: 40, pad: 4 },
    { sel: '#filas tr', n: 5, lado: 'l', d: 40, pad: 1 },
    { sel: '[data-cambiar]', n: 6, lado: 'r', d: 40, pad: 3 },
  ], { clip: ['#vista h2', '#filas tr:nth-child(16)'], css: '.filtros{margin-top:44px}' });
  await page.click('#menu button[data-v="casos"]');
  await esperar('.tiras .tira');
  await sleep(300);
  // un caso sin atender para mostrar "Derivar caso"
  const idSin = await page.evaluate(() => { const t = [...document.querySelectorAll('.tira')].find((x) => /Sin atender/.test(x.textContent)); return t && t.dataset.c; });
  if (idSin) {
    await page.click(`.tira[data-c="${idSin}"]`);
    await esperar('.cabeza-caso');
    await sleep(300);
    await page.fill('#dm', 'No hay mejora y el tutor no ha registrado atención');
    await foto('20_directivo_derivar', [
      { sel: '#dm', n: 1, lado: 'l', d: 40 },
      { sel: '#derivar', n: 2, lado: 'r', d: 40 },
    ], { clip: ['#dm', '#derivar', '#vista > .panel:last-of-type h3'] });
  }

  // ===== Administración =====
  await verComo('admin01', '#arq .nodo');
  await sleep(500);
  // tráfico real mientras se mira el diagrama
  await cargarLote('3C', [['E2026-0461', 0.36, 0, 3], ['E2026-0462', 0.16, 1, 2], ['E2026-0463', 0, 0, 0], ['E2026-0464', 0.12, 4, 0], ['E2026-0466', 0.04, 2, 0], ['E2026-0467', 0.04, 6, 0], ['E2026-0468', 0, 1, 1], ['E2026-0469', 0.08, 0, 0], ['E2026-0470', 0.04, 3, 0], ['E2026-0465', 0.3, 0, 0]]);
  await sleep(4500);
  await foto('22_admin_control', [
    { sel: '#kpis-tec', n: 1, lado: 'esq', pad: 4 },
    { sel: '#arq', n: 2, lado: 'l', d: 30, pad: 2 },
    { sel: '#feed', n: 3, lado: 'l', d: 30 },
    { sel: '#fallas', n: 4, lado: 'r', d: 30 },
    { sel: '#reintentar', n: 5, lado: 'esq' },
    { sel: '#dlq', n: 6, lado: 'esq' },
  ], { full: true });
  // E-01: fuente académica caída
  await page.check('#fallas input[data-k="consultaIndicadoresCaida"]');
  await sleep(500);
  await cargarLote('3B', ['0451', '0452', '0453', '0454', '0455', '0456', '0457', '0458', '0459'].map((n) => [`E2026-${n}`, 0.03, 1, 0]));
  await sleep(9000);
  await page.evaluate(() => { window.scrollTo(0, 0); const v = document.querySelector('#avisos-vivo'); if (v) v.style.display = 'none'; });
  await foto('23_admin_falla_e01', [
    { sel: '.alerta-falla', n: 1, lado: 'esq', pad: 4 },
    { sel: '#arq .con-falla', n: 2, lado: 'l', d: 30, pad: 4 },
    { sel: '#fallas label.activa', n: 3, lado: 'l', d: 36 },
  ], { full: true });
  await page.evaluate(() => { const v = document.querySelector('#avisos-vivo'); if (v) v.style.display = ''; });
  await page.uncheck('#fallas input[data-k="consultaIndicadoresCaida"]');
  await page.click('#reintentar');
  await sleep(3000);

  // Plazos vencidos: el reloj del proceso se adelanta por la API (sin botón en el portal desde el 09/12, decisión 51)
  await api(adm, 'POST', '/orq/reloj/avanzar', { dias: 4 });
  await sleep(2500);
  await api(adm, 'POST', '/orq/reloj/avanzar', { dias: 1 });
  await sleep(2000);
  await api(adm, 'POST', '/orq/reloj/avanzar', { dias: 1 });
  await sleep(4000);
  await verComo('director01', '.embudo');
  await sleep(1500);
  await foto('24_directivo_vencidos', [
    { sel: '#reloj', n: 1, lado: 'b', d: 40 },
    { sel: '.kpis .kpi:nth-child(2)', n: 2, lado: 'b', d: 36 },
    { sel: '.dos .panel', n: 3, lado: 'l', d: 34, i: 2 },
  ], { full: true });

  await verComo('admin01', '#arq .nodo');
  await page.click('#menu button[data-v="traza"]');
  await esperar('#res table');
  await sleep(500);
  await foto('25_admin_traza_lista', [
    { sel: '#qc', n: 1, lado: 'b', d: 36 },
    { sel: '#res tr[data-cid] td:nth-child(3)', n: 2, lado: 'b', d: 36 },
    { sel: '#res tr[data-cid] button', n: 3, lado: 'l', d: 40 },
  ], { clip: ['#vista h2', '#res table tr:nth-child(6)'] });
  await page.click('#res tr[data-cid]');
  await esperar('#res .linea');
  await sleep(500);
  await foto('26_admin_traza', [
    { sel: '#resumen .panel', n: 1, lado: 'esq' },
    { sel: '#res .linea', n: 2, lado: 'l', d: 30, pad: 2 },
    { sel: '#res .linea', n: 3, lado: 'l', d: 30, pad: 2, i: 3 },
  ], { clip: ['#vista h2', '#res .linea:nth-of-type(10)'] });
  await page.click('#menu button[data-v="auditoria"]');
  await esperar('#vista table tr:nth-child(3)');
  await foto('27_admin_auditoria', [
    { sel: '#vista > p.sub', n: 1, lado: 'r', d: 40 },
    { sel: '#vista table tr:first-child', n: 2, lado: 'l', d: 30 },
  ], { clip: ['#vista h2', '#vista table tr:nth-child(10)'] });

  // Cuentas del personal (decisión 59)
  await page.click('#menu button[data-v="cuentas"]');
  await esperar('#f-cuenta');
  await sleep(600);
  await page.fill('#cn', 'Carlos Ramos Docente de prueba');
  await page.selectOption('#cr', 'DOCENTE');
  await page.click('#f-cuenta button[type=submit]');
  await esperar('.cuenta-creada');
  await sleep(1500);
  await page.click('#menu button[data-v="cuentas"]');
  await esperar('.cuenta-creada');
  await sleep(800);
  await foto('32_admin_cuentas', [
    { sel: '.kpis-cuentas', n: 1, lado: 'esq', pad: 4 },
    { sel: '.solicitud', n: 2, lado: 'l', d: 30, pad: 3 },
    { sel: '[data-aprobar]', n: 3, lado: 'b', d: 30 },
    { sel: '#f-cuenta', n: 4, lado: 'esq', pad: 4 },
    { sel: '.cuenta-creada', n: 5, lado: 'l', d: 30, pad: 3 },
  ], { clip: ['#vista h2', '.cuentas-arriba'] });
  await foto('33_admin_cuentas_tabla', [
    { sel: '.tabla-cuentas', n: 1, lado: 'esq', pad: 2 },
    { sel: '.cuenta-estado.ce-pend', n: 2, lado: 'r', d: 36 },
    { sel: '[data-desactivar]', n: 3, lado: 'b', d: 30 },
    { sel: '.correo', n: 4, lado: 'l', d: 30, pad: 3 },
  ], { clip: ['.tabla-cuentas', '.correos'] });
  // Mesa de ayuda (tablero tipo Jira, integración simulada)
  await page.click('#menu button[data-v="mesa"]');
  await esperar('.jira-tablero');
  const tok = await token('tutor014');
  await fetch(`${BASE}/api/v1/soporte/tickets`, { method: 'POST', headers: { 'content-type': 'application/json', authorization: `Bearer ${tok}` }, body: JSON.stringify({ categoria: 'DATOS', prioridad: 'ALTA', asunto: 'Falta un estudiante en mi sección', descripcion: 'En Mi sección no aparece un estudiante que se matriculó esta semana.' }) });
  await page.click('#menu button[data-v="mesa"]');
  await esperar('.jira-card');
  await sleep(400);
  await page.click('[data-mover][data-a="EN_CURSO"]');
  await sleep(900);
  await foto('34_admin_mesa', [
    { sel: '.jira-barra', n: 1, lado: 'esq', pad: 3 },
    { sel: '.jira-col', n: 2, lado: 'esq', pad: 2 },
    { sel: '.jira-card', n: 3, lado: 'l', d: 26, pad: 2 },
    { sel: '[data-resolver]', n: 4, lado: 'b', d: 30 },
  ], { clip: ['#vista h2', '.jira-tablero'] });

  // Reiniciar datos
  await page.click('#reiniciar');
  await sleep(300);
  await foto('28_reiniciar', [
    { sel: '#si-reiniciar', n: 1, lado: 'l', d: 50 },
    { sel: '#no-reiniciar', n: 2, lado: 'esq' },
    { sel: '#reiniciar', n: 3, lado: 'l', d: 60 },
  ], { conReiniciar: true, vclip: ['#confirmar-reinicio', '#reiniciar'] });
  await page.click('#no-reiniciar');
  await browser.close();
}
main().catch((e) => { console.error(e); process.exit(1); });
