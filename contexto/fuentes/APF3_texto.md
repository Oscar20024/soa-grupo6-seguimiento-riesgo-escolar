![]((figura del docx original) image1.png){width="3.125in"
height="0.6979166666666666in"}

**Facultad de Ingeniería**

Carrera Profesional de Ingeniería de Sistemas e Informática

**APF3 -- Avance de Proyecto Final 3**

*Integración y gestión de procesos empresariales mediante SOA*

**"Diseño de una arquitectura orientada a servicios para la integración
y gestión del seguimiento de estudiantes en riesgo escolar en la I.E.
Mayor FAP René García Castellano, Ica - 2026"**

**Curso:**

Arquitectura Orientada al Servicio

**Docente:**

CUSTODIO LOYOLA, CRISTIAN MAX

**Estudiantes (Grupo 6):**

Bustamante Pillaca, Mayra Carolina - (U22216998)

Gutierrez Rojas, Oscar Antonio - (U20217239)

Ramirez Gutierrez, Diego Kevin - (U22224423)

**Ica -- Perú**

**2026**

**ÍNDICE**

**2. RESUMEN DEL PROYECTO 5**

**3. PROBLEMA EMPRESARIAL Y OBJETIVOS 5**

> 3.1. Contexto de la organización 5
>
> 3.2. Problema empresarial 6
>
> 3.3. Formulación del problema 7
>
> 3.4. Objetivo general 7
>
> 3.5. Objetivos específicos 7
>
> 3.6. Alcance de la propuesta 7

**4. EVOLUCIÓN DEL PROYECTO DESDE LA APF1 Y LA APF2 8**

> 4.1. Lo que se definió en la APF1 8
>
> 4.2. Lo que se definió en la APF2 8
>
> 4.3. Observaciones y mejoras incorporadas en la APF3 8
>
> 4.4. Comparación de la evolución 9
>
> 4.5. Lo que se mantiene 10

**5. PROCESO EMPRESARIAL SELECCIONADO 10**

> 5.1. Identificación del proceso 10
>
> 5.2. Justificación de la selección 10
>
> 5.3. Objetivo y límites del proceso 10
>
> 5.4. Actores del proceso 11
>
> 5.5. Entradas, salidas e indicadores del proceso 11
>
> 5.6. Reglas de negocio del proceso 11

**6. MODELO DEL PROCESO DE NEGOCIO (BPM) 12**

> 6.1. Notación y criterios de modelado 12
>
> 6.2. Descripción de las actividades 14
>
> 6.3. Decisiones del proceso 14
>
> 6.4. Estados del caso 15
>
> 6.5. Relación entre BPM y SOA 16

**7. ARQUITECTURA SOA ACTUALIZADA 17**

> 7.1. Visión general 17
>
> 7.2. Capas y componentes 17
>
> 7.3. Cambios respecto a la arquitectura de la APF2 17
>
> 7.4. Decisiones de arquitectura 18

**8. IDENTIFICACIÓN DE SERVICIOS Y RESPONSABILIDADES 20**

> 8.1. Inventario de servicios 20
>
> 8.2. Operaciones, eventos y consumidores 20
>
> 8.3. Límites de responsabilidad 21
>
> 8.4. Componentes que no son servicios de negocio 22

**9. INTEGRACIÓN Y COORDINACIÓN DE SERVICIOS 22**

> 9.1. Estilos de interacción 22
>
> 9.2. Contratos síncronos 22
>
> 9.3. Catálogo de eventos 23
>
> 9.4. Orquestación o coreografía: decisión y justificación 24
>
> 9.5. Middleware de integración 25
>
> 9.6. Diagrama de integración y coordinación 25

**10. MECANISMOS DE CONFIABILIDAD Y GESTIÓN DE ERRORES 27**

> 10.1. Principios 27
>
> 10.2. Política por interacción 27
>
> 10.3. Tiempos de espera, reintentos y espera incremental 27
>
> 10.4. Idempotencia: cómo se evita una operación duplicada 28
>
> 10.5. Tratamiento de excepciones 28
>
> 10.6. Compensación de operaciones 29
>
> 10.7. Recuperación ante la caída del orquestador 30
>
> 10.8. Bandeja de salida transaccional (outbox) 30
>
> 10.9. Escenarios de error y verificación del diseño 30

**11. SEGURIDAD DE LA ARQUITECTURA 31**

> 11.1. Activos y amenazas 31
>
> 11.2. Autenticación 31
>
> 11.3. Autorización por rol y por objeto 32
>
> 11.4. Confidencialidad 32
>
> 11.5. Integridad 33
>
> 11.6. Protección de credenciales y accesos 33
>
> 11.7. Seguridad por componente 34
>
> 11.8. Cumplimiento normativo 34

**12. MONITOREO Y TRAZABILIDAD 34**

> 12.1. Objetivo 34
>
> 12.2. Registros estructurados (logs) 35
>
> 12.3. Identificador de correlación (Correlation ID) 35
>
> 12.4. Indicadores y umbrales de alerta 36
>
> 12.5. Tablero y alertas 36
>
> 12.6. Reconstrucción de una operación 36
>
> 12.7. Diferencia entre registros técnicos y auditoría 37

**13. CONCLUSIONES Y RECOMENDACIONES 37**

> 13.1. Conclusiones 37
>
> 13.2. Recomendaciones 38

**14. REFERENCIAS BIBLIOGRÁFICAS Y TÉCNICAS 39**

**ANEXOS 42**

> Anexo A. Respuestas a las preguntas orientadoras de la sustentación 42
>
> Anexo B. Ejemplos de mensajes 42
>
> Anexo C. Lista de verificación de la APF3 43

# 2. RESUMEN DEL PROYECTO

El presente proyecto plantea el diseño de una arquitectura orientada a
servicios (SOA) para integrar y gestionar el proceso de seguimiento de
estudiantes en riesgo escolar en la Institución Educativa Mayor FAP René
García Castellano, ubicada en Ica. El diagnóstico desarrollado en la
APF1 identificó dificultades de interoperabilidad entre las actividades
relacionadas con la asistencia, el rendimiento académico, la generación
de alertas, la gestión de casos y las intervenciones. Estas actividades
se registran en medios independientes y requieren procedimientos
manuales, lo que ocasiona duplicidad de información, demoras en la
atención y ausencia de un historial centralizado que permita identificar
a los responsables, las acciones realizadas y los resultados obtenidos.

En la APF2 se diseñó una arquitectura compuesta por ocho servicios
(SRV-01 a SRV-08), un orquestador del proceso (ORQ), un broker de
mensajes (BUS), un API Gateway y contratos de comunicación basados en
REST/JSON y eventos. En esta tercera etapa, la propuesta profundiza en
la integración entre la gestión de procesos de negocio (BPM) y la
arquitectura orientada a servicios (SOA). Para ello, se desarrolla el
modelado BPMN 2.0 del proceso P-01, correspondiente a la identificación,
atención y seguimiento de estudiantes en riesgo escolar. Asimismo, se
establece la relación entre las actividades del proceso y los servicios
responsables de ejecutarlas, definiendo un modelo de coordinación
híbrido: orquestación para controlar el flujo principal, debido a su
duración, plazos y participación de actores humanos; y coreografía para
gestionar acciones complementarias, como notificaciones, actualización
de indicadores y auditoría, sin interrumpir la atención del estudiante.

Adicionalmente, se especifican mecanismos de confiabilidad, como tiempos
de espera, reintentos con espera incremental, idempotencia, tratamiento
de excepciones, compensación de operaciones y bandeja de salida
transaccional. En materia de seguridad, se definen controles de
autenticación mediante OpenID Connect, autorización basada en roles y
permisos sobre los recursos, cifrado de información, protección de
credenciales y auditoría. Finalmente, se establecen mecanismos de
monitoreo y trazabilidad mediante registros estructurados,
identificadores de correlación (Correlation ID), trazas distribuidas,
métricas e indicadores con umbrales iniciales de alerta.

La propuesta tiene un alcance académico y de diseño; por tanto, no
contempla la implementación completa de un sistema funcional. Las reglas
de negocio y los umbrales definidos constituyen parámetros preliminares
que deberán validarse con los responsables institucionales antes de su
aplicación con información real.

**Palabras clave:** SOA, BPM, BPMN, orquestación, coreografía,
confiabilidad, trazabilidad, riesgo escolar.

# 3. PROBLEMA EMPRESARIAL Y OBJETIVOS

## 3.1. Contexto de la organización

La Institución Educativa Mayor FAP René García Castellano es un colegio
de la Fuerza Aérea del Perú ubicado en Ica, que utiliza Cubicol como
plataforma académica de los Colegios FAP (Centro de Administración de
Servicios Educativos, s. f.). En el proceso de seguimiento estudiantil
participan docentes, tutores, personal de orientación, personal
administrativo y el equipo directivo. El estudiante constituye el sujeto
principal del seguimiento, mientras que la familia participa en los
acuerdos y acciones de acompañamiento. Sin embargo, en la versión
propuesta, ni los estudiantes ni sus familiares tendrán acceso directo a
la plataforma.

**3.2. Problema empresarial**

Los sistemas de alerta temprana usan indicadores como la asistencia y el
rendimiento para identificar a quienes necesitan atención (UNESCO,
2022), y en el Perú el Ministerio de Educación implementó Alerta Escuela
con ese fin (Ministerio de Educación del Perú \[Minedu\], 2020a). Sin
embargo, detectar una señal de riesgo no garantiza que el estudiante sea
atendido: también hay que asignar un responsable, registrar lo que se
hizo, verificar si hubo mejora y decidir si el caso se cierra o se
escala. De acuerdo con el diagnóstico preliminar desarrollado en la
APF1, estas actividades se apoyan en registros independientes y
procedimientos manuales, situación que puede ocasionar los problemas y
consecuencias identificados en la Tabla 1.

**Tabla 1**

*Problemas del proceso actual y su consecuencia (identificados en la
APF1)*

  -----------------------------------------------------------------------
  **Problema identificado**       **Consecuencia en la institución**
  ------------------------------- ---------------------------------------
  Información académica           No se puede ver en conjunto la
  distribuida en Cubicol, hojas   asistencia, el rendimiento y las
  de cálculo y registros de       intervenciones de un estudiante
  tutoría                         

  Falta de integración entre la   Una alerta puede quedar sin responsable
  detección del riesgo y la       ni plazo
  gestión del caso                

  Seguimiento manual de las       Demoras, omisiones y casos sin atención
  alertas e intervenciones        dentro del plazo

  Ausencia de un historial        No se sabe quién atendió, qué acciones
  centralizado                    se hicieron ni con qué resultado

  Elaboración manual de reportes  El equipo directivo no dispone de
                                  información oportuna para supervisar

  Dependencia directa entre       Incorporar una nueva fuente de datos o
  funciones                       un nuevo módulo exige cambios en lo
                                  existente
  -----------------------------------------------------------------------

*Nota.* Elaboración propia a partir del diagnóstico preliminar de la
APF1, que deberá confirmarse con encuestas y entrevistas en la
institución.

Desde el punto de vista tecnológico, el problema es la ausencia de
interoperabilidad entre capacidades de negocio que necesitan compartir
información. Por ello se propone una solución SOA, en la que cada
capacidad se expone como un servicio con contrato definido, y una
gestión del proceso (BPM) que asegure que cada alerta recorre el camino
completo hasta su cierre o escalamiento.

## 3.3. Formulación del problema

¿De qué manera una arquitectura orientada a servicios, coordinada con un
modelo de proceso BPM, permitirá integrar la información académica con
la alerta, la gestión de casos, la intervención y el seguimiento de
estudiantes en riesgo escolar en la I.E. Mayor FAP René García
Castellano, Ica, durante el año 2026?

## 3.4. Objetivo general

Diseñar una arquitectura orientada a servicios que integre la
información académica y los procesos de alerta, gestión de casos,
intervención y seguimiento estudiantil, con la finalidad de mejorar la
atención y la trazabilidad de los estudiantes en situación de riesgo
escolar en la I.E. Mayor FAP René García Castellano, Ica, durante el año
2026.

## 3.5. Objetivos específicos

1.  Modelar en BPMN 2.0 el proceso P-01 e identificar las actividades
    soportadas por cada servicio SOA.

