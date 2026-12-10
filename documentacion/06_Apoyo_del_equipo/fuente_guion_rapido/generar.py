"""Genera Guion_rapido_exposicion_P01.pdf (guion corto de la demostración en vivo, letra grande).
Uso: python3 generar.py   (necesita node con playwright, o CHROME_PATH). Las capturas salen de capturar.js."""
import pathlib, subprocess, html

AQUI = pathlib.Path(__file__).resolve().parent
SALIDA = AQUI.parent / 'Guion_rapido_exposicion_P01.pdf'

ANTES = [
    'Encender la demo: en la laptop (<code>npm run tunel</code>, o <code>npm start</code> + túnel) o en el VPS (<code>soa-demo estado</code> para ver el enlace). Usar una <b>contraseña distinta</b> a la que figura en la documentación y pasarla solo al docente.',
    'Abrir el enlace en el navegador del proyector, con zoom al 100 %.',
    'Ingresar como <b>Administrador del sistema</b> y pulsar <b>↺ Reiniciar</b> → <b>Reiniciar</b> (solo el administrador ve ese botón). Todo vuelve a los datos iniciales.',
    'Si se va a mostrar el rechazo de datos (opcional en la escena 1), descargar antes el archivo de prueba desde <code>&lt;enlace&gt;/ejemplos/lote_con_errores_E-02.csv</code>.',
    'Decidir el sonido: <b>🔊</b> si el aula lo permite, <b>🔇</b> si no. El botón está en la cabecera.',
    'Para cambiar de perfil se usa el selector <b>Ver como</b> de la cabecera; no hace falta cerrar sesión.',
    '<b>Ojo:</b> los dos estudiantes que reciben caso nuevo cambian en cada ensayo. Usa los nombres que muestre el resultado del envío.',
]

