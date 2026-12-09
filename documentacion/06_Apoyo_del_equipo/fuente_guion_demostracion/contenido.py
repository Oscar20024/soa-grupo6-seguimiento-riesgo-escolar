# Contenido del recorrido guiado de la demostración (P-01, Grupo 6).
# Cada escena tiene una o más láminas: captura + qué hacer (números = marcas naranjas) + qué decir.

ESCENAS = [
  {
    'n': 1, 'titulo': 'Ingreso y perfiles', 'perfil': 'Pantalla de ingreso', 'tiempo': '45 s',
    'laminas': [{
      'img': '01_ingreso', 'alto': '78mm',
      'hacer': [
        'Muestra el panel azul de la izquierda: es el proceso resumido en cinco pasos.',
        'Señala los seis perfiles. Comenta que el tutor también aparece “también docente”.',
        'En la ventana B elige <b>Administrador del sistema</b>, escribe la contraseña y pulsa <b>Ingresar</b>. La ventana A se queda en esta pantalla hasta la escena 3.',
      ],
      'decir': [
        'Lo primero que ve cualquier persona del colegio es esta entrada. A la izquierda está, en cinco pasos, el proceso que vamos a recorrer: el docente registra, el sistema evalúa, se abre un caso con responsable y plazo, el tutor atiende y se hace seguimiento cada quince días.',
        'A la derecha están los perfiles. Todos entran por la misma puerta, pero cada uno ve solo lo que le corresponde a su función. Y eso no lo decide la pantalla: cada vez que alguien pide algo, el sistema vuelve a comprobar quién es y qué puede hacer.',
        'Un detalle: el tutor también es docente. No tiene dos cuentas; tiene una sola con dos roles y elige con cuál trabaja.',
      ],
      'nota': 'Si preguntan cómo se valida: el inicio de sesión lo resuelve el servicio de identidad (SRV-08), que entrega un token con el rol; la entrada única (API Gateway) lo revisa en cada solicitud.',
    }],
  },
  {
    'n': 2, 'titulo': 'Cómo está armado por dentro', 'perfil': 'Administración → Centro de control', 'tiempo': '1 min',
    'laminas': [{
      'img': '02_control',
      'hacer': [
        'Señala el menú lateral izquierdo: Centro de control, Trazabilidad y Auditoría.',
        'Lee las cifras de arriba, sobre todo <b>11/11 partes del sistema funcionando</b>.',
        'Recorre el diagrama de arriba hacia abajo: Portal → API → ORQ y BUS → los ocho recuadros.',
        'Menciona que “Pruebas de contingencia” se usará más adelante.',
        'Menciona que el “Reloj del proceso” sirve para ver los plazos sin esperar días.',
      ],
      'decir': [
        'Esta es la vista que normalmente no ve el usuario final. En el apartado lateral izquierdo tenemos las tres funciones de administración: el centro de control, la trazabilidad y la auditoría. Son las que permiten saber si el sistema está sano y qué pasó en cada operación.',
        'Arriba vemos once de once componentes disponibles. Cada recuadro de abajo es una pieza que se encarga de una sola cosa: estudiantes, información académica, evaluación de riesgo, casos, atenciones, avisos, reportes e identidad. Cada una tiene su propia base de datos; ninguna entra a los datos de otra. Si necesita algo, lo pide.',
        'El portal nunca habla directamente con esas piezas: todo pasa por esta entrada única, la API. Y en el medio hay dos maneras de coordinarse: el orquestador, que lleva el proceso paso a paso tal como está en nuestro diagrama BPMN, y la mensajería, por donde se avisa lo que ya ocurrió para que se entere quien lo necesite.',
        'A la derecha tenemos dos herramientas de administración: las pruebas de contingencia y el reloj del proceso.',
      ],
      'nota': 'Deja esta ventana abierta al costado (ventana B) durante toda la demostración: las líneas se iluminan con cada acción que se haga en la otra.',
    }],
  },
  {
    'n': 3, 'titulo': 'El docente registra los datos de la semana', 'perfil': 'Docente (ventana A)', 'tiempo': '1 min',
    'laminas': [{
      'img': '03_docente_tabla',
      'hacer': [
        'Deja la sección <b>3.° B</b> y el periodo actual.',
        'Señala los <b>días de clase dictados</b>: ya vienen calculados.',
        'Lee la ayuda gris: los datos se envían acumulados cada semana.',
        'Pulsa <b>Llenar con datos de ejemplo</b>. Luego, en la fila de <b>Thiago</b>, escribe <b>4</b> faltas, <b>0</b> tardanzas y <b>2</b> cursos con C (lo usarás para explicar una regla).',
        'Pulsa <b>Enviar datos del periodo</b>. Si aparece “Ya envió datos…”, pulsa <b>Enviar actualización</b>.',
      ],
      'decir': [
        'Ahora entro como docente. Lo que pedimos al docente es mínimo: faltas sin justificar, tardanzas y cursos con nota C. No calcula ningún riesgo; solo registra lo que ya conoce.',
        'Fíjense que los días de clase ya vienen calculados. Eso lo resuelve el servicio académico, que es el que sabe del calendario escolar; la pantalla solo lo muestra. Si mañana el calendario viniera del sistema del colegio, se cambia en un solo lugar.',
        'Y los datos se envían acumulados cada semana, no al final del bimestre: así una racha de faltas se detecta en días. Si el docente vuelve a enviar la misma semana, el sistema le avisa y reemplaza los números; no duplica nada.',
      ],
      'nota': 'Con datos de ejemplo los números cambian en cada demostración; el resultado no será idéntico al de la captura siguiente.',
    }],
  },
  {
    'n': 4, 'titulo': 'Lo que pasa detrás de un clic', 'perfil': 'Ventana B (Centro de control) y luego ventana A', 'tiempo': '1 min',
    'laminas': [{
      'img': '04_control_en_vivo',
      'hacer': [
        'Justo después de enviar, mira la ventana B: el diagrama se ilumina.',
        'Señala la lista “Últimos intercambios”: cada línea es una conversación entre dos componentes.',
      ],
      'decir': [
        'Mientras el docente presiona enviar, en esta otra ventana vemos lo que ocurre por dentro. Las líneas azules son pedidos que esperan respuesta: el orquestador pregunta por el estudiante, luego por sus indicadores, después pide evaluar el riesgo y, si corresponde, abre el caso. Va en orden porque ese es el camino principal del proceso.',
        'Las líneas naranjas son avisos. Cuando el servicio académico termina, simplemente avisa “se procesó la carga”, y quien necesite enterarse se entera: el orquestador, los reportes, la bitácora. El que avisa no necesita saber quiénes lo escuchan. Si mañana agregamos un servicio nuevo que también quiera enterarse, no tocamos lo que ya funciona.',
      ],
    }, {
      'img': '05_docente_resultado',
      'hacer': [
        'Vuelve a la ventana A y muestra el resultado del envío.',
      ],
      'decir': [
        'Y aquí el resultado para el docente: cuántos estudiantes quedaron en riesgo alto, medio o bajo, a quiénes se les abrió un caso y a quién se avisó. Aparece en unos segundos y no en el mismo instante, porque los resultados se van completando a medida que llegan los avisos.',
        'Un caso interesante es Thiago: no tiene ninguna señal grave por sí sola, pero tiene dos señales medias a la vez, faltas y cursos con C. La regla del colegio dice que dos señales medias juntas suben a riesgo alto. Esa regla vive en un solo lugar; si tutoría decide cambiar un umbral, se cambia ahí y nada más se toca.',
        'Los que ya tenían un caso abierto no reciben otro: siguen con su seguimiento.',
      ],
      'nota': 'Reglas: RN-03 (faltas: 10 % medio, 20 % alto), RN-04 (6 tardanzas, bajo), RN-05 (cursos con C), RN-06 (el nivel final es el más grave; dos medios suben a alto).',
    }],
  },
  {
    'n': 5, 'titulo': 'Datos mal enviados', 'perfil': 'Docente (ventana A)', 'tiempo': '45 s',
    'laminas': [{
      'img': '06_docente_rechazo',
      'hacer': [
        'Pulsa <b>Subir archivo de Excel (CSV)</b> y elige <code>lote_con_errores_E-02.csv</code> (carpeta <code>prototipo/datos</code>). Envía y, si pregunta, confirma la actualización. Muestra el recuadro rojo.',
      ],
      'decir': [
        'No todo lo que llega se acepta. Aquí subo un archivo con errores: un estudiante con más faltas que días de clase, un código que no pertenece a la sección y un número escrito con letras.',
        'Cuando los errores pasan de un pequeño margen, el sistema rechaza la carga completa y explica fila por fila qué corregir. Esto ocurre en la entrada, antes de que nada llegue al proceso: preferimos detener un dato malo aquí que tener que deshacer un caso abierto por error.',
      ],
      'nota': 'Si preguntan el detalle técnico: más del 5 % de filas con error → respuesta 422 con el detalle de cada fila en formato estándar (RFC 9457).',
    }],
  },
  {
    'n': 6, 'titulo': 'El tutor atiende', 'perfil': 'Tutor de 3.° B (ventana A)', 'tiempo': '1 min 30 s',
    'laminas': [{
      'img': '07_tutor_seccion',
      'hacer': [
        'Señala “Trabajar como”: el tutor puede pasar a docente sin volver a ingresar.',
        'Lee las cifras: sin atender, vencen pronto, en atención, derivados.',
        'Abre el primer caso de <b>Atender primero</b>.',
      ],
      'decir': [
        'Ahora soy el tutor de tercero B. Lo primero que ve es una lista que ya viene ordenada por urgencia: arriba los casos cuyo plazo vence antes. El tutor no tiene que buscar a quién atender.',
        'Arriba a la izquierda puede cambiar a su rol de docente sin volver a ingresar; ese cambio también queda registrado.',
      ],
    }, {
      'img': '08_tutor_caso',
      'hacer': [
        'Señala la ruta del caso: dónde está y qué sigue.',
        'Lee “¿Por qué se abrió este caso?”.',
        'Lee el plazo: 3 días hábiles si es alto, 5 si es medio.',
      ],
      'decir': [
        'Dentro del caso, arriba vemos la ruta: caso abierto, primera atención, seguimiento y cierre. Es el mismo recorrido del diagrama del proceso, así que cualquiera entiende en qué punto está.',
        'Y algo que nos importaba: el sistema no es una caja negra. Aquí dice exactamente por qué se abrió el caso, con los números que lo justifican.',
        'A la derecha el plazo: tres días hábiles si el riesgo es alto, cinco si es medio. Si vence, se avisa a la dirección y, un día después, el caso se deriva solo.',
      ],
    }, {
      'img': '09_tutor_registrar',
      'hacer': [
        'Deja la pestaña <b>Registrar atención</b>.',
        'Escribe brevemente qué se conversó y los acuerdos.',
        'Pulsa <b>Guardar atención</b>.',
        'Menciona que la otra pestaña permite derivar a orientación.',
      ],
      'decir': [
        'Registro una entrevista con el estudiante y los acuerdos con la familia. Dos detalles que no se ven: si el tutor hace doble clic o se le corta el internet y vuelve a enviar, la atención no se guarda dos veces, porque cada formulario lleva una marca única y el servicio reconoce que ya la recibió.',
        'Y lo que escribe el tutor se guarda cifrado, porque es información de un menor de edad.',
      ],
    }, {
      'img': '10_tutor_atendido',
      'hacer': [
        'Muestra que el caso pasó a <b>En atención</b>.',
        'Señala que la ruta avanzó.',
        'Muestra la atención registrada.',
      ],
      'decir': [
        'El caso pasó a “En atención” sin que nadie lo mueva a mano. El proceso se enteró de que hubo una atención, avanzó y ya programó la revisión de los próximos quince días.',
      ],
    }],
  },
  {
    'n': 7, 'titulo': 'Cuando algo falla', 'perfil': 'Ventana B (Administración) y ventana A (Docente)', 'tiempo': '2 min',
    'laminas': [{
      'img': '11_falla_activar',
      'hacer': [
        'En la ventana B marca <b>No llegan las notas y asistencia</b>: aparece arriba una tarjeta roja que late, con “EN VIVO”.',
        'Lee rápido las tres columnas: qué está pasando, qué hace el sistema y cómo se soluciona.',
        'Señala el recuadro amarillo “Para verlo”: dice qué hacer para provocar el problema.',
        'Muestra que la opción quedó resaltada en la lista de fallas.',
      ],
      'decir': [
        'Ahora lo importante: ¿qué pasa cuando algo no responde? En un colegio real, la fuente de notas o de asistencia puede caerse justo cuando el docente envía. Vamos a provocar esa situación.',
        'Apenas la activo, el sistema nos dice qué está pasando y, sobre todo, qué debería hacer: reintentar, dejar de insistir si sigue caído y dejar el proceso en espera sin perder nada. Ahora vamos a comprobar que realmente lo hace.',
      ],
    }, {
      'img': '12_falla_docente',
      'hacer': [
        'En la ventana A, como docente, elige <b>3.° C</b>, llena con datos de ejemplo y envía (confirma la actualización si la pide). Muestra el mensaje.',
      ],
      'decir': [
        'El docente envía normalmente. Fíjense que no ve un error ni pierde lo que registró: el sistema le dice que sus datos quedaron registrados y que algunos estudiantes siguen en evaluación porque un servicio no responde. El problema es interno y lo resuelve el sistema, no el docente.',
      ],
    }, {
      'img': '13_falla_control', 'alto': '92mm',
      'hacer': [
        'Vuelve a la ventana B: en “Lo que va ocurriendo” aparecen, uno por uno, los intentos sin respuesta, la pausa para no saturar y “Queda en espera”.',
        'Lee el contador de intentos sin respuesta.',
        'Señala en el diagrama el componente marcado “CON FALLA” y la línea roja.',
        'Señala los avisos que entran por la esquina inferior izquierda.',
      ],
      'decir': [
        'Aquí lo vemos en vivo. El orquestador intenta de nuevo, esperando cada vez un poco más: dos, cuatro y ocho segundos. Como sigue fallando, abre el circuito: deja de insistir por un rato para no saturar a quien ya está caído. Y el proceso queda en espera, no se pierde.',
        'Hay una diferencia que cuidamos: si un servicio responde “tus datos están mal”, reintentar no tiene sentido. Pero si no responde a tiempo, no sabemos si lo hizo o no; en ese caso sí se reintenta, y con la misma marca, para que repetir nunca duplique nada.',
      ],
      'nota': 'Espera unos 20 segundos después del envío antes del siguiente paso: los reintentos tardan ~15 s y recién ahí los procesos quedan “en espera de datos”.',
    }, {
      'img': '14_falla_recupera',
      'hacer': [
        'Desmarca la falla: la tarjeta pasa a verde (“Incidente resuelto”). Luego pulsa <b>Reintentar ahora</b> (en el panel “Pruebas de contingencia”).',
        'Lee el aviso verde de abajo a la izquierda: “Se retomaron N evaluaciones pendientes”.',
      ],
      'decir': [
        'Cuando el servicio vuelve, los procesos retoman desde donde se quedaron. Ningún dato se perdió y ningún estudiante quedó sin evaluar. Normalmente esto ocurre solo con un temporizador; el botón es para no hacerles esperar en la demostración.',
      ],
      'nota': 'Si el profesor pide otra falla: “Mensajería interna caída” y luego registrar una atención como tutor. La tarjeta mostrará “Aviso guardado para después” y el aviso sale solo al desmarcarla.',
    }],
  },
  {
    'n': 8, 'titulo': 'Los plazos se cumplen solos', 'perfil': 'Ventana B y luego Equipo directivo', 'tiempo': '1 min',
    'laminas': [{
      'img': '15_reloj',
      'hacer': [
        'Fíjate en la fecha del proceso en la cabecera.',
        'Pulsa <b>+4 días</b> y luego <b>+1 día</b>. Con fin de semana de por medio puede hacer falta uno más.',
        'Muestra los avisos que aparecen en “Últimos intercambios”.',
      ],
      'decir': [
        'Los tiempos del diagrama del proceso no son un adorno: están programados. Para no esperar días, adelanto el reloj del proceso. Al pasar el plazo, el sistema avisa al tutor y a la dirección; si pasa un día más sin atención, el caso se deriva automáticamente a orientación.',
        'Nadie tuvo que acordarse de revisar fechas: el proceso lo controla solo.',
      ],
    }, {
      'img': '16_directivo_panel',
      'hacer': [
        'Entra como <b>Equipo directivo</b> (o “Ver como”) y muestra el <b>Panel</b>: casos abiertos, vencidos, atendidos a tiempo y derivados.',
      ],
      'decir': [
        'Y la dirección lo ve en su panel: casos abiertos, cuántos se atendieron dentro del plazo, cuántos se derivaron. Estas cifras no se calculan revisando caso por caso cada vez: el servicio de reportes las va armando a partir de los avisos que recibe, así la consulta no carga a los demás servicios.',
      ],
    }],
  },
  {
    'n': 9, 'titulo': 'Un estudiante sin tutor', 'perfil': 'Equipo directivo → Estudiantes', 'tiempo': '45 s',
    'laminas': [{
      'img': '17_directivo_sin_tutor',
      'hacer': [
        'Lee el aviso amarillo: hay una estudiante sin tutor.',
        'En su fila, elige el tutor de 3.° C y pulsa <b>Asignar</b>.',
      ],
      'decir': [
        'Una regla del colegio: si un estudiante no tiene tutor, no se evalúa, porque no habría nadie responsable de atenderlo. Aquí la dirección ve que Antonella no tiene tutor y se lo asigna.',
        'La matrícula y el tutor le pertenecen al servicio de estudiantes; ningún otro los modifica. Cuando cambia, avisa, y el cambio queda en la bitácora. Desde el próximo envío del docente, Antonella ya se evalúa.',
      ],
      'nota': 'Opcional: como docente, vuelve a enviar 3.° C (“Enviar actualización”) para mostrar que ahora sí se evalúa.',
    }],
  },
  {
    'n': 10, 'titulo': 'Orientación y la privacidad', 'perfil': 'Orientación', 'tiempo': '1 min',
    'laminas': [{
      'img': '18_orientacion_lista',
      'hacer': [
        'Señala el menú: orientación solo tiene “Casos derivados” y “Avisos”.',
        'Abre uno de los casos derivados.',
      ],
      'decir': [
        'Orientación solo ve los casos que le derivaron. Y no es solo que la pantalla los oculte: aunque alguien conociera el número de otro caso y lo pidiera directamente, el servicio de casos comprueba que tenga relación con él antes de responder.',
      ],
    }, {
      'img': '19_orientacion_cerrar',
      'hacer': [
        'Registra primero una atención especializada (pestaña “Registrar atención”) y luego abre <b>Cerrar caso</b>.',
        'Escribe el resultado de la atención.',
        'Pulsa <b>Cerrar caso</b>.',
        'Señala la atención registrada por orientación.',
      ],
      'decir': [
        'Orientación registra sus sesiones y, cuando termina la atención especializada, cierra el caso con un resumen. Lo que escribe orientación es reservado: el tutor y la dirección ven que hubo una atención, pero no el detalle.',
      ],
    }, {
      'img': '20_orientacion_cerrado',
      'hacer': [
        'Muestra el estado <b>Cerrado</b> y el aviso de confirmación.',
        'Muestra la ruta completa: abierto → derivado → cerrado.',
      ],
      'decir': [
        'El caso queda cerrado, con toda su ruta visible, y el tutor y la dirección reciben el aviso.',
      ],
    }],
  },
  {
    'n': 11, 'titulo': 'Reconstruir cualquier operación', 'perfil': 'Administración → Trazabilidad y Auditoría', 'tiempo': '1 min 30 s',
    'laminas': [{
      'img': '21_traza_lista',
      'hacer': [
        'En <b>Trazabilidad</b>, muestra las operaciones recientes y pulsa el identificador de una (por ejemplo, la del caso cerrado).',
      ],
      'decir': [
        'Para terminar, algo que pediría cualquier institución: si mañana un padre pregunta por qué se abrió el caso de su hijo, tenemos que poder reconstruirlo. Cada operación lleva un identificador desde que entra por la API, y ese identificador viaja en cada pedido y en cada aviso.',
      ],
    }, {
      'img': '22_traza_detalle',
      'hacer': [
        'Señala el identificador buscado.',
        'Lee cuántos registros y de cuántos componentes se juntaron.',
        'Señala los tiempos relativos (+ms) de cada paso.',
      ],
      'decir': [
        'Con un solo identificador juntamos lo que registraron todos los componentes que participaron, en orden y con su tiempo. Así se ve la operación de un estudiante o, con el identificador de la carga, el lote completo.',
      ],
    }, {
      'img': '23_auditoria',
      'hacer': [
        'Abre <b>Auditoría</b> y lee la frase de arriba.',
      ],
      'decir': [
        'Y la bitácora de auditoría: quién hizo qué, sobre qué y cuándo, incluidos los intentos que fueron denegados. Estos registros no se pueden modificar ni borrar.',
      ],
    }],
  },
]