2.  Actualizar la arquitectura SOA del APF2, precisando servicios,
    responsabilidades e interacciones.

3.  Definir y justificar el modelo de coordinación (orquestación,
    coreografía o combinación) y los componentes de integración
    necesarios.

4.  Establecer mecanismos de confiabilidad para fallos, demoras,
    solicitudes repetidas e inconsistencias.

5.  Definir los controles de autenticación, autorización,
    confidencialidad, integridad y protección de credenciales.

6.  Definir los mecanismos de monitoreo y trazabilidad que permitan
    supervisar los servicios y reconstruir una operación que atraviesa
    varios componentes.

## 3.6. Alcance de la propuesta

La APF3 es una propuesta de diseño con alcance académico. Comprende el
proceso P-01 y los servicios que lo soportan; no comprende la
implementación completa del software, la integración directa con SIAGIE
o con Cubicol (que depende de una interfaz autorizada por la
institución) ni el acceso de estudiantes o familias a la plataforma. Los
datos de ejemplo son ficticios y los umbrales de las reglas de negocio
son preliminares: deben validarse con los responsables de tutoría y
orientación antes de aplicarse con información real.

# 4. EVOLUCIÓN DEL PROYECTO DESDE LA APF1 Y LA APF2

## 4.1. Desarrollo de la propuesta en la APF1

En la APF1 se delimitó el contexto institucional, el problema y el
objetivo general, y se propuso una primera arquitectura con siete
servicios (estudiantes, académico, riesgo y alertas, gestión de casos,
intervenciones y seguimiento, notificaciones y reportes), un API
Gateway, un registro de servicios y medidas preliminares de seguridad:
autenticación, control de acceso por roles, HTTPS, validación de datos,
auditoría y copias de seguridad. También se estableció que Cubicol sería
una fuente externa solo si existiera una interfaz autorizada; en su
defecto, los datos se cargarían mediante archivos Excel o CSV.

## 4.2. Consolidación del diseño en la APF2

La APF2 profundizó el diseño inicial de la arquitectura. Se organizaron
los servicios en las capas de negocio, aplicación e infraestructura, y
se incorporó SRV-08 (Identidad y Auditoría) para centralizar las
funciones transversales de seguridad y auditoría. Asimismo, se separó la
coordinación del proceso mediante un orquestador (ORQ), evitando
concentrar la lógica de negocio en el servicio de Gestión de Casos, y se
incorporó un broker de mensajes (BUS) para gestionar la comunicación
asíncrona entre servicios.

También se definió el proceso P-01 en doce pasos, las reglas de negocio
RN-01 a RN-10, los contratos C-01 a C-06 y los escenarios de error E-01
a E-05. Finalmente, se descartó el uso de un ESB, al considerarse
innecesario para las necesidades de integración de la solución
propuesta.

## 4.3. Observaciones y mejoras incorporadas en la APF3

A partir de la revisión del diseño desarrollado en la APF2, se
identificaron aspectos que requerían mayor precisión para fortalecer la
coherencia entre el proceso de negocio, los servicios y los mecanismos
técnicos de la arquitectura. En esta etapa se incorporan las mejoras
correspondientes, las cuales se resumen en la Tabla 2.

**Tabla 2**

*Aspectos pendientes de la APF2 y mejora incorporada en la APF3*

  --------------------------------------------------------------------------
  **Aspecto detectado en la  **Mejora en la APF3**             **Sección**
  APF2**                                                       
  -------------------------- --------------------------------- -------------
  Las reglas RN-01, RN-02,   Catálogo completo de reglas RN-01 5.6
  RN-07, RN-08 y RN-10 se    a RN-10 con su servicio           
  mencionaban en el flujo,   responsable                       
  pero la tabla de reglas                                      
  solo detallaba RN-03 a                                       
  RN-06 y RN-09                                                

  El diagrama de proceso     Modelo BPMN 2.0 con tareas de     6
  usaba carriles, pero no    servicio y de usuario,            
  distinguía tareas de       temporizadores, error de borde y  
  servicio y de usuario ni   eventos publicados, más una       
  eventos de borde           matriz actividad--servicio        

  La coordinación híbrida se Criterios de decisión, matriz de  9
  describía de forma general coordinación por interacción y    
                             catálogo de eventos               

  La confiabilidad se        Política por interacción          10
  presentaba por escenario   (timeout, reintentos, backoff,    
                             idempotencia), clasificación de   
                             excepciones, compensaciones y     
                             bandeja de salida transaccional   
                             (outbox)                          

  El nombre de SRV-08        Se unifica como SRV-08 Identidad  8.1
  aparecía como "Identidad y y Auditoría, con dos componentes  
  Auditoría" y como          internos: proveedor de identidad  
  "Identidad y Acceso"       y bitácora                        

  La seguridad se describía  Matriz rol--operación, tokens de  11
  por componente             servicio, autorización por        
                             objeto, control de concurrencia y 
                             gestión de secretos               

  El monitoreo se limitaba   Estrategia de observabilidad con  12
  al id de correlación y a   registros estructurados,          
  la salud de los servicios  métricas, trazas, tablero,        
                             alertas e indicadores con         
                             umbrales iniciales                

  La APF2 anunció un         La pauta de la APF3 no exige      10.9 y 13
  prototipo para la APF3     implementación; se priorizó el    
                             diseño y se verifica cada         
                             mecanismo con escenarios          
                             recorridos paso a paso. El        
                             prototipo queda como              
                             recomendación                     
  --------------------------------------------------------------------------

## 4.4. Comparación de la evolución

**Tabla 3**

*Evolución del proyecto entre la APF1, la APF2 y la APF3*

  ----------------------------------------------------------------------------
  **Aspecto**     **APF1**        **APF2**            **APF3**
  --------------- --------------- ------------------- ------------------------
  Enfoque         Problema y      Diseño detallado de Integración y gestión
                  propuesta       la arquitectura     del proceso (BPM--SOA)
                  inicial                             

  Proceso P-01    Etapas          Doce pasos, reglas  Modelo BPMN 2.0, estados
                  generales       y diagrama en       del caso y matriz
                                  carriles            actividad--servicio

  Servicios       Siete servicios Ocho servicios      Mismos ocho servicios
                                  clasificados        con operaciones y
                                  (SRV-01 a SRV-08)   eventos publicados y
                                                      consumidos

  Coordinación    No definida     Orquestador y       Decisión justificada por
                                  broker; modelo      interacción y catálogo
                                  híbrido             de eventos

  Confiabilidad   Copias de       Escenarios E-01 a   Política por
                  seguridad       E-05                interacción,
                                                      idempotencia,
                                                      compensaciones, outbox y
                                                      E-06 a E-08

  Seguridad       Usuario y       OIDC, JWT,          Matriz rol--operación,
                  contraseña,     autorización por    tokens de servicio,
                  roles, HTTPS    objeto              secretos, concurrencia y
                                                      cumplimiento de la Ley
                                                      29733

  Monitoreo y     Registro de     Id de correlación y Logs estructurados,
  trazabilidad    auditoría       bitácora            trazas, métricas,
                                                      tablero, alertas y
                                                      reconstrucción de
                                                      transacciones
  ----------------------------------------------------------------------------

## 4.5. Elementos que se mantienen de los avances anteriores

se mantienen la institución de referencia, el problema empresarial, el
objetivo general, los actores involucrados, el proceso P-01, los ocho
servicios identificados y las principales decisiones arquitectónicas
establecidas en la APF2: utilización de API Gateway, exclusión de ESB,
incorporación del orquestador y el broker de mensajes, comunicación
mediante REST/JSON y AMQP/JSON, y separación de las bases de datos por
servicio.

En consecuencia, la APF3 no incorpora nuevos servicios de negocio, sino
que profundiza en la forma en que estos se coordinan, gestionan los
errores, protegen la información y supervisan sus operaciones.

# 5. PROCESO EMPRESARIAL SELECCIONADO

## 5.1. Identificación del proceso

El proceso seleccionado es P-01: identificación, atención y seguimiento
de estudiantes en riesgo escolar, el mismo de la APF1 y la APF2.
Comienza cuando se carga la información académica del periodo (o con el
corte semanal programado) y termina cuando la evaluación queda
registrada sin riesgo, o cuando el caso abierto se cierra con mejora
sostenida o se escala a orientación o dirección.

## 5.2. Justificación de la selección

P-01 es el proceso que más depende de los servicios SOA, porque
atraviesa casi todas las capacidades de la plataforma: datos del
estudiante (SRV-01), indicadores académicos (SRV-02), reglas de riesgo
(SRV-03), casos (SRV-04), intervenciones (SRV-05), avisos (SRV-06),
indicadores (SRV-07) e identidad y auditoría (SRV-08). Además, reúne las
características que justifican BPM: participan varios actores, hay
decisiones, plazos y escalamientos, combina tareas automáticas con
tareas humanas y puede durar varias semanas. El impacto de una falla en
este proceso no se limita al ámbito tecnológico, ya que una demora en la
identificación o atención de una alerta puede afectar el acompañamiento
oportuno de un estudiante en situación de riesgo escolar.

## 5.3. Objetivo y límites del proceso

El objetivo del proceso es garantizar que cada estudiante identificado
con riesgo medio o alto cuente con un responsable y un plazo definido
para su atención, de modo que el caso pueda cerrarse cuando se evidencie
una mejora sostenida o escalarse al área correspondiente, manteniendo un
historial completo y auditable.

El alcance de P-01 no comprende la ejecución de la matrícula ni el
registro de calificaciones, aunque utiliza estos datos como insumos para
evaluar el riesgo. Tampoco incluye la atención psicológica propiamente
dicha; la plataforma se limita a registrar la derivación, las
intervenciones documentadas y los acuerdos establecidos.

## 5.4. Actores del proceso

**Tabla 4**

*Actores de P-01 y su participación*

  ------------------------------------------------------------------------
  **Actor**          **Participación en P-01**            **Carril BPMN**
  ------------------ ------------------------------------ ----------------
  Docente o personal Carga el lote académico del periodo  Docente /
  administrativo     (Excel/CSV) y corrige los errores    administrativo
                     que reporte la validación            

  Plataforma SOA     Valida datos, evalúa el riesgo,      Plataforma SOA
  (ORQ y servicios)  registra casos, programa revisiones  
                     y publica eventos                    

  Tutor              Usuario principal: atiende el caso,  Tutor
                     registra intervenciones y decide si  
                     requiere apoyo especializado         

  Orientación        Atiende los casos derivados y        Orientación
  (psicología o      registra sus acciones                
  convivencia)                                            

  Equipo directivo   Recibe avisos de casos de riesgo     Equipo directivo
                     alto o vencidos, atiende             
                     escalamientos y supervisa            
                     indicadores                          

  Administrador del  Gestiona cuentas, roles, parámetros  No aplica
  sistema            y monitoreo técnico (no participa en 
                     el flujo de negocio)                 
  ------------------------------------------------------------------------

## 5.5. Entradas, salidas e indicadores del proceso

**Tabla 5**

*Entradas, salidas e indicadores de P-01*

  -----------------------------------------------------------------------
  **Elemento**    **Descripción**
  --------------- -------------------------------------------------------
  Entradas        Lote académico del periodo (asistencia, tardanzas,
                  calificaciones AD, A, B, C), datos de matrícula y
                  tutor, reglas de riesgo configuradas

  Salidas         Evaluaciones registradas, alertas, casos con
                  responsable y plazo, intervenciones, casos cerrados o
                  escalados, eventos para reportes y auditoría

  Indicadores del Tiempo desde la alerta hasta la primera atención;
  proceso         porcentaje de casos atendidos dentro del plazo;
                  porcentaje de casos cerrados con mejora; número de
                  casos escalados por periodo
  -----------------------------------------------------------------------

*Nota.* Los indicadores del proceso son los que ya se propusieron medir
en la APF2 (sección 8.4) y se supervisan en el tablero de la sección 12.

## 5.6. Reglas de negocio del proceso

La Tabla 6 completa el catálogo de reglas de la APF2. Los valores son
preliminares y deberán validarse con tutoría y orientación.

**Tabla 6**

