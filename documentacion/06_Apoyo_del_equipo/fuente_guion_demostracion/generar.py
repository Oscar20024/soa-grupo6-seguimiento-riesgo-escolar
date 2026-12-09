"""Arma el HTML del recorrido guiado y lo imprime a PDF con Chrome (Playwright)."""
import html, pathlib, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from contenido import ESCENAS, CIERRE, PREGUNTAS, PREPARAR, PLAN_B

AQUI = pathlib.Path(__file__).resolve().parent
F = AQUI / 'fonts/node_modules/@fontsource'  # npm i @fontsource/barlow @fontsource/barlow-semi-condensed (en fonts/); si falta, usa la fuente del sistema
e = html.escape

def img(nombre):
    """Ruta de la captura: usa .jpg si existe, si no .png (capturas.js guarda .png)."""
    return f'img/{nombre}.jpg' if (AQUI / 'img' / f'{nombre}.jpg').exists() else f'img/{nombre}.png'

css = f"""
@font-face{{font-family:Barlow;font-weight:400;src:url('file://{F}/barlow/files/barlow-latin-400-normal.woff2')}}
@font-face{{font-family:Barlow;font-weight:500;src:url('file://{F}/barlow/files/barlow-latin-500-normal.woff2')}}
@font-face{{font-family:Barlow;font-weight:600;src:url('file://{F}/barlow/files/barlow-latin-600-normal.woff2')}}
@font-face{{font-family:BSC;font-weight:600;src:url('file://{F}/barlow-semi-condensed/files/barlow-semi-condensed-latin-600-normal.woff2')}}
@page {{ size: A4 portrait; margin: 12mm 13mm 14mm; }}
* {{ box-sizing: border-box; }}
body {{ margin:0; font-family: Barlow, 'Segoe UI', Arial, sans-serif; color:#1d2733; font-size:12.5pt; line-height:1.5; }}
.pag {{ page-break-before: always; }}
.pag:first-child {{ page-break-before: auto; }}
.cab {{ display:flex; align-items:center; gap:12px; background:#14325c; color:#fff; border-radius:7px; padding:9px 14px; border-bottom:3px solid #b38b3a; }}
.cab .num {{ font-family:BSC, sans-serif; font-weight:600; font-size:19pt; background:#b38b3a; color:#14325c; border-radius:6px; padding:0 11px; }}
.cab .tit {{ font-family:BSC, sans-serif; font-weight:600; font-size:18pt; flex:1; line-height:1.15; }}
.cab .meta {{ font-size:10.5pt; opacity:.92; text-align:right; line-height:1.3; }}
.cab .meta b {{ font-weight:600; }}
.foto {{ margin-top:5mm; text-align:center; }}
.foto img {{ max-width:100%; max-height:104mm; border:1px solid #c9d3df; border-radius:6px; box-shadow:0 1px 4px rgba(20,50,92,.12); }}
h3 {{ font-family:BSC, sans-serif; font-weight:600; font-size:13.5pt; color:#14325c; margin:5mm 0 2mm; text-transform:uppercase; letter-spacing:.04em; break-after:avoid; }}
ol.hacer {{ list-style:none; padding:0; margin:0; }}
ol.hacer li {{ display:flex; gap:9px; margin-bottom:2.2mm; break-inside:avoid; }}
ol.hacer li span.c {{ flex:none; width:25px; height:25px; border-radius:50%; background:#e8590c; color:#fff; font:700 12pt/25px Arial, sans-serif; text-align:center; margin-top:1px; }}
.decir {{ background:#eef3f9; border-left:5px solid #14325c; border-radius:0 7px 7px 0; padding:4mm 5mm; }}
.decir p {{ margin:0 0 3mm; font-size:13pt; line-height:1.55; break-inside:avoid; }}
.decir p:last-child {{ margin-bottom:0; }}
.nota {{ font-size:11.5pt; color:#3f4d5c; border-top:1px dashed #c9d3df; padding-top:3mm; margin-top:4mm; break-inside:avoid; }}
.nota b {{ color:#8a5a00; }}
code {{ font-family: Consolas, 'DejaVu Sans Mono', monospace; font-size:10.5pt; background:#f1f4f8; padding:0 3px; border-radius:3px; }}
.portada .marco {{ background:#14325c; color:#fff; border-radius:10px; padding:22mm 16mm; border-bottom:5px solid #b38b3a; margin-top:30mm; }}
.portada h1 {{ font-family:BSC, sans-serif; font-weight:600; font-size:30pt; margin:0 0 4mm; line-height:1.12; }}
.portada .sub {{ font-size:15pt; opacity:.92; margin:0 0 10mm; }}
.portada .datos {{ font-size:12pt; opacity:.85; }}
.leyenda {{ display:grid; grid-template-columns: 1fr; gap:5mm; margin-top:12mm; }}
.leyenda div {{ border:1px solid #c9d3df; border-radius:8px; padding:4mm 6mm; }}
.leyenda b {{ font-family:BSC, sans-serif; font-weight:600; font-size:14pt; color:#14325c; display:block; margin-bottom:1mm; }}
.dosc {{ display:grid; grid-template-columns:1fr; gap:6mm; margin-top:6mm; }}
.caja {{ border:1px solid #c9d3df; border-radius:8px; padding:5mm 6mm; break-inside:avoid; }}
.caja h2 {{ font-family:BSC, sans-serif; font-weight:600; font-size:15pt; color:#14325c; margin:0 0 3mm; }}
.caja ul {{ margin:0; padding-left:6mm; }}
.caja li {{ margin-bottom:2.5mm; }}
table.mapa {{ width:100%; border-collapse:collapse; font-size:12pt; }}
table.mapa td, table.mapa th {{ border-bottom:1px solid #e1e7ee; padding:2.2mm 2mm; text-align:left; vertical-align:top; }}
table.mapa th {{ font-family:BSC, sans-serif; font-weight:600; color:#14325c; }}
.qa p {{ margin:0 0 4.5mm; break-inside:avoid; }}
.qa b {{ color:#14325c; font-size:13pt; }}
"""