CIERRE = [
  'Lo que vieron es el proceso que diseñamos en el BPMN funcionando de punta a punta: con sus reglas, sus plazos, sus fallas y su rastro.',
  'Los datos son ficticios porque se trata de menores de edad, y algunos sistemas externos del colegio están simulados, como la fuente de notas o el correo. Pero la conversación entre los servicios es real: se llaman, fallan, se recuperan y dejan registro.',
  'Para llevarlo a producción, las piezas ligeras se cambian por las del diseño objetivo sin cambiar los acuerdos entre servicios. Eso es lo que buscamos desde el inicio del curso.',
]

PREGUNTAS = [
  ('¿Qué está implementado y qué está simulado?', 'Son reales los 11 componentes con su propia base de datos, las llamadas entre ellos, los reintentos, los avisos por mensajería, la seguridad y la trazabilidad. Están simulados los datos (ficticios por ley), la fuente académica (archivo CSV), el correo y el reloj del proceso.'),
  ('¿Por qué no usaron Flowable, RabbitMQ o Keycloak?', 'Están en el diseño objetivo. En el prototipo usamos componentes propios más ligeros que conservan lo esencial (orquestación, mensajería con reintentos, tokens con roles) para que corra sin costo en cualquier PC.'),
  ('¿Por qué mezclar orquestación y eventos?', 'El camino principal necesita orden, plazos y compensación, por eso lo lleva el orquestador. Los avisos, reportes y auditoría solo necesitan enterarse de lo que pasó, por eso van por eventos.'),
  ('¿Qué pasa si se pierde la respuesta al crear un caso?', 'Se reintenta con la misma clave (la de la alerta) y el servicio de casos devuelve el mismo caso: no se duplica. Se puede mostrar con la falla “Respuesta lenta al abrir un caso” (E-06).'),
  ('¿Y si se cae la mensajería?', 'Los avisos esperan guardados en cada servicio y salen cuando vuelve (falla “Mensajería interna caída”, E-07).'),
  ('¿Qué impide que un tutor vea otra sección?', 'Dos controles: el rol en la entrada única y, dentro del servicio, la relación con el caso. Se puede probar ingresando como tutor de 3.° C.'),
  ('¿Por qué no está publicado en internet?', 'Es una demostración del proceso, no un producto para lanzar. Lo que se evalúa es la integración, y esa corre igual en local o por el enlace temporal.'),
]