*Reglas de negocio RN-01 a RN-10*

  ------------------------------------------------------------------------------
  **Código**   **Regla**                                       **Responsable**
  ------------ ----------------------------------------------- -----------------
  RN-01        Solo se evalúan estudiantes con matrícula       ORQ con SRV-01
               vigente y tutor asignado en el periodo          

  RN-02        No se evalúa el riesgo con datos incompletos o  ORQ con SRV-02
               con una fecha de corte de más de 7 días; la     
               instancia queda "en espera de datos"            

  RN-03        Inasistencias injustificadas equivalentes al 10 SRV-03
               % y menores al 20 %: indicador de riesgo medio; 
               desde el 20 %: indicador de riesgo alto.        

  RN-04        Seis o más tardanzas en el periodo: indicador   SRV-03
               de riesgo bajo.                                 

  RN-05        Dos áreas con calificación C: indicador de      SRV-03
               riesgo medio; tres o más: indicador de riesgo   
               alto.                                           

  RN-06        El nivel final es el del indicador más grave;   SRV-03
               dos o más indicadores en riesgo medio elevan el 
               resultado a alto                                

  RN-07        Una alerta genera como máximo un caso y un      SRV-04
               estudiante tiene como máximo un caso abierto    

  RN-08        Plazo de primera atención: 3 días hábiles para  ORQ y SRV-04
               riesgo alto y 5 días hábiles para riesgo medio  

  RN-09        Revisión cada 15 días; dos revisiones           ORQ y SRV-04
               consecutivas sin riesgo y al menos una          
               intervención documentada permiten cerrar; dos   
               revisiones sin disminución del riesgo obligan a 
               escalar                                         

  RN-10        Si vence el plazo de RN-08: recordatorio al     ORQ, SRV-06 y
               tutor y aviso al equipo directivo; si pasan 24  SRV-04
               horas más sin atención, el caso se escala       
               automáticamente                                 
  ------------------------------------------------------------------------------

# 6. MODELO DEL PROCESO DE NEGOCIO (BPM)

## 6.1. Notación y criterios de modelado

El proceso se modela con BPMN 2.0 (Object Management Group \[OMG\],
2014). Se usa un solo pool con cinco carriles y se distinguen dos tipos
de tarea: las tareas de servicio, que ejecuta la plataforma invocando un
servicio SOA, y las tareas de usuario, que realiza una persona desde el
portal. Cada tarea indica en azul el servicio, la regla o el contrato
que la soporta. Se usan eventos de temporizador para los plazos (RN-08 y
RN-09), un evento de error de borde para la falta de datos (E-01) y un
evento publicado para el inicio de la coreografía. El modelo constituye
la base para la implementación del proceso en Flowable, donde deberán
configurarse las tareas, condiciones, variables, temporizadores e
integraciones necesarias para su ejecución.

**Figura 1**

*Modelo BPMN 2.0 del proceso P-01 con las actividades soportadas por
servicios SOA*

![]((figura del docx original) image2.png){width="8.895833333333334in"
height="5.489583333333333in"}

*Nota.* Elaboración propia. Las tareas azules son tareas de servicio y
las naranjas, tareas de usuario. El texto azul indica el servicio, la
regla o el contrato que soporta cada actividad.

## 6.2. Descripción de las actividades

**Tabla 7**

*Actividades del modelo BPMN y servicio que las soporta*

  ----------------------------------------------------------------------------------------
  **N.°**   **Actividad**     **Tipo**       **Carril**       **Servicio o     **Regla**
                                                              contrato**       
  --------- ----------------- -------------- ---------------- ---------------- -----------
  1         Cargar lote       Usuario        Docente /        SRV-02 (vía      \-
            académico                        administrativo   Gateway)         

  2         Validar lote      Servicio       Plataforma       SRV-02 y SRV-01  E-02

  3         Iniciar           Servicio       Plataforma       ORQ (Correlation \-
            evaluación                                        ID)              

  4         Obtener datos del Servicio       Plataforma       SRV-01 (C-01) y  RN-01,
            estudiante                                        SRV-02 (C-02)    RN-02

  5         Evaluar riesgo    Servicio       Plataforma       SRV-03 (C-03)    RN-03 a
                                                                               RN-06

  6         Registrar         Servicio       Plataforma       SRV-03           \-
            resultado o                                                        
            alerta                                                             
            informativa                                                        

  7         Registrar caso y  Servicio       Plataforma       SRV-04 (C-04)    RN-07,
            asignar tutor                                                      RN-08

  8         Publicar          Evento         Plataforma       BUS, SRV-06,     \-
            caso.asignado y                                   SRV-07, SRV-08   
            notificar                                                          

  9         Realizar primera  Usuario        Tutor            SRV-05 (C-06)    RN-08
            atención                                                           

  10        Brindar atención  Usuario        Orientación      SRV-05           \-
            especializada                                                      

  11        Esperar revisión  Temporizador   Plataforma       ORQ              RN-09

  12        Re-evaluar riesgo Servicio       Plataforma       SRV-02 y SRV-03  RN-09

  13        Cerrar caso       Servicio       Tutor            SRV-04           RN-09

  14        Recordatorio y    Servicio       Equipo directivo SRV-06           RN-10
            aviso                                                              

  15        Escalar o derivar Servicio       Equipo directivo SRV-04           RN-09,
            caso                                                               RN-10

  16        Supervisar casos  Usuario        Equipo directivo SRV-07           \-
            e indicadores                                                      
  ----------------------------------------------------------------------------------------

## 6.3. Decisiones del proceso

**Tabla 8**

*Compuertas exclusivas del modelo*

  ------------------------------------------------------------------------
  **Compuerta**     **Condición**             **Camino**
  ----------------- ------------------------- ----------------------------
  ¿Lote válido?     Más de 5 % de filas con   Se rechaza el lote y se
                    error                     devuelve un reporte por fila
                                              al responsable de la carga

  ¿Lote válido?     5 % o menos de filas con  Se aceptan las filas válidas
                    error                     y continúa el proceso

  ¿Nivel de riesgo? Sin riesgo o riesgo bajo  Se registra la evaluación
                                              (bajo: alerta informativa en
                                              observación, sin caso)

  ¿Nivel de riesgo? Riesgo medio o alto       Se registra el caso con
                                              responsable y plazo

  ¿Atención         El tutor indica que el    Se deriva a orientación
  especializada?    caso supera su ámbito     

  ¿Hay mejora?      Dos revisiones            Se cierra el caso
                    consecutivas sin riesgo y 
                    una intervención          
                    documentada               

  ¿Hay mejora?      El riesgo disminuye, pero Continúa el seguimiento
                    aún no cumple la regla de (nueva espera de 15 días)
                    cierre                    

  ¿Hay mejora?      Dos revisiones sin        Se escala el caso
                    disminución del riesgo    
  ------------------------------------------------------------------------

## 6.4. Estados del caso

El orquestador conserva el estado de ejecución del proceso, mientras que
SRV-04 conserva el estado administrativo del caso. SRV-04 solo acepta
transiciones válidas; cualquier otra devuelve un error de conflicto
(HTTP 409), lo que impide, por ejemplo, cerrar un caso que nunca fue
atendido.

**Tabla 9**

*Transiciones válidas del estado del caso en SRV-04*

  ----------------------------------------------------------------------------------------
  **Estado origen**      **Disparador**   **Estado destino**     **Quién lo solicita**
  ---------------------- ---------------- ---------------------- -------------------------
  (nuevo)                Registro del     ASIGNADO               ORQ
                         caso (C-04)                             

  (nuevo)                Falla definitiva PENDIENTE_ASIGNACION   ORQ (compensación)
                         del registro                            
                         tras la alerta                          
                         (E-03)                                  

  PENDIENTE_ASIGNACION   Asignación       ASIGNADO               Equipo directivo
                         manual de un                            
                         responsable                             

  ASIGNADO               Primera          EN_ATENCION            ORQ al recibir
                         intervención                            intervencion.registrada
                         registrada                              

  EN_ATENCION            Primera revisión EN_SEGUIMIENTO         ORQ
                         programada                              

  EN_SEGUIMIENTO         Mejora sostenida CERRADO                Tutor, validado por ORQ
                         (RN-09)                                 

  ASIGNADO, EN_ATENCION  Sin mejora,      ESCALADO               ORQ, tutor o equipo
  o EN_SEGUIMIENTO       plazo vencido                           directivo
                         (RN-10) o                               
                         derivación                              
  ----------------------------------------------------------------------------------------

## 6.5. Relación entre BPM y SOA

BPM define qué debe ocurrir, en qué orden, quién lo hace y bajo qué
condiciones; SOA aporta cómo se ejecuta cada actividad mediante
servicios con contrato. La relación se concreta de tres maneras, tal
como pide la pauta:

-   Implementar. Cada tarea de servicio del modelo se ejecuta invocando
    una operación publicada. Por ejemplo, "Evaluar riesgo" es la
    operación POST /api/v1/riesgo/evaluaciones de SRV-03 (C-03). Si la
    institución cambia los umbrales, solo cambia la configuración de
    SRV-03; el modelo BPMN permanece igual.

-   Integrar. El proceso necesita datos de fuentes distintas: matrícula
    y tutor (SRV-01), indicadores de un archivo importado (SRV-02) y
    estados de caso (SRV-04). El orquestador los combina mediante
    contratos, sin que ningún servicio acceda a la base de datos de
    otro. El adaptador de SRV-02 aísla el formato de los archivos, de
    modo que una futura interfaz de Cubicol solo cambiaría el adaptador.

-   Reutilizar. Las mismas capacidades sirven a más de una actividad y a
    otros procesos: SRV-06 envía tanto el aviso de asignación como el
    recordatorio de RN-10; SRV-01 es consumido por el ORQ, por SRV-02 al
    validar lotes y por el portal administrativo; SRV-03 podría evaluar
    un reporte bimestral sin crear casos; y SRV-08 protege y audita a
    todos los servicios.

La Tabla 10 resume qué servicio participa en cada actividad del modelo.

**Tabla 10**

*Matriz de trazabilidad entre actividades BPMN y servicios*

  ---------------------------------------------------------------------------------------------------------
  **Actividad**             **S01**   **S02**   **S03**   **S04**   **S05**   **S06**   **S07**   **S08**
  ------------------------- --------- --------- --------- --------- --------- --------- --------- ---------
  1-2. Cargar y validar     X         X                                                           X
  lote                                                                                            

  3-4. Iniciar y obtener    X         X                                                           X
  datos                                                                                           

  5-6. Evaluar riesgo                           X                                                 X

  7-8. Registrar caso y                                   X                   X         X         X
  notificar                                                                                       

  9-10. Atención e                                        X         X                   X         X
  intervención                                                                                    

  11-12. Revisión y                   X         X                                                 X
  re-evaluación                                                                                   

  13-15. Cierre,                                          X                   X         X         X
  recordatorio y                                                                                  
  escalamiento                                                                                    

  16\. Supervisión                                                                      X         X
  ---------------------------------------------------------------------------------------------------------

*Nota.* S01 a S08 corresponden a SRV-01 a SRV-08. SRV-08 participa en
todas las actividades porque valida la identidad y registra la
auditoría.

# 7. ARQUITECTURA SOA ACTUALIZADA

## 7.1. Visión general

La Figura 2, al final de esta sección, presenta la arquitectura
actualizada. Conserva las cinco capas de la APF2 (consumidores, acceso,
coordinación y mensajería, servicios y datos, y sistemas externos) y
añade una banda transversal con los componentes de observabilidad,
gestión de secretos y respaldos que se definen en esta entrega. Las
flechas azules son llamadas síncronas con contrato (C-01 a C-06) y las
naranjas discontinuas, eventos asíncronos que circulan por el BUS.

## 7.2. Capas y componentes

**Tabla 11**

