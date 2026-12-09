// Recorre la demo en el orden de la exposición y toma las capturas para el PDF.
// Dos ventanas, como en la sustentación: "adm" (Centro de control) y "act" (el perfil que actúa).
const path = require('path');
const { abrir, login, ir, foto, URL } = require('./base');
const CSV_ERRORES = path.join(__dirname, '../../../prototipo/datos/lote_con_errores_E-02.csv');
const espera = (ms) => new Promise((r) => setTimeout(r, ms));
// Recorte del Centro de control desde arriba hasta el final del diagrama (la tarjeta de falla se lee mejor)
const hastaDiagrama = async (p) => ({ fullPage: true, clip: { x: 0, y: 0, width: 1440, height: await p.$eval('.lienzo', (e) => Math.ceil(e.getBoundingClientRect().bottom + window.scrollY + 16)) } });

(async () => {
  // Partir de los datos iniciales
  await fetch(`${URL}/health`);
  const A = await abrir(); const adm = A.page;
  const B = await abrir(); const act = B.page;
  await login(adm, 'admin01');
  await adm.click('#reiniciar'); await adm.click('#si-reiniciar'); await adm.waitForSelector('#cubierta', { state: 'hidden' }); await espera(2500);

  // 01 · Ingreso
  await act.goto(URL); await act.waitForSelector('.usuarios button'); await espera(600);
  await foto(act, '01_ingreso', [{ sel: '.acceso .lado', pad: 2 }, { sel: '.usuarios', pad: 6, lado: 'der' }, { sel: '#lb', pad: 4 }]);

  // 02 · Centro de control (vista general)
  await ir(adm, 'Centro de control'); await espera(2500);
  await foto(adm, '02_control', [{ sel: '#menu', pad: 0 }, { sel: '#kpis-tec', pad: 4 }, { sel: '.lienzo', pad: 4 }, { sel: '.panel', texto: 'Pruebas de contingencia', pad: 4 }, { sel: '.panel', texto: 'Reloj del proceso', pad: 4 }], { fullPage: true });

  // 03 · Docente: llenar y enviar 3.° B
  await login(act, 'docente01');
  await act.click('#ejemplo'); await espera(800);
  await act.evaluate(() => {
    const v = { 'E2026-0451': [12, 2, 1], 'E2026-0452': [9, 0, 2], 'E2026-0453': [4, 1, 2], 'E2026-0454': [1, 0, 0], 'E2026-0455': [4, 1, 0],
      'E2026-0456': [8, 2, 1], 'E2026-0457': [0, 7, 0], 'E2026-0458': [4, 0, 2], 'E2026-0459': [1, 1, 0] };
    L.estudiantes.forEach((e) => { const x = v[e.codigo]; if (x) Object.assign(e, { faltas: String(x[0]), tardanzas: String(x[1]), cursosC: String(x[2]) }); });
    pintarTabla(); actualizarResumen();
  });
  await espera(300);
  await foto(act, '03_docente_tabla', [{ sel: '#sec', pad: 4 }, { sel: '#dias', pad: 4 }, { sel: '#ayuda-dias', pad: 4 }, { sel: '#ejemplo', pad: 4 }, { sel: '#enviar', pad: 4 }], { clip: { x: 0, y: 0, width: 1440, height: 900 } });
  await act.click('#enviar'); await espera(900);
  if (await act.$('#confirmar')) {
    await foto(act, '03b_docente_actualizacion', [{ sel: '#confirmar', pad: 4 }], { fullPage: false });
    await act.click('#confirmar');
  }
  await espera(1800);
  await foto(adm, '04_control_en_vivo', [{ sel: '.lienzo', pad: 4 }, { sel: '#feed', pad: 4 }], { fullPage: true });
  await espera(3500);
  await act.evaluate(() => document.querySelector('#resultado').scrollIntoView({ block: 'center' })); await espera(400);
  await foto(act, '05_docente_resultado', [{ sel: '#resultado .resultado', pad: 4 }]);

  // 06 · Validación: CSV con errores
  await act.evaluate(() => window.scrollTo(0, 0));
  await act.click('#m-archivo'); await espera(500);
  await act.setInputFiles('#arch', CSV_ERRORES); await espera(700);
  await act.click('#enviar'); await espera(1200);
  if (await act.$('#confirmar')) { await act.click('#confirmar'); await espera(1500); }
  await act.evaluate(() => document.querySelector('#resultado').scrollIntoView({ block: 'center' })); await espera(400);
  await foto(act, '06_docente_rechazo', [{ sel: '#resultado .resultado', pad: 4 }]);

  // 07 · Tutor de 3.° B: atender primero
  await login(act, 'tutor014'); await espera(800);
  await foto(act, '07_tutor_seccion', [{ sel: '#menu .roles', pad: 4 }, { sel: '.kpis', pad: 4 }, { sel: '.tira[data-c]', pad: 3 }]);
  await act.click('.tira[data-c]'); await espera(1200);
  await foto(act, '08_tutor_caso', [{ sel: '.ruta', pad: 4 }, { sel: '.panel', texto: '¿Por qué se abrió', pad: 4 }, { sel: '.panel', texto: 'Plazo y seguimiento', pad: 4 }]);
  await act.fill('#id', 'Entrevista con el estudiante: reconoce faltas por problemas de transporte; se coordinará con la familia.');
  await act.fill('#ia', 'La familia acompañará al estudiante a la movilidad escolar las próximas dos semanas.');
  await act.evaluate(() => document.querySelector('#acciones').scrollIntoView({ block: 'center' })); await espera(400);
  await foto(act, '09_tutor_registrar', [{ sel: '#t-reg', pad: 4 }, { sel: '#id', pad: 4 }, { sel: '#guardar', pad: 4 }, { sel: '#t-der', pad: 4, lado: 'der' }]);
  await act.click('#guardar'); await espera(3000);
  await act.evaluate(() => window.scrollTo(0, 0)); await espera(400);
  await foto(act, '10_tutor_atendido', [{ sel: '.estado-caso', pad: 4 }, { sel: '.ruta', pad: 4 }, { sel: '.panel', texto: 'Atenciones registradas', pad: 4 }]);

  // 11 · Falla: fuente académica caída
  await adm.click('#fallas input[data-k="consultaIndicadoresCaida"]'); await espera(2500);
  await adm.evaluate(() => window.scrollTo(0, 0));
  await foto(adm, '11_falla_activar', [{ sel: '.alerta-falla header', pad: 4 }, { sel: '.alerta-falla .pasos3', pad: 4 }, { sel: '.alerta-falla .haga', pad: 3 }, { sel: '#fallas label.activa', pad: 4 }], await hastaDiagrama(adm));
  await login(act, 'docente01');
  await act.selectOption('#sec', '3C'); await espera(900);
  await act.click('#ejemplo'); await espera(500);
  await act.click('#enviar'); await espera(900);
  if (await act.$('#confirmar')) await act.click('#confirmar');
  await espera(4000);
  await foto(adm, '12b_falla_reintentos', [{ sel: '.lienzo', pad: 4 }, { sel: '#feed', pad: 4 }], { fullPage: true });
  await espera(20000);
  await act.evaluate(() => document.querySelector('#resultado').scrollIntoView({ block: 'center' })); await espera(300);
  await foto(act, '12_falla_docente', [{ sel: '#resultado .resultado', pad: 4 }]);
  await adm.evaluate(() => window.scrollTo(0, 0));
  await foto(adm, '13_falla_control', [{ sel: '.alerta-falla .vivo-lista', pad: 4 }, { sel: '.alerta-falla .fichas', pad: 4 }, { sel: '#arq .con-falla', pad: 6 }, { sel: '#avisos-vivo', pad: 4 }], await hastaDiagrama(adm));
  await adm.click('#fallas input[data-k="consultaIndicadoresCaida"]'); await espera(800);
  await adm.click('#reintentar'); await espera(1800);
  await adm.evaluate(() => window.scrollTo(0, 0));
  await foto(adm, '14_falla_recupera', [{ sel: '.alerta-falla.recuperada', pad: 4 }, { sel: '#avisos-vivo', pad: 4 }], await hastaDiagrama(adm));
  await espera(4000);
  await act.evaluate(() => document.querySelector('#resultado').scrollIntoView({ block: 'center' })); await espera(300);
  await foto(act, '14b_falla_docente_completo', [{ sel: '#resultado .resultado', pad: 4 }]);
  await espera(2000);

  // 15 · Reloj: +4 y +1 días; panel directivo
  await adm.click('[data-d="4"]'); await espera(3000);
  await adm.click('[data-d="1"]'); await espera(3000);
  await foto(adm, '15_reloj', [{ sel: '#reloj', pad: 4 }, { sel: '.panel', texto: 'Reloj del proceso', pad: 4 }, { sel: '#feed', pad: 4 }], { fullPage: true });
  await login(act, 'director01'); await espera(1200);
  await foto(act, '16_directivo_panel', [{ sel: '.kpis', pad: 4 }], { fullPage: true });

  // 17 · Estudiantes: asignar tutor
  await ir(act, 'Estudiantes'); await espera(800);
  await act.evaluate(() => { const t = document.querySelector('tr.falta-tutor'); if (t) t.scrollIntoView({ block: 'center' }); }); await espera(300);
  await foto(act, '17_directivo_sin_tutor', [{ sel: '.resultado.aviso', pad: 4 }, { sel: 'tr.falta-tutor .asignar', pad: 4 }]);
  await act.click('tr.falta-tutor [data-asignar]'); await espera(1500);

  // 18 · Orientación: caso derivado
  await login(act, 'orienta01'); await espera(800);
  await foto(act, '18_orientacion_lista', [{ sel: '#menu button.activo', pad: 0 }, { sel: '#vista table, #vista .tira', pad: 4 }]);
  const fila = await act.$('#vista tr.click, #vista .tira[data-c]');
  if (fila) { await fila.click(); await espera(1200); }
  await act.fill('#id', 'Primera sesión con el estudiante y su madre; se acuerda acompañamiento semanal y coordinación con el tutor.').catch(() => {});
  await act.click('#guardar').catch(() => {}); await espera(2500);
  await act.click('#t-der').catch(() => {}); await espera(300);
  await act.fill('#cm', 'Tras la atención especializada el estudiante retomó la asistencia regular; seguimiento a cargo del tutor.').catch(() => {});
  await act.evaluate(() => { const a = document.querySelector('#acciones'); if (a) a.scrollIntoView({ block: 'center' }); }); await espera(300);
  await foto(act, '19_orientacion_cerrar', [{ sel: '#t-der', pad: 4 }, { sel: '#cm', pad: 4 }, { sel: '#cerrar', pad: 4 }, { sel: '.panel', texto: 'Atenciones registradas', pad: 4 }]);
  await act.click('#cerrar').catch(() => {}); await espera(2000);
  await act.evaluate(() => window.scrollTo(0, 0));
  await foto(act, '20_orientacion_cerrado', [{ sel: '.estado-caso', pad: 4 }, { sel: '.ruta', pad: 4 }]);

  // 21 · Trazabilidad y auditoría
  await ir(adm, 'Trazabilidad'); await espera(1200);
  await foto(adm, '21_traza_lista', [{ sel: '#res table', pad: 4 }]);
  const enlace = await adm.$('#res a.cid');
  if (enlace) { await enlace.click(); await espera(2000); }
  await foto(adm, '22_traza_detalle', [{ sel: '#qc', pad: 4 }, { sel: '#res .panel h3', pad: 4 }, { sel: '.t-rel', pad: 4 }]);
  await ir(adm, 'Auditoría'); await espera(1200);
  await foto(adm, '23_auditoria', [{ sel: '#vista .sub, #vista p', pad: 4 }]);

  // 24 · Vista técnica (para cuando pregunten)
  await login(act, 'tutor014');
  await act.check('#tecnico').catch(() => {}); await espera(800);
  const t2 = await act.$('.tira[data-c]'); if (t2) { await t2.click(); await espera(1200); }
  await act.evaluate(() => { const d = document.querySelector('details.tecnico'); if (d) d.open = true; window.scrollTo(0, 0); }); await espera(400);
  await foto(act, '24_vista_tecnica', [{ sel: 'label.switch-cab', pad: 4 }, { sel: '.ref', texto: 'Reglas activadas', pad: 4 }, { sel: '.linea', texto: 'C-04', pad: 4 }]);
  await act.evaluate(() => document.querySelector('details.tecnico').scrollIntoView({ block: 'center' })); await espera(300);
  await foto(act, '25_vista_tecnica_detalle', [{ sel: 'details.tecnico', pad: 4 }]);

  await A.browser.close(); await B.browser.close();
})().catch((e) => { console.error(e); process.exit(1); });