PREPARAR = [
  ('El día anterior', [
    'Actualizar el servicio de casos con la corrección del 08/12 (Orientación puede ver el caso que acaba de cerrar). Sin ella, al cerrar un caso aparece un mensaje rojo aunque el cierre sí se guarda.',
    '<code>cd prototipo</code> y <code>npm test</code>: deben salir <b>15/15</b>. Guardar una captura de esa salida (plan B).',
    'Ensayar el recorrido completo una vez, con cronómetro.',
  ]),
  ('30 minutos antes', [
    'Terminal 1: <code>$env:DEMO_PASSWORD="UnaClaveDelGrupo"; npm start</code>. Terminal 2: <code>cloudflared tunnel --url http://127.0.0.1:3000</code>. Probar el enlace desde el celular con datos móviles.',
    'Abrir <b>dos ventanas</b> del navegador: <b>A</b> (la que se proyecta, para el perfil que actúa) y <b>B</b> (Administración → Centro de control, al costado).',
    'En la ventana A: zoom al 110 % y <b>Vista técnica apagada</b> (se enciende solo si el profesor pide ver identificadores).',
    'Pulsar <b>↺ Reiniciar</b> para partir de los datos iniciales.',
  ]),
]

PLAN_B = [
  ('Se cae internet o el enlace', 'Seguir en <code>http://localhost:3000</code> desde la misma PC, proyectando la pantalla.'),
  ('El enlace da “Bad gateway” (502)', 'La web se apagó: volver a encenderla en la terminal 1 sin cerrar el túnel y recargar.'),
  ('Algo se traba a mitad de la demo', '↺ Reiniciar (2 segundos) y retomar desde el paso en que iban.'),
  ('Un número no coincide con la captura', 'Normal: los datos de ejemplo cambian en cada envío. Explicar lo que muestra la pantalla.'),
]