*Capas de la arquitectura y responsabilidad de sus componentes*

  -----------------------------------------------------------------------
  **Capa**       **Componentes**     **Responsabilidad**
  -------------- ------------------- ------------------------------------
  1\.            Usuarios por rol y  Usan las capacidades según su rol.
  Consumidores y portal web          El portal no contiene reglas de
  canal                              negocio ni accede a bases de datos

  2\. Acceso y   API Gateway,        Punto único de entrada: TLS,
  seguridad      registro de         validación del token, rol por ruta,
                 servicios y SRV-08  límite de tasa y generación del
                 (identidad)         Correlation ID; el registro publica
                                     la ubicación, la versión y el
                                     contrato de cada servicio

  3\.            ORQ (Flowable) y    El ORQ ejecuta el modelo BPMN de
  Coordinación y BUS (RabbitMQ)      P-01 con estado persistente,
  mensajería                         temporizadores, reintentos y
                                     compensación; el BUS transporta
                                     eventos con colas durables y cola de
                                     mensajes fallidos

  4\. Servicios  SRV-01 a SRV-08 y   Lógica y datos propios expuestos
  y datos        sus esquemas        solo mediante contratos; SRV-07
                 PostgreSQL          mantiene una proyección de lectura
                                     alimentada por eventos

  5\. Sistemas   Excel/CSV, Cubicol  Fuentes y destinos fuera de la
  externos       (futuro), servidor  plataforma, aislados por adaptadores
                 de correo, SIAGIE   
                 (futuro)            

  Transversal    Logs, métricas,     Supervisión de la operación,
  (APF3)         trazas, tablero,    protección de credenciales y
                 secretos y          recuperación de la información
                 respaldos           
  -----------------------------------------------------------------------

## 7.3. Cambios respecto a la arquitectura de la APF2

-   Se agrega la banda de observabilidad: todos los componentes de las
    capas 2 a 4 emiten registros estructurados, métricas y trazas con el
    mismo Correlation ID (sección 12).

-   Se agrega la gestión de secretos y los respaldos cifrados como
    componentes explícitos, que en la APF2 solo figuraban como medidas.

-   Cada servicio que publica eventos usa una tabla outbox en su propio
    esquema para no perder eventos cuando el BUS no está disponible
    (sección 10.8).

-   Se hace explícito el flujo de eventos de vuelta al ORQ
    (lote.procesado e intervencion.registrada), que permite al proceso
    continuar sin que el ORQ consulte periódicamente a los servicios.

-   Se precisa que el ORQ obtiene un token de servicio propio para
    llamar a SRV-01 a SRV-04, distinto del token de los usuarios
    (sección 11.2).

## 7.4. Decisiones de arquitectura

**Tabla 12**

*Decisiones de arquitectura, alternativa descartada y justificación*

  ----------------------------------------------------------------------------
  **Decisión**    **Alternativa      **Justificación según la necesidad del
                  descartada**       negocio**
  --------------- ------------------ -----------------------------------------
  Orquestador con Codificar el flujo P-01 dura semanas y tiene plazos y
  motor BPMN      dentro de SRV-04   escalamientos; un motor conserva el
  (Flowable)                         estado de cada caso, ejecuta
                                     temporizadores y muestra en qué paso está
                                     cada estudiante

  Broker de       Kafka              El volumen es bajo (cientos de
  mensajes                           estudiantes); se necesitan colas
  (RabbitMQ)                         durables, reintentos y cola de fallidos,
                                     no procesamiento masivo de flujos

  API Gateway     Acceso directo del Centraliza autenticación, límite de tasa
                  portal a cada      y Correlation ID, y oculta la ubicación
                  servicio           interna de los servicios

  Sin ESB         ESB con            Solo hay una fuente externa basada en
                  transformaciones   archivos; un ESB añadiría costo y un
                  centralizadas      punto central de falla sin beneficio real

  REST/JSON y     SOAP/XML           No hay sistemas heredados que exijan SOAP
  AMQP/JSON                          y el portal consume JSON de forma nativa

  Un esquema      Base de datos      Evita que un servicio dependa de las
  PostgreSQL por  compartida         tablas de otro y permite cambiar un
  servicio                           servicio sin afectar a los demás

  Keycloak (OIDC) Usuarios y         Una sola identidad para todos los
  como SRV-08     contraseñas en     servicios, roles centralizados y doble
                  cada servicio      factor para cargos con mayor privilegio
  ----------------------------------------------------------------------------

*Nota.* Las tecnologías son de código abierto, documentadas y
ejecutables en un solo servidor de la institución; son una referencia
para el prototipo y no componentes ya implementados.

**Figura 2**

*Arquitectura SOA actualizada de la plataforma de seguimiento
estudiantil*

![]((figura del docx original) image3.png){width="8.204239938757656in"
height="5.247129265091863in"}

*Nota.* Elaboración propia. Evoluciona la Figura 2 de la APF2. Los
componentes con borde discontinuo son integraciones futuras que dependen
de una autorización institucional.

# 8. IDENTIFICACIÓN DE SERVICIOS Y RESPONSABILIDADES

## 8.1. Inventario de servicios

Se mantienen los ocho servicios de la APF2, clasificados según el modelo
de referencia de OASIS (2006) y los tipos de servicio de Erl (2016). Se
unifica el nombre de SRV-08 como Identidad y Auditoría: un solo servicio
de infraestructura con dos componentes internos, el proveedor de
identidad (Keycloak) y la bitácora de auditoría.

**Tabla 13**

*Inventario de servicios, tipo, responsabilidad y proveedor*

  -------------------------------------------------------------------------------------------
  **Código**   **Servicio**     **Tipo**          **Responsabilidad**        **Proveedor**
  ------------ ---------------- ----------------- -------------------------- ----------------
  SRV-01       Estudiantes      Aplicación        Datos maestros del         Módulo de
                                                  estudiante: matrícula      estudiantes
                                                  vigente, grado, sección y  
                                                  tutor                      

  SRV-02       Académico        Aplicación        Asistencia, tardanzas y    Módulo académico
                                                  calificaciones por         con adaptador de
                                                  periodo; validar e         archivos
                                                  importar lotes             

  SRV-03       Riesgo y Alertas Negocio           Evaluar indicadores con    Motor de reglas
                                                  reglas configurables y     
                                                  emitir alertas             

  SRV-04       Gestión de Casos Negocio           Crear, asignar, escalar y  Módulo de casos
                                                  cerrar casos; controlar    
                                                  estados y plazos           

  SRV-05       Intervenciones y Negocio           Registrar entrevistas,     Módulo de
               Seguimiento                        llamadas, tutorías,        seguimiento
                                                  acuerdos y evolución       

  SRV-06       Notificaciones   Infraestructura   Enviar avisos por correo y Módulo de
                                                  bandeja interna a partir   notificaciones y
                                                  de eventos                 servidor de
                                                                             correo

  SRV-07       Reportes         Aplicación        Consolidar indicadores de  Proyección de
                                                  riesgos, casos,            lectura
                                                  intervenciones y plazos    

  SRV-08       Identidad y      Infraestructura   Autenticar, emitir tokens, Keycloak y
               Auditoría                          gestionar roles y          registro de
                                                  registrar la bitácora      auditoría
  -------------------------------------------------------------------------------------------

## 8.2. Operaciones, eventos y consumidores

**Tabla 14**

*Operaciones expuestas, eventos y consumidores de cada servicio*

  ---------------------------------------------------------------------------------------------------------------
  **Servicio**   **Operaciones principales     **Eventos que publica**    **Eventos que        **Consumidores**
                 (REST, /api/v1)**                                        consume**            
  -------------- ----------------------------- -------------------------- -------------------- ------------------
  SRV-01         GET /estudiantes, GET         \-                         \-                   ORQ, SRV-02,
                 /estudiantes/{codigo}                                                         portal

  SRV-02         POST /academico/lotes, GET    lote.procesado             \-                   ORQ, SRV-07,
                 /academico/indicadores                                                        portal

  SRV-03         POST /riesgo/evaluaciones,    alerta.generada            \-                   ORQ
                 GET /riesgo/reglas                                                            

  SRV-04         POST /casos, PATCH            caso.asignado,             \-                   ORQ, portal,
                 /casos/{id}/estado, PATCH     caso.cerrado,                                   SRV-07
                 /casos/{id}/responsable       caso.escalado                                   

  SRV-05         POST                          intervencion.registrada,   \-                   Portal (tutor y
                 /casos/{id}/intervenciones,   intervencion.anulada                            orientación), ORQ
                 GET                                                                           
                 /casos/{id}/intervenciones                                                    

  SRV-06         GET /notificaciones (bandeja  notificacion.fallida       caso.asignado,       Tutores,
                 interna)                                                 caso.escalado,       orientación,
                                                                          recordatorio.plazo   directivos

  SRV-07         GET /reportes/casos, GET      \-                         Todos los eventos de Equipo directivo y
                 /reportes/indicadores                                    negocio              tutores

  SRV-08         /auth (OIDC), GET /auditoria  \-                         Todos los eventos    API Gateway, todos
                                                                                               los servicios,
                                                                                               administrador
  ---------------------------------------------------------------------------------------------------------------

## 8.3. Límites de responsabilidad

Para evitar duplicidad de funciones, cada servicio tiene también un
límite explícito:

-   SRV-01 identifica al estudiante, pero no decide sobre su riesgo.

-   SRV-02 entrega indicadores, pero no los interpreta; tampoco lee
    calificaciones directamente de Cubicol sin una interfaz autorizada.

-   SRV-03 decide el nivel de riesgo, pero no crea casos ni conoce al
    tutor.

-   SRV-04 administra el estado del caso, pero no decide cuándo
    re-evaluar: eso lo hace el ORQ según RN-09.

-   SRV-05 guarda las intervenciones, pero no cambia el estado del caso;
    lo comunica mediante un evento.

-   SRV-06 comunica, pero no modifica el proceso; si un aviso falla, el
    caso sigue visible en la bandeja interna.

-   SRV-07 consolida información, pero nunca escribe en los datos de
    otros servicios.

-   SRV-08 autentica y registra, pero la decisión de autorización por
    objeto la toma cada servicio.

## 8.4. Componentes que no son servicios de negocio

El ORQ, el BUS, el API Gateway y el registro de servicios no se cuentan
en el inventario porque no aportan una capacidad de negocio nueva: el
ORQ coordina capacidades existentes, el BUS transporta mensajes, el
Gateway controla la entrada y el registro permite descubrir los
servicios. Separarlos de los servicios evita que la lógica de negocio
termine en la infraestructura de integración, un riesgo frecuente cuando
el gateway o el broker empiezan a "decidir".

# 9. INTEGRACIÓN Y COORDINACIÓN DE SERVICIOS

## 9.1. Estilos de interacción

En P-01 se usan tres estilos de interacción, cada uno elegido según lo
que necesita la actividad:

-   Solicitud y respuesta síncrona (REST/JSON). Cuando el ORQ necesita
    una respuesta para decidir el siguiente paso: datos del estudiante,
    indicadores, nivel de riesgo y registro del caso.

-   Eventos asíncronos (AMQP/JSON por el BUS). Cuando un hecho ya
    ocurrió y otros componentes deben reaccionar sin bloquear al emisor:
    avisos, indicadores y auditoría.

-   Tarea humana. Cuando una persona debe actuar (cargar un lote,
    atender un caso). El ORQ no espera activamente: espera un evento
    (intervencion.registrada) o el vencimiento de un temporizador.

## 9.2. Contratos síncronos

Todos los contratos usan HTTPS, rutas versionadas (/api/v1), las
cabeceras Authorization (token JWT), X-Correlation-Id e Idempotency-Key
en las operaciones de creación, y errores con el formato de detalles de
problema (Nottingham et al., 2023).

**Tabla 15**

*Contratos síncronos de P-01*

  ------------------------------------------------------------------------------------------------------------------------
  **Contrato**   **Consumidor → **Operación**                               **Entrada**     **Salida**       **Timeout**
                 proveedor**                                                                                 
  -------------- -------------- ------------------------------------------- --------------- ---------------- -------------
  C-01           ORQ → SRV-01   GET /estudiantes?seccion&estado=vigente     Sección y       Código, nombres, 3 s
                                                                            periodo         grado, sección,  
                                                                                            tutorId          

  C-02           ORQ → SRV-02   GET                                         Código y        \%               5 s
                                /academico/indicadores?estudiante&periodo   periodo         inasistencias,   
                                                                                            tardanzas, áreas 
                                                                                            con C, fecha de  
                                                                                            corte            

  C-03           ORQ → SRV-03   POST /riesgo/evaluaciones                   Código,         Nivel, reglas    5 s
                                                                            periodo,        activadas,       
                                                                            indicadores     alertaId         

  C-04           ORQ → SRV-04   POST /casos (Idempotency-Key = alertaId)    alertaId,       casoId, estado   3 s
                                                                            código, nivel,                   
                                                                            responsable,                     
                                                                            plazo                            

  C-05           SRV-04 → BUS → Evento caso.asignado                        eventoId,       \- (asíncrono)   \-
                 consumidores                                               casoId, nivel,                   
                                                                            responsable,                     
                                                                            plazo,                           
                                                                            correlationId                    

  C-06           Tutor →        POST /casos/{id}/intervenciones             Tipo, fecha,    intervencionId   5 s
                 Gateway →                                                  descripción,                     
                 SRV-05                                                     acuerdos,                        
                                                                            próxima                          
                                                                            revisión                         
  ------------------------------------------------------------------------------------------------------------------------