ESCENAS = [
    {
        'n': 1, 'titulo': 'El docente envía los datos del periodo', 'perfil': 'Docente', 'color': '#1c7ed6', 'tiempo': '1,5 min',
        'img': ['02_tabla', '03_enviado'],
        'hacer': [
            '<b>Ver como → Docente de 3.° B y 3.° C</b>. Sección <b>3.° B</b>.',
            'Pulsar <b>Llenar con datos de ejemplo</b>: la tabla se completa con faltas, tardanzas y cursos con C.',
            'Pulsar <b>Enviar datos del periodo</b> y luego <b>Enviar actualización</b> (ya había un envío de ejemplo de esta sección).',
            'Caen papelitos. Leer en voz alta la línea <b>“Con riesgo medio o alto, se avisó a su tutor…: A, B”</b>. <b>A</b> (riesgo alto) lo atenderá el tutor; <b>B</b> (riesgo medio) se derivará a psicología.',
            '<i>Opcional (30 s), validación:</i> pestaña <b>Subir archivo</b> → elegir <code>lote_con_errores_E-02.csv</code> → <b>Enviar</b>. El sistema rechaza la carga y dice qué filas están mal y por qué; no se registra nada.',
        ],
        'decir': [
            'El docente solo registra lo que ya conoce: faltas sin justificar, tardanzas y cursos con nota C. No calcula ningún riesgo.',
            'Al enviar, el sistema evalúa a cada estudiante con las reglas acordadas por tutoría y orientación, y abre un caso con responsable y plazo para quien lo necesita.',
        ],
    },
    {
        'n': 2, 'titulo': 'El tutor recibe el aviso y atiende él mismo (caso A)', 'perfil': 'Tutor', 'color': '#2f9e44', 'tiempo': '1,5 min',
        'img': ['04_tutor', '06_atencion'],
        'hacer': [
            '<b>Ver como → Tutor de 3.° B</b>. Mostrar la campana de <b>Avisos</b> con número y la lista <b>Atender primero</b>: aparecen A y B con su plazo.',
            'Abrir el caso de <b>A</b>. Mostrar <b>¿Por qué se abrió?</b> (sus números) y <b>Plazo</b> (3 días hábiles si es alto).',
            'En <b>¿Qué hizo con el estudiante?</b> → <b>Registrar atención</b>: tipo <b>Entrevista</b>, qué se conversó y acuerdos. <b>Guardar atención</b>.',
            'El caso pasa a <b>En atención</b> y aparece en <b>Atenciones registradas</b>.',
        ],
        'decir': [
            'El tutor no tiene que revisar listas: el sistema le avisa y le ordena los casos por urgencia.',
            'Si lo puede resolver en tutoría, registra la atención y los acuerdos. Desde ahí el sistema revisa sus datos cada 15 días y cierra el caso solo cuando hay mejora sostenida.',
        ],
    },
    {
        'n': 3, 'titulo': 'El tutor deriva a psicología (caso B)', 'perfil': 'Tutor', 'color': '#2f9e44', 'tiempo': '1 min',
        'img': ['07a_derivar'],
        'hacer': [
            'Pulsar <b>← Volver</b> y abrir el caso de <b>B</b>.',
            'Pestaña <b>Derivar a orientación</b>. Escribir el motivo, por ejemplo: <i>“El estudiante manifiesta problemas familiares que requieren apoyo psicológico.”</i>',
            'Pulsar el botón rojo <b>Derivar a orientación</b>. El caso pasa a <b>Derivado</b>; orientación y dirección reciben un aviso.',
        ],
        'decir': [
            'Cuando el caso supera lo que se puede atender en tutoría, el tutor lo deriva con un motivo. No se pierde nada: el historial viaja con el caso.',
        ],
    },
    {
        'n': 4, 'titulo': 'Orientación (psicología) atiende y cierra', 'perfil': 'Orientación', 'color': '#7048e8', 'tiempo': '1,5 min',
        'img': ['08_orientacion', '09_cerrado'],
        'hacer': [
            '<b>Ver como → Orientación (psicología)</b>. En <b>Casos derivados</b> aparece <b>B</b>.',
            'Abrir el caso. <b>Registrar atención</b> (tipo Atención especializada) con lo conversado y acuerdos. <b>Guardar atención</b>.',
            'Pestaña <b>Cerrar caso</b>: escribir el resultado y pulsar <b>Cerrar caso</b>. Caen papelitos.',
            'Mostrar el <b>Historial</b>: Sin atender → Derivado → Cerrado, con quién y cuándo.',
        ],
        'decir': [
            'Orientación solo ve los casos que le derivaron. No puede cerrar un caso sin registrar antes su atención: así siempre queda constancia de lo que se hizo.',
        ],
    },
    {
        'n': 5, 'titulo': 'La dirección supervisa y decide', 'perfil': 'Equipo directivo', 'color': '#0c8599', 'tiempo': '1,5 min',
        'img': ['10_panel', '11_asignado'],
        'hacer': [
            '<b>Ver como → Equipo directivo</b>. En el <b>Panel</b>: del dato a la atención (cuántos evaluados, con alerta, con caso, atendidos, derivados), casos por sección y por situación, y últimos avisos.',
            'Pulsar el aviso amarillo <b>“1 estudiante sin tutor asignado”</b> (o ir a <b>Estudiantes</b>) y pulsar <b>Asignar</b> junto a Antonella.',
            'Ir a <b>Casos</b>: filtros por situación, nivel y sección, y <b>Descargar lista (Excel)</b>.',
        ],
        'decir': [
            'La dirección ve toda la institución en una pantalla y se entera si algo se atrasa.',
            'Un estudiante sin tutor no se evalúa, porque nadie sería responsable de su caso. La dirección lo resuelve aquí mismo.',
        ],
    },
    {
        'n': 6, 'titulo': 'Administración: el sistema por dentro', 'perfil': 'Administrador', 'color': '#e8590c', 'tiempo': '2 min',
        'img': ['14_falla', '15_recorrido'],
        'hacer': [
            '<b>Ver como → Administrador del sistema</b>. <b>Centro de control</b>: 11/11 partes funcionando y el diagrama en vivo.',
            'En <b>Pruebas de contingencia</b> marcar <b>Mensajería interna caída</b>: aparece <b>Incidente en curso</b>, el BUS marcado <b>CON FALLA</b> y 10/11.',
            'Desmarcarla: <b>Incidente resuelto</b>. Los avisos guardados salen solos.',
            'Ir a <b>Trazabilidad</b>, escribir el código de <b>A</b> (por ejemplo <b>0456</b>) y pulsar Enter: aparece todo su recorrido, paso a paso.',
            '<b>Solicitud y respuesta</b> (lo pide la pauta): en el recorrido, señalar una línea “Llamada a servicio” con <code>contrato=C-04</code>, el destino, el resultado (por ejemplo 201) y la duración en milisegundos: es la solicitud del orquestador al registro de casos y su respuesta.',
            'Terminar en <b>Auditoría</b>: quién hizo qué y cuándo, sin poder borrarse.',
        ],
        'decir': [
            '<b>Esta falla la provocamos a propósito para la demostración; la reacción del sistema es real.</b> El sistema está hecho de partes independientes que se hablan entre sí. Si una falla, el resto sigue y lo pendiente se guarda para después.',
            'Cada operación lleva un identificador que permite reconstruir su recorrido completo. Por eso el administrador no ve nombres de estudiantes: solo códigos.',
        ],
    },
    {
        'n': 7, 'titulo': '(Opcional) Cuentas y soporte: un tutor nuevo', 'perfil': 'Administrador → tutor nuevo', 'color': '#2f9e44', 'tiempo': '1,5 min',
        'img': ['17_cuentas', '19_activar'],
        'hacer': [
            'Como administrador, menú <b>Cuentas</b>: escribir el nombre, elegir <b>Tutor o tutora de aula</b> y la sección <b>3.° C</b>, y pulsar <b>Crear cuenta</b>. Aparece el usuario (por ejemplo <b>tutor021</b>) y el <b>código de activación</b>.',
            'Pulsar <b>Salir</b>. Mostrar el ingreso: escudo, usuario y contraseña, <b>Ingreso rápido</b>, <b>¿Olvidó su contraseña?</b>, <b>Solicitar una cuenta</b> y <b>Soporte y ayuda</b>.',
            '<b>Activar mi cuenta nueva</b>: usuario, código y una contraseña propia → <b>Guardar contraseña</b>. Ingresar con esa contraseña: entra como tutor de 3.° C.',
            'Si sobra tiempo: <b>Soporte y ayuda</b> → crear un ticket; como administrador, verlo en <b>Mesa de ayuda</b>.',
        ],
        'decir': [
            'Un docente o tutor nuevo no se registra solo: lo da de alta el administrador o lo aprueba desde una solicitud. La contraseña nunca la ve nadie: la persona la elige con un código de un solo uso que le llega al correo.',
            'Al crearse la cuenta, el servicio de identidad publica un evento y el servicio de estudiantes agrega al tutor a su catálogo, sin llamarse entre sí. <b>El correo y Jira están simulados</b> en el prototipo y así lo declaramos.',
        ],
    },
]

