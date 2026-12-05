"""Genera DOCUMENTACION_COMPLETA.pdf a partir del .md (python-markdown + Chromium de Playwright).
Uso: python3 generar_pdf.py   (necesita: pip install markdown, y node con playwright o CHROME_PATH)"""
import markdown, pathlib, subprocess, os, json
aqui = pathlib.Path(__file__).resolve().parent
md = (aqui.parent / 'DOCUMENTACION_COMPLETA.md').read_text(encoding='utf-8')
cuerpo = markdown.markdown(md, extensions=['tables', 'fenced_code', 'toc', 'sane_lists'])
css = (aqui / 'estilo_doc.css').read_text(encoding='utf-8')
html = f'<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Documentación completa · Prototipo SOA P-01</title><style>{css}</style></head><body>{cuerpo}</body></html>'
(aqui / 'documentacion.html').write_text(html, encoding='utf-8')
js = """
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }); const p = await b.newPage();
await p.goto('file://' + process.argv[2]); await p.pdf({ path: process.argv[3], format: 'A4', printBackground: true, preferCSSPageSize: true,
displayHeaderFooter: true, headerTemplate: '<div></div>', footerTemplate: `<div style="width:100%;font-family:'Fira Sans',sans-serif;font-size:7.5pt;color:#5d6b7c;padding:0 14mm;display:flex;justify-content:space-between"><span>Documentación completa · Prototipo SOA P-01 · Grupo 6</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
await b.close(); })();"""
(aqui / '_pdf.js').write_text(js, encoding='utf-8')
subprocess.run(['node', str(aqui / '_pdf.js'), str(aqui / 'documentacion.html'), str(aqui.parent / 'DOCUMENTACION_COMPLETA.pdf')], check=True)
(aqui / '_pdf.js').unlink()
print('PDF generado:', aqui.parent / 'DOCUMENTACION_COMPLETA.pdf')
