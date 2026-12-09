# Contenido de la guía para entender y presentar el prototipo P-01 (Grupo 6).
# Versión 09/12: pensada para alguien que ve el proyecto por primera vez.
# Parte 1: entender el sistema desde cero (sin tecnicismos).
# Parte 2: la demostración paso a paso (captura + qué estás viendo + qué haces + qué dices).
# Parte 3: preguntas, glosario y plan B.
# En "hacer", el orden importa: cada punto coincide con la marca naranja numerada de la captura.

# ---------------------------------------------------------------- PARTE 1
PARTE1 = [
  {
    'titulo': 'El problema que resolvemos',
    'html': """
<p>El proyecto es para la <b>I.E. Mayor FAP René García Castellano</b>, un colegio de la Fuerza Aérea en Ica. Como en muchos colegios, cuando un estudiante empieza a faltar o a bajar sus notas, la información está <b>dispersa</b>:</p>
<ul>
  <li>las faltas y tardanzas las anota cada docente en su registro;</li>
  <li>las notas están en otra parte (Cubicol, la plataforma académica de los colegios FAP);</li>
  <li>lo que conversa el tutor con el estudiante queda en un cuaderno o en un Excel;</li>
  <li>si el caso pasa a psicología, lo que hace la psicóloga queda en otro lugar.</li>
</ul>
<p>El resultado es que <b>el problema se detecta tarde</b>, a veces al final del bimestre, cuando ya no hay mucho que hacer. Además, nadie tiene claro <b>quién</b> debe atender a ese estudiante ni <b>hasta cuándo</b>, no hay un historial único y los reportes para la dirección se arman a mano.</p>
<div class="idea"><b>La idea en una frase</b>Una plataforma donde el docente registra los datos de la semana, el sistema detecta solo a los estudiantes en riesgo, abre un caso con un responsable y un plazo, y vigila que se atienda y se haga seguimiento hasta que el estudiante mejore.</div>
<p>A todo ese recorrido el curso lo llama <b>proceso P-01</b>: <i>identificación, atención y seguimiento de estudiantes en riesgo escolar</i>. “P-01” es solo su código, como el número de un trámite.</p>
<h4>¿Qué pide el curso?</h4>
<p>En los avances anteriores (APF1, APF2 y APF3) el grupo <b>diseñó</b> la solución en papel: el proceso dibujado como diagrama (BPMN), los servicios, las reglas y los errores posibles. En el <b>Proyecto Final</b> se pide algo más: un <b>prototipo que funcione</b> y que demuestre que ese diseño se puede llevar a la práctica. Eso es lo que vas a presentar.</p>
""",
  },
  {
    'titulo': 'Quién usa el sistema',
    'html': """
<p>Hay seis perfiles. Todos entran por la misma página, pero cada uno ve <b>solo lo que necesita para su trabajo</b>. Los estudiantes y sus familias <b>no</b> entran al sistema.</p>
<table class="t">
<tr><th>Perfil (usuario de prueba)</th><th>Qué hace</th><th>Qué NO puede hacer</th></tr>
<tr><td><b>Docente</b><br><small>docente01</small></td><td>Cada semana registra, por sección, las <b>faltas sin justificar</b>, las <b>tardanzas</b> y cuántos <b>cursos tiene con nota C</b> cada estudiante.</td><td>No ve casos ni decide el riesgo.</td></tr>
<tr><td><b>Tutor</b><br><small>tutor014 (3.° B), tutor020 (3.° C)</small></td><td>Es el usuario principal. Recibe los casos de <b>su sección</b>, atiende al estudiante y registra cada atención (entrevista, llamada, tutoría, reunión con la familia). Si el problema lo supera, lo <b>deriva</b> a Orientación. También es docente: con un clic cambia de rol.</td><td>No ve otras secciones. No cierra casos.</td></tr>
<tr><td><b>Orientación</b> (psicología)<br><small>orienta01</small></td><td>Recibe <b>solo los casos derivados</b>. Registra sus sesiones (lo que escribe es reservado) y <b>cierra el caso</b> con el resultado.</td><td>No ve los casos que no le derivaron.</td></tr>
<tr><td><b>Equipo directivo</b><br><small>director01</small></td><td>Supervisa: ve un panel con cifras (casos abiertos, vencidos, atendidos a tiempo, derivados), <b>asigna tutor</b> a quien no tiene y puede derivar un caso.</td><td>No atiende casos. No lee lo que escribe Orientación.</td></tr>
<tr><td><b>Administrador del sistema</b><br><small>admin01</small></td><td>Cuida que el sistema funcione: Centro de control, Trazabilidad y Auditoría. En la demostración, también provoca fallas para mostrar cómo responde el sistema.</td><td>No ve nombres ni datos de estudiantes.</td></tr>
</table>
<p>La contraseña de prueba es la que el grupo pone al encender la web (por ejemplo <code>UnaClaveDelGrupo</code>). En la cabecera hay un selector <b>“Ver como”</b> que permite cambiar de perfil sin volver a escribirla; es una comodidad para la demostración.</p>
""",
  },
  {
    'titulo': 'El recorrido de un caso, contado como una historia',
    'html': """
<p>Sigamos a un estudiante inventado, <b>Thiago</b>, de 3.° B. Así se entiende el sistema completo:</p>
<div class="flujo">
  <div class="paso"><span>1</span><div><b>El viernes, el docente registra la semana.</b> Entra, elige 3.° B y escribe que Thiago tiene 4 faltas sin justificar, 0 tardanzas y 2 cursos con C. Pulsa “Enviar”. No calcula nada: solo registra lo que ya sabe.</div></div>
  <div class="paso"><span>2</span><div><b>El sistema revisa a cada estudiante.</b> Primero comprueba que Thiago esté matriculado y que tenga tutor (si no tuviera tutor, no habría a quién darle el caso). Luego mira si los datos están completos y son recientes.</div></div>
  <div class="paso"><span>3</span><div><b>El sistema calcula el riesgo</b> con las reglas del colegio (página siguiente). Thiago tiene dos señales medias a la vez (faltas y cursos con C), y la regla dice que dos señales medias juntas suben a <b>riesgo alto</b>.</div></div>
  <div class="paso"><span>4</span><div><b>Se abre un caso</b> a nombre de Thiago, con su tutor como <b>responsable</b> y un <b>plazo</b>: 3 días hábiles porque es alto (si fuera medio, serían 5). El tutor recibe un aviso.</div></div>
  <div class="paso"><span>5</span><div><b>El tutor atiende.</b> Conversa con Thiago, descubre que falta por problemas de transporte, acuerda algo con la familia y lo <b>registra</b>. El caso pasa solo de “Sin atender” a “En atención”.</div></div>
  <div class="paso"><span>6</span><div><b>El sistema hace el seguimiento.</b> Cada 15 días vuelve a evaluar a Thiago con los datos nuevos que envía el docente. Si en dos revisiones seguidas ya no tiene riesgo, <b>el caso se cierra solo</b>.</div></div>
  <div class="paso alt"><span>!</span><div><b>Si las cosas no van bien:</b> si el tutor no atiende a tiempo, el sistema le recuerda y avisa a la dirección; un día después, <b>deriva el caso solo</b> a Orientación. Lo mismo si Thiago no mejora en dos revisiones. Orientación lo atiende y lo cierra con el resultado.</div></div>
</div>
<div class="idea"><b>Para recordar</b>El docente <b>carga</b>, el sistema <b>detecta</b>, el tutor <b>atiende</b>, el sistema <b>vigila</b> y, si no mejora o nadie atiende, <b>Orientación</b> toma el caso. Ninguna persona tiene que acordarse de revisar fechas: eso lo hace el sistema.</div>
""",
  },
  {
    'titulo': 'Las reglas para decidir el riesgo',
    'html': """
<p>El sistema no “adivina”: aplica reglas fijas que el colegio puede ajustar. Mira tres cosas de cada estudiante:</p>
<table class="t">
<tr><th>Señal</th><th>Riesgo medio</th><th>Riesgo alto</th><th>Riesgo bajo</th></tr>
<tr><td><b>Faltas sin justificar</b><br><small>en % de los días de clase dictados</small></td><td>de 10 % a menos de 20 %</td><td>20 % o más</td><td>—</td></tr>
<tr><td><b>Cursos con nota C</b></td><td>2 cursos</td><td>3 cursos o más</td><td>—</td></tr>
<tr><td><b>Tardanzas</b></td><td>—</td><td>—</td><td>6 o más</td></tr>
</table>
<p>Y dos reglas para combinarlas:</p>
<ul>
  <li>El nivel final es <b>el más grave</b> de las tres señales.</li>
  <li><b>Dos señales medias juntas suben a alto.</b> Un estudiante con faltas “medias” y cursos con C “medios” no es un caso medio: es alto.</li>
</ul>
<div class="ej"><b>Ejemplos</b> (con 30 días de clase dictados):<br>
• 3 faltas (10 %), 0 cursos con C, 2 tardanzas → <b>medio</b>.<br>
• 6 faltas (20 %) → <b>alto</b>, aunque tenga buenas notas.<br>
• 4 faltas (13 %) y 2 cursos con C → dos medias → <b>alto</b>.<br>
• 7 tardanzas y nada más → <b>bajo</b>.</div>
<div class="idea"><b>Importante</b>El riesgo <b>bajo no abre caso</b>. Solo los niveles <b>medio y alto</b> generan un caso para el tutor. El bajo queda registrado, pero no se le carga trabajo al tutor por unas tardanzas.</div>
<p>Dos detalles más que te pueden preguntar:</p>
<ul>
  <li>Los <b>días de clase dictados</b> los calcula el sistema con el calendario escolar; el docente no tiene que contarlos.</li>
  <li>Los datos se envían <b>acumulados cada semana</b>, no al final del bimestre. Así una racha de faltas se detecta en días. Si el docente envía dos veces la misma semana, el sistema <b>reemplaza</b> los números; no duplica nada.</li>
  <li>Un estudiante tiene <b>como máximo un caso abierto</b>. Si ya tiene uno, no se le abre otro: sigue con el que tiene.</li>
</ul>
""",
  },
  {
    'titulo': 'Plazos, seguimiento y cierre',
    'html': """
<p>Un caso pasa por estos estados. En la pantalla aparecen con estos nombres:</p>
<table class="t">
<tr><th>Estado</th><th>Qué significa</th><th>Quién lo mueve</th></tr>
<tr><td><b>Sin atender</b></td><td>El caso se abrió y el tutor todavía no registra ninguna atención. Corre el plazo.</td><td>Lo abre el sistema.</td></tr>
<tr><td><b>En atención</b></td><td>El tutor ya registró al menos una atención.</td><td>El sistema, apenas el tutor guarda la atención.</td></tr>
<tr><td><b>En seguimiento</b></td><td>Pasó la primera revisión de 15 días; se sigue vigilando.</td><td>El sistema.</td></tr>
<tr><td><b>Derivado</b></td><td>Lo atiende Orientación.</td><td>El tutor o la dirección (a mano), o el sistema (por plazo vencido o porque no mejora).</td></tr>
<tr><td><b>Cerrado</b></td><td>Terminó.</td><td>El sistema (si el estudiante mejoró) u Orientación (en los casos derivados).</td></tr>
<tr><td><b>Pendiente de asignar</b></td><td>Algo falló al registrar el caso; la dirección recibe un aviso para asignarlo.</td><td>Lo resuelve el sistema al recuperarse, o la dirección.</td></tr>
</table>
<h4>Los tiempos</h4>
<ul>
  <li><b>Primera atención:</b> 3 días hábiles si el riesgo es alto, 5 si es medio.</li>
  <li><b>Si vence el plazo sin atención:</b> recordatorio al tutor y aviso a la dirección. Si pasa <b>un día más</b>, el caso se <b>deriva automáticamente</b> a Orientación.</li>
  <li><b>Revisión cada 15 días:</b> el sistema vuelve a evaluar con los datos nuevos.
    <br>– Dos revisiones seguidas <b>sin riesgo</b> y al menos una atención → <b>se cierra</b>.
    <br>– Dos revisiones <b>sin mejora</b> → <b>se deriva</b> a Orientación.</li>
</ul>
<div class="idea"><b>¿Por qué el tutor no cierra el caso?</b>Para que el cierre dependa de los datos (faltas y notas nuevas) y no de la opinión de una persona: así nadie puede “limpiar” su bandeja sin que el estudiante haya mejorado. En el diseño del APF3 el cierre lo hacía “el tutor, validado por el sistema”; en el prototipo se simplificó a cierre automático. Si lo preguntan, dilo así.</div>
<p>En la demostración no se puede esperar 3 días ni 15. Por eso el administrador tiene un <b>Reloj del proceso</b> que adelanta la fecha (+1 día, +4 días, +15 días) para ver cómo vencen los plazos.</p>
""",
  },
  {
    'titulo': '¿Por qué decimos que es “orientado a servicios”?',
    'html': """
<p>Esta es la parte central del curso. Piensa en el colegio como un edificio con <b>oficinas</b>:</p>
<ul>
  <li>cada oficina hace <b>una sola cosa</b> (secretaría lleva las matrículas, la oficina académica las notas, psicología sus sesiones…);</li>
  <li>cada oficina tiene <b>su propio archivador</b> y nadie entra a sacar papeles del archivador ajeno;</li>
  <li>si una oficina necesita algo de otra, <b>lo pide por ventanilla</b>, con un formulario que ambas conocen.</li>
</ul>
<p>Un sistema <b>orientado a servicios</b> (SOA) se arma igual. Cada “oficina” es un <b>servicio</b>: un programa independiente, con su propia base de datos, que hace una sola tarea y que los demás usan pidiéndosela. Ese “formulario que ambas conocen” se llama <b>contrato</b>.</p>
<h4>Las piezas del prototipo</h4>
<table class="t">
<tr><th>En el diagrama</th><th>Qué hace, en simple</th><th>Como en el colegio…</th></tr>
<tr><td><b>Portal web</b></td><td>Las pantallas que ve cada usuario. No decide nada.</td><td>El mostrador</td></tr>
<tr><td><b>API Gateway</b> (entrada única)</td><td>Todo pedido entra por aquí: revisa quién eres y si tu rol puede hacer eso, y le pone un número de seguimiento.</td><td>Mesa de partes con vigilante</td></tr>
<tr><td><b>SRV-01 Estudiantes</b></td><td>Matrícula, sección y tutor de cada estudiante.</td><td>Secretaría</td></tr>
<tr><td><b>SRV-02 Académico</b></td><td>Recibe y valida lo que envía el docente; sabe del calendario.</td><td>Oficina académica</td></tr>
<tr><td><b>SRV-03 Riesgo</b></td><td>Aplica las reglas y dice el nivel de riesgo.</td><td>El evaluador</td></tr>
<tr><td><b>SRV-04 Casos</b></td><td>Abre los casos, guarda su estado, su responsable y su plazo.</td><td>Archivo de expedientes</td></tr>
<tr><td><b>SRV-05 Intervenciones</b></td><td>Guarda las atenciones (cifradas, porque son de menores).</td><td>Cuaderno de tutoría</td></tr>
<tr><td><b>SRV-06 Notificaciones</b></td><td>Envía los avisos (bandeja del sistema y correo).</td><td>El mensajero</td></tr>
<tr><td><b>SRV-07 Reportes</b></td><td>Arma las cifras del panel de dirección.</td><td>Estadística</td></tr>
<tr><td><b>SRV-08 Identidad</b></td><td>Inicio de sesión, roles y la bitácora de auditoría.</td><td>Control de acceso</td></tr>
<tr><td><b>ORQ Orquestador</b></td><td>Lleva el proceso P-01 paso a paso y controla los plazos.</td><td>El coordinador con su lista de pasos</td></tr>
<tr><td><b>BUS Mensajería</b></td><td>Reparte los avisos de “ya pasó tal cosa” a quien le interese.</td><td>El periódico mural</td></tr>
<tr><td><b>OBS Observabilidad</b></td><td>Junta los registros de todos para poder revisar qué pasó. (El “11/11” del Centro de control cuenta los 8 servicios + ORQ + BUS + OBS.)</td><td>La cámara de seguridad</td></tr>
</table>
""",
  },
  {
    'titulo': 'Dos formas de coordinarse: el coordinador y el periódico mural',
    'html': """
<p>Las piezas se coordinan de <b>dos maneras</b>, y saber por qué es lo que más valora el profesor.</p>
<div class="dos">
  <div class="caja"><h2>1. El orquestador (pedir y esperar)</h2>
  <p>Es como un <b>coordinador con una lista de pasos</b>: “primero pregunto a Secretaría si el estudiante está matriculado; con esa respuesta pido sus datos a la oficina académica; luego pido al evaluador el riesgo; y si corresponde, pido abrir el caso”.</p>
  <p>Cada paso <b>necesita la respuesta del anterior</b>, por eso va en orden y esperando. Esa lista de pasos es la misma del <b>diagrama BPMN</b> que hicieron en el APF3. También lleva los <b>plazos</b> (3/5 días, 15 días).</p>
  <p>En la pantalla del Centro de control son las <b>líneas azules</b>.</p></div>
  <div class="caja"><h2>2. La mensajería (avisar y seguir)</h2>
  <p>Es como un <b>periódico mural</b>: cuando algo ya pasó, quien lo hizo pega un anuncio (“se procesó la carga de 3.° B”, “se abrió el caso de Thiago”) y <b>cada interesado se entera</b>: el mensajero manda el aviso al tutor, Estadística suma una cifra, la bitácora lo anota.</p>
  <p>El que avisa <b>no sabe ni necesita saber</b> quién lo lee. Si mañana se agrega una oficina nueva que también quiera enterarse, no se toca nada de lo que ya funciona.</p>
  <p>En la pantalla son las <b>líneas naranjas</b>.</p></div>
</div>
<div class="idea"><b>La frase para la exposición</b>“El camino principal necesita orden y plazos, por eso lo lleva el orquestador. Lo que solo necesita enterarse de lo que pasó (avisos, reportes, auditoría) va por mensajería. Por eso es un modelo <b>híbrido</b>.”</div>
<h4>Otras ideas de SOA que se ven en el prototipo</h4>
<ul>
  <li><b>Reutilización:</b> el tutor y Orientación registran atenciones con <b>el mismo servicio</b>; no hay dos módulos copiados. Lo que cambia son los permisos.</li>
  <li><b>Cada uno es dueño de sus datos:</b> si el servicio de casos necesita saber algo de un estudiante, se lo pide al servicio de estudiantes; no entra a su base de datos.</li>
  <li><b>Cambiar sin romper:</b> si el colegio cambia un umbral de riesgo, se cambia solo en el servicio de riesgo. Si mañana las notas vienen directo de Cubicol, se cambia solo la oficina académica.</li>
</ul>
""",
  },
  {
    'titulo': 'Qué pasa cuando algo falla',
    'html': """
<p>En un sistema hecho de piezas, alguna puede caerse un rato. Lo importante es que <b>no se pierda nada</b> y que el usuario no cargue con el problema. El prototipo hace lo mismo que harías tú si llamas a una oficina y no contestan:</p>
<table class="t">
<tr><th>Lo que hace el sistema</th><th>Como si…</th><th>Nombre técnico</th></tr>
<tr><td>Vuelve a intentar, esperando cada vez un poco más (2, 4 y 8 segundos).</td><td>Vuelves a llamar al rato, sin llamar cada segundo.</td><td>Reintentos con espera creciente</td></tr>
<tr><td>Si sigue sin responder, deja de insistir un momento.</td><td>Dejas de llamar para no saturar la línea.</td><td>Cortocircuito (circuit breaker)</td></tr>
<tr><td>Deja el trámite “en espera” y lo retoma cuando la pieza vuelve.</td><td>Anotas “llamar más tarde” en tu agenda.</td><td>En espera de datos</td></tr>
<tr><td>Si la mensajería está caída, guarda el aviso y lo manda después.</td><td>Dejas la carta en tu bandeja de salida.</td><td>Outbox (bandeja de salida)</td></tr>
<tr><td>Si un aviso no se pudo entregar tras varios intentos, lo aparta para revisarlo.</td><td>Correspondencia devuelta.</td><td>DLQ (cola de no entregados)</td></tr>
<tr><td>Cada pedido lleva una marca única; si llega dos veces, se atiende una sola.</td><td>El número de trámite: no se abren dos expedientes iguales.</td><td>Idempotencia</td></tr>
</table>
<h4>Las fallas que puedes provocar en la demostración</h4>
<p>En <i>Administración → Centro de control → Pruebas de contingencia</i> hay casillas. Al marcar una, aparece una tarjeta roja que explica qué pasa y qué hace el sistema; al desmarcarla, pasa a verde.</p>
<table class="t">
<tr><th>Casilla</th><th>Qué se ve</th></tr>
<tr><td><b>No llegan las notas y asistencia</b></td><td>El docente envía y no ve ningún error. El sistema reintenta, deja de insistir y deja a los estudiantes en espera. Al quitarla y pulsar “Reintentar ahora”, se retoman. <i>(Es la que se usa en la demo.)</i></td></tr>
<tr><td><b>Mensajería interna caída</b></td><td>El tutor registra una atención y todo funciona; el aviso queda guardado y sale solo cuando vuelve la mensajería.</td></tr>
<tr><td><b>Registro de casos no disponible</b></td><td>El caso queda “Pendiente de asignar” y la dirección recibe un aviso.</td></tr>
<tr><td><b>Respuesta lenta al abrir un caso</b></td><td>El caso se abre, pero la confirmación tarda; el sistema vuelve a pedirlo con la misma marca y <b>no se duplica</b>.</td></tr>
<tr><td><b>Avisos / Correo no disponibles</b></td><td>Los avisos se reintentan; los que no salen quedan apartados y se pueden reenviar con un botón.</td></tr>
</table>
""",
  },
  {
    'titulo': 'Seguridad, privacidad y rastro',
    'html': """
<p>Son datos de <b>menores de edad</b>, así que la ley peruana de protección de datos (Ley 29733) obliga a cuidarlos. En simple, el prototipo hace esto:</p>
<ul>
  <li><b>Dos controles de acceso.</b> La entrada única revisa tu rol (“¿un tutor puede ver casos?”). Y el servicio de casos revisa además <b>si ese caso es tuyo</b> (“¿este caso es de tu sección?”). Aunque alguien escriba a mano el número de un caso ajeno, el sistema responde “sin permiso”.</li>
  <li><b>Credencial temporal.</b> Al iniciar sesión recibes una especie de pase con tu rol (se llama <i>token</i>), que vence a los pocos minutos y se renueva.</li>
  <li><b>Lo escrito en las atenciones se guarda cifrado</b>, como en una caja fuerte.</li>
  <li><b>Lo de Orientación es reservado:</b> el tutor y la dirección ven que hubo una sesión, pero no lo que se habló.</li>
  <li><b>El administrador no ve nombres</b> de estudiantes: cuida el sistema, no los casos.</li>
  <li><b>Los datos son inventados.</b> Ningún nombre es real.</li>
</ul>
<h4>El rastro: trazabilidad y auditoría</h4>
<p>Si mañana un padre pregunta “¿por qué se abrió el caso de mi hijo?”, el colegio tiene que poder responder. Para eso:</p>
<ul>
  <li><b>Número de seguimiento:</b> cada operación recibe un código al entrar (empieza con <code>c-</code>) que viaja por todas las piezas, como el número de un expediente. En <i>Trazabilidad</i> se busca ese código y aparecen, en orden, todos los pasos que dio cada pieza. Técnicamente se llama <b>Correlation ID</b>.</li>
  <li><b>Bitácora de auditoría:</b> quién hizo qué, sobre qué y cuándo, incluidos los intentos que fueron rechazados. No se puede modificar ni borrar.</li>
</ul>
""",
  },
  {
    'titulo': 'Qué es real y qué es de prueba',
    'html': """
<p>Conviene decirlo <b>antes</b> de que lo pregunten. La idea clave: <b>lo de prueba son los datos y algunos sistemas externos; la conversación entre las piezas es real</b>.</p>
<table class="t">
<tr><th>Es real (funciona y se puede comprobar)</th><th>Es de prueba (y por qué)</th></tr>
<tr><td>Las 11 piezas, cada una como programa independiente con su propia base de datos.</td><td><b>Los datos de estudiantes:</b> inventados, porque son menores de edad.</td></tr>
<tr><td>Las llamadas entre piezas, los avisos por mensajería, los reintentos y la recuperación.</td><td><b>Cubicol:</b> no hay permiso para conectarse; las notas entran por la pantalla del docente o por archivo.</td></tr>
<tr><td>Los permisos por rol y por caso, el cifrado y la bitácora.</td><td><b>El correo:</b> se simula el envío (no salen correos reales).</td></tr>
<tr><td>Las reglas, los plazos y las revisiones automáticas.</td><td><b>El reloj:</b> se adelanta para no esperar días.</td></tr>
<tr><td>El número de seguimiento de punta a punta.</td><td><b>Las fallas:</b> se provocan a propósito; la reacción del sistema es real.</td></tr>
<tr><td>15 pruebas automáticas que recorren el proceso completo y pasan todas.</td><td><b>Piezas “ligeras”:</b> en vez de Flowable, RabbitMQ o Keycloak (los del diseño), se usan versiones propias más simples para que corra gratis en cualquier PC.</td></tr>
</table>
<div class="idea"><b>Si te preguntan “¿esto serviría en un colegio real?”</b>“La lógica, las reglas y la forma de integrarse sí. Para producción se cambiarían las piezas ligeras por las del diseño y se conectaría a Cubicol con permiso del colegio, sin cambiar los acuerdos entre servicios.”</div>
<p>No se publica en internet porque es una <b>demostración</b>, no un producto: se enciende en una PC y se comparte con un enlace temporal (el “túnel”).</p>
""",
  },
]

