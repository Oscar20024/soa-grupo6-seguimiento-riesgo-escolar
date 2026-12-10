# Documentación completa del proyecto · Prototipo SOA del proceso P-01

**Seguimiento de estudiantes en riesgo escolar · I.E. Mayor FAP René García Castellano, Ica 2026**
Curso Arquitectura Orientada al Servicio · Docente: Custodio Loyola, Cristian Max · **Grupo 6:** Bustamante Pillaca, Mayra Carolina · Gutierrez Rojas, Oscar Antonio · Ramirez Gutierrez, Diego Kevin.

_Versión del documento: 09/12/2026 · Portal v0.5 (con las decisiones 51-59) · paquete 0.2.0 · 20/20 pruebas en verde · Entrega del Proyecto Final: jueves 10/12/2026, 1:30 p. m._

Este documento reúne en un solo lugar todo lo que hay que saber del proyecto: qué problema resuelve, qué se pide, qué se construyó, cómo está conectado, qué errores maneja, qué está simulado, qué falta y cómo ejecutarlo. Está pensado para una persona o una IA que abre la carpeta por primera vez. El detalle de cada tema está en los archivos que se citan.

---

## Contenido

1. [Mapa de la carpeta](#1-mapa-de-la-carpeta)
2. [El proyecto en una página](#2-el-proyecto-en-una-página)
3. [Qué pide el curso (pauta y rúbrica)](#3-qué-pide-el-curso-pauta-y-rúbrica)
4. [Requerimientos](#4-requerimientos)
5. [Reglas de negocio RN-01 a RN-10](#5-reglas-de-negocio-rn-01-a-rn-10)
6. [Actores, roles y permisos](#6-actores-roles-y-permisos)
7. [Arquitectura: componentes y conexiones](#7-arquitectura-componentes-y-conexiones)
8. [Recorrido del proceso de punta a punta](#8-recorrido-del-proceso-de-punta-a-punta)
9. [Estados del caso y de la instancia](#9-estados-del-caso-y-de-la-instancia)
10. [Contratos y eventos](#10-contratos-y-eventos)
11. [Confiabilidad y escenarios de error E-01 a E-08](#11-confiabilidad-y-escenarios-de-error-e-01-a-e-08)
12. [Seguridad, auditoría y monitoreo](#12-seguridad-auditoría-y-monitoreo)
13. [Portal web: pantallas y características](#13-portal-web-pantallas-y-características)
14. [Datos de demostración](#14-datos-de-demostración)
15. [Pruebas automáticas](#15-pruebas-automáticas)
16. [Operación: ejecutar, compartir y publicar](#16-operación-ejecutar-compartir-y-publicar)
17. [Implementado, simulado y futuro](#17-implementado-simulado-y-futuro)
18. [Limitaciones y consideraciones](#18-limitaciones-y-consideraciones)
19. [Decisiones de diseño](#19-decisiones-de-diseño)
20. [Estado actual, pendientes y plan](#20-estado-actual-pendientes-y-plan)
21. [Historial de versiones](#21-historial-de-versiones)
22. [Glosario](#22-glosario)

---

## 1. Mapa de la carpeta

```
SOA_Grupo6_contexto_y_prototipo_v0.1/          (repositorio GitHub: soa-grupo6-seguimiento-riesgo-escolar, privado)
├─ README.md                    Portada del repositorio: qué es, cómo ejecutarlo, estado
├─ CLAUDE.md / AGENTS.md        Instrucciones para asistentes de IA que trabajen en la carpeta
├─ render.yaml                  Blueprint de Render (solo referencia: se expone por túnel)
├─ documentacion/               ← TODOS LOS PDF DEL PROYECTO, ORDENADOS (índice: documentacion/README.md)
│  ├─ README.md                          Índice y regla: todo PDF nuevo va a su sección
│  ├─ DOCUMENTACION_COMPLETA.md / .pdf   Este documento (fuente para el PDF en fuente/)
│  ├─ 01_Informe_Final/                  Informe final (pendiente)
│  ├─ 02_Presentacion/                   Presentación de la sustentación (pendiente)
│  ├─ 03_Prototipo_y_Codigo/             Cómo se entrega el código (vive en prototipo/)
│  ├─ 04_Evidencias/                     Evidencias: éxito, validación, fallo, trazabilidad (pendiente)
│  ├─ 05_Guia_de_Ejecucion/              Manual_SOA_P01_Grupo6.pdf (usuario y técnico)
│  └─ 06_Apoyo_del_equipo/               No se entrega: Guion_rapido_exposicion_P01.pdf (demo en vivo, 09/12),
│                                        Guion_demostracion_P01.pdf (estudio, letra grande),
│                                        Guion_exposicion_web_P01.pdf, Guia_entender_el_sistema_P01.pdf
│                                        fuente_guion_demostracion/ y fuente_guion_rapido/
├─ contexto/                    ← MEMORIA DE TRABAJO DEL PROYECTO (para el equipo y para la IA)
│  ├─ 00_LEEME.md               Índice del contexto y cómo retomar
│  ├─ 01_proyecto.md            Organización, problema, objetivos, actores, alcance, evolución APF1→Final
│  ├─ 02_pauta_y_rubrica.md     Qué pide la pauta, rúbrica de 20 puntos, entregables
│  ├─ 03_diseno_apf3.md         Resumen del diseño APF3 (servicios, contratos, reglas, errores, seguridad)
│  ├─ 04_decisiones_prototipo.md Decisiones (ADR) y decisiones 1-55 (diferencias con el APF3) para el informe
│  ├─ 05_estado_y_plan.md       Estado por entregable, plan día por día, backlog, preguntas del docente
│  ├─ 06_bitacora.md            Historia de cambios sesión por sesión
│  ├─ 07_auditoria_portal_2026-11-29.md  Auditoría del portal v0.2
│  ├─ 08_ejecucion_por_tunel.md Cómo encender la demo por túnel (forma oficial)
│  ├─ 09_auditoria_web_2026-12-02.md     Auditoría del portal v0.4
│  ├─ 10_guion_exposicion_web.md          Cómo exponer la web (texto)
│  ├─ agentes/                  Prompts de agentes auditores (rúbrica, coherencia, código y seguridad)
│  ├─ fuentes/                  Texto del APF3 y de la pauta + originales/ (APF3 .docx, pauta .pdf, capturas de la plataforma)
│  └─ manual/                   Fuente del manual (HTML, CSS, capturas y scripts); el PDF sale a documentacion/05_Guia_de_Ejecucion/
└─ prototipo/                   ← CÓDIGO EJECUTABLE
   ├─ README.md                 Guía de ejecución (requisitos, comandos, túnel, guion de demo)
   ├─ start.js, semilla.js      Arranque y datos iniciales
   ├─ config/                   Puertos y tiempos (Tabla 20 del APF3)
   ├─ shared/                   Mini-framework HTTP, cliente con reintentos y circuito, JWT, outbox, logs
   ├─ services/                 gateway, srv01…srv08, orq, bus, obs
   ├─ public/                   Portal web (HTML + JS sin frameworks; escuela.js: avatares, sonidos y animaciones)
   ├─ contratos/                openapi.yaml y asyncapi.yaml
   ├─ datos/                    CSV con errores para demostrar E-02
   ├─ test/e2e.test.js          20 pruebas de extremo a extremo
   ├─ vps/instalar_demo_vps.sh  Instala y enciende la demo en un VPS, también por túnel (decisión 50)
   └─ compartir_tunel.ps1       Script del túnel (npm run tunel)
```

**Por dónde empezar:** una persona, por `README.md` y luego `documentacion/README.md`. Una IA, por `CLAUDE.md` → `contexto/00_LEEME.md` → `05_estado_y_plan.md` → `06_bitacora.md`.

---

## 2. El proyecto en una página

| Tema | Contenido |
|---|---|
| **Organización** | I.E. Mayor FAP René García Castellano (Ica), colegio de la Fuerza Aérea del Perú. Usa **Cubicol** como plataforma académica. |
| **Problema** | Asistencia, notas, alertas, casos e intervenciones se registran en medios separados y manuales: duplicidad, demoras, **alertas sin responsable ni plazo**, sin historial centralizado, reportes manuales. Problema tecnológico: falta de interoperabilidad entre capacidades. |
| **Proceso** | **P-01 · Identificación, atención y seguimiento de estudiantes en riesgo escolar.** Empieza con la carga del lote académico (corte semanal) y termina cuando la evaluación sale sin riesgo, el caso se cierra por mejora sostenida o se deriva a orientación. |
| **Objetivo** | Diseñar una arquitectura orientada a servicios que integre la información académica con la alerta, la gestión de casos, la intervención y el seguimiento. Principio: **ninguna alerta sin responsable**. |
| **Solución** | 8 servicios de negocio (SRV-01..08) + orquestador (ORQ) + mensajería (BUS) + API Gateway + observabilidad (OBS). Coordinación **híbrida**: orquestación para el camino principal, coreografía (eventos) para avisos, reportes y auditoría. |
| **Proyecto Final** | Consolidar APF1-APF3 y **demostrar con un prototipo funcional** que el problema, el BPMN, la arquitectura, los contratos y el código describen la misma solución. |
| **Alcance** | Proceso P-01 completo y los servicios que lo soportan; 5 perfiles; datos ficticios de 2 secciones (3.° B y 3.° C). |
| **Fuera de alcance** | Integración real con Cubicol o SIAGIE (requiere autorización), acceso de estudiantes y familias, la atención psicológica en sí, procesos distintos de P-01. |
| **Supuestos** | Datos ficticios; umbrales de RN-03 a RN-10 preliminares (validar con tutoría y orientación); fechas de bimestre referenciales. |
| **Restricciones** | Costo cero (se comparte por túnel gratuito desde una PC del grupo o el VPS del equipo; diseñado también para caber en un plan gratuito de 512 MB); sin dependencias de terceros; datos de menores (Ley 29733 y D. S. 016-2024-JUS). |
| **Indicadores del proceso** | Tiempo de la alerta a la primera atención; % de casos atendidos en plazo; % cerrados con mejora; casos derivados por periodo. |

Evolución del trabajo: APF1 (problema y propuesta, 7 servicios) → APF2 (diseño detallado, 8 servicios, ORQ + BUS) → APF3 (integración BPM-SOA, contratos, confiabilidad, seguridad; el prototipo quedó como recomendación) → **Final (prototipo verificable)**. Detalle en `contexto/01_proyecto.md`.

---

## 3. Qué pide el curso (pauta y rúbrica)

Fuente original: `contexto/fuentes/originales/Indicaciones_Proyecto_Final_SOA_Semana_18.pdf` y las capturas `plataforma_indicaciones_*.png`. Resumen en `contexto/02_pauta_y_rubrica.md`.

**Interpretación:** el docente pide un **backend funcional con datos simulados** y varios servicios que interactúan de verdad. No sirve una maqueta visual ni un monolito. Los sistemas externos (Cubicol, correo) pueden ser simulados si se declaran.

| # | Criterio | Pts | Cómo lo cubrimos |
|---|---|---|---|
| 1 | Problema y continuidad APF1-2-3 | 2 | `01_proyecto.md`; capítulos I-II del informe |
| 2 | BPMN y relación BPM-SOA | 2 | BPMN APF3 (TO-BE) + **AS-IS pendiente** + matriz actividad-servicio (sección 8) |
| 3 | Diseño y arquitectura SOA | 4 | Sección 7, manual B1, inventario completo |
| 4 | Contratos e integración | 3 | `prototipo/contratos/openapi.yaml` y `asyncapi.yaml`; secuencia real en Trazabilidad |
| 5 | Implementación y demostración | 3 | Prototipo + 15 pruebas + guion de exposición |
| 6 | Confiabilidad y errores | 2 | E-01, E-03, E-04, E-06 y E-07 desde Pruebas de contingencia; E-02 con el CSV con errores; E-05 con `npm test` |
| 7 | Seguridad, auditoría, monitoreo | 2 | JWT, rol por ruta y por objeto, cifrado, bitácora inmutable, Correlation ID |
| 8 | Sustentación y defensa | 2 | `10_guion_exposicion_web.md`, preguntas probables en `05` |

**Entregables:** 1) Informe final PDF (capítulos I-VIII, conclusiones, referencias). 2) Presentación PPTX/PDF. 3) Prototipo y código (ZIP o repositorio). 4) Evidencias. 5) Guía de instalación y ejecución.

---

## 4. Requerimientos

### 4.1 Funcionales

| Id | Requerimiento | Quién | Dónde se cumple | Prueba |
|---|---|---|---|---|
| RF-01 | Registrar los datos del periodo por sección: faltas sin justificar, tardanzas y cursos con nota C, en tabla o archivo CSV | Docente | Portal → Datos del periodo; SRV-02 `POST /academico/lotes` | Prueba 1, 2 |
| RF-02 | Validar el lote fila por fila y rechazarlo si más del 5 % tiene errores (E-02), explicando cada error | Sistema | SRV-02 + SRV-01 (C-01) | Prueba 2 |
| RF-03 | Calcular la fecha de corte y los días de clase dictados automáticamente según el calendario escolar | Sistema | SRV-02 `GET /academico/periodos` | — (manual) |
| RF-04 | Evaluar el riesgo de cada estudiante vigente y con tutor con las reglas RN-03 a RN-06 | Sistema | ORQ → SRV-03 (C-03) | Prueba 1 |
| RF-05 | Abrir un caso con responsable (tutor de la sección) y plazo de primera atención para riesgo medio o alto | Sistema | ORQ → SRV-04 (C-04) | Prueba 1 |
| RF-06 | Avisar al tutor (y a dirección si el riesgo es alto) por bandeja y correo | Sistema | SRV-06 (evento `caso.asignado`) | Prueba 1, 3e |
| RF-07 | Mostrar al docente el resultado de su carga (quién quedó en riesgo alto, medio o bajo) | Docente | SRV-07 `GET /reportes/lotes` | — |
| RF-08 | Ver los casos de la sección ordenados por plazo y la ficha de cada estudiante con el motivo del riesgo y la ruta del caso | Tutor | Portal → Mi sección; SRV-04 | Prueba 1 |
| RF-09 | Registrar una atención (entrevista, llamada, tutoría, reunión con la familia) sin duplicarla | Tutor, orientación | SRV-05 (C-06, Idempotency-Key) | Prueba 1, 2 |
| RF-10 | Derivar un caso a orientación con motivo | Tutor, dirección | SRV-04 `PATCH /casos/{id}/estado` | Prueba 2b |
| RF-11 | Controlar plazos: recordatorio al vencer, aviso a dirección y derivación automática 24 h después | Sistema | ORQ (RN-10) | E-05 |
| RF-12 | Revisar cada 15 días y cerrar tras 2 revisiones sin riesgo con al menos 1 atención, o derivar si no mejora | Sistema | ORQ (RN-09) | RN-09 |
| RF-13 | Atender y cerrar los casos derivados | Orientación | Portal → Casos derivados; SRV-04 ESCALADO → CERRADO | Orientación cierra |
| RF-14 | Ver un panel institucional: embudo del proceso, casos por sección y situación, vencidos, últimos avisos | Dirección | SRV-07 `GET /reportes/indicadores` | Prueba de sesión |
| RF-15 | Asignar tutor a un estudiante que no lo tiene, o cambiarlo (p. ej. pasar a otro tutor los estudiantes de un tutor desactivado) | Dirección | Portal → Estudiantes; SRV-01 `PATCH /estudiantes/{codigo}/tutor` | RN-01, Cuentas |
| RF-16 | Descargar listas para Excel e imprimir la ficha del caso | Dirección, tutor | Portal | — |
| RF-17 | Supervisar el funcionamiento técnico, provocar fallas de prueba y reenviar mensajes fallidos | Administración | Centro de control; gateway, ORQ, BUS | Pruebas 3a-3e |
| RF-18 | Reconstruir cualquier operación por Correlation ID y consultar la bitácora | Administración, dirección | OBS, SRV-08 | Prueba 4 |
| RF-19 | Una persona con varios roles cambia de rol sin volver a ingresar | Tutor-docente | SRV-08 `POST /auth/rol` | Varios roles |
| RF-20 | Crear cuentas para docentes, tutores, orientación y dirección; desactivarlas (con motivo) y reincorporarlas | Administración | Portal → Cuentas; SRV-08 `/usuarios` | Cuentas: tutor nuevo |
| RF-21 | Pedir una cuenta desde la pantalla de ingreso; el administrador la aprueba o la rechaza con motivo | Personal nuevo, administración | Ingreso → Solicitar una cuenta; SRV-08 `/auth/solicitudes`, `/usuarios/solicitudes` | Cuentas: solicitud |
| RF-22 | Activar una cuenta nueva y recuperar la contraseña con un código de un solo uso enviado por correo | Todo el personal | Ingreso → Activar mi cuenta / ¿Olvidó su contraseña?; SRV-08 + SRV-06 | Recuperar contraseña |
| RF-23 | Soporte y ayuda: preguntas frecuentes, ticket en la mesa de ayuda y consulta de su estado; tablero de tickets para el administrador | Todos, administración | Ingreso y botón ❓ Ayuda; Portal → Mesa de ayuda; SRV-08 `/soporte/tickets` (Jira simulado) | Soporte |

### 4.2 No funcionales

| Id | Requerimiento | Cómo se cumple |
|---|---|---|
| RNF-01 Interoperabilidad | Servicios independientes con contratos REST/JSON y eventos | 11 servidores HTTP, cada uno con su base; `contratos/` |
| RNF-02 Bajo acoplamiento | Ningún servicio lee la base de otro | Comunicación solo por HTTP y eventos |
| RNF-03 Confiabilidad | Timeouts, reintentos, circuito, idempotencia, outbox, DLQ, compensación | Sección 11 |
| RNF-04 Seguridad | Autenticación, autorización en dos niveles, cifrado, mínimo privilegio | Sección 12 |
| RNF-05 Trazabilidad | Correlation ID de punta a punta; bitácora inmutable | Sección 12 |
| RNF-06 Rendimiento | p95 < 1 s en consultas (Tabla 26 del APF3) | Medido: p95 < 5 ms local (`09`) |
| RNF-07 Usabilidad | Docentes no técnicos | Lenguaje simple, validación inmediata, 3 pasos, botón de ejemplo |
| RNF-08 Portabilidad | Ejecutar en cualquier PC con Node 22 y compartirlo por túnel sin costo | Node 22 sin dependencias; modo único y separado |
| RNF-09 Privacidad | Datos de menores | Datos ficticios; administración no ve nombres; detalle de orientación reservado |
| RNF-10 Mantenibilidad | Umbrales configurables | `srv03-riesgo/reglas.js`, `config/tiempos.js` |

---

## 5. Reglas de negocio RN-01 a RN-10

| Regla | Contenido | Dónde está en el código |
|---|---|---|
| RN-01 | Solo se evalúa a estudiantes con matrícula vigente y con tutor asignado | ORQ (C-01) → `FINALIZADA_NO_APLICA` |
| RN-02 | No se evalúa con datos incompletos ni con fecha de corte de más de 7 días → “en espera de datos” | ORQ (C-02) → `EN_ESPERA_DATOS`; SRV-03 exige los 4 indicadores |
| RN-03 | Faltas sin justificar: 10 % a menos de 20 % → medio; 20 % o más → alto (sobre los días dictados hasta la fecha de corte) | `srv03-riesgo/reglas.js` |
| RN-04 | 6 o más tardanzas → bajo | `reglas.js` |
| RN-05 | 2 cursos con nota C → medio; 3 o más → alto | `reglas.js` |
| RN-06 | El nivel final es el más grave; 2 o más indicadores medios → alto | `reglas.js` |
| RN-07 | Una alerta genera como máximo un caso; un estudiante tiene como máximo un caso abierto | SRV-04: Idempotency-Key = alertaId + índice único (409) |
| RN-08 | Plazo de primera atención: 3 días hábiles (alto), 5 (medio) | ORQ `sumarDiasHabiles` |
| RN-09 | Revisión cada 15 días; 2 revisiones seguidas sin riesgo y al menos 1 atención → cierre; 2 sin disminución → derivación | ORQ `REVISION_PROGRAMADA` |
| RN-10 | Vence RN-08 sin atención → recordatorio al tutor y aviso a dirección; 24 h después → derivación automática | ORQ `PLAZO_VENCIDO` → `caso.escalado` |

Los umbrales son **preliminares** y se cambian en un solo archivo sin tocar el proceso. Riesgo bajo no abre caso (queda en observación).

---

## 6. Actores, roles y permisos

| Rol | Usuario de prueba | Pantallas | Puede | No puede |
|---|---|---|---|---|
| DOCENTE | `docente01` (y los tutores, que también son docentes) | Datos del periodo | Cargar datos de sus secciones; ver el resultado de sus cargas | Ver casos |
| TUTOR | `tutor014` (3.° B, TUT-014) · `tutor020` (3.° C, TUT-020) | Mi sección, Avisos | Ver y atender casos **de su sección**; derivar | Ver otra sección (403); cerrar casos |
| ORIENTACION | `orienta01` | Casos derivados, Avisos | Atender y **cerrar** casos derivados; ver el detalle de sus sesiones | Ver casos no derivados |
| DIRECTIVO | `director01` | Panel, Casos, Estudiantes, Avisos | Ver todo; derivar; asignar tutor; bitácora | Pasar casos a En atención o Cerrado (lo hace el ORQ) |
| ADMIN | `admin01` | Centro de control, Cuentas, Mesa de ayuda, Trazabilidad, Auditoría | Provocar fallas (Pruebas de contingencia), reenviar DLQ, ver logs y el recorrido de cada operación; crear, desactivar y reincorporar cuentas; aprobar solicitudes; atender tickets | Ver nombres o datos de estudiantes; ver contraseñas; desactivar su propia cuenta |

**Contraseña:** en una PC sin configurar, `demo2026` (el ingreso rápido la completa sola). Con `DEMO_PASSWORD` definida (túnel o VPS) es la que elija el equipo y no se muestra: se escribe una vez y el ingreso rápido la recuerda mientras la pestaña esté abierta.

**Cuentas nuevas (decisión 59, 09/12):** además de los 6 perfiles de prueba, el administrador puede crear cuentas (el usuario se genera solo: `docente02`, `tutor021` con `TUT-021`, `orienta02`, `director02`) o aprobar las que se piden desde el ingreso. La cuenta nace **por activar**: la persona recibe un correo con un código de 6 dígitos y elige su contraseña en *Activar mi cuenta nueva*. Una cuenta **desactivada** no ingresa (403) pero conserva su usuario e historial; *Reincorporar* le devuelve el acceso. El tutor nuevo entra al catálogo de SRV-01 por el evento `cuenta.creada` y la dirección le asigna estudiantes en *Estudiantes → Cambiar*.

**Dos niveles de autorización:** 1) el gateway aplica el **rol por ruta** (tabla `RUTAS` de `services/gateway/index.js`); 2) cada servicio aplica la **regla por objeto** (por ejemplo, SRV-04 compara `responsableId` con el `tutorId` del token; orientación solo ve casos `ESCALADO` y, desde el 08/12, también puede **leer** —no modificar— el caso que cerró tras atenderlo como derivado). Entre servicios se usan **tokens de servicio** con alcances mínimos: ORQ (`estudiantes:leer`, `academico:leer`, `riesgo:evaluar`, `casos:crear`, `casos:estado`, `casos:leer`), SRV-02 (`estudiantes:leer`), gateway (`auditoria:escribir`).

---

## 7. Arquitectura: componentes y conexiones

```
                         Portal web (navegador, HTML + JS)
                                      │ HTTPS + JWT
                                      ▼
                     API Gateway :3000 (único público) ── rol por ruta, límite de tasa, Correlation ID
                    │            │             │                                  │
          C-06 ▼    │  login ▼   │   consultas ▼                                  ▼
   SRV-05 Intervenciones   SRV-08 Identidad     SRV-01, 02, 04, 06, 07, ORQ, BUS, OBS
         │ C-07                                         ▲
         ▼                                              │ C-01..C-04, C-08 (REST síncrono: timeout, reintentos, circuito)
   SRV-04 Casos ◄───────────────────────── ORQ Orquestador :4109 (BPMN P-01 en código, temporizadores)
                                                ▲  │
                     eventos (outbox) ──►  BUS :4110  ── cola durable por consumidor, reintentos, DLQ
                                                │
                                ▼               ▼               ▼
                      SRV-06 Notificaciones  SRV-07 Reportes  SRV-08 Bitácora
   Todos ──► OBS :4111 (logs JSON con Correlation ID, métricas)
   Externos simulados: Cubicol → archivo CSV (adaptador en SRV-02) · Correo → adaptador SMTP simulado (SRV-06) · Jira → adaptador simulado (SRV-08)
```

### Inventario de componentes

| Id | Nombre | Puerto | Responsabilidad | Datos que gestiona (SQLite propia) | Llama a | Publica | Consume |
|---|---|---|---|---|---|---|---|
| Gateway | API Gateway | 3000 (público) | Entrada única; JWT; rol por ruta; límite de tasa; Correlation ID; sirve el portal; ayudas de demo | — | Todos | — | — |
| SRV-01 | Estudiantes | 4101 | Matrícula, sección y tutor; catálogo de tutores | `estudiantes`, `historial_tutor`, `tutores` | — | `estudiante.tutor_asignado` | `cuenta.creada`, `cuenta.desactivada`, `cuenta.reactivada` |
| SRV-02 | Académico | 4102 | Valida e importa lotes; indicadores; calendario y fecha de corte | `lotes`, `indicadores` | SRV-01 (C-01) | `lote.procesado` | — |
| SRV-03 | Riesgo y Alertas | 4103 | Aplica RN-03 a RN-06; genera alertas | `evaluaciones` | — | `alerta.generada` | — |
| SRV-04 | Casos | 4104 | Crea, asigna, deriva y cierra casos; estados, plazos, historial | `casos`, `historial`, `idempotencia` | — | `caso.asignado`, `caso.escalado`, `caso.cerrado` | — |
| SRV-05 | Intervenciones | 4105 | Atenciones y acuerdos, cifrados con AES-256-GCM | `intervenciones`, `idempotencia` | SRV-04 (C-07) | `intervencion.registrada` | — |
| SRV-06 | Notificaciones | 4106 | Bandeja interna y correo a partir de eventos (incluye los códigos de cuenta) | `bandeja`, `correos` | SMTP simulado | `notificacion.fallida` | `caso.asignado`, `recordatorio.plazo`, `caso.escalado`, `caso.cerrado`, `asignacion.pendiente`, `cuenta.codigo_emitido` |
| SRV-07 | Reportes | 4107 | Indicadores del proceso (proyección de lectura, consistencia eventual) | `alertas`, `casos`, `lotes`, `contadores` | — | — | 8 eventos de negocio |
| SRV-08 | Identidad y Auditoría | 4108 | Login, tokens de usuario y de servicio, roles, bloqueo, bitácora inmutable; cuentas, solicitudes, códigos de activación y recuperación; mesa de ayuda (adaptador de Jira simulado) | `usuarios`, `clientes`, `intentos`, `bitacora`, `solicitudes`, `codigos`, `tickets`, `outbox` | Jira simulado | `cuenta.creada`, `cuenta.desactivada`, `cuenta.reactivada`, `cuenta.codigo_emitido` | Todos los eventos (bitácora) |
| ORQ | Orquestador | 4109 | Ejecuta el BPMN P-01: una instancia por estudiante, C-01..C-04, temporizadores RN-08/09/10, compensación | `instancias`, `historial` | SRV-01, 02, 03, 04 | `recordatorio.plazo`, `asignacion.pendiente` | `lote.procesado`, `intervencion.registrada`, `caso.escalado`, `caso.cerrado` |
| BUS | Mensajería | 4110 | Recibe eventos, cola durable por consumidor, FIFO, reintentos 1-5-15-30-60, DLQ | `cola` | Consumidores (`POST /eventos`) | — | — |
| OBS | Observabilidad | 4111 | Recibe logs de todos; búsqueda por Correlation ID; métricas 4xx/5xx/p95 | En memoria | — | — | — |

**Modos de ejecución:** `npm start` (modo único: un proceso Node con los 11 servidores; es el que se usa con el túnel) y `npm run start:separado` (cada componente en su propio proceso del sistema operativo; demuestra que se despliegan por separado). En ambos se hablan solo por HTTP.

**Por qué coordinación híbrida:** el camino principal (evaluar y abrir el caso) tiene orden, plazos y compensación, así que conviene un responsable que sepa en qué paso está cada estudiante (**orquestación**). Avisos, reportes y auditoría solo reaccionan a hechos; si uno falla, el proceso no se detiene (**coreografía**).

### Matriz actividad BPMN ↔ servicio

| Actividad del BPMN P-01 | Componente | Contrato o evento |
|---|---|---|
| Cargar lote académico / corte semanal | Docente → SRV-02 | `POST /academico/lotes` → `lote.procesado` |
| Validar matrícula y tutor (RN-01) | ORQ → SRV-01 | C-01 |
| Obtener indicadores (RN-02) | ORQ → SRV-02 | C-02 |
| Evaluar riesgo (RN-03..06) | ORQ → SRV-03 | C-03 → `alerta.generada` |
| ¿Nivel de riesgo? (compuerta) | ORQ | — |
| Registrar caso y asignar responsable (RN-07, RN-08) | ORQ → SRV-04 | C-04 → `caso.asignado` |
| Notificar al tutor | SRV-06 | consume `caso.asignado` |
| Registrar intervención | Tutor → SRV-05 | C-06 → `intervencion.registrada` |
| Esperar primera atención / vencimiento (RN-10) | ORQ (temporizador) | `recordatorio.plazo`, C-08 → `caso.escalado` |
| Revisar cada 15 días (RN-09) | ORQ → SRV-02, SRV-03, SRV-04 | C-02, C-03, C-08 → `caso.cerrado` |
| Derivar a orientación | Tutor, dirección u ORQ → SRV-04 | `caso.escalado` |
| Atender y cerrar el caso derivado | Orientación → SRV-05, SRV-04 | C-06, `caso.cerrado` |
| Registrar en la bitácora | SRV-08 | consume todos los eventos |
| Actualizar indicadores | SRV-07 | consume eventos |

---

## 8. Recorrido del proceso de punta a punta

1. **Portal → Gateway:** el docente envía el lote. El gateway valida JWT y rol DOCENTE y genera el Correlation ID `c-xxxx-xxxx-xxxx`.
2. **Gateway → SRV-02:** valida las filas y consulta a SRV-01 que los códigos sean de la sección. Más del 5 % de errores → 422 con detalle por fila.
3. **SRV-02 → BUS:** guarda el lote y el evento `lote.procesado` en la misma transacción (outbox) y lo publica.
4. **BUS → ORQ, SRV-07, SRV-08:** cada consumidor recibe el evento por su propia cola.
5. **ORQ:** crea una instancia por estudiante con Correlation ID `<lote>.<código>`.
6. **ORQ → SRV-01 (C-01):** matrícula vigente y tutor. Sin tutor → la instancia termina como “no aplica”.
7. **ORQ → SRV-02 (C-02):** indicadores. Si faltan o la fecha de corte es vieja → en espera de datos.
8. **ORQ → SRV-03 (C-03):** nivel de riesgo. Sin riesgo o bajo → la instancia termina sin caso.
9. **ORQ → SRV-04 (C-04):** caso con responsable y plazo (`Idempotency-Key = alertaId`). Si ya había un caso abierto → la instancia termina como “caso existente”.
10. **SRV-04 → BUS → SRV-06, SRV-07, SRV-08:** `caso.asignado`: aviso al tutor, indicadores y bitácora.
11. **Tutor → Gateway → SRV-05 (C-06):** registra la atención. SRV-05 consulta el caso en SRV-04 (C-07) para autorizar por objeto.
12. **SRV-05 → BUS → ORQ:** `intervencion.registrada`. El ORQ pasa el caso a En atención (C-08) y programa la revisión de 15 días.
13. **Revisiones (RN-09):** el ORQ vuelve a pedir indicadores y a evaluar; cierra, sigue o deriva.
14. **Sin atención a tiempo (RN-10):** recordatorio y aviso a dirección; 24 h después, derivación automática.
15. **Orientación:** atiende el caso derivado y lo cierra con el resultado.

Para verlo en vivo: *Administración → Centro de control* en una pestaña; en otra, *Docente → Llenar con datos de ejemplo → Enviar*. Luego *Trazabilidad*: elegir la operación de la lista (filtrable por código del estudiante, número de caso o lo que pasó) y pulsar *Ver recorrido*.

---

## 9. Estados del caso y de la instancia

**Caso (SRV-04, lo que ve la gente):**

| Estado | En el portal | Pasa a | Quién lo cambia |
|---|---|---|---|
| PENDIENTE_ASIGNACION | Pendiente de asignación (estado de la instancia del ORQ, no del caso en SRV-04; diferencia 7) | ASIGNADO | ORQ al recuperarse SRV-04 |
| ASIGNADO | Sin atender | EN_ATENCION, ESCALADO | ORQ (atención registrada o RN-10); tutor o dirección (derivar) |
| EN_ATENCION | En atención | EN_SEGUIMIENTO, ESCALADO | ORQ (primera revisión); tutor o dirección |
| EN_SEGUIMIENTO | En seguimiento | CERRADO, ESCALADO | ORQ (RN-09) |
| ESCALADO | Derivado | CERRADO | Orientación, con motivo |
| CERRADO | Cerrado | — | — |

**Instancia del ORQ (en qué paso del proceso está un estudiante):** INICIADA → EN_ESPERA_DATOS / PENDIENTE_ASIGNACION / ESPERANDO_ATENCION → PLAZO_VENCIDO / REVISION_PROGRAMADA → FINALIZADA_CERRADO, FINALIZADA_ESCALADO, FINALIZADA_SIN_CASO, FINALIZADA_NO_APLICA o FINALIZADA_CASO_EXISTENTE. El estado de la instancia no es el estado del caso: por eso existe `REVISION_PROGRAMADA` y no `EN_SEGUIMIENTO`.

---

## 10. Contratos y eventos

Archivos completos: `prototipo/contratos/openapi.yaml` (59 operaciones) y `prototipo/contratos/asyncapi.yaml` (15 eventos). Las rutas de cuentas, recuperación de contraseña y mesa de ayuda (decisión 59) son de soporte del sistema: no cambian C-01..C-08.

| Id | Quién → a quién | Operación | Timeout | Reintentos | Idempotencia |
|---|---|---|---|---|---|
| C-01 | ORQ → SRV-01 | `GET /estudiantes/{codigo}` | 3 s | 3 (2-4-8 s + azar) | GET |
| C-02 | ORQ → SRV-02 | `GET /academico/indicadores?estudiante=&periodo=` | 5 s | 3 | GET |
| C-03 | ORQ → SRV-03 | `POST /riesgo/evaluaciones` | 5 s | 2 | `evaluacionId` (código + periodo + fecha + huella) |
| C-04 | ORQ → SRV-04 | `POST /casos` | 3 s | 3 | `Idempotency-Key = alertaId` + índice único |
| C-05 | SRV-04 → BUS | evento `caso.asignado` | — | BUS 1-5-15-30-60 | `eventoId` |
| C-06 | Tutor → Gateway → SRV-05 | `POST /casos/{id}/intervenciones` | 5 s | ninguno automático | Idempotency-Key del formulario |
| C-07* | SRV-05 → SRV-04 | `GET /casos/{id}` | — | ninguno | GET |
| C-08* | ORQ → SRV-04 | `PATCH /casos/{id}/estado` | 3 s | 2 (hacia EN_ATENCION reintenta el BUS) | Transiciones válidas (409); el ORQ no envía If-Match |

\* Propuestos por el prototipo (no estaban numerados en el APF3).

| Evento | Publica | Consumen |
|---|---|---|
| `lote.procesado` | SRV-02 | ORQ, SRV-07, SRV-08 |
| `alerta.generada` | SRV-03 | SRV-07, SRV-08 |
| `caso.asignado` | SRV-04 | SRV-06, SRV-07, SRV-08 |
| `intervencion.registrada` | SRV-05 | ORQ, SRV-07, SRV-08 |
| `recordatorio.plazo` | ORQ | SRV-06, SRV-07, SRV-08 |
| `caso.escalado` | SRV-04 | ORQ, SRV-06, SRV-07, SRV-08 |
| `caso.cerrado` | SRV-04 | ORQ, SRV-06, SRV-07, SRV-08 |
| `asignacion.pendiente` | ORQ | SRV-06, SRV-07, SRV-08 |
| `notificacion.fallida` | SRV-06 | SRV-08 |
| `estudiante.tutor_asignado` | SRV-01 | SRV-08 |
| `cuenta.creada` | SRV-08 | SRV-01 (catálogo de tutores), SRV-08 |
| `cuenta.desactivada` / `cuenta.reactivada` | SRV-08 | SRV-01 (tutor activo o no), SRV-08 |
| `cuenta.codigo_emitido` | SRV-08 | SRV-06 (correo con el código), SRV-08 |
| `intervencion.anulada` | (reservado: falta la operación en SRV-05) | ORQ, SRV-07, SRV-08 |

Sobre común de todos los eventos: `eventoId`, `tipo`, `version`, `ocurridoEn`, `correlationId`, `publicador`, `datos`. Errores HTTP en formato RFC 9457 (`application/problem+json`) con `correlationId`.

---

## 11. Confiabilidad y escenarios de error E-01 a E-08

### Patrones

| Patrón | Dónde | Para qué |
|---|---|---|
| Timeout + reintento con backoff exponencial y azar | `shared/cliente.js` | Espera 2 s × 2^(n-1) + 0-1 s; solo ante timeout, 503, 429 o error de conexión |
| Interruptor de circuito | `shared/cliente.js` | 5 fallos seguidos → abierto 60 s → semiabierto; por llamante → proveedor |
| Idempotency-Key | C-04, C-06 | Repetir no duplica; devuelve la respuesta original (`Idempotent-Replayed: true`) |
| Índice único | SRV-04 | Un caso abierto por estudiante (RN-07) |
| Outbox transaccional | `shared/outbox.js` | El evento se guarda con el dato; si el BUS cae, sale después |
| Consumidor idempotente | `shared/consumidor.js` | Registra `eventoId`; ignora duplicados; 409 si ya se está procesando |
| Cola por consumidor + DLQ | BUS | La falla de un consumidor no afecta a otros; tras 5 reintentos, DLQ con reenvío manual |
| Compensación | ORQ | SRV-04 caído → PENDIENTE_ASIGNACION + aviso a dirección + reintento |
| Concurrencia optimista | SRV-04 | `If-Match` con la versión; 409 si cambió |
| Proyección tolerante al desorden | SRV-07 | Eventos de publicadores distintos pueden llegar en otro orden |

**Fallo confirmado vs. resultado desconocido (pauta 3.6):** un 4xx es un fallo confirmado y no se reintenta. Un timeout es un resultado desconocido: el servicio pudo haber hecho el cambio. Por eso C-04 se repite con la **misma** Idempotency-Key. Si el caso ya se creó, SRV-04 devuelve la respuesta original y no duplica nada (E-06).

### Escenarios

| Id | Qué falla | Detección | Respuesta del sistema | Cómo demostrarlo | Prueba |
|---|---|---|---|---|---|
| E-01 | La fuente académica (SRV-02) no responde | 503 / timeout en C-02 | Reintentos, circuito, instancia en espera; se reanuda sola (30 s en demo) o con “Reintentar ahora” | Centro de control → *No llegan las notas y asistencia* + cargar datos | 3a |
| E-02 | Lote con errores | Validación de SRV-02 | Más del 5 % → rechazo con detalle por fila; si no, acepta las válidas | Subir `datos/lote_con_errores_E-02.csv` | 2 |
| E-03 | SRV-04 caído al crear el caso | Fallo transitorio en C-04 | Compensación: pendiente de asignación + aviso a dirección; crea el caso al recuperarse | *Registro de casos no disponible* + cargar datos | 3c |
| E-04 | No se entrega una notificación | Error del consumidor o del SMTP | Reintentos del BUS, DLQ, reenvío manual; el aviso queda en la bandeja; `notificacion.fallida` | *Avisos no disponibles* o *Correo no disponible* | 3e |
| E-05 | El tutor no atiende a tiempo | Temporizador del ORQ | Recordatorio + aviso a dirección; 24 h después, derivación | Prueba automática `E-05 / RN-10` (adelanta el reloj por la API; desde el 09/12 ya no hay botones en pantalla, decisión 51) | E-05 |
| E-06 | Se pierde la respuesta de C-04 | Timeout | Reintento con la misma clave; no duplica | *Respuesta lenta al abrir un caso* + cargar datos; ver WARN en Trazabilidad | 3b |
| E-07 | BUS caído | Error al publicar | Los eventos esperan en la outbox de cada servicio | *Mensajería interna caída* + cargar datos; desactivar | 3d |
| E-08 | Reinicio del ORQ | — | Diseño: retomar desde el último paso | **No demostrable aún** (las bases se recrean al arrancar) | — |

Al marcar una falla en el Centro de control (panel **“Pruebas de contingencia”**) aparece la tarjeta **“Incidente en curso”** en lenguaje simple, pensada para un administrador que no es de sistemas: qué está pasando, qué hace el sistema, cómo se soluciona, qué hacer para verlo y lo que va ocurriendo (intentos sin respuesta, pausa para no saturar, queda en espera, aviso guardado para después). También aparecen avisos animados y el componente afectado se marca en el diagrama. Los nombres técnicos de los indicadores (5xx, DLQ, circuitos) se ven al pasar el mouse. Al quitar la falla, la tarjeta pasa a **“Incidente resuelto”**. En pantalla no se repite la palabra “simulación”, porque en la sustentación ya se sabe que la falla se provoca a propósito; lo que sí es una prueba queda declarado en la sección 17.

---

## 12. Seguridad, auditoría y monitoreo

- **Autenticación:** SRV-08 emite JWT HS256. Usuario: 15 minutos, renovación automática cuando faltan 4 (`POST /auth/renovar`). Servicio: 5 minutos, `client_credentials`. Contraseñas con **scrypt**; bloqueo de 1 minuto tras 10 fallos por usuario e IP.
- **Autorización:** rol por ruta en el gateway + regla por objeto en cada servicio. El rol activo es el único que autoriza; `POST /auth/rol` lo cambia validando contra los roles guardados.
- **Protección de datos:** descripción y acuerdos de las atenciones cifrados con **AES-256-GCM** en SRV-05. El detalle de orientación solo lo ve orientación. Administración no ve nombres. Token solo en memoria del navegador. Secretos por variables de entorno.
- **Bitácora inmutable:** SRV-08 registra login, cambios de rol, renovaciones, pruebas de contingencia y todos los eventos de negocio (el reinicio de datos de demostración recrea la bitácora y queda como aviso en los logs del gateway). Triggers de la base impiden modificar o borrar.
- **Correlation ID:** lo genera el gateway (o el ORQ en los temporizadores), viaja en HTTP y en eventos, se guarda en la bitácora y se devuelve en cada respuesta y error.
- **Monitoreo:** logs JSON de los 11 componentes en OBS; métricas de solicitudes, 4xx, 5xx y p95; Centro de control con diagrama en vivo del último minuto; estado de colas, DLQ y circuitos.
- **Límite de tasa:** 300 solicitudes por minuto por usuario e IP (configurable con `RATE_LIMIT_POR_MIN`; 1200 al compartir por túnel); cuerpo máximo de 2 MB. Detrás del túnel la IP del cliente se toma de `CF-Connecting-IP` (no de `X-Forwarded-For`, que el cliente puede falsificar).
- **Cuentas y contraseñas (decisión 59):** las cuentas nuevas no tienen contraseña hasta activarse; el código de activación o recuperación es de 6 dígitos, de un solo uso, vence en 24 h o 15 min, se anula tras 5 intentos y SRV-08 guarda solo su hash; máximo 3 códigos por cuenta cada 15 min. Recuperar responde lo mismo exista o no el usuario, y una cuenta desactivada solo se informa si la contraseña era correcta (no se revela qué cuentas existen). Contraseñas de 8 a 72 caracteres con letras y números. Las rutas públicas (solicitar cuenta, recuperar, ticket) tienen su propio límite por IP (20 por minuto). El código solo se muestra en pantalla si la solicitud viene de la misma PC del servidor; por el túnel llega solo al correo de prueba, que el administrador ve en *Cuentas*.
- **Demostración protegida:** solo el administrador puede reiniciar los datos (`POST /demo/reiniciar` → 403 para otros roles; el botón solo se le muestra a él). La ayuda de ingreso nunca muestra la contraseña por el túnel. Con `HOST=127.0.0.1` el portal solo se alcanza por el túnel, no por la red local.

---

## 13. Portal web: pantallas y características

| Rol | Pantallas (v0.4) |
|---|---|
| Docente | **Datos del periodo**: 3 pasos (sección y periodo → datos por estudiante en tabla o CSV → revisar y enviar), validación inmediata, botón *Llenar con datos de ejemplo*, plantilla para Excel, resultado de la carga y envíos anteriores |
| Tutor | **Mi sección**: cifras, *Atender primero* ordenado por plazo, fichas de colores de todos los estudiantes. **Avisos** con contador. **Ficha del caso**: motivo del riesgo, **ruta del caso**, plazo, historial, atenciones, registrar atención o derivar, imprimir |
| Orientación | **Casos derivados** con filtros; ficha con atención especializada y **cerrar caso** |
| Equipo directivo | **Panel**: cifras, embudo “del dato a la atención”, casos por sección y situación, requieren atención, últimos avisos. **Casos** con filtros y descarga. **Estudiantes**: directorio, **asignar tutor**, descarga. **Avisos** |
| Todos (ingreso) | **Pantalla de ingreso típica** con el escudo del colegio (dibujo propio, no el oficial): usuario y contraseña que el navegador puede guardar y autocompletar, mostrar u ocultar la contraseña, recordar el usuario, **ingreso rápido** con los 6 perfiles de prueba, *¿Olvidó su contraseña?*, *Activar mi cuenta nueva*, *Solicitar una cuenta* y *Soporte y ayuda* (preguntas frecuentes, crear y consultar tickets). Tras ingresar, botón **❓ Ayuda** en la cabecera |
| Administración | **Cuentas**: cifras, solicitudes por revisar (aprobar o rechazar con motivo), crear cuenta, tabla del personal con *Enviar código*, *Desactivar* (con motivo) y *Reincorporar*, y correos de cuenta enviados (servidor de prueba). **Mesa de ayuda**: tablero tipo Jira (Por hacer → En curso → Resuelto). **Centro de control**: indicadores técnicos, diagrama en vivo, últimos intercambios, fallas simuladas, *Reintentar ahora*, *Reenviar DLQ*. **Trazabilidad**: lista legible de operaciones (estudiante, caso o carga, con lo que pasó en orden), filtro por código, caso o etapa, y el recorrido completo de cada una por Correlation ID sin tener que escribirlo. **Auditoría** |

Ayudas de demostración (declararlas como tales): **Ingreso rápido** en la pantalla de ingreso, **Ver como** (cambiar de perfil sin cerrar sesión, arriba a la derecha), **↺ Reiniciar datos** (en la cabecera), **Trabajar como** (cambio de rol activo, es función real). La **Vista técnica** se retiró el 09/12: ningún perfil ve identificadores técnicos en pantalla; el administrador sigue viendo los Correlation ID en Trazabilidad.

Diseño: identidad institucional (azul FAP `#14325C`, dorado `#B38B3A`, cielo `#E3ECF6`; tipografía Barlow), lenguaje simple, foco visible por teclado, versión móvil revisada (390 px). **Toque escolar (09/12, decisión 53):** franja de colores bajo la cabecera y fondo de cuaderno cuadriculado; botones con color según la acción (verde guardar/enviar/asignar, naranja derivar/reintentar, morado trazabilidad, turquesa descargar/imprimir, rojo reiniciar); iconos de colegio en el menú y en el ingreso; **avatares animados de cada estudiante** generados a partir de su código (sin fotos ni datos personales; siempre alegres, no dependen del riesgo); animaciones al cambiar de pantalla, en avisos y botones; **sonidos cortos** sintetizados en el navegador (aviso guardado, error, incidente, aviso nuevo, bienvenida) con botón 🔊/🔇 en la cabecera; celebración con papelitos al registrar los datos del periodo y al cerrar un caso; banderines de aula bajo la cabecera, títulos con resaltador, iconos en títulos y avisos, cintas adhesivas en las tarjetas, **pizarra del día** en el menú (saludo, fecha, frase escolar y un búho), ilustración del colegio en el ingreso, “¡Todo al día!” para el tutor sin pendientes, números que suben al aparecer, lápiz que escribe mientras carga y pie de página con lápices de colores. Sin dependencias (`public/escuela.js`); se desactiva el movimiento si el equipo pide menos animación.

---

## 14. Datos de demostración

- **20 estudiantes ficticios:** 3.° B (E2026-0451 a 0460, tutor TUT-014; 0460 retirado) y 3.° C (E2026-0461 a 0470, tutor TUT-020; 0465 sin tutor).
- **Calendario:** bimestres 2026-B3 (10/08 al 16/10) y 2026-B4 (26/10 al 18/12) con días no laborables (fechas referenciales).
- **Semilla por el flujo real** (`semilla.js`): al arrancar se cargan 3.° B y 3.° C por los mismos servicios que usa el portal. Quedan 5 casos (3 en 3.° B y 2 en 3.° C), uno ya atendido por su tutor y otro derivado a orientación con atención especializada. Cada dato inicial tiene trazabilidad completa.
- **Reiniciar:** el botón *↺ Reiniciar datos* vuelve a este estado en unos 2 segundos.

---

## 15. Pruebas automáticas

`cd prototipo && npm test` → **20 pruebas en ~22 s**, todas en verde.

| Prueba | Qué comprueba | Prueba mínima de la pauta |
|---|---|---|
| PRUEBA 1 | Flujo exitoso: lote → evaluación → caso → aviso → intervención → seguimiento | Flujo exitoso |
| PRUEBA 2 | Lote inválido (E-02) e intervención incompleta | Validación de datos |
| PRUEBA 2b | Sin token, rol no permitido y autorización por objeto (401/403/409) | Validación / seguridad |
| PRUEBA 3a | E-01: fuente académica caída → en espera → reanuda | Fallo o indisponibilidad |
| PRUEBA 3b | E-06: respuesta perdida en C-04; no duplica | Fallo |
| PRUEBA 3c | E-03: SRV-04 caído → compensación y recuperación | Fallo |
| PRUEBA 3d | E-07: BUS caído → outbox → entrega al volver | Fallo |
| PRUEBA 3e | E-04: SRV-06 caído → DLQ → reenvío; correo caído → `notificacion.fallida` | Fallo |
| PRUEBA 4 | Reconstrucción por Correlation ID (logs + bitácora + historial) | Trazabilidad |
| E-05 / RN-10 | Plazo vencido → recordatorio → derivación automática | — |
| RN-09 | Dos revisiones sin riesgo con atención → cerrado | — |
| Orientación cierra | ESCALADO → CERRADO con motivo; otros roles no pueden | — |
| RN-01 | Dirección asigna tutor y el siguiente lote lo evalúa | — |
| Sesión | Renovación del token y coherencia SRV-07 / SRV-04 | — |
| Varios roles | Tutor también docente; un docente que no es tutor no puede actuar como tutor | — |
| Seguridad de la demo | Solo el administrador reinicia; la ayuda de ingreso no revela la contraseña por el túnel | Seguridad |
| Cuentas: tutor nuevo | Crear tutor → activar con el código → ingresar → entra al catálogo de SRV-01 por el BUS → la dirección le asigna un estudiante; desactivar (403 y no asignable) y reincorporar | — |
| Cuentas: solicitud | Solicitud desde el ingreso; aprobar (crea la cuenta) y rechazar con motivo; nunca se exponen hash ni salt | — |
| Recuperar contraseña | Misma respuesta exista o no el usuario; sin código por el túnel; código de un solo uso; la contraseña anterior deja de servir | Seguridad |
| Soporte | Ticket SOP-xxxx (Jira simulado), consulta pública sin datos de contacto, solicitante tomado del token, tablero del administrador | — |

---

## 16. Operación: ejecutar, compartir y publicar

**Requisitos:** Node.js 22.13 o superior. No hay `npm install` (cero dependencias). Navegador moderno.

```bash
git clone https://github.com/Oscar20024/soa-grupo6-seguimiento-riesgo-escolar.git
cd soa-grupo6-seguimiento-riesgo-escolar/prototipo
npm start                 # http://localhost:3000 (todo en un proceso)
npm run start:separado    # cada componente en su propio proceso
npm test                  # 20 pruebas de extremo a extremo
npm run tunel             # Windows: encender y compartir por Internet (Cloudflare)
```

Esperar `[semilla] Datos de demostración cargados…` antes de abrir el navegador.

| Variable | Para qué |
|---|---|
| `DEMO_PASSWORD` | Contraseña de los usuarios de prueba. Definirla siempre antes de compartir por túnel (sin ella, el ingreso muestra `demo2026`) |
| `JWT_SECRET`, `SERVICE_CLIENT_SECRET`, `DATA_KEY` | Firma de tokens, credencial de servicios y clave de cifrado. Si faltan, se generan al azar |
| `PORT` | Puerto del gateway (3000) |
| `MODO` | `unico` o `separado` |
| `SEMILLA=0` | Arrancar sin datos iniciales |
| `ESCALA_TIEMPO` | Acelera timeouts y reintentos (pruebas: 0.05) |
| `RATE_LIMIT_POR_MIN` | Límite de solicitudes (300) |
| `RATE_LIMIT_PUBLICO_POR_MIN` | Límite por IP de las rutas públicas: solicitar cuenta, recuperar contraseña y tickets (20) |

**Encender para la demo (forma oficial, decisión 45): túnel.** El prototipo se expone **solo por túnel** desde la PC de Oscar; no se publica en internet porque es una web de demostración. Hacen falta dos ventanas abiertas a la vez: terminal 1 `$env:DEMO_PASSWORD="..."; npm start` (la web) y terminal 2 `cloudflared tunnel --url http://127.0.0.1:3000` (el túnel). También `npm run tunel`, que abre la web en otra ventana y muestra el enlace. El enlace `*.trycloudflare.com` cambia cada vez que se abre el túnel. Si da **“Bad gateway” (502)**, la web se apagó: volver a encenderla y recargar el mismo enlace. Procedimiento, lista de control y problemas vistos: `contexto/08_ejecucion_por_tunel.md`.

**Encender en el VPS (decisión 50, 09/12), también por túnel:** para que el enlace dure toda la sustentación sin depender de una laptop, `prototipo/vps/instalar_demo_vps.sh` instala la demo en el VPS de Oscar como dos servicios del sistema (`soa-p01-web` y `soa-p01-tunel`), con Node 22 y cloudflared propios en `/opt/soa-p01`, usuario sin privilegios, portal que solo acepta conexiones locales, contraseña de prueba generada en el VPS y apagado automático a las 48 h. Convive con los demás sistemas del VPS sin tocarlos: no usa Docker, Traefik ni el puerto 3000, y tiene topes de CPU (70 %) y RAM (450 MB). Flujo: cambios en local → `npm test` → push a GitHub → en el VPS `soa-demo actualizar` (git pull desde un clon con clave de despliegue de solo lectura y reinicio solo de la web: el enlace no cambia). Se maneja con `soa-demo estado | actualizar | enlace | reiniciar | nuevo-enlace | apagar | desinstalar`. Procedimiento en `contexto/08_ejecucion_por_tunel.md`.

**Render (no se usa, solo referencia):** `render.yaml` sigue en la raíz por si se quisiera un enlace fijo más adelante (New → Blueprint → repositorio; escribir `DEMO_PASSWORD`). Descartado el 07/12.

**Problemas comunes:** enlace del túnel con error 502 → la web no está encendida: `npm start` en otra terminal y recargar. Campos del periodo vacíos o datos viejos → quedó un servidor antiguo: `Get-Process node | Stop-Process -Force` y volver a iniciar. `cloudflared` no se reconoce → recargar el PATH o reiniciar VS Code. Puerto ocupado (`EADDRINUSE`) → cerrar el servidor anterior.

---

## 17. Implementado, simulado y futuro

| Elemento | Estado | Diseño objetivo |
|---|---|---|
| API Gateway, SRV-01 a SRV-08 | **Implementado** (código propio, servidores HTTP independientes) | Igual, en contenedores |
| ORQ | **Implementado ligero** (BPMN en código, estado persistente, temporizadores, compensación) | Flowable |
| BUS | **Implementado ligero** (colas durables por consumidor, reintentos, DLQ) | RabbitMQ |
| SRV-08 identidad | **Implementado simplificado** (JWT HS256, scrypt, bloqueo, renovación, roles) | Keycloak (OIDC + PKCE, RS256, MFA) |
| OBS | **Implementado simplificado** (colector en memoria) | Loki, Prometheus, Grafana, Jaeger |
| Base de datos | SQLite por servicio | PostgreSQL con un esquema por servicio |
| Cubicol | **Simulado** con archivos CSV (adaptador aislado) | API de Cubicol |
| Correo | **Simulado** (adaptador SMTP mock con fallas inyectables). Los códigos de activación y recuperación se leen en *Cuentas → Correos de cuenta enviados* | SMTP institucional (en Keycloak, su propio envío de correos) |
| Mesa de ayuda (Jira) | **Simulada** (`adaptadorJira.js` en SRV-08: claves SOP-1001…, estados Por hacer → En curso → Resuelto, guardado en la base de SRV-08) | API REST de Jira Service Management |
| Cuentas y solicitudes | **Implementado** en SRV-08 con datos ficticios (el escudo del ingreso es un dibujo propio, no el oficial) | Keycloak (registro, verificación de correo y recuperación propios) |
| Estudiantes, tutores, calendario | **Datos ficticios y referenciales** | Cubicol / SIAGIE |
| Reloj del proceso | **Simulado** (fecha del proceso en la cabecera; solo las pruebas automáticas lo adelantan, por la API `POST /orq/reloj/avanzar`) | Tiempo real |
| Fallas del Centro de control (“Pruebas de contingencia”, E-01, E-03, E-04, E-06, E-07) | **Provocadas a propósito** para la demostración; en pantalla se muestran como “Incidente en curso / resuelto”. La reacción del sistema (reintentos, espera, outbox, DLQ, reanudación) es real | Fallas reales de red o de servicios |
| TLS interno, MFA, SIAGIE | **Futuro** | — |

---

## 18. Limitaciones y consideraciones

- **Datos efímeros:** las bases se recrean en cada arranque. Es intencional para la demo, pero impide demostrar E-08.
- **E-08 no demostrable:** para retomar tras reiniciar el ORQ faltan tablas `IF NOT EXISTS`, semillas idempotentes, retomar instancias y persistir la secuencia y el reloj.
- **Un solo proceso** (`npm start`) por simplicidad y costo cero; la separación real se demuestra con `start:separado`.
- **Acceso solo por túnel**, desde una PC del grupo o desde el VPS de Oscar: el enlace cambia cada vez que se abre el túnel; desde una PC depende de que siga encendida (decisión 45); en el VPS se apaga sola a las 48 h (decisión 50). Los túneles rápidos de Cloudflare no garantizan disponibilidad.
- **Canal del BUS sin credencial** (solo escucha en 127.0.0.1); en el diseño objetivo, usuario por servicio y TLS.
- **Escala de tiempo de demo:** reintentos del BUS en “minutos” de 400 ms; reanudación de instancias en espera a los 30 s (APF3: 1 h).
- **Reinicio de datos** solo para el administrador (desde el 09/12); por túnel, usar una contraseña que solo conozca el equipo. El reinicio también deja las cuentas, solicitudes y tickets como al inicio.
- **Umbrales preliminares:** RN-03 a RN-10 deben validarse con tutoría y orientación. Recomendación pendiente: mínimo de días dictados antes de aplicar RN-03 (1 falta en 3 días = 33 %).
- **RN-09 trata BAJO como sin riesgo** (el bajo no abre caso); justificar en el informe.
- **Sin anular atenciones, sin reasignar responsable de un caso** y sin aviso cuando un estudiante en seguimiento se retira. Al desactivar a un tutor, sus casos **abiertos** conservan su responsable (la dirección pasa sus estudiantes a otro tutor y los casos nuevos le llegan al nuevo).
- **El código de cuenta viaja en el evento** `cuenta.codigo_emitido` para que SRV-06 lo envíe por el correo de prueba; en producción lo enviaría el proveedor de identidad y no pasaría por el BUS.
- **Permisos simplificados** respecto a la Tabla 24 (orientación no puede derivar ni ver reportes agregados; el docente no está limitado a “sus cursos”).
- **Logs sin `traceId`** (sin OpenTelemetry); el Correlation ID cumple ese rol.
- **Privacidad:** el repositorio es privado porque `contexto/` y los originales llevan nombres y códigos del equipo.
- **No presentar la simulación como integración real:** declarar siempre lo de la sección 17.

---

## 19. Decisiones de diseño

Resumen (detalle completo de las decisiones 1-59 en `contexto/04_decisiones_prototipo.md`):

| ADR | Decisión | Por qué |
|---|---|---|
| ADR-01 | Node.js 22 sin dependencias | Cero instalación; el código de reintentos, circuito y outbox queda visible y explicable |
| ADR-02 | Un Web Service con 11 servidores HTTP y una base por servicio | Plan gratuito de Render (512 MB, sin red privada) sin perder la separación SOA |
| ADR-03 | Componentes ligeros en lugar de Flowable, RabbitMQ y Keycloak | Conservan lo esencial con costo y memoria mínimos; declarados como tales |
| ADR-04 | Inyección de fallas desde el portal | Demostrar errores de forma repetible |
| ADR-05 | Tiempos del APF3, con escala de demo declarada | La demo coincide con el informe |
| ADR-06 | Correlation ID `<lote>.<código>` | Ver un estudiante o todo el lote |
| 34-42 | SRV-07 tolerante al desorden, renovación de sesión, cierre por orientación, asignar tutor, varios roles por persona | Auditoría del 02/12 (`09`) |
| 43-55 | Contratos OpenAPI/AsyncAPI, PDF por sección, demo solo por túnel (PC o VPS), sin “simulación” ni Vista técnica en pantalla, sin reloj del proceso en pantalla, Trazabilidad por lista, toque escolar, demo de la exposición confiable, avisos leídos al abrir el caso | Revisiones del 04 al 09/12 |
| 56-58 | Auditoría con agentes: seguridad de la demo, robustez de vistas y orquestador | Auditoría del 09/12 |
| 59 | Gestión de cuentas, recuperación de contraseña, solicitudes, mesa de ayuda con Jira simulado e ingreso típico con escudo | Pedido del equipo el 09/12: no había cómo dar de alta a un docente o tutor nuevo |

---

## 20. Estado actual, pendientes y plan

**Hecho:** prototipo completo (portal v0.5, 20/20 pruebas el 09/12, con gestión de cuentas, recuperación de contraseña y mesa de ayuda), contratos OpenAPI y AsyncAPI, manual, guía no técnica, guion de exposición, documentación completa, repositorio en GitHub. **Acceso para la demo: solo por túnel** (decisión 45, 07/12), desde una PC del grupo o desde el VPS (decisión 50, 09/12).

**Pendiente para la nota (P1):**
1. Ensayar el guion completo **por el enlace del túnel** desde otro equipo (lista de control en `contexto/08_ejecucion_por_tunel.md`).
2. **Evidencias** (`documentacion/04_Evidencias/`): solicitudes y respuestas, logs y salida de pruebas de las 4 pruebas mínimas; ideal un script `npm run evidencias`.
3. **BPMN AS-IS** del proceso manual actual (el APF3 solo tiene el TO-BE).
4. **Informe final PDF** (capítulos I-VIII): reutilizar este documento, `03`, `04` y el manual.
5. **Presentación** (problema → proceso → arquitectura → integración → demo → resultados).
6. Invitar al docente y a los integrantes como colaboradores del repositorio.

**Mejoras si sobra tiempo (P2):** reasignar responsable de un caso; anular atenciones; E-08 demostrable; mínimo de días antes de RN-03; permisos exactos de la Tabla 24; aviso por retiro de un estudiante en seguimiento.

**Después del curso (P3):** Flowable, RabbitMQ, Keycloak, PostgreSQL, Docker Compose por componente, Loki/Prometheus/Grafana/Jaeger, API de Cubicol y SIAGIE, SMTP real, TLS interno, calendario real.

Plan día por día y preguntas probables del docente: `contexto/05_estado_y_plan.md`.

---

## 21. Historial de versiones

| Versión | Fecha | Cambios principales |
|---|---|---|
| v0.1 | 28/11 | 11 componentes, flujo P-01 completo, 7 escenarios de error, trazabilidad, portal por rol, 11 pruebas |
| v0.2 | 29/11 | Portal reescrito tras auditoría con agentes: vocabulario del usuario, Ver como, Vista técnica, Arquitectura en vivo, semilla por el flujo real |
| v0.3 | 29/11 | Simplificación a 12 pantallas, Centro de control, calendario escolar, reinicio de datos, túnel, manual PDF |
| v0.4 | 02/12 | Auditoría: SRV-07 coherente, renovación de sesión, asignar tutor, cierre por orientación, ruta del caso, descargas e impresión, varios roles por persona; 15 pruebas; guía y guion en PDF |
| Doc | 04/12 | Contratos OpenAPI/AsyncAPI, documentación completa, instrucciones para IA, originales de la pauta y del APF3, manual regenerado |
| Op | 07/12 | Se expone solo por túnel (decisión 45, sin Render); procedimiento oficial de encendido y problema del 502 documentados; script del túnel con `127.0.0.1` |
| Fix | 08/12 | Orientación puede ver el caso que acaba de cerrar (antes salía “sin relación con este caso” aunque el cierre se guardaba), con su prueba. El portal ya no se rompe si un servicio responde con error (“Mi sección” mostraba `(r.data \|\| []).sort is not a function` con la falla E-03): muestra un aviso y se recupera solo. Guion de demostración en PDF con capturas (`documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.pdf`) |
| Doc | 08/12 | `documentacion/` ordenada en secciones 01–06 con índice (decisión 46): todos los PDF del proyecto en un solo lugar, sin duplicados en `contexto/`. Guion de demostración rehecho para estudiar (A4 vertical, letra grande, 31 páginas) en `06_Apoyo_del_equipo/` con su fuente |
| Portal | 08/12 | Centro de control: las fallas simuladas se ven explícitamente (tarjeta “Falla simulada activa” con qué simula, respuesta prevista, recuperación y reacciones en vivo; avisos animados por reintento, circuito, outbox, DLQ y recuperación; componente marcado en el diagrama). Ayuda en el reloj del proceso y en “Últimos intercambios” (registro resumido de logs). Decisión 47 |
| Portal | 09/12 | Textos del Centro de control en lenguaje simple (fallas, avisos, indicadores, ayudas) para un administrador que no es de sistemas; nombres de las fallas más claros (p. ej. “No llegan las notas y asistencia” = E-01). Sin la palabra “simulación” en pantalla: panel “Pruebas de contingencia”, tarjeta “Incidente en curso / resuelto”, etiqueta “CON FALLA” en el diagrama |
| Portal | 09/12 | Se retira el interruptor **Vista técnica** de la cabecera; la Auditoría del administrador muestra acciones en lenguaje simple. Manual (41 págs.) y guion regenerados |
| Portal | 09/12 | Se quita del Centro de control el panel **Reloj del proceso** (+1, +4 y +15 días) y su texto (decisión 51). E-05 queda demostrado por la prueba automática; sigue la API |
| Portal | 09/12 | **Trazabilidad** sin escribir el Correlation ID: lista de operaciones legible y filtrable (código del estudiante, número de caso, etapa) con *Ver recorrido*; el recorrido muestra un resumen arriba y el ID visible (decisión 52) |
| Portal | 09/12 | Toque escolar (decisión 53): más colores por tipo de acción, avatares animados de estudiantes, iconos de colegio, animaciones, sonidos con botón para silenciar y celebración; segunda pasada con banderines, pizarra del día con búho, resaltador en títulos, cintas adhesivas, ilustración del colegio, “¡Todo al día!” y pie con lápices. `public/escuela.js`, sin dependencias |
| Demo | 09/12 | **Guion rápido de la exposición** (`06_Apoyo_del_equipo/Guion_rapido_exposicion_P01.pdf`, 13 págs.): docente → tutor atiende → tutor deriva a psicología → orientación cierra → dirección → administración, probado de punta a punta con `capturar.js` (≈ 77 s de clics). “Llenar con datos de ejemplo” elige para el riesgo alto y medio a estudiantes sin caso abierto, así cada envío abre casos nuevos (decisión 54). Al reiniciar como administrador ya no se pide la lista de estudiantes (dejaba un “Denegado” en la Auditoría) |
| Fix | 09/12 | Abrir un caso marca como leídos sus avisos y baja la campana, se llegue desde la lista, las tiras o la bandeja (decisión 55) |
| Audit | 09/12 | Auditoría con 5 agentes (funcional, visual, código y seguridad, coherencia, rúbrica) y correcciones: solo el administrador reinicia; IP real por `CF-Connecting-IP`; bloqueo de 1 min tras 10 fallos; reintentos cancelados al reiniciar (sin casos fantasma); una atención no se traba por otra instancia en espera; vistas que no se pisan entre sí, un refresco a la vez y vuelta arriba al navegar; errores en lenguaje simple y sin ceros falsos en el Panel; tabla del docente sin saltos de foco; colores coherentes (Derivado morado, Derivar naranja); menos movimiento permanente; ficha impresa formal; `HOST=127.0.0.1` con túnel (decisión 57). Además (decisión 58): una sola carga con doble clic, solo el periodo en curso, campana = bandeja, orientación ve sus casos cerrados, Atrás del navegador dentro del portal, búsqueda sin tildes, filtro “Plazo vencido”, cargos en el historial. 16/16 pruebas |
| v0.5 | 09/12 | **Cuentas y soporte (decisión 59):** ingreso típico con escudo del colegio, ingreso rápido con autocompletado y *Ver como* arriba a la derecha; solicitar cuenta, activar cuenta nueva y recuperar contraseña con código por correo; pantalla *Cuentas* del administrador (crear, aprobar o rechazar, desactivar, reincorporar, reenviar código, correos de cuenta); *Soporte y ayuda* con preguntas frecuentes y tickets, y *Mesa de ayuda* tipo Jira (simulada); el tutor nuevo entra al catálogo de SRV-01 por eventos y la dirección puede **cambiar** el tutor de un estudiante. 4 eventos y 13 operaciones nuevas; 20/20 pruebas. Manual regenerado (46 págs.) y guion rápido con escena opcional de cuentas (15 págs.) |
| Op | 09/12 | Demo también en el VPS de Oscar, siempre por túnel (decisión 50): `prototipo/vps/instalar_demo_vps.sh`, servicios `soa-p01-web` y `soa-p01-tunel`, apagado automático a las 48 h, comando `soa-demo` |

Historia detallada: `contexto/06_bitacora.md`.

---

## 22. Glosario

| Término | Significado |
|---|---|
| SOA | Arquitectura orientada a servicios: la solución se divide en servicios independientes con contratos |
| BPMN | Notación para modelar procesos; P-01 está modelado en BPMN 2.0 en el APF3 |
| Orquestación | Un componente (ORQ) dirige el orden de las llamadas y conoce el estado del proceso |
| Coreografía | Los servicios reaccionan a eventos sin un director central |
| Outbox | Tabla donde el servicio guarda el evento junto con su cambio, para no perderlo si el BUS falla |
| DLQ | Cola de mensajes que agotaron sus reintentos; se reenvían a mano |
| Idempotencia | Repetir una operación no cambia el resultado (no duplica) |
| Circuit breaker | Deja de llamar a un servicio que falla repetidamente durante un tiempo |
| Correlation ID | Identificador que une todos los registros de una misma operación |
| JWT | Token firmado que prueba quién es el usuario y qué rol tiene |
| Caso | Registro de un estudiante en riesgo con responsable, plazo e historial (SRV-04) |
| Instancia | Ejecución del proceso P-01 para un estudiante en un lote (ORQ) |
| Derivar (escalar) | Pasar el caso a orientación (estado ESCALADO) |
| Fecha de corte | Último día que cubren los datos enviados por el docente |
| Lote | Envío de datos de una sección para un periodo |