PLAN_B = [
    ('El enlace no abre o da 502', 'La web se apagó: encenderla de nuevo (<code>npm start</code> o <code>soa-demo reiniciar</code>) y recargar el mismo enlace. Si no hay internet, proyectar <code>http://localhost:3000</code>.'),
    ('No aparece la línea “se avisó a su tutor”', 'Pulsar otra vez <b>Llenar con datos de ejemplo</b> y <b>Enviar actualización</b>. Si sigue igual, <b>↺ Reiniciar</b> y repetir.'),
    ('No se ve el código de activación', 'Está en <b>Cuentas</b>, en el recuadro verde y en <b>Correos de cuenta enviados</b>. <b>Reenviar código</b> manda otro.'),
    ('Se hizo algo por error', '<b>↺ Reiniciar</b> vuelve a los datos iniciales en unos segundos.'),
    ('El aula es silenciosa', 'Botón <b>🔇</b> en la cabecera.'),
]


def bloque(e):
    imgs = ''.join(f'<img src="capturas/{n}.jpg" alt="">' for n in e['img'])
    hacer = ''.join(f'<li>{x}</li>' for x in e['hacer'])
    decir = ''.join(f'<p>{x}</p>' for x in e['decir'])
    return f'''<section class="escena" style="--c:{e['color']}">
  <header><span class="num">{e['n']}</span><div><h2>{e['titulo']}</h2><p><span class="perfil">{e['perfil']}</span> · {e['tiempo']}</p></div></header>
  <h3>Lo que haces</h3><ol>{hacer}</ol>
  <div class="decir"><h3>Lo que dices</h3>{decir}</div>
  <div class="imgs">{imgs}</div>
</section>'''