# ---------------------------------------------------------------- PARTE 2
ESCENAS = [
  {
    'n': 1, 'titulo': 'La pantalla de ingreso', 'perfil': 'Pantalla de ingreso', 'tiempo': '45 s',
    'laminas': [{
      'img': '01_ingreso', 'alto': '78mm',
      'ves': 'La primera pantalla del sistema. A la izquierda, en azul, el proceso resumido en cinco pasos. A la derecha, los seis perfiles para entrar y el campo de contraseña.',
      'hacer': [
        'Señala el panel azul de la izquierda: el proceso en cinco pasos.',
        'Señala los perfiles. El tutor dice “también docente”: tiene una sola cuenta con dos roles.',
        'En la ventana B elige <b>Administrador del sistema</b>, escribe la contraseña y pulsa <b>Ingresar</b>. La ventana A se queda aquí hasta la escena 3.',
      ],
      'decir': [
        'Esta es la entrada al sistema. A la izquierda está, en cinco pasos, todo lo que vamos a ver: el docente registra, el sistema evalúa, se abre un caso con responsable y plazo, el tutor atiende y se hace seguimiento cada quince días.',
        'A la derecha están los perfiles. Todos entran por la misma puerta, pero cada uno ve solo lo que le toca. Y no es la pantalla la que lo decide: cada vez que alguien pide algo, el sistema vuelve a comprobar quién es y qué puede hacer.',
        'El tutor también es docente: tiene una sola cuenta con los dos roles.',
      ],
      'nota': '“¿Cómo sabe quién soy?” → El servicio de identidad revisa la contraseña y entrega un pase temporal con tu rol; la entrada única revisa ese pase en cada pedido.',
    }],
  },
  {
    'n': 2, 'titulo': 'Cómo está armado por dentro', 'perfil': 'Administración → Centro de control', 'tiempo': '1 min',
    'laminas': [{
      'img': '02_control', 'alto': '66mm',
      'ves': 'La pantalla del administrador: menú a la izquierda, seis cifras arriba, el diagrama de piezas al centro y herramientas a la derecha. Se queda abierta en la <b>ventana B</b>, al costado, toda la presentación.',
      'hacer': [
        'Señala el menú: Centro de control, Trazabilidad y Auditoría.',
        'Lee la primera cifra: <b>11/11 partes del sistema funcionando</b>.',
        'Recorre el diagrama de arriba hacia abajo: Portal → API (entrada única) → ORQ (coordinador) y BUS (mensajería) → las ocho piezas de abajo.',
        'Menciona que “Pruebas de contingencia” se usará más adelante.',
        'Menciona que el “Reloj del proceso” sirve para ver los plazos sin esperar días.',
      ],
      'decir': [
        'Esta es la vista del administrador. Sus tres funciones, centro de control, trazabilidad y auditoría, sirven para saber si el sistema está sano y qué pasó en cada operación.',
        'Arriba vemos once de once piezas funcionando. Cada recuadro de abajo es un servicio que hace una sola cosa: estudiantes, académico, riesgo, casos, atenciones, avisos, reportes e identidad. Cada uno tiene su propia base de datos y ninguno entra a la de otro: si necesita algo, lo pide.',
        'Todo entra por una entrada única. Al medio hay dos formas de coordinarse: el orquestador, que sigue el proceso paso a paso como nuestro diagrama BPMN, y la mensajería, que reparte avisos de lo que ya pasó.',
      ],
    }],
  },
  {
    'n': 3, 'titulo': 'El docente registra los datos de la semana', 'perfil': 'Docente (ventana A)', 'tiempo': '1 min',
    'laminas': [{
      'img': '03_docente_tabla', 'alto': '70mm',
      'ves': 'La pantalla del docente: una tabla con los estudiantes de la sección elegida y tres columnas para llenar (faltas sin justificar, tardanzas y cursos con C). Arriba, la sección, el periodo y los días de clase ya calculados. (Los datos de ejemplo cambian en cada demostración: es normal que los números no coincidan con la captura.)',
      'hacer': [
        'Deja la sección <b>3.° B</b> y el periodo actual.',
        'Señala los <b>días de clase dictados</b>: ya vienen calculados.',
        'Lee la ayuda gris: los datos se envían acumulados cada semana.',
        'Pulsa <b>Llenar con datos de ejemplo</b>. En la fila de <b>Thiago</b> escribe <b>4</b> faltas, <b>0</b> tardanzas y <b>2</b> cursos con C.',
        'Pulsa <b>Enviar datos del periodo</b>. Si aparece “Ya envió datos…”, pulsa <b>Enviar actualización</b>.',
      ],
      'decir': [
        'Ahora entro como docente. Le pedimos lo mínimo: faltas sin justificar, tardanzas y cursos con nota C. No calcula ningún riesgo; solo registra lo que ya sabe.',
        'Los días de clase ya vienen calculados: eso lo sabe el servicio académico, que conoce el calendario. Si mañana el calendario viniera del sistema del colegio, se cambia en un solo lugar.',
        'Y se envía cada semana, acumulado, no al final del bimestre: así una racha de faltas se detecta en días. Si el docente envía dos veces la misma semana, el sistema reemplaza los números y no duplica nada.',
      ],
    }],
  },
  {
    'n': 4, 'titulo': 'Lo que pasa detrás de un clic', 'perfil': 'Ventana B y luego ventana A', 'tiempo': '1 min',
    'laminas': [{
      'img': '04_control_en_vivo',
      'ves': 'El diagrama del administrador justo después de que el docente envió. Las líneas se encienden: <b>azules</b> cuando una pieza le pide algo a otra y espera respuesta, <b>naranjas</b> cuando una pieza avisa algo. Debajo, “Últimos intercambios” resume cada conversación.',
      'hacer': [
        'Apenas envías, mira la ventana B: el diagrama se ilumina.',
        'Señala “Últimos intercambios”: cada línea es una conversación entre dos piezas.',
      ],
      'decir': [
        'Mientras el docente pulsa enviar, aquí vemos lo que pasa por dentro. Las líneas azules son pedidos que esperan respuesta: el coordinador pregunta por el estudiante, luego por sus datos, después pide evaluar el riesgo y, si corresponde, abre el caso. Va en orden porque cada paso necesita el anterior.',
        'Las líneas naranjas son avisos. Cuando el servicio académico termina, solo avisa “se procesó la carga”, y quien necesite enterarse se entera: el coordinador, los reportes, la bitácora. El que avisa no sabe quién lo escucha; por eso podemos agregar piezas nuevas sin tocar las que ya funcionan.',
      ],
    }, {
      'img': '05_docente_resultado',
      'ves': 'De vuelta en la ventana del docente: el resultado del envío. Cuántos estudiantes quedaron en riesgo alto, medio o bajo, a quiénes se abrió un caso y a quién se avisó.',
      'hacer': [
        'Vuelve a la ventana A y muestra el resultado del envío.',
      ],
      'decir': [
        'Este es el resultado para el docente. Aparece en unos segundos y no al instante, porque se va completando a medida que llegan los avisos de cada estudiante.',
        'Miren a Thiago: ninguna señal es grave por sí sola, pero tiene dos señales medias a la vez, faltas y cursos con C. La regla del colegio dice que dos medias juntas suben a riesgo alto. Esa regla vive en un solo lugar; si tutoría decide cambiar un umbral, se cambia ahí y nada más.',
        'Los que ya tenían un caso abierto no reciben otro: siguen con el que tienen.',
      ],
      'nota': 'Las reglas completas están en la Parte 1 (“Las reglas para decidir el riesgo”).',
    }],
  },
  {
    'n': 5, 'titulo': 'Datos mal enviados', 'perfil': 'Docente (ventana A)', 'tiempo': '45 s',
    'laminas': [{
      'img': '06_docente_rechazo',
      'ves': 'Un recuadro rojo: el sistema rechazó un archivo con errores y explica, fila por fila, qué hay que corregir.',
      'hacer': [
        'Pulsa <b>Subir archivo de Excel (CSV)</b>, elige <code>lote_con_errores_E-02.csv</code> (carpeta <code>prototipo/datos</code>) y envía. Si pregunta, confirma. Muestra el recuadro rojo.',
      ],
      'decir': [
        'No todo lo que llega se acepta. Este archivo trae errores: un estudiante con más faltas que días de clase, un código que no es de la sección y un número escrito con letras.',
        'Cuando los errores pasan de un pequeño margen, el sistema rechaza todo el envío y explica qué corregir. Preferimos detener un dato malo en la entrada que tener que deshacer un caso abierto por error.',
      ],
      'nota': 'El margen es 5 %: si menos del 5 % de las filas tiene errores, se aceptan las filas buenas y se informan las malas; si es más, se rechaza todo.',
    }],
  },
  {
    'n': 6, 'titulo': 'El tutor atiende', 'perfil': 'Tutor de 3.° B (ventana A)', 'tiempo': '1 min 30 s',
    'laminas': [{
      'img': '07_tutor_seccion',
      'ves': 'La pantalla del tutor de 3.° B. Arriba a la izquierda puede cambiar a su rol de docente. Al centro, cifras de sus casos y una lista “Atender primero” ordenada por urgencia: arriba los que vencen antes.',
      'hacer': [
        'Señala “Trabajar como”: el tutor puede pasar a docente sin volver a ingresar.',
        'Lee las cifras: sin atender, vencen pronto, en atención, derivados.',
        'Abre el primer caso de <b>Atender primero</b>.',
      ],
      'decir': [
        'Ahora soy el tutor de tercero B. Lo primero que ve es su lista ordenada por urgencia: arriba los casos cuyo plazo vence antes. No tiene que buscar a quién atender.',
        'Y solo ve su sección. Si intentara abrir un caso de otra sección, el sistema le diría que no tiene permiso.',
      ],
    }, {
      'img': '08_tutor_caso',
      'ves': 'La ficha del caso. Arriba, una línea de pasos (abierto → primera atención → seguimiento → cierre) que muestra dónde está. Al centro, por qué se abrió, con los números. A la derecha, el plazo.',
      'hacer': [
        'Señala la ruta del caso: dónde está y qué sigue.',
        'Lee “¿Por qué se abrió este caso?”.',
        'Lee el plazo: 3 días hábiles si es alto, 5 si es medio.',
      ],
      'decir': [
        'Dentro del caso, arriba está la ruta: abierto, primera atención, seguimiento y cierre. Es el mismo recorrido de nuestro diagrama del proceso, así que cualquiera entiende en qué punto va.',
        'El sistema no es una caja negra: aquí dice exactamente por qué se abrió el caso, con los números que lo justifican.',
        'Y a la derecha el plazo. Si vence, se avisa a la dirección y, un día después, el caso se deriva solo a orientación.',
      ],
    }, {
      'img': '09_tutor_registrar',
      'ves': 'Más abajo en la ficha: el formulario para registrar una atención (tipo, qué se conversó, acuerdos) y, en otra pestaña, la opción de derivar a Orientación.',
      'hacer': [
        'Deja la pestaña <b>Registrar atención</b>.',
        'Escribe brevemente qué se conversó y los acuerdos.',
        'Pulsa <b>Guardar atención</b>.',
        'Menciona que la otra pestaña sirve para derivar a orientación.',
      ],
      'decir': [
        'Registro una entrevista con el estudiante y los acuerdos con la familia.',
        'Dos cosas que no se ven: si el tutor hace doble clic o se le corta el internet y vuelve a enviar, la atención no se guarda dos veces, porque cada formulario lleva una marca única. Y lo que escribe se guarda cifrado, porque es información de un menor.',
      ],
      'nota': 'Derivar es la excepción: se usa cuando el problema supera al tutor (algo emocional o familiar serio).',
    }, {
      'img': '10_tutor_atendido',
      'ves': 'El caso ya dice <b>En atención</b>, la ruta avanzó un paso y la atención aparece en la lista.',
      'hacer': [
        'Muestra que el caso pasó a <b>En atención</b>.',
        'Señala que la ruta avanzó.',
        'Muestra la atención registrada.',
      ],
      'decir': [
        'El caso pasó a “En atención” sin que nadie lo moviera a mano. El servicio de atenciones avisó que hubo una atención, el coordinador se enteró, avanzó el caso y ya programó la revisión de los próximos quince días.',
      ],
    }],
  },
  {
    'n': 7, 'titulo': 'Cuando algo falla', 'perfil': 'Ventana B (Administración) y ventana A (Docente)', 'tiempo': '2 min',
    'laminas': [{
      'img': '11_falla_activar',
      'ves': 'Al marcar una casilla de “Pruebas de contingencia”, aparece arriba una tarjeta roja que late, con “EN VIVO”. Explica en tres columnas qué está pasando, qué hace el sistema y cómo se soluciona. En el diagrama, la pieza afectada queda marcada “CON FALLA”.',
      'hacer': [
        'En la ventana B marca <b>No llegan las notas y asistencia</b>: aparece la tarjeta roja.',
        'Lee rápido las tres columnas.',
        'Señala el recuadro amarillo “Para verlo”: dice qué hacer para provocar el problema.',
        'Muestra que la casilla quedó resaltada.',
      ],
      'decir': [
        'Ahora lo más importante: ¿qué pasa cuando algo no responde? En un colegio real, la fuente de notas puede caerse justo cuando el docente envía. Vamos a provocar esa situación.',
        'El sistema nos dice qué está pasando y qué va a hacer: volver a intentar, dejar de insistir si sigue caído y dejar el proceso en espera sin perder nada. Comprobemos que realmente lo hace.',
      ],
    }, {
      'img': '12_falla_docente',
      'ves': 'La pantalla del docente después de enviar con la falla activa: no hay error; dice que los datos quedaron registrados y que algunos estudiantes siguen en evaluación.',
      'hacer': [
        'En la ventana A, como docente, elige <b>3.° C</b>, llena con datos de ejemplo y envía (confirma si lo pide). Muestra el mensaje.',
      ],
      'decir': [
        'El docente envía como siempre. No ve un error ni pierde lo que registró: el sistema le dice que sus datos quedaron guardados y que algunos estudiantes siguen en evaluación. El problema es interno y lo resuelve el sistema, no el docente.',
      ],
    }, {
      'img': '13_falla_control', 'alto': '80mm',
      'ves': 'La tarjeta roja ahora muestra “Lo que va ocurriendo”: cada intento sin respuesta, la pausa para no saturar y “Queda en espera”. Abajo a la izquierda entran avisos animados y en el diagrama la línea hacia la pieza caída se pone roja.',
      'hacer': [
        'Vuelve a la ventana B y lee “Lo que va ocurriendo”: intentos, pausa y “Queda en espera”.',
        'Lee el contador de intentos sin respuesta.',
        'Señala en el diagrama la pieza marcada “CON FALLA” y la línea roja.',
        'Señala los avisos que entran por la esquina inferior izquierda.',
      ],
      'decir': [
        'Aquí lo vemos en vivo. El coordinador vuelve a intentar, esperando cada vez un poco más: dos, cuatro y ocho segundos. Como sigue fallando, deja de insistir por un rato para no saturar a quien ya está caído. Y el trámite queda en espera; no se pierde.',
        'Hay una diferencia que cuidamos: si una pieza responde “tus datos están mal”, volver a intentar no sirve de nada. Pero si no responde, sí se reintenta, y con la misma marca, para que repetir nunca duplique nada.',
      ],
      'nota': 'Espera unos 20 segundos después del envío antes de seguir: los reintentos tardan unos 15 segundos.',
    }, {
      'img': '14_falla_recupera',
      'ves': 'La tarjeta pasó a verde: “Incidente resuelto”. Abajo a la izquierda, el aviso “Se retomaron N evaluaciones pendientes”.',
      'hacer': [
        'Desmarca la casilla: la tarjeta pasa a verde. Luego pulsa <b>Reintentar ahora</b> (en “Pruebas de contingencia”).',
        'Lee el aviso verde de abajo a la izquierda.',
      ],
      'decir': [
        'Cuando la pieza vuelve, los trámites siguen desde donde se quedaron. Ningún dato se perdió y ningún estudiante quedó sin evaluar. Normalmente esto pasa solo, con un temporizador; el botón es para no hacerles esperar.',
      ],
      'nota': 'Si el profesor pide otra falla: marca “Mensajería interna caída” y registra una atención como tutor. La tarjeta mostrará “Aviso guardado para después” y el aviso sale solo al desmarcarla.',
    }],
  },
  {
    'n': 8, 'titulo': 'Los plazos se cumplen solos', 'perfil': 'Ventana B y luego Equipo directivo', 'tiempo': '1 min',
    'laminas': [{
      'img': '15_reloj',
      'ves': 'Arriba, en la cabecera, la fecha del proceso. A la derecha, el panel “Reloj del proceso” con botones para adelantar días. Debajo, los avisos que genera el vencimiento de plazos.',
      'hacer': [
        'Fíjate en la fecha del proceso en la cabecera.',
        'Pulsa <b>+4 días</b> y luego <b>+1 día</b> (si hay fin de semana de por medio, puede hacer falta uno más).',
        'Muestra los avisos que aparecen en “Últimos intercambios”.',
      ],
      'decir': [
        'Los plazos del proceso no son un adorno: están programados. Para no esperar días, adelanto el reloj. Al vencer el plazo, el sistema avisa al tutor y a la dirección; un día después, si nadie atendió, deriva el caso solo a orientación.',
        'Nadie tuvo que acordarse de revisar fechas: el proceso lo controla solo.',
      ],
    }, {
      'img': '16_directivo_panel',
      'ves': 'El panel del equipo directivo: cifras de casos abiertos, vencidos, atendidos a tiempo y derivados.',
      'hacer': [
        'Entra como <b>Equipo directivo</b> (o usa “Ver como”) y muestra el <b>Panel</b>.',
      ],
      'decir': [
        'Y la dirección lo ve en su panel: casos abiertos, cuántos se atendieron a tiempo y cuántos se derivaron. Estas cifras las va armando el servicio de reportes con los avisos que recibe, así consultar el panel no recarga a las demás piezas.',
      ],
    }],
  },
  {
    'n': 9, 'titulo': 'Un estudiante sin tutor', 'perfil': 'Equipo directivo → Estudiantes', 'tiempo': '45 s',
    'laminas': [{
      'img': '17_directivo_sin_tutor',
      'ves': 'La lista de estudiantes del directivo. Un aviso amarillo indica que hay una estudiante sin tutor; en su fila hay un selector para asignarle uno.',
      'hacer': [
        'Lee el aviso amarillo: hay una estudiante sin tutor.',
        'En su fila, elige el tutor de 3.° C y pulsa <b>Asignar</b>.',
      ],
      'decir': [
        'Una regla del colegio: si un estudiante no tiene tutor, no se evalúa, porque no habría nadie responsable de atenderlo. La dirección ve que Antonella no tiene tutor y se lo asigna.',
        'Ese dato le pertenece al servicio de estudiantes; ningún otro lo modifica. El cambio queda en la bitácora y, desde el próximo envío del docente, Antonella ya se evalúa.',
      ],
      'nota': 'Opcional: como docente, vuelve a enviar 3.° C para mostrar que ahora sí se evalúa.',
    }],
  },
  {
    'n': 10, 'titulo': 'Orientación y la privacidad', 'perfil': 'Orientación', 'tiempo': '1 min',
    'laminas': [{
      'img': '18_orientacion_lista',
      'ves': 'La pantalla de Orientación: su menú solo tiene “Casos derivados” y “Avisos”, y la lista muestra únicamente los casos que le derivaron.',
      'hacer': [
        'Señala el menú: Orientación solo tiene “Casos derivados” y “Avisos”.',
        'Abre uno de los casos derivados.',
      ],
      'decir': [
        'Orientación solo ve los casos que le derivaron. Y no es que la pantalla los esconda: aunque alguien conociera el número de otro caso y lo pidiera directamente, el servicio de casos comprueba que tenga relación con él antes de responder.',
        'Fíjense que tutor y orientación registran atenciones con el mismo servicio: no duplicamos funciones, reutilizamos el servicio y cambiamos los permisos.',
      ],
    }, {
      'img': '19_orientacion_cerrar',
      'ves': 'La ficha del caso derivado con la pestaña “Cerrar caso”: un cuadro para escribir el resultado y el botón para cerrar. Debajo, la atención que registró Orientación.',
      'hacer': [
        'Registra primero una atención especializada (pestaña “Registrar atención”) y luego abre <b>Cerrar caso</b>.',
        'Escribe el resultado de la atención.',
        'Pulsa <b>Cerrar caso</b>.',
        'Señala la atención registrada por Orientación.',
      ],
      'decir': [
        'Orientación registra sus sesiones y, cuando termina, cierra el caso con un resumen. Lo que escribe es reservado: el tutor y la dirección ven que hubo una sesión, pero no su contenido.',
      ],
    }, {
      'img': '20_orientacion_cerrado',
      'ves': 'El caso dice <b>Cerrado</b> y la ruta muestra el camino completo: abierto → derivado → cerrado.',
      'hacer': [
        'Muestra el estado <b>Cerrado</b> y el aviso de confirmación.',
        'Muestra la ruta completa.',
      ],
      'decir': [
        'El caso queda cerrado con toda su ruta a la vista, y el tutor y la dirección reciben el aviso.',
      ],
    }],
  },
  {
    'n': 11, 'titulo': 'Reconstruir cualquier operación', 'perfil': 'Administración → Trazabilidad y Auditoría', 'tiempo': '1 min 30 s',
    'laminas': [{
      'img': '21_traza_lista',
      'ves': 'La pantalla de Trazabilidad: una lista de operaciones recientes, cada una con su número de seguimiento (empieza con “c-”).',
      'hacer': [
        'En <b>Trazabilidad</b>, pulsa el número de seguimiento de una operación (por ejemplo, la del caso cerrado).',
      ],
      'decir': [
        'Para terminar, algo que pediría cualquier institución: si un padre pregunta por qué se abrió el caso de su hijo, hay que poder reconstruirlo. Cada operación recibe un número de seguimiento al entrar, y ese número viaja en cada pedido y en cada aviso.',
      ],
    }, {
      'img': '22_traza_detalle',
      'ves': 'El detalle: todos los registros de esa operación, de todas las piezas que participaron, en orden y con el tiempo de cada paso en milésimas de segundo.',
      'hacer': [
        'Señala el número buscado.',
        'Lee cuántos registros y de cuántas piezas se juntaron.',
        'Señala los tiempos (+ms) de cada paso.',
      ],
      'decir': [
        'Con un solo número juntamos lo que registró cada pieza que participó, en orden y con su tiempo. Así se reconstruye la operación de un estudiante o, con el número de la carga, el envío completo de una sección.',
      ],
    }, {
      'img': '23_auditoria',
      'ves': 'La bitácora de auditoría: quién hizo qué, sobre qué, cuándo y con qué resultado.',
      'hacer': [
        'Abre <b>Auditoría</b> y lee la frase de arriba.',
      ],
      'decir': [
        'Y la bitácora de auditoría: quién hizo qué y cuándo, incluidos los intentos que fueron rechazados. Estos registros no se pueden modificar ni borrar.',
      ],
    }],
  },
]