## 9.3. Catálogo de eventos

Todos los eventos usan el mismo sobre (Anexo B): eventoId único, tipo,
version, ocurridoEn, correlationId y datos. Se publican en el
intercambio seguimiento.eventos y cada consumidor tiene su propia cola
durable, de modo que la falla de un consumidor no afecta a los demás.

**Tabla 16**

*Eventos de negocio del proceso P-01*

  ------------------------------------------------------------------------------------------
  **Evento**                **Publicador**   **Consumidores**   **Propósito**
  ------------------------- ---------------- ------------------ ----------------------------
  lote.procesado            SRV-02           ORQ, SRV-07,       Iniciar la evaluación de las
                                             SRV-08             secciones con datos válidos

  alerta.generada           SRV-03           SRV-07, SRV-08     Registrar en indicadores las
                                                                alertas, incluidas las de
                                                                riesgo bajo

  caso.asignado             SRV-04           SRV-06, SRV-07,    Avisar al tutor (y a
                                             SRV-08             dirección si es riesgo
                                                                alto), actualizar
                                                                indicadores y auditar

  intervencion.registrada   SRV-05           ORQ, SRV-07,       Continuar el proceso
                                             SRV-08             (EN_ATENCION) y programar la
                                                                revisión de RN-09

  intervencion.anulada      SRV-05           ORQ, SRV-07,       Compensar una intervención
                                             SRV-08             registrada por error

  recordatorio.plazo        ORQ              SRV-06, SRV-08     Ejecutar RN-10 cuando vence
                                                                el plazo de primera atención

  caso.cerrado /            SRV-04           SRV-06, SRV-07,    Informar el resultado final
  caso.escalado                              SRV-08             del caso

  notificacion.fallida      SRV-06           SRV-08 (y alerta   Dejar constancia de un aviso
                                             técnica)           que agotó sus reintentos
  ------------------------------------------------------------------------------------------

## 9.4. Orquestación o coreografía: decisión y justificación

En la orquestación, un coordinador central decide qué servicio se
invoca, cuándo y con qué datos; en la coreografía, cada servicio
reacciona a los eventos de los demás sin un coordinador. Para elegir, se
evaluaron las características de P-01 (Tabla 17).

**Tabla 17**

*Criterios de decisión entre orquestación y coreografía para P-01*

  --------------------------------------------------------------------------
  **Característica de   **Orquestación**   **Coreografía**   **Qué
  P-01**                                                     conviene**
  --------------------- ------------------ ----------------- ---------------
  Proceso de larga      El motor guarda el Cada servicio     Orquestación
  duración (semanas)    estado y ejecuta   tendría que       
  con plazos de RN-08 y temporizadores     controlar plazos  
  RN-09                                    por su cuenta     

  Decisiones            Un solo lugar      La lógica queda   Orquestación
  encadenadas (datos →  decide el          repartida entre   
  riesgo → caso)        siguiente paso     servicios         

  Tareas humanas y      El modelo BPMN las Difícil saber     Orquestación
  escalamientos         representa y       quién debe actuar 
                        supervisa          y cuándo          

  Visibilidad del       Se consulta el     Hay que           Orquestación
  avance para la        estado de cada     reconstruirlo a   
  dirección             instancia          partir de eventos 

  Avisos, indicadores y El ORQ tendría que Cada consumidor   Coreografía
  auditoría             llamar y esperar a reacciona por su  
                        cada uno           cuenta            

  Tolerancia a fallos   Una falla del      La falla queda    Coreografía
  de servicios          correo bloquearía  aislada en su     
  secundarios           el flujo           cola              

  Agregar consumidores  Hay que modificar  Basta suscribirse Coreografía
  en el futuro          el proceso         al evento         
  --------------------------------------------------------------------------

Decisión: coordinación híbrida. P-01 se coordina por orquestación en su
camino principal, porque es un proceso de larga duración con decisiones
encadenadas, plazos, tareas humanas y escalamientos que alguien debe
controlar de extremo a extremo; si se hiciera solo por coreografía,
nadie sabría con certeza en qué estado está cada estudiante, que es
justamente el problema que dio origen al proyecto. Las acciones
complementarias se resuelven por coreografía, porque avisar, actualizar
indicadores y auditar no cambian el curso del proceso y no deben detener
la atención si fallan. Esta decisión es la misma de la APF2; la APF3 la
justifica con criterios y la aplica interacción por interacción (Tabla
18).

**Tabla 18**

*Mecanismo de coordinación aplicado a cada interacción*

  -----------------------------------------------------------------------
  **Interacción**            **Mecanismo**     **Motivo**
  -------------------------- ----------------- --------------------------
  ORQ con SRV-01, SRV-02,    Orquestación      El ORQ necesita la
  SRV-03 y SRV-04 (C-01 a    síncrona          respuesta para decidir el
  C-04)                                        siguiente paso

  SRV-04 publica             Coreografía       Avisar, actualizar
  caso.asignado                                indicadores y auditar no
                                               deben bloquear el registro
                                               del caso

  Tutor registra una         Tarea humana vía  La realiza una persona; el
  intervención (C-06)        Gateway           ORQ solo espera el
                                               resultado

  SRV-05 publica             Evento que        Evita que el ORQ consulte
  intervencion.registrada y  reactiva la       periódicamente a SRV-05
  el ORQ la consume          orquestación      

  Vencimiento de RN-08 y     Temporizador del  Los plazos forman parte
  RN-09                      ORQ               del proceso y deben
                                               controlarse en un solo
                                               lugar

  SRV-07 y SRV-08            Coreografía       Son consumidores pasivos
                                               de todos los eventos
  -----------------------------------------------------------------------

## 9.5. Middleware de integración

**Tabla 19**

*Componentes de integración: decisión y justificación*

  -------------------------------------------------------------------------
  **Componente**    **¿Se    **Justificación**
                    usa?**   
  ----------------- -------- ----------------------------------------------
  API Gateway       Sí       Único punto de entrada para el portal:
                             autenticación, límite de tasa, enrutamiento y
                             Correlation ID

  Mensajería        Sí       Desacopla avisos, reportes y auditoría;
  (RabbitMQ)                 garantiza entrega con colas durables,
                             reintentos y cola de fallidos

  Motor de          Sí       Ejecuta el modelo BPMN de P-01 con estado
  orquestación               persistente y temporizadores
  (Flowable)                 

  ESB               No       Con ocho servicios y una sola fuente externa
                             basada en archivos, las transformaciones se
                             resuelven en el adaptador de SRV-02. Se
                             reevaluaría si se integran SIAGIE u otras
                             entidades con protocolos distintos
  -------------------------------------------------------------------------

## 9.6. Diagrama de integración y coordinación

La Figura 3 muestra la interacción completa para un estudiante con
riesgo alto. El bloque A es la orquestación síncrona (pasos 1 a 6): el
ORQ recibe lote.procesado, crea la instancia con su Correlation ID y
llama en orden a SRV-01, SRV-02, SRV-03 y SRV-04; cada respuesta
determina el siguiente paso. El bloque B es la coreografía (pasos 7 a
9): SRV-04 publica caso.asignado y cada consumidor reacciona por su
cuenta; SRV-06 avisa al tutor. El bloque C es la tarea humana (pasos 10
a 13): el tutor registra la intervención por el Gateway, SRV-05 publica
intervencion.registrada y ese evento reactiva al ORQ, que programa la
revisión de 15 días.

**Figura 3**

*Diagrama de secuencia de la integración y coordinación de servicios en
P-01*

![]((figura del docx original) image4.png){width="8.739583333333334in"
height="5.489583333333333in"}

*Nota.* Elaboración propia. Datos ficticios, coherentes con los ejemplos
del Anexo B de la APF2.

# 10. MECANISMOS DE CONFIABILIDAD Y GESTIÓN DE ERRORES

## 10.1. Principios

Los mecanismos de esta sección responden a cuatro compromisos del
proceso: (1) ninguna alerta de riesgo medio o alto puede quedar sin
caso; (2) una solicitud repetida no puede crear un caso o una
intervención duplicada; (3) la falla de un servicio secundario (correo,
reportes, auditoría) no detiene la atención del estudiante; y (4) no se
toma una decisión de riesgo con datos incompletos (RN-02). Los patrones
aplicados son los de reintento, interruptor de circuito y transacción
compensatoria (Microsoft, s. f.-a, s. f.-b, s. f.-c), el canal de
mensajes fallidos (Hohpe y Woolf, 2003) y la bandeja de salida
transaccional (Richardson, s. f.).

## 10.2. Política por interacción

**Tabla 20**

*Timeout, reintentos, idempotencia y respuesta final por interacción*

  ----------------------------------------------------------------------------------------
  **Interacción**   **Timeout**   **Reintentos y **Idempotencia**   **Si falla
                                  backoff**                         definitivamente**
  ----------------- ------------- -------------- ------------------ ----------------------
  C-01 ORQ → SRV-01 3 s           3 reintentos   Lectura (GET),     Instancia "en espera
                                  (2, 4 y 8 s)   idempotente por    de datos" (E-01);
                                                 naturaleza         aviso al administrador

  C-02 ORQ → SRV-02 5 s           3 reintentos   Lectura (GET)      Igual que C-01; no se
                                  (2, 4 y 8 s)                      evalúa (RN-02)

  C-03 ORQ → SRV-03 5 s           2 reintentos   evaluacionId =     Evaluación pendiente;
                                  (2 y 4 s)      código + periodo + se reintenta en el
                                                 fecha de corte     siguiente corte

  C-04 ORQ → SRV-04 3 s           3 reintentos   Idempotency-Key =  Compensación E-03:
                                  (2, 4 y 8 s)   alertaId; un caso  alerta en
                                                 abierto por        PENDIENTE_ASIGNACION y
                                                 estudiante (RN-07) aviso a dirección

  C-06 Tutor →      5 s           Sin reintento  Idempotency-Key    Mensaje claro al
  SRV-05                          automático; el generado por el    tutor; puede reenviar
                                  portal         portal al abrir el sin duplicar
                                  conserva el    formulario         
                                  formulario                        

  Eventos del BUS   30 s por      5 reintentos   Cada consumidor    Cola de fallidos
                    mensaje       (1, 5, 15, 30  guarda los         (DLQ), evento
                                  y 60 min)      eventoId           notificacion.fallida y
                                                 procesados         alerta técnica
  ----------------------------------------------------------------------------------------

*Nota.* Los tiempos son valores iniciales para el prototipo; se
ajustarán con las mediciones de la sección 12.

## 10.3. Tiempos de espera, reintentos y espera incremental

Cada llamada síncrona del ORQ tiene un tiempo de espera propio (Tabla
20), para que una demora no deje al proceso bloqueado indefinidamente.
Solo se reintentan los errores transitorios: tiempo agotado, HTTP 503
(servicio no disponible) y HTTP 429 (límite de tasa). No se reintentan
los errores que no cambiarán al repetir la solicitud: 400 y 422 (datos
inválidos), 401 y 403 (sin permiso) y 409 (conflicto de estado). La
espera incremental duplica el intervalo en cada intento y le suma un
componente aleatorio de hasta 1 segundo, para que varias instancias no
reintenten al mismo tiempo:

> espera(n) = 2 s × 2\^(n-1) + aleatorio(0 a 1 s)     →   2 s, 4 s, 8 s

