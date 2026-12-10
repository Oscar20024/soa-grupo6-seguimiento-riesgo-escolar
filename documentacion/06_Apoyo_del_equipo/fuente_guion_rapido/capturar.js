// Recorre la demostración de la exposición de punta a punta y guarda las capturas del guion rápido.
// Uso: con el portal encendido, DEMO_PASSWORD=... node capturar.js   (opcional: URL_PORTAL, CHROME_PATH)
// También sirve de ensayo automático: si algún paso falla, termina con error.
const path = require('node:path');
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const URL_PORTAL = process.env.URL_PORTAL || 'http://127.0.0.1:3000/';
const CLAVE = process.env.DEMO_PASSWORD || 'demo2026';
const DIR = path.join(__dirname, 'capturas');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }); const errs = []; const t0 = Date.now(); const log = (m) => console.log(`${((Date.now()-t0)/1000).toFixed(1)}s ${m}`);
  const p = await b.newPage({ viewport: { width: 1366, height: 860 } });
  p.on('pageerror', (e) => errs.push(e.message));  p.on('console', (m) => m.type() === 'error' && !/fonts/.test(m.text()) && errs.push(m.text()));
  const foto = async (n, arriba) => { if (arriba) await p.evaluate(() => window.scrollTo(0, 0)); await p.waitForTimeout(700); await p.screenshot({ path: path.join(DIR, `${n}.jpg`), type: 'jpeg', quality: 82 }); };
  const como = async (u) => { await p.selectOption('#cambiar', u); await p.waitForTimeout(2500); };
  await p.goto(URL_PORTAL); await p.waitForSelector('#lu'); await p.fill('#lu', 'admin01'); await p.fill('#lp', CLAVE); await p.click('#lb'); await p.waitForTimeout(2000);
  await p.click('#reiniciar'); await p.click('#si-reiniciar'); await p.waitForFunction(() => document.querySelector('#cubierta').hidden, null, { timeout: 60000 }); await p.waitForTimeout(3000); log('reiniciado');
  // 1 Docente
  await como('docente01'); await p.waitForSelector('#ejemplo'); await foto('01_docente', true);
  await p.click('#ejemplo'); await p.waitForTimeout(1200); await foto('02_tabla');
  await p.click('#enviar'); await p.waitForTimeout(1500);
  if (await p.$('#confirmar')) { await foto('03a_confirmar'); await p.click('#confirmar'); }
  await p.waitForFunction(() => /se avisó a su tutor/.test(document.querySelector('#resultado')?.textContent || ''), null, { timeout: 20000 });
  await p.waitForTimeout(600); await foto('03_enviado');
  const txt = await p.textContent('#resultado'); const nuevos = (txt.match(/abierto\):\s*([^.]+)\./) || [])[1].split(',').map((s) => s.trim()); log('nuevos: ' + nuevos.join(' | '));
  // 2 Tutor
  await como('tutor014'); await foto('04_tutor', true);
  await p.click('#menu button[data-v=bandeja]'); await p.waitForTimeout(1200); await foto('05_avisos', true);
  await p.click('#menu button[data-v=inicio]'); await p.waitForTimeout(1500);
  await p.locator('.tira', { hasText: nuevos[0] }).first().click(); await p.waitForTimeout(1500);
  const sub = await p.textContent('.cabeza-caso .sub'); const codA = (sub.match(/E\d{4}-\d{4}/) || [])[0]; log('caso A ' + codA);
  await foto('06a_caso', true);
  await p.selectOption('#it', 'ENTREVISTA'); await p.fill('#id', 'Se conversó con el estudiante sobre sus faltas; indica problemas de transporte por las mañanas.'); await p.fill('#ia', 'La familia lo acompañará al paradero; control semanal de asistencia.');
  await p.click('#guardar'); await p.waitForTimeout(2000); await foto('06_atencion');
  await p.click('#volver'); await p.waitForTimeout(1500);
  await p.locator('.tira', { hasText: nuevos[1] }).first().click(); await p.waitForTimeout(1500);
  await p.click('#t-der'); await p.fill('#dm', 'El estudiante manifiesta problemas familiares que requieren apoyo psicológico.'); await foto('07a_derivar');
  await p.click('#derivar'); await p.waitForTimeout(2000); await foto('07_derivado'); log('derivado');
  // 3 Orientación
  await como('orienta01'); await foto('08_orientacion', true);
  await p.locator('.tira, tr.click', { hasText: nuevos[1] }).first().click(); await p.waitForTimeout(1500);
  await p.fill('#id', 'Primera sesión con el estudiante y su madre; se acuerda acompañamiento semanal.'); await p.fill('#ia', 'Sesión semanal los martes.');
  await p.click('#guardar'); await p.waitForTimeout(2000); await foto('09a_atencion_ori');
  await p.click('#t-der'); await p.fill('#cm', 'Tras las sesiones el estudiante retomó la asistencia regular; la familia continúa con apoyo.');
  await p.click('#cerrar'); await p.waitForTimeout(900); await foto('09_cerrado'); log('cerrado');
  // 4 Dirección
  await como('director01'); await foto('10_panel', true);
  await p.click('#menu button[data-v=estudiantes]'); await p.waitForTimeout(1500); await foto('11a_estudiantes');
  await p.click('[data-asignar]'); await p.waitForTimeout(1500); await foto('11_asignado');
  await p.click('#menu button[data-v=casos]'); await p.waitForTimeout(1500); await foto('12_casos', true);
  // 5 Administración
  await como('admin01'); await p.waitForTimeout(1500); await foto('13_control', true);
  await p.locator('#fallas label', { hasText: 'Mensajería interna caída' }).locator('input').check(); await p.waitForTimeout(2500); await foto('14_falla', true);
  await p.locator('#fallas label', { hasText: 'Mensajería interna caída' }).locator('input').uncheck(); await p.waitForTimeout(3000); await foto('14b_resuelta', true);
  await p.click('#menu button[data-v=traza]'); await p.waitForTimeout(1500); await p.fill('#qc', codA.slice(-4)); await p.waitForTimeout(500); await foto('15a_traza', true);
  await p.press('#qc', 'Enter'); await p.waitForTimeout(2000); await foto('15_recorrido', true);
  await p.click('#menu button[data-v=auditoria]'); await p.waitForTimeout(1500); await foto('16_auditoria', true);
  // 7 (opcional) Cuentas y soporte: crear un tutor de reemplazo, activarlo y entrar con él (decisión 59)
  await p.click('#menu button[data-v=cuentas]'); await p.waitForSelector('#f-cuenta');
  await p.fill('#cn', 'Rosa Medina Tutora de reemplazo'); await p.selectOption('#cr', 'TUTOR'); await p.selectOption('#cs', '3C');
  await p.click('#f-cuenta button[type=submit]'); await p.waitForSelector('.cuenta-creada'); await foto('17_cuentas', true);
  const creada = await p.textContent('.cuenta-creada'); const nuevoU = creada.match(/tutor\d{3}/)[0]; const codigo = (await p.textContent('.cuenta-creada code.codigo')).trim(); log('cuenta ' + nuevoU);
  await p.click('#salir'); await p.waitForSelector('#f-ingreso'); await foto('18_ingreso', true);
  await p.click('button.enlace[data-panel="activar"]'); await p.fill('#nu', nuevoU); await p.fill('#nc', codigo); await p.fill('#np', 'Reemplazo2026'); await p.fill('#np2', 'Reemplazo2026'); await p.dispatchEvent('#np', 'input');
  await foto('19_activar', true);
  await p.click('#f-nueva button[type=submit]'); await p.waitForSelector('.ing-aviso'); await p.fill('#lp', 'Reemplazo2026'); await p.click('#lb');
  await p.waitForSelector('#menu .grupo'); await p.waitForTimeout(1500); await foto('20_tutor_nuevo', true); log('tutor nuevo dentro');
  log('fin'); console.log('errores:', JSON.stringify(errs)); await b.close();
})().catch((e) => { console.error('FALLO', e.message); process.exit(1); });
