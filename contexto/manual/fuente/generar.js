'use strict';
let chromium;
try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
const path = require('path');
const { execFileSync } = require('child_process');
(async () => {
  const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined });
  const p = await b.newPage();
  await p.goto('file://' + path.join(__dirname, 'portada.html'));
  await p.pdf({ path: path.join(__dirname, 'portada.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true });
  await p.goto('file://' + path.join(__dirname, 'manual.html'));
  await p.waitForLoadState('networkidle');
  const pie = `<div style="width:100%;font-family:'Fira Sans',sans-serif;font-size:7.5pt;color:#5d6b7c;padding:0 14mm;display:flex;justify-content:space-between">
    <span>Manual del sistema · Prototipo SOA P-01 · Grupo 6</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>`;
  await p.pdf({ path: path.join(__dirname, 'cuerpo.pdf'), format: 'A4', printBackground: true, preferCSSPageSize: true,
    displayHeaderFooter: true, headerTemplate: '<div></div>', footerTemplate: pie });
  await b.close();
  execFileSync('python3', ['-c', `
from pypdf import PdfWriter, PdfReader
w = PdfWriter()
for f in ['portada.pdf','cuerpo.pdf']:
    for pg in PdfReader(f).pages: w.add_page(pg)
w.add_metadata({'/Title':'Manual del sistema de seguimiento de estudiantes en riesgo','/Author':'Grupo 6 - Arquitectura Orientada al Servicio','/Subject':'Prototipo SOA del proceso P-01'})
w.write('../../../documentacion/05_Guia_de_Ejecucion/Manual_SOA_P01_Grupo6.pdf')
import os
for f in ['portada.pdf','cuerpo.pdf']: os.remove(f)
print(len(w.pages),'paginas')
`], { cwd: __dirname, stdio: 'inherit' });
})();