Además, el ORQ aplica un interruptor de circuito por servicio: tras 5
fallos consecutivos, deja de llamar al servicio durante 60 segundos y
marca las instancias afectadas como "en espera", en lugar de saturar un
servicio que ya tiene problemas. Pasado ese tiempo, deja pasar una
solicitud de prueba y, si responde, vuelve a la operación normal.

## 10.4. Idempotencia: cómo se evita una operación duplicada

Una solicitud puede repetirse porque el ORQ no recibió la respuesta a
tiempo, porque el tutor presionó dos veces "Guardar" o porque el BUS
entregó un mensaje dos veces (la entrega es "al menos una vez"). Se usan
tres mecanismos complementarios:

1.  Clave de idempotencia en las creaciones. El consumidor envía
    Idempotency-Key (en C-04 es el alertaId; en C-06, un identificador
    generado por el portal). SRV-04 y SRV-05 guardan la clave con la
    respuesta durante 7 días; si la clave llega de nuevo, devuelven la
    misma respuesta sin crear otro registro.

2.  Restricción de negocio en la base de datos. Un índice único impide
    un segundo caso abierto para el mismo estudiante (RN-07), aunque la
    clave fuera distinta.

3.  Consumidores idempotentes. Cada consumidor registra el eventoId
    procesado; si el mismo evento llega otra vez, lo confirma y lo
    descarta.

Ejemplo: el ORQ envía C-04 con la clave AL-30117; SRV-04 crea el caso
CS-1204, pero la respuesta se pierde por un corte de red. A los 2
segundos el ORQ reintenta con la misma clave y SRV-04 responde 201 con
el mismo CS-1204. El resultado es un solo caso, y la bitácora registra
el reintento.

## 10.5. Tratamiento de excepciones

**Tabla 21**

*Clasificación de excepciones y respuesta de la arquitectura*

  -------------------------------------------------------------------------------
  **Tipo**        **Ejemplo en P-01**      **Código**   **Respuesta**
  --------------- ------------------------ ------------ -------------------------
  Validación      Lote con códigos         400 / 422    No se reintenta; reporte
                  inexistentes o notas                  por fila al responsable
                  fuera de la escala                    (E-02)

  Autenticación o Token vencido; tutor que 401 / 403    No se reintenta; se
  autorización    consulta un caso de otra              registra en auditoría y,
                  sección                               si se repite, se genera
                                                        alerta de seguridad

  Conflicto de    Cerrar un caso que nunca 409          No se reintenta; el ORQ
  estado          fue atendido; escalar un              toma el camino
                  caso ya cerrado                       alternativo del modelo

  Transitorio     Servicio caído, tiempo   503 / 429 /  Reintento con backoff e
                  agotado, límite de tasa  timeout      interruptor de circuito

  Interno no      Error de programación en 500          Un reintento; si
  esperado        un servicio                           persiste, incidente
                                                        técnico y la instancia
                                                        queda en espera con su
                                                        estado guardado
  -------------------------------------------------------------------------------

*Nota.* Todas las respuestas de error usan el formato de detalles de
problema (RFC 9457) e incluyen el correlationId, de modo que el error
pueda rastrearse en los registros.

## 10.6. Compensación de operaciones

Las operaciones de P-01 ocurren en servicios distintos, con bases de
datos propias, por lo que no existe una transacción única que pueda
deshacerlas todas. Cuando un paso posterior falla, se ejecuta una
compensación: una operación de negocio que corrige el efecto del paso
anterior sin borrar el historial.

**Tabla 22**

*Compensaciones definidas para P-01*

  ------------------------------------------------------------------------
  **Situación**            **Compensación**                **Resultado**
  ------------------------ ------------------------------- ---------------
  La alerta se generó,     La alerta pasa a                Ninguna alerta
  pero el caso no pudo     PENDIENTE_ASIGNACION, se avisa  media o alta
  registrarse tras los     a dirección para asignación     queda sin caso
  reintentos (E-03)        manual y el ORQ reintenta cada  
                           hora                            

  El caso se asignó a un   El ORQ solicita a SRV-04 la     Asignación
  tutor que ya no está a   reasignación al tutor vigente   válida con
  cargo de la sección      (PATCH /casos/{id}/responsable) historial del
                           y SRV-06 avisa al nuevo         cambio
                           responsable                     

  Intervención registrada  SRV-05 la anula lógicamente con El registro se
  por error                motivo y publica                conserva para
                           intervencion.anulada; el ORQ    auditoría, pero
                           recalcula si se cumple RN-09    no cuenta para
                                                           el cierre

  Escalamiento automático  SRV-04 rechaza la transición    Se evita
  por RN-10 cuando el      con 409 si el caso ya está      escalar un caso
  tutor justo registró la  EN_ATENCION; si el escalamiento atendido
  atención                 ya se aplicó, el equipo         
                           directivo puede devolver el     
                           caso a EN_ATENCION con motivo   

  El caso se registró,     No se deshace el caso: SRV-06   La falla del
  pero el aviso por correo reintenta y el caso sigue       correo no
  falló (E-04)             visible en la bandeja interna   afecta al
                                                           proceso
  ------------------------------------------------------------------------

## 10.7. Recuperación ante la caída del orquestador

El ORQ guarda el estado de cada instancia en su base de datos al
terminar cada paso. Si el servidor se reinicia, las instancias se
retoman desde el último paso confirmado y los temporizadores pendientes
se reprograman; como las llamadas a los servicios son idempotentes,
repetir el último paso no duplica información.

## 10.8. Bandeja de salida transaccional (outbox)

Si SRV-04 guarda el caso pero el BUS no está disponible, el evento
caso.asignado podría perderse y el tutor nunca sería avisado. Para
evitarlo, SRV-04 guarda el caso y el evento en su tabla outbox en la
misma transacción de su base de datos; un proceso del propio servicio
publica después los eventos pendientes y los marca como enviados. Así, o
se guardan ambos o ninguno (Richardson, s. f.). SRV-05 aplica el mismo
mecanismo. Como consecuencia, los reportes de SRV-07 tienen consistencia
eventual: pueden mostrar un retraso de algunos segundos respecto de la
operación original, lo cual es aceptable para la supervisión.

## 10.9. Escenarios de error y verificación del diseño

La Tabla 23 actualiza los escenarios E-01 a E-05 de la APF2 y agrega
tres nuevos. Cada escenario se verificó recorriendo el modelo BPMN y la
Figura 3 paso a paso.

**Tabla 23**

*Escenarios de error, detección y respuesta*

  ------------------------------------------------------------------------
  **Escenario**     **Detección**   **Respuesta**          **Resultado
                                                           esperado**
  ----------------- --------------- ---------------------- ---------------
  E-01. SRV-02 o la Timeout de 5 s  Reintento ×3 con       No se evalúa
  fuente académica  o HTTP 503;     backoff; luego "en     con datos
  no responde       circuito        espera de datos",      incompletos
                    abierto tras 5  aviso al administrador (RN-02)
                    fallos          y reanudación          
                                    automática             

  E-02. Lote        Validación en   Más de 5 % de filas    Solo se
  Excel/CSV con     el adaptador de con error: se rechaza; procesan datos
  errores           SRV-02          si no, se aceptan las  válidos
                                    válidas y se reportan  
                                    las demás              

  E-03. Falla el    HTTP 5xx o      Reintento idempotente  Ninguna alerta
  registro del caso timeout en C-04 ×3; compensación a     media o alta
  tras la alerta                    PENDIENTE_ASIGNACION   sin caso

  E-04. La          Error SMTP o    Reintentos de 1 a 60   El caso sigue
  notificación no   mensaje sin     min, DLQ y aviso al    visible en la
  se entrega        confirmar       administrador          bandeja interna

  E-05. El tutor no Temporizador    Recordatorio y aviso a Ningún caso
  atiende dentro    RN-08 del ORQ   dirección; a las 24 h, queda olvidado
  del plazo                         escalamiento           
                                    automático (RN-10)     

  E-06 (nuevo).     Timeout aunque  Reintento con la misma Un solo caso
  Respuesta perdida SRV-04 sí creó  Idempotency-Key        (sección 10.4)
  en C-04           el caso                                

  E-07 (nuevo). El  Error de        Los eventos quedan en  No se pierden
  BUS no está       conexión al     la outbox y se         eventos
  disponible        publicar        publican al            
                                    recuperarse            

  E-08 (nuevo). Se  Instancias sin  Retoma desde el último El proceso
  reinicia el       avance tras el  paso confirmado y      continúa sin
  servidor del ORQ  reinicio        reprograma             repetir efectos
                                    temporizadores         
  ------------------------------------------------------------------------

# 11. SEGURIDAD DE LA ARQUITECTURA

## 11.1. Activos y amenazas

La plataforma trata datos de menores de edad: asistencia, calificaciones
y, sobre todo, registros de entrevistas y acuerdos con la familia. Las
amenazas principales son la suplantación de identidad, el acceso de un
usuario autenticado a registros que no le corresponden (el riesgo más
frecuente en las API según OWASP Foundation, 2023), la interceptación o
alteración de datos en tránsito, la fuga de información por registros o
notificaciones y el robo de credenciales de los servicios.

## 11.2. Autenticación

-   Usuarios. El portal usa OpenID Connect con flujo de código de
    autorización y PKCE contra Keycloak (SRV-08) (Hardt, 2012; Sakimura
    et al., 2015). Keycloak emite un token de acceso JWT de 15 minutos,
    firmado, que el API Gateway valida en cada solicitud (Jones et al.,
    2015). Se exige contraseña robusta, bloqueo temporal tras 5 intentos
    fallidos y doble factor para el equipo directivo, orientación y el
    administrador, que acceden a más información.

-   Servicios. El ORQ y los servicios que se llaman entre sí obtienen un
    token de servicio mediante el flujo de credenciales de cliente de
    OAuth 2.0, con un alcance limitado a las operaciones que necesitan.
    Por ejemplo, el token del ORQ permite POST /casos, pero no leer
    intervenciones.

-   BUS. Cada servicio tiene su propio usuario en RabbitMQ, con permiso
    solo para publicar o consumir en sus colas.

## 11.3. Autorización por rol y por objeto

La autorización se aplica en dos niveles. El API Gateway verifica que el
rol del token pueda usar la ruta, y cada servicio verifica que el
usuario tenga relación con el objeto solicitado (por ejemplo, que el
tutor lo sea de la sección del estudiante). Así, un usuario autenticado
no accede automáticamente a todos los registros, y el control no depende
de un único componente.

**Tabla 24**

*Matriz de permisos por rol (principio de mínimo privilegio)*

  --------------------------------------------------------------------------------------------------
  **Operación**        **Docente / **Tutor**   **Orientación**   **Directivo**   **Administrador**
                       adm.**                                                    
  -------------------- ----------- ----------- ----------------- --------------- -------------------
  Cargar lote          Sí          No          No                No              No
  académico (SRV-02)                                                             

  Consultar            Sus cursos  Su sección  Casos derivados   Todos           No
  indicadores de un                                                              
  estudiante                                                                     

  Ver casos (SRV-04)   No          Su sección  Casos derivados   Todos           No

  Registrar            No          Sus casos   Casos derivados   No              No
  intervención                                                                   
  (SRV-05)                                                                       

  Ver detalle de       No          Solo        Sí                Solo acuerdos   No
  entrevistas de                   acuerdos                                      
  orientación                                                                    

  Escalar o reasignar  No          Escalar sus Escalar           Sí              No
  un caso                          casos                                         

  Consultar reportes   No          Su sección  Agregados         Todos           No
  (SRV-07)                                                                       

  Gestionar cuentas,   No          No          No                No              Sí
  roles y reglas                                                                 

  Consultar la         No          No          No                Solo lectura    Sí
  bitácora de                                                                    
  auditoría                                                                      
  --------------------------------------------------------------------------------------------------

*Nota.* El administrador gestiona la plataforma, pero no accede a datos
de estudiantes; esa separación reduce el impacto de una cuenta técnica
comprometida.

## 11.4. Confidencialidad

-   Todo el tráfico usa HTTPS/TLS 1.2 o superior, incluido el tráfico
    interno entre servicios y la conexión con el BUS.

-   Los campos sensibles de SRV-05 (descripción de entrevistas y
    acuerdos) se cifran en reposo con AES-256 en la base de datos.