CIERRE = [
  'Lo que vieron es el proceso que diseñamos en el BPMN funcionando de punta a punta: con sus reglas, sus plazos, sus fallas y su rastro.',
  'Los datos son inventados porque se trata de menores de edad, y algunos sistemas externos del colegio, como la fuente de notas o el correo, se reemplazaron por versiones de prueba. Pero la conversación entre los servicios es real: se piden cosas, fallan, se recuperan y dejan registro.',
  'Para llevarlo a producción, las piezas ligeras se cambian por las del diseño objetivo sin cambiar los acuerdos entre servicios. Eso es lo que buscamos desde el inicio del curso.',
]

# ---------------------------------------------------------------- PARTE 3
PREGUNTAS = [
  ('¿Qué es un servicio?', 'Un programa independiente que hace una sola tarea del negocio (por ejemplo, gestionar casos), con su propia base de datos, y que los demás usan pidiéndosela con un formato acordado (contrato). En el prototipo hay ocho.'),
  ('¿Qué está implementado y qué es de prueba?', 'Son reales las 11 piezas con su base de datos, las llamadas entre ellas, la mensajería, los reintentos, la seguridad y la trazabilidad. Son de prueba los datos (inventados por ley), la fuente de notas (pantalla o archivo en vez de Cubicol), el correo, el reloj y las fallas, que se provocan a propósito.'),
  ('¿Por qué mezclar orquestador y mensajería?', 'El camino principal necesita orden, esperar respuestas y controlar plazos: eso lo hace el orquestador. Los avisos, reportes y auditoría solo necesitan enterarse de lo que ya pasó: eso va por mensajería. Así el proceso queda controlado y, a la vez, se pueden agregar interesados sin tocar nada.'),
  ('¿Por qué no usaron Flowable, RabbitMQ o Keycloak?', 'Están en el diseño objetivo. En el prototipo usamos versiones propias más ligeras que hacen lo esencial (seguir el proceso, repartir avisos con reintentos, iniciar sesión con roles) para que corra sin costo en cualquier PC. Se pueden reemplazar sin cambiar los acuerdos entre servicios.'),
  ('¿Por qué el tutor no puede cerrar un caso?', 'Para que el cierre dependa de los datos y no de una opinión: el sistema cierra cuando el estudiante sale dos veces seguidas sin riesgo y hubo al menos una atención. Orientación sí cierra los casos derivados, con un resumen. En el APF3 el cierre era “del tutor, validado por el sistema”; en el prototipo se simplificó a automático.'),
  ('Tutor y Orientación registran atenciones: ¿no es redundante?', 'No. Usan el mismo servicio (eso es reutilización), pero en momentos distintos, con casos distintos y con permisos distintos: lo de Orientación es reservado y solo ella cierra los derivados.'),
  ('¿Qué pasa si se pierde la respuesta al crear un caso?', 'El coordinador vuelve a pedirlo con la misma marca (la de la alerta) y el servicio de casos devuelve el mismo caso: no se duplica. Se puede mostrar con “Respuesta lenta al abrir un caso”.'),
  ('¿Y si se cae la mensajería?', 'Cada servicio guarda sus avisos en su “bandeja de salida” y los manda cuando la mensajería vuelve. Se puede mostrar con “Mensajería interna caída”.'),
  ('¿Qué impide que un tutor vea otra sección?', 'Dos controles: la entrada única revisa el rol, y el servicio de casos revisa que el caso sea de su sección. Se puede probar entrando como tutor de 3.° C.'),
  ('¿Cómo protegen los datos de los menores?', 'Datos inventados, permisos por rol y por caso, atenciones cifradas, lo de Orientación reservado, el administrador sin acceso a nombres y una bitácora que no se puede borrar. Siguiendo la Ley 29733.'),
  ('¿Cómo saben que funciona?', 'Hay 15 pruebas automáticas que recorren el proceso completo (carga, evaluación, caso, atención, fallas, permisos) y pasan todas. Además está la trazabilidad: cualquier operación se puede reconstruir.'),
  ('¿Por qué no está publicado en internet?', 'Porque es una demostración del proceso, no un producto para lanzar. Se enciende en una PC y se comparte con un enlace temporal; la integración que se evalúa funciona igual.'),
]