def numero_html(i):
    return f'<span class="c">{i}</span>'

paginas = []
total = sum(len(s['laminas']) for s in ESCENAS)

# Portada
filas = ''.join(f"<tr><td><b>{s['n']}</b></td><td>{e(s['titulo'])}</td><td>{e(s['perfil'])}</td><td>{e(s['tiempo'])}</td></tr>" for s in ESCENAS)
paginas.append(f"""
<section class="pag portada">
  <div class="marco">
    <h1>Demostración del prototipo<br>Seguimiento de estudiantes en riesgo (P-01)</h1>
    <p class="sub">Recorrido guiado para estudiar y exponer: qué pulsar en cada pantalla y cómo explicarlo</p>
    <p class="datos">Arquitectura Orientada al Servicio · Grupo 6 · I.E. Mayor FAP René García Castellano, Ica · Diciembre 2026</p>
  </div>
  <div class="leyenda" style="margin-top:7mm">
    <div><b>Las capturas</b>Son del portal real (versión del 08/12) con datos de demostración. Los números naranjas marcan dónde mirar o pulsar.</div>
    <div><b>Lo que haces</b>Pasos en orden; cada número coincide con la marca naranja de la captura.</div>
    <div><b>Lo que dices</b>Explicación en lenguaje natural para decir con tus palabras. No hace falta leerla.</div>
  </div>
</section>""")

# Preparación y mapa
prep = ''.join(f"<div class='caja'><h2>{e(t)}</h2><ul>{''.join(f'<li>{x}</li>' for x in items)}</ul></div>" for t, items in PREPARAR)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="tit">Antes de empezar</span><span class="meta">Duración total aproximada: <b>12 minutos</b></span></div>
  <div class="dosc">{prep}</div>
</section>""")

paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="tit">El recorrido</span><span class="meta">Dos ventanas: <b>A</b> se proyecta (perfil que actúa) · <b>B</b> al costado (Centro de control)</span></div>
  <div class="caja" style="margin-top:6mm">
    <table class="mapa"><tr><th>#</th><th>Escena</th><th>Pantalla</th><th>Tiempo</th></tr>{filas}<tr><td><b>·</b></td><td>Cierre</td><td>Cualquier pantalla</td><td>30 s</td></tr></table>
  </div>
</section>""")