-   Los correos de SRV-06 no incluyen datos personales del estudiante:
    solo indican que hay un caso asignado y un enlace al portal, donde
    se exige autenticación.

-   Los registros técnicos usan el código del estudiante, nunca su
    nombre ni el contenido de las entrevistas.

-   SRV-07 muestra indicadores agregados; el detalle por estudiante solo
    lo ven los roles autorizados.

## 11.5. Integridad

-   Cada servicio valida las solicitudes contra su contrato OpenAPI
    (tipos, campos obligatorios y rangos) y rechaza las que no cumplen.

-   La firma del JWT impide alterar el rol o la identidad del usuario.

-   SRV-04 aplica control de concurrencia optimista: cada caso tiene una
    versión y las actualizaciones envían If-Match; si dos usuarios
    modifican el mismo caso, el segundo recibe 409 y debe recargar, en
    lugar de sobrescribir sin saberlo.

-   La bitácora de SRV-08 es de solo agregado: no se puede editar ni
    borrar, y cada registro guarda quién, qué, cuándo, sobre qué objeto,
    con qué resultado y con qué correlationId.

-   Las correcciones se hacen con operaciones compensatorias (anulación
    lógica), nunca borrando registros (sección 10.6).

## 11.6. Protección de credenciales y accesos

-   Ninguna contraseña, clave o certificado se guarda en el código
    fuente ni en el repositorio; se almacenan en un gestor de secretos
    (por ejemplo, variables protegidas del servidor o HashiCorp Vault) y
    se inyectan al iniciar cada servicio (OWASP Foundation, s. f.-c).

-   Cada servicio tiene un usuario de base de datos con permisos solo
    sobre su propio esquema.

-   Las credenciales de servicio se rotan cada 90 días y de inmediato si
    se sospecha una filtración.

-   Las contraseñas de los usuarios se guardan con hash seguro
    gestionado por Keycloak, nunca en texto plano (OWASP Foundation, s.
    f.-b).

-   El API Gateway aplica límite de tasa por usuario para reducir
    intentos de fuerza bruta y abuso de la API.

## 11.7. Seguridad por componente

**Tabla 25**

*Controles de seguridad aplicados en cada componente*

  ------------------------------------------------------------------------
  **Componente**   **Controles principales**
  ---------------- -------------------------------------------------------
  Portal web       OIDC con PKCE, cierre de sesión por inactividad (15
                   min), sin datos sensibles en el navegador

  API Gateway      TLS, validación del JWT, rol por ruta, límite de tasa,
                   generación del Correlation ID y registro de accesos

  ORQ              Token de servicio con alcance limitado; consola de
                   administración solo para el administrador con doble
                   factor

  BUS              Usuario por servicio, permisos por cola, TLS y mensajes
                   sin datos sensibles innecesarios

  SRV-01 a SRV-07  Autorización por objeto, validación del contrato,
                   cifrado de campos sensibles (SRV-05) y control de
                   concurrencia (SRV-04)

  SRV-08           Gestión central de identidades y roles, doble factor y
                   bitácora de solo agregado

  Bases de datos   Un usuario por servicio, cifrado en reposo y respaldo
                   diario cifrado con prueba mensual de restauración
  ------------------------------------------------------------------------

## 11.8. Cumplimiento normativo

Como se tratan datos de menores, el diseño se alinea con la Ley N.°
29733 y su reglamento (Decreto Supremo N.° 016-2024-JUS): el tratamiento
requiere el consentimiento de quien ejerce la patria potestad o tutela,
y los incidentes de seguridad deben comunicarse a la autoridad (Congreso
de la República, 2011; Ministerio de Justicia y Derechos Humanos, 2024).
La institución define la finalidad y gestiona el consentimiento; la
plataforma apoya su cumplimiento con mínimo privilegio, cifrado,
minimización de datos y auditoría.

# 12. MONITOREO Y TRAZABILIDAD

## 12.1. Objetivo

El monitoreo permite saber si los servicios funcionan bien en este
momento, y la trazabilidad permite reconstruir qué ocurrió con una
operación concreta, aunque haya atravesado varios componentes. Se
distinguen tres niveles de supervisión:

-   Técnico: disponibilidad, tiempo de respuesta y tasa de errores de
    cada servicio (las "señales doradas" propuestas por Beyer et al.,
    2016).

-   Integración: colas del BUS, mensajes en la cola de fallidos,
    reintentos y circuitos abiertos.

-   Proceso: instancias de P-01 en curso o en espera, casos con plazo
    vencido y tiempo hasta la primera atención.

## 12.2. Registros estructurados (logs)

Cada componente escribe sus registros en formato JSON con campos fijos,
para poder buscarlos y filtrarlos de forma centralizada en Grafana Loki.
Siguiendo las recomendaciones de OWASP Foundation (s. f.-a), los
registros no incluyen contraseñas, tokens ni datos personales.