GLOSARIO = [
  ('SOA (Arquitectura Orientada al Servicio)', 'Forma de construir un sistema como un conjunto de servicios independientes que se piden cosas entre sí con acuerdos claros.'),
  ('Servicio', 'Pieza que hace una sola tarea del negocio, con sus propios datos. En el diagrama: SRV-01 a SRV-08.'),
  ('Contrato', 'El “formulario acordado” para pedirle algo a un servicio: qué se envía, qué responde y en cuánto tiempo. En el informe: C-01 a C-08.'),
  ('API Gateway (entrada única)', 'La puerta por donde entra todo pedido del portal. Revisa quién eres, tu rol y pone el número de seguimiento.'),
  ('Orquestador (ORQ)', 'El coordinador que sigue el proceso P-01 paso a paso y controla los plazos.'),
  ('BPMN', 'Forma estándar de dibujar un proceso de negocio (el diagrama del APF3). El orquestador sigue ese dibujo.'),
  ('Mensajería / BUS', 'El “periódico mural” donde los servicios publican lo que ya pasó para que se entere quien le interese.'),
  ('Evento', 'Un aviso de algo que ya pasó, por ejemplo “caso asignado” o “atención registrada”.'),
  ('Síncrono / asíncrono', 'Síncrono: pido y espero la respuesta (líneas azules). Asíncrono: aviso y sigo (líneas naranjas).'),
  ('Token', 'El pase temporal que recibes al iniciar sesión, con tu rol. Vence a los pocos minutos y se renueva.'),
  ('Autorización por objeto', 'La segunda revisión: además de tu rol, el servicio comprueba que ese caso en particular te corresponde.'),
  ('Correlation ID', 'El número de seguimiento (empieza con “c-”) que acompaña a una operación por todas las piezas.'),
  ('Trazabilidad', 'Poder reconstruir paso a paso qué pasó en una operación.'),
  ('Auditoría / bitácora', 'Registro de quién hizo qué y cuándo; no se puede modificar ni borrar.'),
  ('Reintentos con espera creciente', 'Volver a intentar esperando 2, 4 y 8 segundos, en vez de insistir sin parar.'),
  ('Cortocircuito (circuit breaker)', 'Dejar de llamar un rato a una pieza que sigue caída, para no saturarla.'),
  ('Idempotencia', 'Que repetir el mismo pedido no lo duplique, gracias a una marca única.'),
  ('Outbox (bandeja de salida)', 'Donde un servicio guarda sus avisos si la mensajería está caída, para enviarlos después.'),
  ('DLQ (no entregados)', 'Donde quedan los avisos que no se pudieron entregar tras varios intentos, para revisarlos o reenviarlos.'),
  ('Compensación', 'Lo que hace el sistema para dejar las cosas en orden cuando un paso falla a medias (por ejemplo, dejar el caso “Pendiente de asignar” y avisar a la dirección).'),
  ('Cubicol / SIAGIE', 'Cubicol: la plataforma académica de los colegios FAP. SIAGIE: el sistema del Minedu. Ninguno se conecta en el prototipo.'),
  ('Túnel', 'Un enlace temporal (con cloudflared) que permite abrir desde otro equipo la web que corre en tu PC.'),
  ('RN, E, C, SRV', 'Códigos del informe: RN = regla de negocio, E = escenario de error, C = contrato, SRV = servicio.'),
]

