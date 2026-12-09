"""Arma el HTML del recorrido guiado y lo imprime a PDF con Chrome (Playwright)."""
import html, pathlib, subprocess, sys
sys.path.insert(0, str(pathlib.Path(__file__).parent))
from contenido import PARTE1, ESCENAS, CIERRE, PREGUNTAS, GLOSARIO, PREPARAR, PLAN_B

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
.foto img {{ max-width:100%; max-height:84mm; border:1px solid #c9d3df; border-radius:6px; box-shadow:0 1px 4px rgba(20,50,92,.12); }}
h3 {{ font-family:BSC, sans-serif; font-weight:600; font-size:13pt; color:#14325c; margin:3.5mm 0 1.5mm; text-transform:uppercase; letter-spacing:.04em; break-after:avoid; }}
ol.hacer {{ list-style:none; padding:0; margin:0; }}
ol.hacer li {{ display:flex; gap:9px; margin-bottom:1.6mm; break-inside:avoid; font-size:12pt; line-height:1.4; }}
ol.hacer li span.c {{ flex:none; width:25px; height:25px; border-radius:50%; background:#e8590c; color:#fff; font:700 12pt/25px Arial, sans-serif; text-align:center; margin-top:1px; }}
.decir {{ background:#eef3f9; border-left:5px solid #14325c; border-radius:0 7px 7px 0; padding:3mm 4.5mm; }}
.decir p {{ margin:0 0 2.4mm; font-size:12pt; line-height:1.45; break-inside:avoid; }}
.decir p:last-child {{ margin-bottom:0; }}
.nota {{ font-size:11.5pt; color:#3f4d5c; border-top:1px dashed #c9d3df; padding-top:3mm; margin-top:4mm; break-inside:avoid; }}
.nota b {{ color:#8a5a00; }}
code {{ font-family: Consolas, 'DejaVu Sans Mono', monospace; font-size:10.5pt; background:#f1f4f8; padding:0 3px; border-radius:3px; }}
.portada .marco {{ background:#14325c; color:#fff; border-radius:10px; padding:16mm 14mm; border-bottom:5px solid #b38b3a; margin-top:14mm; }}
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
.cap {{ line-height:1.42; }}
.cap p, .cap li {{ font-size:11.8pt; margin-top:0; margin-bottom:2.2mm; }}
.cap ul {{ padding-left:6mm; margin:2mm 0 3mm; }}
.cap li {{ margin-bottom:1.2mm; }}
h4 {{ font-family:BSC, sans-serif; font-weight:600; font-size:13.5pt; color:#14325c; margin:3.5mm 0 1.5mm; break-after:avoid; }}
.idea {{ background:#fdf6e7; border-left:5px solid #b38b3a; border-radius:0 7px 7px 0; padding:2.8mm 4.5mm; margin:3mm 0; font-size:11.5pt; break-inside:avoid; }}
.idea b:first-child {{ display:block; font-family:BSC, sans-serif; font-weight:600; font-size:13pt; color:#7a5a12; margin-bottom:1mm; }}
.ej {{ background:#eef3f9; border-radius:7px; padding:2.8mm 4.5mm; margin:3mm 0; break-inside:avoid; line-height:1.55; font-size:11.5pt; }}
table.t {{ width:100%; border-collapse:collapse; font-size:10.8pt; margin:2.5mm 0 3mm; }}
table.t th {{ background:#14325c; color:#fff; font-family:BSC, sans-serif; font-weight:600; text-align:left; padding:1.5mm 2.2mm; }}
table.t td {{ border-bottom:1px solid #dfe6ee; padding:1.4mm 2.2mm; vertical-align:top; line-height:1.32; }}
table.t tr {{ break-inside:avoid; }}
table.t small {{ color:#5a6878; }}
.flujo .paso {{ display:flex; gap:4mm; margin-bottom:2mm; break-inside:avoid; }}
.flujo .paso > span {{ flex:none; width:9mm; height:9mm; border-radius:50%; background:#14325c; color:#fff; font:700 13pt/9mm Arial,sans-serif; text-align:center; }}
.flujo .paso > div {{ border:1px solid #c9d3df; border-radius:7px; padding:1.8mm 3.5mm; flex:1; font-size:11.5pt; }}
.flujo .paso.alt > span {{ background:#c0392b; }}
.flujo .paso.alt > div {{ border-color:#e3b4ae; background:#fcf1ef; }}
.dos {{ display:grid; grid-template-columns:1fr 1fr; gap:5mm; margin:3mm 0; }}
.dos .caja p {{ font-size:11pt; margin:0 0 2mm; }}
.dos .caja {{ padding:4mm 4.5mm; }}
.dos .caja h2 {{ font-size:13pt; }}
.ves {{ border:1px solid #c9d3df; border-radius:7px; padding:2.4mm 4.5mm; margin-top:3mm; font-size:11.5pt; line-height:1.4; background:#fafbfd; break-inside:avoid; }}
.ves b.t {{ font-family:BSC, sans-serif; font-weight:600; color:#14325c; text-transform:uppercase; letter-spacing:.04em; font-size:11pt; display:block; margin-bottom:1mm; }}
.parte .marco {{ background:#14325c; color:#fff; border-radius:10px; padding:16mm 14mm; border-bottom:5px solid #b38b3a; margin-top:55mm; }}
.parte .n {{ font-family:BSC, sans-serif; font-weight:600; font-size:14pt; color:#e8c983; letter-spacing:.1em; text-transform:uppercase; }}
.parte h1 {{ font-family:BSC, sans-serif; font-weight:600; font-size:28pt; margin:2mm 0 4mm; }}
.parte p {{ font-size:13pt; opacity:.92; margin:0; }}
table.ind td, table.ind th {{ padding:1.1mm 2mm; font-size:11pt; }}
table.gl td:first-child {{ width:32%; font-weight:600; color:#14325c; }}
"""

def numero_html(i):
    return f'<span class="c">{i}</span>'

paginas = []
total = sum(len(s['laminas']) for s in ESCENAS)

# Portada
paginas.append(f"""
<section class="pag portada">
  <div class="marco">
    <h1>Entender y presentar el prototipo<br>Seguimiento de estudiantes en riesgo (P-01)</h1>
    <p class="sub">Guía desde cero: qué es el sistema, cómo funciona y cómo demostrarlo paso a paso</p>
    <p class="datos">Arquitectura Orientada al Servicio · Grupo 6 · I.E. Mayor FAP René García Castellano, Ica · Diciembre 2026</p>
  </div>
  <div class="leyenda" style="margin-top:7mm">
    <div><b>Parte 1 · Entender el sistema</b>Para leer con calma antes de exponer. Explica el proyecto como si lo vieras por primera vez, sin tecnicismos y con ejemplos.</div>
    <div><b>Parte 2 · La demostración</b>Cada página tiene una captura del portal real, <i>lo que estás viendo</i>, <i>lo que haces</i> (los números coinciden con las marcas naranjas) y <i>lo que dices</i>, para decirlo con tus palabras.</div>
    <div><b>Parte 3 · Preguntas, glosario y plan B</b>Respuestas cortas a lo que suele preguntar el profesor y el significado de cada término técnico.</div>
  </div>
</section>""")

# Índice
ind1 = ''.join(f"<tr><td>1.{i + 1}</td><td>{e(c['titulo'])}</td></tr>" for i, c in enumerate(PARTE1))
ind2 = ''.join(f"<tr><td>2.{s['n']}</td><td>{e(s['titulo'])} <small style='color:#5a6878'>· {e(s['perfil'])} · {e(s['tiempo'])}</small></td></tr>" for s in ESCENAS)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="tit">Contenido</span><span class="meta">Demostración completa: <b>unos 12 minutos</b></span></div>
  <div style="margin-top:5mm"><table class="mapa ind">
    <tr><th colspan="2">Parte 1 · Entender el sistema desde cero</th></tr>{ind1}
    <tr><th colspan="2" style="padding-top:5mm">Parte 2 · La demostración paso a paso</th></tr>
    <tr><td>2.0</td><td>Antes de empezar</td></tr>{ind2}<tr><td>·</td><td>Cierre</td></tr>
    <tr><th colspan="2" style="padding-top:5mm">Parte 3 · Para estar preparado</th></tr>
    <tr><td>3.1</td><td>Si el profesor pregunta</td></tr><tr><td>3.2</td><td>Glosario: los términos técnicos en palabras simples</td></tr><tr><td>3.3</td><td>Si algo sale mal en vivo</td></tr>
  </table></div>
</section>""")

def divisor(n, titulo, texto):
    paginas.append(f"""
<section class="pag parte"><div class="marco"><div class="n">Parte {n}</div><h1>{titulo}</h1><p>{texto}</p></div></section>""")

# Parte 1
divisor(1, 'Entender el sistema desde cero', 'Qué problema resuelve, quién lo usa, cómo avanza un caso y por qué decimos que es una arquitectura orientada a servicios. Léela antes de ensayar la demostración.')
for i, c in enumerate(PARTE1):
    paginas.append(f"""
<section class="pag cap">
  <div class="cab"><span class="num">1.{i + 1}</span><span class="tit">{e(c['titulo'])}</span></div>
  <div style="margin-top:4mm">{c['html']}</div>
</section>""")

# Parte 2
divisor(2, 'La demostración paso a paso', 'Se usan dos ventanas del navegador: la <b>A</b> se proyecta y en ella actúa cada perfil; la <b>B</b>, al costado, muestra el Centro de control del administrador, donde se ve en vivo lo que pasa por dentro.')
prep = ''.join(f"<div class='caja'><h2>{e(t)}</h2><ul>{''.join(f'<li>{x}</li>' for x in items)}</ul></div>" for t, items in PREPARAR)
filas = ''.join(f"<tr><td><b>{s['n']}</b></td><td>{e(s['titulo'])}</td><td>{e(s['perfil'])}</td><td>{e(s['tiempo'])}</td></tr>" for s in ESCENAS)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="num">2.0</span><span class="tit">Antes de empezar</span><span class="meta">Duración total aproximada: <b>12 minutos</b></span></div>
  <div class="dosc">{prep}</div>
  <div class="caja" style="margin-top:6mm"><h2>El recorrido</h2>
    <table class="mapa"><tr><th>#</th><th>Escena</th><th>Pantalla</th><th>Tiempo</th></tr>{filas}<tr><td><b>·</b></td><td>Cierre</td><td>Cualquier pantalla</td><td>30 s</td></tr></table>
  </div>
</section>""")

for s in ESCENAS:
    for j, l in enumerate(s['laminas']):
        parte = f" <span style='opacity:.75;font-size:11pt'>({j + 1}/{len(s['laminas'])})</span>" if len(s['laminas']) > 1 else ''
        hacer = ''.join(f'<li>{numero_html(i + 1)}<span>{x}</span></li>' for i, x in enumerate(l['hacer']))
        decir = ''.join(f'<p>{e(x)}</p>' for x in l['decir'])
        nota = f"<div class='nota'><b>Ojo:</b> {l['nota']}</div>" if l.get('nota') else ''
        ves = f"<div class='ves'><b class='t'>Lo que estás viendo</b>{l['ves']}</div>" if l.get('ves') else ''
        paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="num">{s['n']}</span><span class="tit">{e(s['titulo'])}{parte}</span><span class="meta">{e(s['perfil'])}<br><b>{e(s['tiempo'])}</b></span></div>
  <div class="foto"><img src="{img(l['img'])}"{(" style=\"max-height:" + l["alto"] + "\"") if l.get("alto") else ""}></div>
  {ves}
  <h3>Lo que haces</h3><ol class="hacer">{hacer}</ol>
  <h3>Lo que dices</h3><div class="decir">{decir}</div>
  {nota}
</section>""")

cierre = ''.join(f'<p>{e(x)}</p>' for x in CIERRE)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="tit">Cierre</span><span class="meta"><b>30 s</b></span></div>
  <h3>Lo que dices</h3><div class="decir">{cierre}</div>
</section>""")

# Parte 3
divisor(3, 'Para estar preparado', 'Preguntas frecuentes con respuestas cortas, los términos técnicos explicados en palabras simples y qué hacer si algo falla en vivo.')
qa = ''.join(f'<p><b>{e(q)}</b><br>{e(a)}</p>' for q, a in PREGUNTAS)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="num">3.1</span><span class="tit">Si el profesor pregunta</span><span class="meta">Respuestas cortas</span></div>
  <div class="qa" style="margin-top:5mm">{qa}</div>
</section>""")
plan = ''.join(f'<tr><td><b>{e(a)}</b></td><td>{b}</td></tr>' for a, b in PLAN_B)
gl = ''.join(f'<tr><td>{e(t)}</td><td>{e(d)}</td></tr>' for t, d in GLOSARIO)
paginas.append(f"""
<section class="pag">
  <div class="cab"><span class="num">3.2</span><span class="tit">Glosario</span><span class="meta">Los términos técnicos<br>en palabras simples</span></div>
  <table class="t gl" style="margin-top:5mm"><tr><th>Término</th><th>Qué significa</th></tr>{gl}</table>
  <div class="cab" style="margin-top:7mm;break-before:auto"><span class="num">3.3</span><span class="tit">Si algo sale mal en vivo</span></div>
  <div class="caja" style="margin-top:4mm"><table class="mapa">{plan}</table></div>
</section>""")


doc = f'<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Entender y presentar el prototipo P-01</title><style>{css}</style></head><body>{"".join(paginas)}</body></html>'
(AQUI / 'guion.html').write_text(doc, encoding='utf-8')

js = """
let pw; try { pw = require('playwright'); } catch { pw = require('/opt/npm-tools/node_modules/playwright'); } const { chromium } = pw;
(async () => { const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); const p = await b.newPage();
await p.goto('file://' + process.argv[2]); await p.waitForTimeout(800); \n
await p.pdf({ path: process.argv[3], preferCSSPageSize: true, printBackground: true, displayHeaderFooter: true, headerTemplate: '<div></div>',
footerTemplate: `<div style="width:100%;font-family:Arial,sans-serif;font-size:7pt;color:#7a8796;padding:0 13mm;display:flex;justify-content:space-between"><span>Entender y presentar el prototipo P-01 · Grupo 6</span><span><span class="pageNumber"></span> / <span class="totalPages"></span></span></div>` });
await b.close(); })();"""
(AQUI / '_pdf.js').write_text(js, encoding='utf-8')
salida = AQUI.parent / 'Guion_demostracion_P01.pdf'  # documentacion/06_Apoyo_del_equipo/
subprocess.run(['node', str(AQUI / '_pdf.js'), str(AQUI / 'guion.html'), str(salida)], check=True)
print('PDF:', salida)
