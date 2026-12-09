// Utilidades comunes para recorrer el portal con Playwright y tomar capturas anotadas.
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/npm-tools/node_modules/playwright'); }
const { chromium } = pw;
const fs = require('fs');
const path = require('path');

const URL = process.env.URL_PORTAL || 'http://localhost:3000';
const CLAVE = process.env.DEMO_PASSWORD || 'UnaClaveDelGrupo';
const OUT = path.join(__dirname, 'img');
fs.mkdirSync(OUT, { recursive: true });
const F = path.join(__dirname, 'fonts/node_modules/@fontsource');
const fuentes = {
  'barlow-400': `${F}/barlow/files/barlow-latin-400-normal.woff2`,
  'barlow-500': `${F}/barlow/files/barlow-latin-500-normal.woff2`,
  'barlow-600': `${F}/barlow/files/barlow-latin-600-normal.woff2`,
  'bsc-500': `${F}/barlow-semi-condensed/files/barlow-semi-condensed-latin-500-normal.woff2`,
  'bsc-600': `${F}/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2`,
};
const css = `
@font-face{font-family:'Barlow';font-weight:400;src:url(https://fuentes.local/barlow-400) format('woff2')}
@font-face{font-family:'Barlow';font-weight:500;src:url(https://fuentes.local/barlow-500) format('woff2')}
@font-face{font-family:'Barlow';font-weight:600;src:url(https://fuentes.local/barlow-600) format('woff2')}
@font-face{font-family:'Barlow Semi Condensed';font-weight:500;src:url(https://fuentes.local/bsc-500) format('woff2')}
@font-face{font-family:'Barlow Semi Condensed';font-weight:600;src:url(https://fuentes.local/bsc-600) format('woff2')}`;

const hayFuentes = fs.existsSync(F);

async function abrir() {
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5, locale: 'es-PE', timezoneId: 'America/Lima' });
  if (hayFuentes) await ctx.route('https://fonts.googleapis.com/**', (r) => r.fulfill({ contentType: 'text/css', body: css }));
  if (hayFuentes) await ctx.route('https://fonts.gstatic.com/**', (r) => r.abort());
  await ctx.route('https://fuentes.local/*', (r) => r.fulfill({ contentType: 'font/woff2', body: fs.readFileSync(fuentes[r.request().url().split('/').pop()]) }));
  const page = await ctx.newPage();
  page.on('pageerror', (e) => console.log('[pageerror]', e.message));
  return { browser, ctx, page };
}

async function login(page, usuario) {
  await page.goto(URL);
  await page.waitForSelector('.usuarios button');
  await page.fill('#lu', usuario);
  await page.fill('#lp', CLAVE);
  await page.click('#lb');
  await page.waitForSelector('#menu:not([hidden])');
  await page.waitForTimeout(900);
}

async function ir(page, texto) {
  await page.click(`#menu button:has-text("${texto}")`);
  await page.waitForTimeout(1200);
}

// Dibuja marcas numeradas (rectángulo + número) sobre elementos antes de la captura.
async function marcar(page, marcas) {
  await page.evaluate((marcas) => {
    document.querySelectorAll('.zz-marca').forEach((n) => n.remove());
    marcas.forEach((m, i) => {
      let el = null;
      try { el = m.texto ? [...document.querySelectorAll(m.sel)].find((x) => x.textContent.includes(m.texto)) : document.querySelector(m.sel); } catch {}
      if (!el) { console.log('SIN ELEMENTO', m.sel, m.texto || ''); return; }
      const r = el.getBoundingClientRect();
      const pad = m.pad ?? 4;
      const caja = document.createElement('div');
      caja.className = 'zz-marca';
      Object.assign(caja.style, { position: 'fixed', left: `${r.left - pad}px`, top: `${r.top - pad}px`, width: `${r.width + pad * 2}px`, height: `${r.height + pad * 2}px`,
        border: '3px solid #e8590c', borderRadius: '8px', zIndex: 99999, pointerEvents: 'none', boxShadow: '0 0 0 3px rgba(232,89,12,.18)' });
      const num = document.createElement('div');
      num.className = 'zz-marca';
      num.textContent = m.n ?? String(i + 1);
      const izq = m.lado === 'der' ? r.right + pad - 4 : r.left - pad - 14;
      Object.assign(num.style, { position: 'fixed', left: `${Math.max(2, izq)}px`, top: `${Math.max(2, r.top - pad - 14)}px`, width: '28px', height: '28px', borderRadius: '50%',
        background: '#e8590c', color: '#fff', font: '700 16px/28px Arial, sans-serif', textAlign: 'center', zIndex: 100000, pointerEvents: 'none', boxShadow: '0 1px 4px rgba(0,0,0,.35)' });
      document.body.append(caja, num);
    });
  }, marcas);
}

async function foto(page, nombre, marcas = [], opciones = {}) {
  if (marcas.length) await marcar(page, marcas);
  await page.waitForTimeout(150);
  await page.screenshot({ path: path.join(OUT, `${nombre}.png`), ...opciones });
  await page.evaluate(() => document.querySelectorAll('.zz-marca').forEach((n) => n.remove()));
  console.log('foto', nombre);
}

module.exports = { abrir, login, ir, foto, marcar, URL, CLAVE, OUT };