k = 0
for s in ESCENAS:
    for j, l in enumerate(s['laminas']):
        k += 1
        parte = f" <span style='opacity:.75;font-size:11pt'>({j + 1}/{len(s['laminas'])})</span>" if len(s['laminas']) > 1 else ''
        hacer = ''.join(f'<li>{numero_html(i + 1)}<span>{x}</span></li>' for i, x in enumerate(l['hacer']))
        decir = ''.join(f'<p>{e(x)}</p>' for x in l['decir'])
        nota = f"<div class='nota'><b>Ojo:</b> {l['nota']}</div>" if l.get('nota') else ''
        paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="num">{s['n']}</span><span class="tit">{e(s['titulo'])}{parte}</span><span class="meta">{e(s['perfil'])}<br><b>{e(s['tiempo'])}</b></span></div>
  <div class="foto"><img src="{img(l['img'])}"{(" style=\"max-height:" + l["alto"] + "\"") if l.get("alto") else ""}></div>
  <h3>Lo que haces</h3><ol class="hacer">{hacer}</ol>
  <h3>Lo que dices</h3><div class="decir">{decir}</div>
  {nota}
</section>""")



# Cierre + plan B
plan = ''.join(f'<tr><td><b>{e(a)}</b></td><td>{b}</td></tr>' for a, b in PLAN_B)
cierre = ''.join(f'<p>{e(x)}</p>' for x in CIERRE)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="tit">Cierre</span><span class="meta"><b>30 s</b></span></div>
  <div class="dosc">
    <div><h3>Lo que dices</h3><div class="decir">{cierre}</div></div>
    <div class="caja"><h2>Si algo sale mal en vivo</h2><table class="mapa">{plan}</table></div>
  </div>
</section>""")

qa = ''.join(f'<p><b>{e(q)}</b><br>{e(a)}</p>' for q, a in PREGUNTAS)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="tit">Si el profesor pregunta</span><span class="meta">Respuestas cortas</span></div>
  <div class="caja qa" style="margin-top:6mm">{qa}</div>
</section>""")

# Anexo: vista técnica
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="tit">Anexo · Si piden ver los identificadores</span><span class="meta">Vista técnica (cabecera)</span></div>
  <div>
    <div class="foto"><img src="{img('24_vista_tecnica')}" style="max-height:78mm"></div>
    <div>
      <div class="foto"><img src="{img('25_vista_tecnica_detalle')}" style="max-height:62mm"></div>
      <div><h3>Lo que haces</h3><ol class="hacer">
        <li>{numero_html(1)}<span>Marca <b>Vista técnica</b> en la cabecera.</span></li>
        <li>{numero_html(2)}<span>Aparecen las reglas que se activaron (RN-03, RN-06…).</span></li>
        <li>{numero_html(3)}<span>El historial indica el contrato usado (C-04 al registrar el caso). Al final del caso, “Detalles técnicos”: versión, Correlation ID e Idempotency-Key.</span></li>
      </ol></div>
      <div class="decir"><p>Estos son los mismos identificadores del informe: servicios SRV-01 a SRV-08, contratos C-01 a C-08, reglas RN y errores E. Los tenemos ocultos por defecto porque el docente o el tutor no los necesitan, pero cualquier dato de la pantalla se puede rastrear hasta su contrato y su registro.</p></div>
    </div>
  </div>
</section>""")

doc = f'<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Demostración del prototipo P-01 · Recorrido guiado</title><style>{css}</style></head><body>{"".join(paginas)}</body></html>'
(AQUI / 'guion.html').write_text(doc, encoding='utf-8')

js = """
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/npm-tools/node_modules/playwright'); } const { chromium } = pw;
(async () => { const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); const p = await b.newPage();
await p.goto('file://' + process.argv[2]); await p.waitForTimeout(800); \n
await p.pdf({ path: process.argv[3], preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<div></div>',
footerTemplate: `<div style="width:100%;font-family:Arial,sans-serif;font-size:7pt;color:#7a8796;padding:0 13mm;display:flex;justify-content:space-between"><span>Demostración del prototipo P-01 · Grupo 6</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
await b.close(); })();"""
(AQUI / '_pdf.js').write_text(js, encoding='utf-8')
salida = AQUI.parent / 'Guion_demostracion_P01.pdf'  # documentacion/06_Apoyo_del_equipo/
subprocess.run(['node', str(AQUI / '_pdf.js'), str(AQUI / 'guion.html'), str(salida)], check=True)
print('PDF:', salida)