def main():
    total = '≈ 9 min (+1,5 opcional)'
    cuerpo = f'''<section class="portada">
  <div class="banderines"></div>
  <h1>Guion rápido de la exposición</h1>
  <p class="sub">Demostración en vivo del prototipo P-01 · Seguimiento de estudiantes en riesgo<br>I.E. Mayor FAP René García Castellano · Grupo 6 · {total}</p>
  <div class="ruta"><span style="--c:#1c7ed6">Docente envía datos</span>→<span style="--c:#2f9e44">Tutor atiende un caso</span>→<span style="--c:#2f9e44">Tutor deriva otro</span>→<span style="--c:#7048e8">Psicología atiende y cierra</span>→<span style="--c:#0c8599">Dirección supervisa</span>→<span style="--c:#e8590c">Administración por dentro</span></div>
  <h2>Antes de empezar (5 minutos antes)</h2><ol class="antes">{''.join(f'<li>{x}</li>' for x in ANTES)}</ol>
  <p class="nota">Recorrido probado de punta a punta el 09/12/2026 (las capturas son de ese ensayo). Se completa en menos de dos minutos si solo se hacen los clics; el resto del tiempo es para explicar.</p>
</section>
{''.join(bloque(e) for e in ESCENAS)}
<section class="escena final" style="--c:#14325c">
  <header><span class="num">✓</span><div><h2>Cierre y plan B</h2><p>30 segundos</p></div></header>
  <div class="decir"><h3>Frase de cierre</h3><p>Vimos el proceso completo: el dato del docente se convirtió en un caso con responsable, el tutor actuó o derivó, psicología cerró con constancia, la dirección supervisó y el sistema mostró que resiste fallas y deja rastro de todo. <b>Ninguna alerta sin responsable.</b></p></div>
  <h3>Si algo sale mal</h3>
  <table>{''.join(f'<tr><th>{html.escape(a)}</th><td>{b}</td></tr>' for a, b in PLAN_B)}</table>
</section>'''
    css = (AQUI / 'estilo.css').read_text(encoding='utf-8')
    (AQUI / 'guion.html').write_text(f'<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>Guion rápido de la exposición</title><style>{css}</style></head><body>{cuerpo}</body></html>', encoding='utf-8')
    js = """
let chromium; try { ({ chromium } = require('playwright')); } catch { ({ chromium } = require('/opt/npm-tools/node_modules/playwright')); }
(async () => { const b = await chromium.launch({ executablePath: process.env.CHROME_PATH || undefined }); const p = await b.newPage();
await p.goto('file://' + process.argv[2]); await p.waitForTimeout(500);
await p.pdf({ path: process.argv[3], format: 'A4', printBackground: true, margin: { top: '14mm', bottom: '16mm', left: '14mm', right: '14mm' },
displayHeaderFooter: true, headerTemplate: '<div></div>', footerTemplate: '<div style="width:100%;font-size:9pt;color:#5d6b7c;padding:0 14mm;display:flex;justify-content:space-between;font-family:sans-serif"><span>Guion rápido de la exposición · P-01 · Grupo 6</span><span><span class=pageNumber></span> / <span class=totalPages></span></span></div>' });
await b.close(); })();"""
    (AQUI / '_pdf.js').write_text(js, encoding='utf-8')
    subprocess.run(['node', str(AQUI / '_pdf.js'), str(AQUI / 'guion.html'), str(SALIDA)], check=True)
    (AQUI / '_pdf.js').unlink()
    print('PDF generado:', SALIDA)


if __name__ == '__main__':
    main()