> { \"ts\": \"2026-10-10T08:15:31.842-05:00\", \"nivel\": \"INFO\",\
>   \"servicio\": \"srv-04-casos\", \"correlationId\": \"7f3c-2026-b3-0457\",\
>   \"traceId\": \"4bf92f3577b34da6a3ce929d0e0e4736\", \"operacion\": \"POST /api/v1/casos\",\
>   \"usuario\": \"svc-orq\", \"objeto\": \"CS-1204\", \"resultado\": \"201\",\
>   \"duracionMs\": 184, \"idempotencyKey\": \"AL-30117\" }

## 12.3. Identificador de correlación (Correlation ID)

El Correlation ID es el hilo que une todos los registros de una misma
operación de negocio:

1.  Generación. Lo crea el API Gateway cuando la operación nace en el
    portal, o el ORQ cuando nace de un temporizador o de lote.procesado.

2.  Propagación síncrona. Viaja en la cabecera HTTP X-Correlation-Id en
    todas las llamadas C-01 a C-06.

3.  Propagación asíncrona. Se copia en la propiedad correlation_id del
    mensaje AMQP y en el campo correlationId del sobre del evento, de
    modo que el consumidor lo hereda.

4.  Persistencia. El ORQ lo guarda como variable de la instancia de
    P-01, y SRV-08 lo guarda en cada registro de la bitácora.

5.  Respuesta. Se devuelve en las respuestas y en los errores, para que
    el usuario pueda reportarlo a soporte.

Para medir tiempos entre servicios se usan además trazas distribuidas
con OpenTelemetry y el estándar W3C Trace Context (cabecera
traceparent), visualizadas en Jaeger (OpenTelemetry, s. f.; World Wide
Web Consortium \[W3C\], 2021). El Correlation ID identifica la operación
de negocio, que puede durar semanas; la traza mide cada tramo técnico de
milisegundos.

## 12.4. Indicadores y umbrales de alerta

**Tabla 26**

*Indicadores de monitoreo y umbral inicial de alerta*

  -------------------------------------------------------------------------------
  **Indicador**    **Cómo se mide**      **Umbral inicial de   **Destinatario**
                                         alerta**              
  ---------------- --------------------- --------------------- ------------------
  Disponibilidad   Verificación de salud Menor a 99 % en       Administrador
  por servicio     cada 30 s             horario escolar (7:00 
                   (Prometheus)          a 18:00)              

  Tiempo de        Duración de las       Mayor a 1 s en        Administrador
  respuesta (p95)  solicitudes           consultas o a 3 s en  
                                         registros, durante 5  
                                         min                   

  Tasa de errores  Respuestas 5xx /      Mayor a 2 % en 5 min  Administrador
                   total de solicitudes                        

  Interruptor de   Estado por servicio   Abierto más de 5 min  Administrador
  circuito         en el ORQ                                   

  Cola de fallidos Mensajes en la DLQ    Cualquier mensaje     Administrador
  (DLQ)                                                        

  Profundidad de   Mensajes pendientes   Mayor a 100 o sin     Administrador
  colas            por cola              consumo durante 10    
                                         min                   

  Instancias en    Instancias de P-01 en Más de 24 h en espera Administrador y
  espera de datos  E-01                                        dirección

  Casos con plazo  Casos ASIGNADO fuera  Cualquier caso        Equipo directivo
  vencido          de RN-08                                    

  Tiempo hasta la  Promedio por periodo  Mayor al plazo de     Equipo directivo
  primera atención (SRV-07)              RN-08                 
  -------------------------------------------------------------------------------

*Nota.* Los umbrales son valores iniciales razonables para una
institución de este tamaño; deberán ajustarse con las mediciones reales
del piloto.

## 12.5. Tablero y alertas

Grafana reúne en un tablero las métricas de Prometheus, los registros de
Loki y el estado de las colas. Las alertas técnicas llegan al
administrador por correo, mientras que las alertas de proceso (casos
vencidos, instancias detenidas) llegan al equipo directivo a través de
SRV-06 y del tablero de SRV-07. Así se separan los problemas de la
plataforma de las situaciones académicas que requieren atención
institucional.

## 12.6. Reconstrucción de una operación

Para reconstruir una operación que atraviesa varios servicios, el
administrador sigue cuatro pasos: (1) obtiene el Correlation ID desde el
caso, el mensaje de error o la instancia del ORQ; (2) filtra en Loki
todos los registros con ese identificador, de todos los servicios,
ordenados por hora; (3) abre la traza en Jaeger para ver los tiempos de
cada tramo; y (4) contrasta con la bitácora de SRV-08 quién hizo cada
acción y con el historial de la instancia en el ORQ. La Tabla 27 muestra
el resultado para el caso de ejemplo.

**Tabla 27**

*Reconstrucción de la operación 7f3c-2026-b3-0457 (datos ficticios)*

  ----------------------------------------------------------------------------
  **Hora**   **Componente**   **Registro**                     **Resultado**
  ---------- ---------------- -------------------------------- ---------------
  08:15:20   SRV-02           lote.procesado publicado         OK
                              (sección 3.° B)                  

  08:15:21   ORQ              Instancia P-01 creada con        OK
                              correlationId                    

  08:15:21   SRV-01           C-01: estudiantes vigentes de la 200 en 95 ms
                              sección                          

  08:15:24   SRV-02           C-02: primer intento sin         Timeout 5 s
                              respuesta                        

  08:15:28   SRV-02           C-02: reintento 1 (espera 2 s)   200 en 310 ms

  08:15:29   SRV-03           C-03: evaluación E2026-0457      201, nivel ALTO
                                                               (RN-03, RN-05,
                                                               RN-06)

  08:15:31   SRV-04           C-04 con Idempotency-Key         201, caso
                              AL-30117                         CS-1204
                                                               ASIGNADO

  08:15:32   BUS / SRV-06     caso.asignado consumido; correo  Enviado
                              al tutor TUT-014 y a dirección   

  08:15:32   SRV-07 / SRV-08  Indicadores actualizados;        OK
                              bitácora registrada              

  12/10      SRV-05           C-06: intervención IN-5521       201; caso
  10:40                       registrada por TUT-014           EN_ATENCION

  12/10      ORQ              intervencion.registrada          OK
  10:40                       consumida; revisión programada   
                              el 27/10                         
  ----------------------------------------------------------------------------

*Nota.* La reconstrucción muestra que la demora de la operación se debió
a un reintento en SRV-02 y que el tutor atendió dentro del plazo de
RN-08 (14/10).

## 12.7. Diferencia entre registros técnicos y auditoría

Los registros técnicos (logs) sirven para diagnosticar fallas y se
conservan 90 días. La bitácora de auditoría de SRV-08 responde a quién
hizo qué sobre qué dato y cuándo; es de solo agregado, solo la consultan
el administrador y la dirección, y se conserva durante el tiempo que
fije la institución. Ambas comparten el Correlation ID, lo que permite
pasar de un hecho de negocio a su detalle técnico y viceversa.

# 13. CONCLUSIONES Y RECOMENDACIONES

## 13.1. Conclusiones

1.  La APF3 mantiene el proyecto de la APF1 y la APF2 (organización,
    problema, objetivo, proceso P-01 y ocho servicios) y lo lleva al
    nivel de gestión de procesos: el modelo BPMN de P-01 indica qué
    servicio soporta cada actividad, con qué contrato y bajo qué regla
    de negocio.

2.  La relación BPM--SOA queda demostrada en tres planos: los servicios
    implementan las tareas del modelo, integran datos de fuentes
    distintas sin compartir bases de datos y se reutilizan en varias
    actividades y en procesos futuros.

3.  La coordinación híbrida responde a la naturaleza del proceso: la
    orquestación controla un flujo largo, con plazos, decisiones y
    tareas humanas, y la coreografía aísla las acciones complementarias
    para que una falla en avisos, reportes o auditoría no detenga la
    atención del estudiante.

4.  Los mecanismos de confiabilidad (timeouts, reintentos con backoff,
    interruptor de circuito, idempotencia, compensaciones y outbox)
    aseguran que ninguna alerta media o alta quede sin caso y que una
    solicitud repetida no genere duplicados.

5.  La seguridad combina autenticación centralizada con OIDC,
    autorización por rol y por objeto, cifrado, minimización de datos y
    protección de credenciales, de forma proporcional a la sensibilidad
    de los datos de menores y a la Ley N.° 29733.

6.  El Correlation ID, los registros estructurados, las trazas y los
    indicadores permiten supervisar los servicios y reconstruir
    cualquier operación de extremo a extremo, lo que responde
    directamente a la falta de trazabilidad identificada en la APF1.

## 13.2. Recomendaciones

1.  Construir un prototipo con datos simulados de SRV-01 a SRV-05, el
    ORQ y el BUS para el camino principal de P-01, y probar los
    escenarios E-01 a E-08.

2.  Validar con tutoría y orientación los umbrales de RN-03 a RN-10
    antes de usarlos con información real.

3.  Confirmar con la institución la disponibilidad de los datos de
    Cubicol y el formato de exportación, para ajustar el adaptador de
    SRV-02.

4.  Implementar un piloto en una o dos secciones y medir el tiempo hasta
    la primera atención, los casos atendidos en plazo y los casos
    cerrados con mejora.

5.  Capacitar a los tutores en el uso del portal y en el significado de
    los avisos, para favorecer la adopción.

6.  Formalizar con la dirección los procedimientos de consentimiento y
    de respuesta ante incidentes de seguridad exigidos por la Ley N.°
    29733.

# 14. REFERENCIAS BIBLIOGRÁFICAS Y TÉCNICAS

AsyncAPI Initiative. (2023). *AsyncAPI specification 3.0.0*.
https://www.asyncapi.com/docs/reference/specification/v3.0.0

Beyer, B., Jones, C., Petoff, J. y Murphy, N. R. (Eds.). (2016).
Monitoring distributed systems. En *Site reliability engineering: How
Google runs production systems*. O'Reilly Media.
https://sre.google/sre-book/monitoring-distributed-systems/

Centro de Administración de Servicios Educativos. (s. f.). *IE Mayor FAP
René García Castellano*.
https://cased.edu.pe/ie-mayor-fap-rene-garcia-castellano/

Congreso de la República. (2011). *Ley N.° 29733, Ley de Protección de
Datos Personales*.
https://www.congreso.gob.pe/Docs/DGP/DIDP/files/ley_29733.pdf

Erl, T. (2016). *Service-oriented architecture: Analysis and design for
services and microservices* (2.ª ed.). Pearson.

Flowable. (s. f.). *Flowable engine* \[Repositorio de código\]. GitHub.
https://github.com/flowable/flowable-engine

Hardt, D. (Ed.). (2012). *The OAuth 2.0 authorization framework* (RFC
6749). Internet Engineering Task Force.
https://www.rfc-editor.org/rfc/rfc6749

Hohpe, G. y Woolf, B. (2003). *Enterprise integration patterns:
Designing, building, and deploying messaging solutions*. Addison-Wesley.

Jones, M., Bradley, J. y Sakimura, N. (2015). *JSON Web Token (JWT)*
(RFC 7519). Internet Engineering Task Force.
https://www.rfc-editor.org/rfc/rfc7519

Keycloak. (s. f.). *Keycloak documentation*.
https://www.keycloak.org/documentation

Microsoft. (s. f.-a). *Circuit Breaker pattern*. Azure Architecture
Center.
https://learn.microsoft.com/en-us/azure/architecture/patterns/circuit-breaker

Microsoft. (s. f.-b). *Compensating Transaction pattern*. Azure
Architecture Center.
https://learn.microsoft.com/en-us/azure/architecture/patterns/compensating-transaction

Microsoft. (s. f.-c). *Retry pattern*. Azure Architecture Center.
https://learn.microsoft.com/en-us/azure/architecture/patterns/retry

Ministerio de Educación del Perú. (2020a). *Minedu implementa Alerta
Escuela, un sistema de alerta temprana para identificar estudiantes con
riesgo de abandonar el sistema educativo*.
https://www.gob.pe/institucion/minedu/noticias/306531

Ministerio de Educación del Perú. (2023). *Guía para la gestión escolar
en instituciones y programas educativos de la educación básica*.
https://observatorio.minedu.gob.pe/almacenamiento/2023/03/guia-gestion-escolar.pdf

Ministerio de Justicia y Derechos Humanos. (2024). *Decreto Supremo N.°
016-2024-JUS, que aprueba el Reglamento de la Ley N.° 29733, Ley de
Protección de Datos Personales*.
https://www.congreso.gob.pe/Docs/DGP/DIDP/files/ds_016-2024-jus.pdf

Nottingham, M., Wilde, E. y Dalal, S. (2023). *Problem details for HTTP
APIs* (RFC 9457). Internet Engineering Task Force.
https://www.rfc-editor.org/rfc/rfc9457

OASIS. (2006). *Reference model for service oriented architecture 1.0*.
https://docs.oasis-open.org/soa-rm/v1.0/soa-rm.html

Object Management Group. (2014). *Business Process Model and Notation
(BPMN), version 2.0.2*. https://www.omg.org/spec/BPMN/2.0.2/

OpenAPI Initiative. (2021). *OpenAPI specification v3.1.0*.
https://spec.openapis.org/oas/v3.1.0

OpenTelemetry. (s. f.). *Observability primer*.
https://opentelemetry.io/docs/concepts/observability-primer/

OWASP Foundation. (2023). *OWASP API Security Top 10 -- 2023*.
https://owasp.org/API-Security/editions/2023/en/0x11-t10/

OWASP Foundation. (s. f.-a). *Logging cheat sheet*. OWASP Cheat Sheet
Series.
https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html

OWASP Foundation. (s. f.-b). *Password storage cheat sheet*. OWASP Cheat
Sheet Series.
https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html

OWASP Foundation. (s. f.-c). *Secrets management cheat sheet*. OWASP
Cheat Sheet Series.
https://cheatsheetseries.owasp.org/cheatsheets/Secrets_Management_Cheat_Sheet.html

RabbitMQ. (s. f.). *Dead letter exchanges*.
https://www.rabbitmq.com/docs/dlx

Richardson, C. (s. f.). *Pattern: Transactional outbox*.
Microservices.io.
https://microservices.io/patterns/data/transactional-outbox.html

Sakimura, N., Bradley, J. y Agarwal, N. (2015). *Proof Key for Code
Exchange by OAuth Public Clients* (RFC 7636). Internet Engineering Task
Force. https://www.rfc-editor.org/rfc/rfc7636

UNESCO. (2022). *Sistemas de alerta temprana (SAT) basados en los
sistemas de información para la gestión educativa (SIGED)*.
https://unesdoc.unesco.org/ark:/48223/pf0000380552

World Wide Web Consortium. (2021). *Trace Context* (W3C Recommendation).
https://www.w3.org/TR/trace-context/

# ANEXOS

## Anexo A. Respuestas a las preguntas orientadoras de la sustentación

**Tabla 28**

*Respuestas breves a las preguntas orientadoras de la pauta*

  -------------------------------------------------------------------------
  **Pregunta**        **Respuesta del equipo**                **Sección**
  ------------------- --------------------------------------- -------------
  ¿Qué proceso        P-01: identificación, atención y        5 y 6
  empresarial depende seguimiento de estudiantes en riesgo.   
  principalmente de   Usa los ocho servicios y es el único    
  los servicios SOA   que combina datos académicos, reglas,   
  propuestos?         casos, intervenciones y avisos          

  ¿Por qué eligieron  Híbrido: orquestación para el camino    9.4
  orquestación o      principal, porque dura semanas y tiene  
  coreografía?        plazos, decisiones y tareas humanas que 
                      deben controlarse en un solo lugar;     
                      coreografía para avisos, reportes y     
                      auditoría, que no deben bloquear la     
                      atención                                

  ¿Qué ocurriría si   Depende del servicio. Si es SRV-01 a    10.2, 10.3 y
  uno de los          SRV-04, el ORQ reintenta con backoff,   10.9
  servicios deja de   abre el circuito y deja la instancia en 
  responder?          espera sin perder su estado; si es      
                      SRV-06 o SRV-07, los eventos esperan en 
                      su cola y el proceso continúa           

  ¿Cómo evitarían que Con Idempotency-Key (alertaId en C-04), 10.4
  una solicitud       la restricción de un caso abierto por   
  repetida genere una estudiante (RN-07) y consumidores que   
  operación           descartan eventoId ya procesados        
  duplicada?                                                  

  ¿Cómo               Con el Correlation ID que viaja en HTTP 12.3 y 12.6
  reconstruirían una  y en los mensajes: se filtran los logs  
  operación que       en Loki, se revisa la traza en Jaeger y 
  atraviesa varios    se contrasta con la bitácora de SRV-08  
  servicios?                                                  

  ¿Qué mecanismos     OIDC con Keycloak y doble factor,       11
  protegen la         autorización por rol y por objeto, TLS, 
  información y       cifrado de campos sensibles, gestión de 
  restringen el       secretos, mínimo privilegio en base de  
  acceso?             datos y auditoría                       
  -------------------------------------------------------------------------

## Anexo B. Ejemplos de mensajes

Sobre común de los eventos (caso.asignado):

> {\
>   \"eventoId\": \"a9d2e4c0-1f6b-4b7e-9d1a-5c3e2f8b7a10\",\
>   \"tipo\": \"caso.asignado\",\
>   \"version\": 1,\
>   \"ocurridoEn\": \"2026-10-10T08:15:32-05:00\",\
>   \"correlationId\": \"7f3c-2026-b3-0457\",\
>   \"datos\": { \"casoId\": \"CS-1204\", \"codigoEstudiante\": \"E2026-0457\",\
>              \"nivel\": \"ALTO\", \"responsableId\": \"TUT-014\",\
>              \"plazo\": \"2026-10-14T23:59:00-05:00\" }\
> }

Respuesta de SRV-04 ante una transición no válida (detalles de problema,
RFC 9457):

> HTTP/1.1 409 Conflict\
> Content-Type: application/problem+json\
> {\
>   \"type\": \"https://seguimiento.local/errores/transicion-invalida\",\
>   \"title\": \"Transición de estado no permitida\",\
>   \"status\": 409,\
>   \"detail\": \"El caso CS-1204 está EN_ATENCION y no puede escalarse por RN-10.\",\
>   \"correlationId\": \"7f3c-2026-b3-0457\"\
> }

## Anexo C. Lista de verificación de la APF3

**Tabla 29**

*Correspondencia entre la rúbrica de la APF3 y el documento*

  ----------------------------------------------------------------------------
  **Criterio de la rúbrica**   **Puntos**   **Dónde se evidencia**
  ---------------------------- ------------ ----------------------------------
  Continuidad y evolución del  2            Sección 4 (Tablas 2 y 3)
  proyecto                                  

  Relación BPM--SOA            3            Sección 6 (Figura 1, Tablas 7 a
                                            10) y sección 5.6

  Arquitectura e integración   4            Secciones 7, 8 y 9 (Figuras 2 y 3,
  de servicios                              Tablas 11 a 16)

  Coordinación y composición   3            Sección 9.4 y 9.5 (Tablas 17 a 19)
  de servicios                              

  Confiabilidad y gestión de   3            Sección 10 (Tablas 20 a 23)
  errores                                   

  Seguridad de la arquitectura 2            Sección 11 (Tablas 24 y 25)

  Monitoreo y trazabilidad     1            Sección 12 (Tablas 26 y 27)

  Presentación y sustentación  2            Presentación grupal y Anexo A
  técnica                                   
  ----------------------------------------------------------------------------