PREPARAR = [
  ('El día anterior', [
    '<code>cd prototipo</code> y <code>npm test</code>: deben salir <b>15/15</b>. Guarda una captura de esa salida por si hace falta (plan B).',
    'Lee la Parte 1 de esta guía y ensaya el recorrido completo una vez, con cronómetro.',
  ]),
  ('30 minutos antes', [
    'Terminal 1: <code>$env:DEMO_PASSWORD="UnaClaveDelGrupo"; npm start</code>. Terminal 2: <code>cloudflared tunnel --url http://127.0.0.1:3000</code>. Prueba el enlace desde el celular con datos móviles.',
    'Abre <b>dos ventanas</b> del navegador: <b>A</b> (la que se proyecta, para el perfil que actúa) y <b>B</b> (Administración → Centro de control, al costado).',
    'En la ventana A pon el zoom al 110 %.',
    'Pulsa <b>↺ Reiniciar</b> para partir de los datos iniciales.',
  ]),
]

PLAN_B = [
  ('Se cae internet o el enlace', 'Sigue en <code>http://localhost:3000</code> desde la misma PC, proyectando la pantalla.'),
  ('El enlace da “Bad gateway” (502)', 'La web se apagó: vuelve a encenderla en la terminal 1 sin cerrar el túnel y recarga.'),
  ('Algo se traba a mitad de la demo', '↺ Reiniciar (2 segundos) y retoma desde el paso en que ibas.'),
  ('Un número no coincide con la captura', 'Es normal: los datos de ejemplo cambian en cada envío. Explica lo que muestra la pantalla.'),
]
