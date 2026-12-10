# 06 · Bitácora de cambios

Formato: fecha · qué se hizo · archivos · pendiente que deja.

## 2026-11-28 · Sesión 1 — Arranque del Proyecto Final

- Se analizaron el APF3 y la pauta del Proyecto Final (Semana 18). Conclusión: el docente pide **backend funcional con datos simulados** y varios servicios que interactúan; no una maqueta ni un sistema completo (ver `02_pauta_y_rubrica.md`).
- Se creó la carpeta `contexto/` (00–06 + `agentes/`).
- Se construyó el **prototipo v0.1** en `prototipo/` (Node 22, sin dependencias):
  - Gateway público + SRV‑01..08 + ORQ + BUS + OBS, cada uno con servidor HTTP y base SQLite propios.
  - Flujo P‑01 completo: lote → C‑01 → C‑02 → C‑03 → C‑04 → caso.asignado → aviso → intervención → EN_ATENCION → revisión RN‑09 → cierre/escalamiento; RN‑10 con reloj simulado.
  - Confiabilidad: timeouts, reintentos con backoff y jitter, interruptor de circuito, Idempotency‑Key (C‑04, C‑06), índice único RN‑07, outbox, consumidores idempotentes, DLQ, compensación E‑03.
  - Seguridad: JWT, rol por ruta (gateway) y por objeto (servicios), tokens de servicio con alcances, scrypt + bloqueo, AES‑256‑GCM en SRV‑05, bitácora inmutable (triggers), If‑Match.
  - Observabilidad: logs JSON con Correlation ID en todos los componentes, colector OBS, métricas 4xx/5xx/p95, pantalla de trazabilidad.
  - Portal web por rol y panel de escenarios de error.
  - `render.yaml`, `.env.example`, `README.md` (guía de ejecución).
- **11 pruebas E2E en verde** (`npm test`, ~21 s). Las pruebas detectaron un defecto de diseño: con `evaluacionId = código+periodo+fecha` un lote corregido con la misma fecha no se re‑evaluaba → se agregó una huella de los indicadores (ver `04`, diferencia 2).
- Pendiente: contratos OpenAPI/AsyncAPI, despliegue en Render, evidencias, BPMN AS‑IS, informe y presentación.

### 2026-11-28 · Sesión 1 (cont.) — Auditoría con 3 agentes y correcciones

**Auditor de rúbrica:** si se entregara hoy, ≈ 9/20 (el prototipo rinde bien; faltan informe, contratos, evidencias y presentación). Proyección con los pendientes: 17-19/20. Top acciones: informe Cap. I-IV con BPMN AS-IS/TO-BE e inventario completo; OpenAPI/AsyncAPI; script de evidencias; despliegue en Render; Cap. VI-VII.

**Auditor de coherencia:** 19 diferencias no documentadas → todas registradas en `04_decisiones_prototipo.md` (puntos 11-21 y “No implementado todavía”). Corregidas en código:
- Reintentos solo para timeout/503/429/error de conexión (se quitaron 502/504).
- C-06 con timeout de 5 s en el gateway y sin reintento en SRV-05 → SRV-04.
- El directivo ya no puede cerrar ni poner EN_ATENCION/EN_SEGUIMIENTO (lo controla el ORQ); el 409 se demuestra con If-Match desactualizado.
- El administrador ya no ve instancias del ORQ (datos del estudiante); su pantalla de trazabilidad lista correlationIds desde la bitácora.
- Estado de instancia `EN_SEGUIMIENTO` → `REVISION_PROGRAMADA`.

**Auditor de código/seguridad:** corregidos:
- (ALTA) Una URL inválida (`GET //`) tumbaba todo el proceso → se parsea dentro del manejo de errores + `unhandledRejection` registrado.
- (ALTA) Instancia INICIADA quedaba bloqueada ante un error no transitorio (p. ej., SRV-08 sin token) → pasa a EN_ESPERA_DATOS y se reintenta; fallo de token = transitorio.
- (ALTA) `intervencion.registrada` que llegaba antes de que la instancia conociera el casoId se perdía y el caso atendido terminaba escalado → ahora responde 503 y el BUS reintenta.
- (MEDIA) Bucle de revisiones cada 500 ms ante 409 → siempre se reprograma y, ante 409, se sincroniza con el estado real del caso.
- (MEDIA) RN-10 daba por escalado un caso ante respuestas ≠ 200 → solo con 200.
- (MEDIA) BUS entregaba fuera de orden → entrega FIFO por consumidor.
- (MEDIA) Bloqueo de login: ahora por usuario + IP real (`X-Forwarded-For`) para que nadie bloquee cuentas durante la demo; límite de tasa también por usuario+IP.
- (BAJA) Timeouts en login; consumidor idempotente evita procesar el mismo evento en paralelo (responde 409 y el BUS reintenta).
- Hallazgo “acuerdos de orientación visibles a tutor/directivo”: **se mantiene** porque la Tabla 24 dice “Tutor: solo acuerdos; Directivo: solo acuerdos”.
- En Render el arranque se detiene si falta `DEMO_PASSWORD` (no se publica la contraseña por defecto).

Resultado: 11/11 pruebas en verde (~20 s).

## 2026-11-29 · Sesión 1 (cierre) — Revisión final y preparación para GitHub/Render

- Revisión final: 11/11 pruebas en verde; modo separado verificado; sin secretos ni datos personales en el código (los nombres del equipo solo están en `contexto/`, por eso el repo será **privado**).
- Compatibilidad con Windows: `npm run start:separado` ahora usa el argumento `--separado` (antes `MODO=separado`, que no funciona en cmd/PowerShell). Versión 0.1.1.
- Estructura de repositorio: `render.yaml` movido a la **raíz** con `rootDir: prototipo` (Render solo lee blueprints en la raíz); nuevos `README.md`, `.gitignore` y `.gitattributes` (LF) en la raíz; `prototipo/contratos/README.md` para que Git conserve la carpeta.
- Nombre del repositorio: `soa-grupo6-seguimiento-riesgo-escolar`. Servicio Render: `soa-grupo6-p01`.
- Pendiente inmediato: subir a GitHub, desplegar en Render, probar el guion en la URL pública y registrar la URL aquí.
- 2026-11-29 02:00 · Repositorio creado (privado): https://github.com/Oscar20024/soa-grupo6-seguimiento-riesgo-escolar — commit inicial hecho en local; el primer `push` falló porque el remoto tenía el marcador `<TU_USUARIO>` (se corrige con `git remote set-url`).

## 2026-11-29 · Sesión 2 — Rediseño visual del portal (skill de diseño web)

- Identidad institucional: azul FAP `#14325C`, filete dorado `#B38B3A`, cielo `#E3ECF6`; tipografía Barlow / Barlow Semi Condensed (Google Fonts; sin internet usa la fuente del sistema). Emblema abstracto de alas (no es la insignia oficial).
- Inicio de sesión en dos columnas: a la izquierda, las 5 etapas del proceso P-01; a la derecha, los perfiles de prueba.
- Los casos se muestran como **tiras de seguimiento**: una banda de color por riesgo, el código del caso y la cuenta regresiva del plazo RN-08 según la fecha del proceso (reloj simulado).
- Menú con el nombre del rol, cabecera con la fecha del proceso, tablas y textos en minúscula inicial, foco visible por teclado, versión móvil revisada con capturas (escritorio y 390 px).
- Archivos: `prototipo/public/index.html`, `styles.css`, `app.js`. 11/11 pruebas en verde.
- Repositorio: https://github.com/Oscar20024/soa-grupo6-seguimiento-riesgo-escolar (el push inicial lo hace el equipo).
- 2026-11-29 · Inicio de sesión: si la instalación usa la contraseña de demostración por defecto (local, sin `DEMO_PASSWORD`), el portal la muestra como ayuda (`GET /api/v1/auth/ayuda`). En Render nunca se muestra, porque allí `DEMO_PASSWORD` es obligatoria. Motivo: el equipo no sabía con qué contraseña ingresar.
- 2026-11-29 · **Carga del periodo rediseñada para docentes no técnicos** (`public/app.js` y `styles.css`):
  - Tres pasos: (1) sección, periodo, “datos hasta el día” y días de clase; (2) datos de cada estudiante; (3) revisar y enviar.
  - En “Escribir en la tabla” ya aparecen los estudiantes vigentes de la sección (consulta a SRV-01), y el docente solo escribe faltas sin justificar, tardanzas y cursos con nota C.
  - Validación inmediata en el navegador: la fila se marca y el botón Enviar se desactiva hasta corregirla. SRV-02 vuelve a validar en el servidor, porque es la regla que manda.
  - “Subir archivo de Excel (CSV)”: zona para arrastrar el archivo, descarga de una plantilla ya llenada con los estudiantes (`;`, UTF-8 con BOM para Excel en español), vista previa y aviso si suben un .xlsx.
  - Los mensajes técnicos de SRV-02 se traducen a lenguaje simple. El resultado explica qué pasará (“si alguien necesita atención, su tutor recibirá un aviso”) y muestra el código de seguimiento.
  - Los datos de ejemplo pasaron a “Herramientas para la demostración”, en una sección plegada. “Archivo con errores (E-02)” sirve para demostrar el rechazo del servidor.
  - El contrato con SRV-02 no cambió: el navegador arma el mismo CSV.
- 2026-11-29 · Los 4 botones de demostración se reemplazaron por **un solo botón, “Llenar con datos de ejemplo”**, en el paso 2. Genera datos inventados y distintos en cada clic, con al menos un riesgo alto, uno medio y uno bajo; el resto queda sin riesgo. Para demostrar E-02 se agregó `prototipo/datos/lote_con_errores_E-02.csv`, que se sube con “Subir archivo de Excel (CSV)”. El guion del README está actualizado.

## 2026-11-29 · Sesión 3 — Auditoría del portal con 3 agentes y portal v0.2

- Auditoría con 3 agentes (usabilidad por rol, funcionalidad faltante y demo ante el profesor) usando el portal con Playwright. Resultados y cambios en `07_auditoria_portal_2026-11-29.md`.
- **Fallas críticas corregidas:** fuga de temporizadores que tumbaba la demo con 429 a los ~27 s, y la atención duplicada por el formulario prellenado.
- Portal reescrito (`public/app.js`): vocabulario del usuario, nombres ficticios, inicio del tutor, ficha con el motivo del riesgo, avisos con contador, panel directivo, resultado de la carga, seguimiento por estudiante, selector “Ver como”, “Vista técnica”, **Arquitectura en vivo**.
- Backend: `semilla.js` (datos iniciales por el flujo real), `detalleRiesgo` en C-04 y en el caso, `seccion` y `cargadoPor` en eventos, `GET /reportes/lotes`, `PATCH /notificaciones/{id}/leida`, `POST /orq/reintentar`.
- README: nuevo guion de demostración. 11/11 pruebas en verde.
- 2026-11-29 · **Verificación independiente (4.º agente)**:
  - Confirmado OK: no hay fuga de solicitudes (0,4 a 1,5 solicitudes/s estables, sin 429 en 60 s por vista), no se duplican atenciones, el resultado de la carga y el aviso de reenvío funcionan, Arquitectura en vivo muestra el tráfico y la falla E-01, “Reintentar ahora” recupera el proceso y pasan las 11/11 pruebas.
  - Corregido después de la verificación:
    - Desborde en móvil (`minmax(0,1fr)`; las 17 vistas miden 390 px).
    - El resultado de la carga ya no se presenta como definitivo si la evaluación sigue en curso.
    - Avisos y auditoría en lenguaje llano: niveles en minúscula, fechas legibles, sin RN-xx/IN-/LT-, acciones traducidas.
    - Tutores por sección en lugar de TUT-0xx.
    - “Vence hoy” ya no cuenta como vencido.
    - El indicador de atendidos en plazo incluye en el denominador los vencidos sin atención.
    - Arquitectura en vivo ignora el sondeo de las pantallas.
  - Pruebas ajustadas al nuevo texto de los avisos.

## 2026-11-29 · Sesión 4 — Simplificación del portal (v0.3)

Pedido del equipo: “muchas opciones son de relleno; simplificado, visual y funcional; que se vea funcionando con datos”.

- **Pantallas por rol**: de 19 se pasó a 12.
  - Docente: 1 (datos del periodo y sus envíos anteriores; se quitaron “Mis cargas” y la bandeja, que siempre estaba vacía).
  - Tutor: 2 (“Mi sección” une Inicio, Mis casos y Mi sección, con una grilla de colores por estudiante; y Avisos).
  - Orientación: 2.
  - Directivo: 3 (el Panel incluye el embudo del proceso P-01 “del dato a la atención” y los últimos avisos; se quitaron “Seguimiento por estudiante” y la auditoría del directivo).
  - Administración: 3 (el **Centro de control** une Arquitectura en vivo, Escenarios de error y Monitoreo; el diagrama muestra el último minuto con desvanecido; hay indicadores técnicos arriba y fallas y reloj al costado).
- **Datos desde el inicio**: 3.° C pasa a 10 estudiantes. La semilla deriva un caso de 3.° C a orientación y registra una atención especializada (orientación ya no arranca vacía).
- Se quitó el campo “Próxima revisión” del formulario, porque el ORQ no lo usa (revisa cada 15 días según RN-09).
- README: guion con la tabla de pantallas por rol. 11/11 pruebas en verde.
- Pendiente ofrecido: reasignar el responsable de un caso (dirección, `PATCH /casos/{id}/responsable`, Tabla 22 del APF3) y asignar tutor a un estudiante sin tutor.
- 2026-11-29 · Se quitó del portal todo texto de “ficticio”, “de prueba” o “inventado”: la banda superior, “(dato ficticio)” en los datos iniciales, “Docente de prueba” (ahora “Docente de 3.° B y 3.° C”), el dominio de correo `colegio-ficticio.test` (ahora `seguimiento.local`) y los mensajes del botón de ejemplo. La declaración de que los datos son ficticios y de qué componentes están simulados **se mantiene en el README / guía de ejecución y debe ir en el informe** (lo exige la pauta: “no presentar una simulación como integración real”; “usar datos ficticios”).
- 2026-11-29 · Carga del docente: “Datos hasta el día” pasa a llamarse **“Fecha de corte”** y “Días de clase del periodo” pasa a **“Días de clase hasta esa fecha”**, con una nota que explica ambos y el cálculo del % de faltas (RN-03 usa porcentajes; RN-02 exige una fecha de corte de 7 días o menos). Motivo: el equipo no entendía estos campos.
- 2026-11-29 · **Calendario escolar en SRV-02**, por las preguntas del equipo sobre los días de clase, la fecha de corte y la detección temprana:
  - Nuevo `services/srv02-academico/calendario.js` con los periodos 2026-B3 y 2026-B4. Sus fechas son referenciales y deben validarse con el colegio. Incluye inicio, fin y días no laborables (feriados y suspensiones).
  - Nueva operación `GET /academico/periodos?hoy=` que devuelve el periodo actual, la fecha de corte automática (hoy, sin pasar el fin del periodo) y los días de clase hasta esa fecha (lunes a viernes, sin no laborables).
  - Portal del docente: el periodo actual viene seleccionado; “Datos hasta” es automático y de solo lectura; “Días de clase dictados” se calcula solo y es editable si hubo suspensión de clases; la ayuda muestra cuántas faltas son riesgo medio o alto con esos días.
  - El botón de ejemplo genera faltas proporcionales a los días.
  - La semilla usa el periodo actual (B4) y faltas proporcionales.
  - **Detección temprana:** el porcentaje se calcula sobre los días dictados *hasta la fecha de corte*, no sobre el bimestre completo. Con envíos semanales acumulados (el “corte semanal” del BPMN APF3), una racha de faltas sube el porcentaje de inmediato y no hay que esperar al mes siguiente.
  - Recomendación pendiente de validar con tutoría: exigir un mínimo de días dictados (por ejemplo, 10) antes de aplicar RN-03, para evitar falsos positivos al inicio del periodo (1 falta en 3 días = 33 %).
- 2026-11-29 · **Botón “↺ Reiniciar datos”** (abajo a la derecha, visible para cualquier usuario con sesión, con confirmación):
  - Ruta `POST /api/v1/demo/reiniciar` en el gateway. Detiene los 11 componentes internos, cierra sus bases (`cerrarTodas()` en `shared/db.js`; en Windows un archivo abierto no se puede borrar), reinicia los circuitos, los vuelve a levantar con las bases recreadas y vuelve a sembrar por el flujo real.
  - Las sesiones no se pierden porque el gateway sigue activo.
  - Probado en modo único (~2 s) y separado.
  - Deja todo como al arrancar: fallas desactivadas, reloj en hoy, 5 casos.
- 2026-11-29 · Corrección: el periodo, “Datos hasta” y los días aparecían vacíos cuando el servidor no se había reiniciado tras actualizar el código (la ruta `/academico/periodos` no existía en el proceso viejo). Ahora el portal usa valores editables por defecto y muestra el aviso “reinicie el servidor”.
- 2026-11-29 · **Compartir por túnel**: se documentó en `prototipo/README.md` (sección 2.1) cómo exponer la ejecución local con Cloudflare Quick Tunnel (`winget install --id Cloudflare.cloudflared`; `cloudflared tunnel --url http://localhost:3000`; enlace `*.trycloudflare.com` que cambia en cada ejecución). Antes de compartir, definir `DEMO_PASSWORD` para que el login no muestre la contraseña por defecto. No hubo cambios de código: el gateway ya escucha en `0.0.0.0` y toma la IP de `X-Forwarded-For`.
- 2026-11-29 · Túnel probado en la PC del equipo (cloudflared 2026.11.2): funcionó tras recargar el PATH en la terminal de VS Code; se agregó esa solución al README (2.1). El enlace `*.trycloudflare.com` es temporal y no se registra aquí.
- 2026-11-29 · **Túnel repetible**: nuevo `prototipo/compartir_tunel.ps1` y script `npm run tunel`. Recarga el PATH, instala cloudflared si falta, abre el portal en otra ventana con `DEMO_PASSWORD`, espera `/health` y muestra el enlace (lo copia al portapapeles). Comandos, pautas y problemas vistos en el nuevo `contexto/08_ejecucion_por_tunel.md`.
- 2026-11-29 · **Manual en PDF** (`contexto/manual/Manual_SOA_P01_Grupo6.pdf`, 36 páginas), para docentes y para el equipo:
  - Parte A: uso del portal por rol, con 28 capturas reales anotadas (recuadros y flechas rojas numeradas, con su leyenda), reglas de riesgo, plazos, avisos y preguntas frecuentes.
  - Parte B: guía técnica (arquitectura con puertos, quién es el ORQ y sus estados, por qué orquestación + coreografía y por qué componentes ligeros, recorrido de una carga, contratos y eventos, patrones de confiabilidad, seguridad, E-01..E-08, operación, túnel, Render y límites).
  - La fuente y los scripts para regenerarlo están en `contexto/manual/fuente/`.

## 2026-12-02 · Sesión 5 — Verificación antes del último commit

- **Carpeta del equipo (PC de Oscar):** árbol de trabajo limpio y al día con `origin/main` (commit `066f0b0`). Los 96 archivos de código y contexto coinciden con la versión de trabajo.
- **Ejecución en una PC nueva:** se copió solo lo que está en el repositorio y se ejecutó con Node 22. `npm start` levanta los 11 componentes y la semilla carga 5 casos; `/health` responde OK; la ayuda de contraseña queda oculta con `DEMO_PASSWORD`. `npm test`: 11/11 en verde (~20 s).
- **Contexto actualizado:**
  - `05_estado_y_plan.md` reescrito: dónde nos quedamos, estado por entregable de la pauta, plan del 02/12 al 10/12, backlog P1/P2/P3 (incluye la evolución al diseño objetivo) y tabla de preguntas probables con dónde mostrar cada respuesta.
  - `04_decisiones_prototipo.md`: puntos 30–33 (reinicio de datos, túnel, ayuda de contraseña, manual).
  - `00_LEEME.md`: resumen al día y carpeta `fuentes/` en el índice.
  - `README.md` de la raíz: cómo ejecutar en otra computadora, comandos, estado y cómo continuar con un asistente.
  - `prototipo/README.md`: tabla de usuarios según el portal v0.3, 20 estudiantes en la semilla, `npm run tunel` y enlace al manual.
- **Limpieza:** la carpeta `Claude outputs/` (8 capturas antiguas del portal v0.2, generadas por la app de Claude) estaba en el repositorio. Se agregó a `.gitignore` y se sale del repositorio con `git rm -r --cached "Claude outputs"`; las capturas vigentes están en `contexto/manual/fuente/img/`.
- **Pendiente:** ver `05_estado_y_plan.md` (Render, contratos, evidencias, BPMN AS-IS, informe y presentación).

## 2026-12-02 · Sesión 6 — Auditoría del portal y v0.4

- **Auditoría** (contexto completo + código + recorrido con Playwright en escritorio y móvil + medición de latencias). Detalle en `09_auditoria_web_2026-12-02.md`.
- **Defectos corregidos:** SRV-07 perdía la primera atención si los eventos llegaban desordenados (el Panel mostraba cifras distintas a Casos); la sesión caducaba a los 15 min sin renovarse; el botón “Reiniciar datos” tapaba contenido; el embudo contaba derivados como atendidos; doble punto y fechas UTC en la ficha.
- **Huecos cerrados:** asignar tutor (pantalla Estudiantes de la dirección), cierre del caso derivado por orientación, ruta del caso, descarga para Excel e impresión de la ficha, Guion de demostración en el portal, estado “cargando”.
- **Eficiencia:** el Centro de control pide solo el último minuto de logs (`ultimosMs`); p95 local < 5 ms en las rutas principales.
- **Pruebas:** 3 nuevas (cierre por orientación, asignación de tutor y evaluación posterior, renovación de sesión + coherencia SRV-07/SRV-04). **14/14** en la PC del equipo.
- **Documentación:** `10_guion_exposicion_web.md` (cómo exponer la web), decisiones 34–40, README raíz y del prototipo, `00`, `05`. Versión del paquete 0.2.0.
- **Pendiente:** regenerar el manual PDF con el portal v0.4; commit y push (no se hizo en esta sesión).
- 2026-12-02 · **Se quitó el botón Guion** y su panel lateral del portal (pedido del equipo). El guion de la exposición queda en `10_guion_exposicion_web.md`. Sin cambios en la API.
- 2026-12-02 · **Varios roles por persona** (decisión 42): los tutores también son docentes y cambian de rol con “Trabajar como” sin volver a ingresar; `docente01` sigue siendo solo docente. `POST /auth/rol` en SRV-08 y gateway. Prueba nueva → **15/15**.

## 2026-12-04 · Sesión 7 — Carpeta completa y autoexplicativa

Pedido del equipo: “que otra IA u otra persona que vea por primera vez la carpeta entienda dónde nos quedamos, con toda la documentación”.

- **Carpeta del proyecto:** ahora está en `C:\Users\lenovo\Videos\SOA_Grupo6_contexto_y_prototipo_v0.1` (antes en Descargas). Al empezar estaba limpia y al día con `origin/main` (`9da1fdd`, portal v0.4); 15/15 pruebas en verde.
- **Nuevo `documentacion/DOCUMENTACION_COMPLETA.md` y `.pdf`:** todo el proyecto en un documento. Incluye:
  - mapa de la carpeta, alcance y restricciones, pauta y rúbrica;
  - requerimientos funcionales (RF-01..19) y no funcionales, reglas RN-01..10 con su ubicación en el código, roles y permisos;
  - inventario de componentes (puerto, datos, llama a, publica, consume), matriz BPMN ↔ servicio, recorrido de punta a punta, estados;
  - contratos y eventos, confiabilidad y E-01..E-08, seguridad, portal, datos de demostración, pruebas, operación;
  - implementado/simulado/futuro, limitaciones, decisiones, estado, historial y glosario.
  - El PDF se genera con `python3 documentacion/fuente/generar_pdf.py`.
- **Contratos** `prototipo/contratos/openapi.yaml` (OpenAPI 3.1, 43 rutas) y `asyncapi.yaml` (AsyncAPI 3.0, 11 eventos), extraídos del código y verificados (referencias internas válidas). Decisión 43: C-07 y C-08 propuestos.
- **Manual regenerado con el portal v0.4** (39 páginas, 30 capturas): ruta del caso, “Trabajar como”, cierre por orientación, pantalla Estudiantes con asignar tutor, descargas, reinicio en la cabecera, plazos vencidos (+6 días) y E-01 en rojo. Copia en `documentacion/`. Los scripts de captura y generación son ahora portables (`CHROME_PATH`, Playwright local o global).
- **`CLAUDE.md` y `AGENTS.md`** en la raíz: orden de lectura y reglas del equipo para cualquier asistente de IA.
- **Originales del curso** en `contexto/fuentes/originales/`: APF3 (.docx), indicaciones del Proyecto Final (.pdf) y 5 capturas de la plataforma con las indicaciones de la tarea.
- Actualizados `README.md` (raíz), `00_LEEME.md`, `04` (decisiones 43–44), `05` (estado al 04/12, contratos hechos, plan) y `contexto/manual/README.md`.
- **Pendiente:** commit y push; Render; evidencias; BPMN AS-IS; informe y presentación.

## 2026-12-07 · Sesión 8 — Encendido por túnel (forma oficial) y problemas del 502

- **Carpeta del proyecto:** el repositorio se clonó en `C:\Users\oscos\OneDrive\Imágenes\Documentos\soa-grupo6-seguimiento-riesgo-escolar` (commit `877074a`, ya incluye la documentación del 04/12). `npm test`: **15/15** en verde con Node 22.
- **Decisión 45:** el prototipo se expone **solo por túnel** desde la PC de Oscar; **no se publica en Render**, porque es una web de demostración para la sustentación y la pauta no exige publicarla (pide demostrar el flujo y tener evidencia alternativa). `render.yaml` queda solo como referencia.
- **Problemas vistos al encender por túnel:**
  - `npm run tunel` instaló cloudflared 2026.12.0 y abrió la web en una ventana aparte (la semilla cargó bien), pero se quedó en “Iniciando el portal en una ventana nueva…” sin mostrar el enlace.
  - Con `cloudflared tunnel --url http://127.0.0.1:3000` el túnel abrió, pero el enlace dio **“Bad gateway” (502)**: `dial tcp 127.0.0.1:3000 … el equipo de destino denegó expresamente dicha conexión`. Causa: la web ya no estaba encendida en el puerto 3000. Solución: encender la web en otra terminal sin cerrar el túnel y recargar el mismo enlace.
  - El `WARN … Intervención sin instancia activa asociada` (CS-1207) que aparece al arrancar viene de la semilla y no es un error.
- **Cambios:**
  - `prototipo/compartir_tunel.ps1`: espera y abre el túnel contra `127.0.0.1` en lugar de `localhost` (en Windows `localhost` puede ir por IPv6 y el portal escucha en IPv4) y, si el enlace empieza a dar 502, avisa que la web se apagó y cómo encenderla. **Sin probar todavía en Windows.**
  - `08_ejecucion_por_tunel.md` reescrito como procedimiento oficial: idea de las dos ventanas, forma recomendada con dos terminales, forma rápida con el script, lista de control antes de la sustentación y tabla de problemas (502, script detenido, `EADDRINUSE`, WARN de la semilla).
  - Actualizados `04` (decisión 45 y punto 31), `05` (estado, entregable “Acceso para la demo”, plan y pregunta “¿por qué no está publicado?”), `02` (criterio 5 y evidencia alternativa), `10` (preparación por túnel, plan B del 502, 15/15), `00`, `README.md`, `prototipo/README.md` (sección 2.1 y Render como referencia) y `documentacion/DOCUMENTACION_COMPLETA.md` (+ PDF regenerado).
- **Pendiente:** probar el script nuevo y el guion completo por el enlace del túnel; commit y push de estos cambios; evidencias, BPMN AS-IS, informe y presentación. El manual PDF (Parte B) todavía menciona Render como opción: corregirlo si se vuelve a generar.

## 2026-12-08 · Sesión 9 — Guion de demostración con capturas y dos correcciones del portal

- **Guion de demostración (PDF):** `contexto/Guion_demostracion_P01.pdf` (29 páginas, A4 horizontal). 11 escenas en el orden de la exposición, con capturas reales del portal (marcas naranjas numeradas), “Lo que haces” y “Lo que dices” en lenguaje natural (los conceptos SOA van dentro de la explicación: servicios autónomos con su base de datos, entrada única, orquestación + eventos, reintentos con la misma marca, circuito, trazabilidad). Incluye preparación, cierre, plan B, preguntas probables y anexo de vista técnica. Recomendaciones para que la demo coincida: en la escena 3 escribir 4 faltas y 2 cursos con C a Thiago (RN-06); en la falla E-01 esperar ~20 s antes de “Reintentar ahora”.
- **Corrección 1 (SRV-04):** al cerrar un caso derivado, orientación veía un mensaje rojo “El usuario no tiene relación con este caso” aunque el cierre se guardaba: el portal recargaba el caso y SRV-04 solo dejaba a orientación leer casos `ESCALADO`. Ahora orientación puede **leer** (no modificar) el caso que cerró desde `ESCALADO`. Prueba agregada en “Orientación cierra…” (lee el caso y sus intervenciones; un segundo PATCH da 403). La prueba falla sin la corrección y pasa con ella.
- **Corrección 2 (portal, `public/app.js`):** “Mi sección” del tutor (3.° B y 3.° C) mostraba `No se pudo mostrar la pantalla: (r.data || []).sort is not a function` cuando el servicio de casos respondía con error (reproducido con la falla E-03 “Servicio de casos caído”; también puede pasar con sesión vencida o límite de solicitudes). Ahora: función `comoLista()` en todas las vistas; si los casos no cargan, se muestra un aviso y la pantalla se recupera sola; si ya había lista, se conserva; una respuesta tardía no se dibuja si el usuario ya cambió de pantalla; los refrescos automáticos no dejan errores sin manejar.
- **Verificación:** `npm test` **15/15**; recorrido completo de la demo con Playwright (28 capturas) sin errores; falla E-03 activada y desactivada para ambos tutores.
- **Pendiente:** commit y push; evidencias (`04_Evidencias/`), BPMN AS-IS, informe y presentación.

## 2026-12-08 · Sesión 10 — Guion de estudio con letra grande y `documentacion/` ordenada

- **Pedido de Oscar:** el guion de demostración es para estudiarlo y exponerlo, con letra más grande; todos los PDF (informe y documentos extra) deben guardarse ordenados en la carpeta de documentación, y cada cambio debe quedar en la bitácora y en la documentación.
- **Guion de demostración, versión de estudio:** rehecho en A4 vertical, captura a todo el ancho y texto debajo (pasos 12,5 pt, “Lo que dices” 13 pt; antes 10 pt en horizontal). 31 páginas, cada paso en su página. Capturas pasadas a JPG (4,6 MB) y PDF de 5 MB. Ubicación: `documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.pdf`; fuente en `documentacion/06_Apoyo_del_equipo/fuente_guion_demostracion/` (scripts portables: `CHROME_PATH`, `DEMO_PASSWORD`, `URL_PORTAL`).
- **`documentacion/` ordenada (decisión 46)**, con índice `documentacion/README.md` y un README por sección. Numeración de la organización sugerida por el docente: `01_Informe_Final/` (pendiente), `02_Presentacion/` (pendiente), `03_Prototipo_y_Codigo/` (apunta a `prototipo/`), `04_Evidencias/` (pendiente, con lo que debe contener), `05_Guia_de_Ejecucion/` (`Manual_SOA_P01_Grupo6.pdf`) y `06_Apoyo_del_equipo/` (no se entrega: guion de demostración, guion de exposición anterior y guía no técnica). `DOCUMENTACION_COMPLETA.md/.pdf` y `fuente/` se quedan en la raíz de `documentacion/`.
- **Rutas actualizadas:** el generador del manual deja el PDF en `documentacion/05_Guia_de_Ejecucion/`; referencias corregidas en `README.md`, `prototipo/README.md`, `contexto/00`, `04` (punto 33 y decisión 46), `05`, `10`, `contexto/manual/README.md` y el mapa de `DOCUMENTACION_COMPLETA.md` (+ PDF regenerado). Las evidencias van en `documentacion/04_Evidencias/`.
- **Regla nueva en `CLAUDE.md` / `AGENTS.md`:** todo PDF va a su sección de `documentacion/`, se agrega al índice y se registra en la bitácora y en la documentación completa.
- **Duplicados por borrar** (no se pueden borrar desde la IA; lo hace el equipo con `git rm`): `documentacion/Manual_SOA_P01_Grupo6.pdf`, `documentacion/Guia_entender_el_sistema_P01.pdf`, `documentacion/Guion_exposicion_web_P01.pdf`, `contexto/Guia_entender_el_sistema_P01.pdf`, `contexto/Guion_exposicion_web_P01.pdf`, `contexto/Guion_demostracion_P01.pdf` y `contexto/manual/Manual_SOA_P01_Grupo6.pdf`.

## 2026-12-08 · Sesión 11 — Fallas simuladas visibles en el Centro de control

- **Pedido de Oscar:** al simular una falla casi no se veía nada en la página; quería que se notara (tarjeta o notificación con animación). También preguntó qué es el reloj del proceso y si “Últimos intercambios” son logs. Se decidió **mantener** “Simular fallas”: la pauta exige demostrar un fallo (evidencia “Fallo o indisponibilidad”, criterio 6, 2 puntos).
- **Portal (`public/app.js`, `public/styles.css`), solo la vista de Administración → Centro de control:**
  - **Tarjeta “Falla simulada activa”** arriba de todo, con borde rojo que late y etiqueta EN VIVO: qué simula, respuesta prevista del sistema, cómo recuperarlo, qué acción hacer ahora, contadores (reintentos fallidos, circuitos abiertos, mensajes en cola, DLQ) y **“Lo que está pasando ahora”** con las últimas reacciones reales del sistema (desde que se activó la falla). Al desactivarla pasa a verde (“Falla desactivada”, RECUPERACIÓN) e indica el siguiente paso.
  - **Avisos animados** (esquina inferior izquierda, para no tapar los botones) por cada reintento, circuito abierto, reintentos agotados, evento guardado en outbox, entrega fallida, DLQ, correo no enviado, reintento manual y procesos reanudados. Se arman a partir de los registros de OBS (`avisoDeLog`), sin cambios en los servicios.
  - En el diagrama, el componente con falla tiene un **halo rojo pulsante** y la etiqueta “FALLA SIMULADA”; la opción marcada queda resaltada.
  - Textos de ayuda: “Últimos intercambios” se explica como registro resumido (logs) con el detalle en Trazabilidad; el reloj explica los plazos (3/5 días hábiles, derivación al día siguiente, revisión cada 15 días) y que los botones adelantan la fecha.
  - Corregido de paso: las entradas en rojo de “Últimos intercambios” tomaban el diseño de las casillas de falla y se veían desarmadas.
  - Respeta `prefers-reduced-motion` y no se imprime.
- **Verificación:** E-01 (reintentos 2-4-8 s, circuito abierto, espera, “8 procesos reanudados”) y E-07 (outbox, 10/11 componentes, recuperación) probados con Playwright; `npm test` **15/15**.
- **Guion de demostración:** escena 7 reescrita para la tarjeta y los avisos, capturas nuevas (todas las del recorrido) y PDF regenerado (31 páginas) en `documentacion/06_Apoyo_del_equipo/`.
- **Pendiente:** el manual (`documentacion/05_Guia_de_Ejecucion/`) todavía muestra el Centro de control anterior; regenerarlo si da tiempo. Commit y push.

## 2026-12-09 · Sesión 12 — Centro de control en lenguaje simple

- **Pedido de Oscar:** al simular una falla había demasiada información técnica para un administrador del colegio que no es de sistemas (incluso para el profesor de informática).
- **Portal (`public/app.js`):**
  - Fallas con nombres claros (el código E-xx sigue al costado): *No llegan las notas y asistencia* (E-01), *Respuesta lenta al abrir un caso* (E-06), *Registro de casos no disponible* (E-03), *Mensajería interna caída* (E-07), *Avisos no disponibles* y *Correo no disponible* (E-04).
  - Tarjeta “Simulación activa”: **Qué está pasando / Qué hace el sistema / Cómo se soluciona**, “Para verlo” y “Lo que va ocurriendo”, sin códigos, sin nombres de servicios y sin términos como circuito, outbox, DLQ, HTTP o idempotencia. Solo un contador sencillo (intentos sin respuesta, avisos esperando o sin entregar). Al terminar: “Simulación terminada” (LISTO).
  - Avisos animados en lenguaje simple: “Intento N: no se pudo acceder a las notas y asistencia”, “Pausa para no saturar”, “Queda en espera”, “Aviso guardado para después”, “Se retomaron N evaluaciones pendientes”.
  - Indicadores con nombres simples (Partes del sistema funcionando, Operaciones atendidas, Operaciones con error, Avisos esperando envío, Avisos no entregados, Pausas de protección); el nombre técnico aparece al pasar el mouse. Botón “Reenviar DLQ” → “Reenviar avisos no entregados”. Descripción de la pantalla y ayudas del reloj y de los intercambios más simples.
- **Verificación:** `npm test` **15/15**; E-01 y E-07 revisados con capturas.
- **Documentos:** guion de demostración (escena 7 y escena 2) con los nombres nuevos y capturas nuevas (las del Centro de control recortadas hasta el diagrama); nombres de fallas actualizados en `DOCUMENTACION_COMPLETA.md` (+ PDF), `prototipo/README.md` y `10_guion_exposicion_web.md`.
- **Pendiente:** regenerar el manual (todavía muestra el Centro de control anterior); commit y push.

## 2026-12-09 · Sesión 13 — Sin la palabra “simulación” en pantalla

- **Pedido de Oscar:** quitar “simulación” de la pantalla para que se vea real; en la sustentación ya todos saben que la falla se provoca a propósito.
- **Portal (`public/app.js`, `public/index.html`):** panel “Simular fallas” → **“Pruebas de contingencia”**; tarjeta y avisos “Simulación activa / activada / terminada” → **“Incidente en curso” / “Incidente resuelto”**; etiqueta del diagrama “FALLA SIMULADA” → **“CON FALLA”**; en Auditoría “Falla simulada (demostración)” → **“Prueba de contingencia”**; ventana de Reiniciar: “se quitan las fallas activas”; ayuda de la fecha: “Fecha del proceso”. Los servicios no cambian (`CAIDO_SIMULADO` en `/health` se mantiene).
- **Regla del proyecto:** lo provocado sigue declarado en la sección 17 de `DOCUMENTACION_COMPLETA.md` (fila nueva “Fallas del Centro de control”) y en la decisión 48.
- **Verificación:** `npm test` **15/15**; capturas revisadas (incidente en curso y resuelto).
- **Documentos:** guion de demostración con los nombres nuevos y todas las capturas tomadas de nuevo (31 páginas); `DOCUMENTACION_COMPLETA.md` (+ PDF), `04` (decisión 48) y `05`.
- **Pendiente:** regenerar el manual; commit y push.

## 2026-12-09 · Sesión 14 — Sin Vista técnica y guion desde cero

- **Pedido de Oscar:** quitar la opción “Vista técnica” de la página y rehacer el guion para alguien que ve el proyecto por primera vez, con una explicación más profunda y sin tecnicismos. Reemplazar el PDF anterior y subir los cambios a GitHub.
- **Portal (`public/app.js`, `public/index.html`):** se quita el interruptor de la cabecera; `S.tecnico` queda siempre en falso. Los Correlation ID siguen siendo enlaces en Trazabilidad para el administrador. La Auditoría del administrador ahora muestra “Sistema” y acciones en lenguaje simple. Decisión 49. `npm test` **15/15**.
- **Guion (`documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.pdf`, mismo nombre, reemplazado):** ahora se llama “Entender y presentar el prototipo P-01” y tiene 45 páginas en tres partes:
  1. *Entender el sistema desde cero* (10 capítulos): el problema, quién lo usa, la historia de un caso (Thiago), las reglas de riesgo con ejemplos, plazos y cierre (incluye por qué el tutor no cierra), qué es SOA con la analogía de las oficinas, orquestador vs. mensajería (“coordinador” y “periódico mural”), fallas con analogías, seguridad y rastro, real vs. de prueba.
  2. *La demostración* (11 escenas): cada lámina con captura, **Lo que estás viendo**, lo que haces y lo que dices, en lenguaje simple. Se quitó el anexo de la Vista técnica.
  3. *Para estar preparado*: 12 preguntas con respuesta corta, glosario de 23 términos y plan B.
  Fuente: `fuente_guion_demostracion/contenido.py` (PARTE1, ESCENAS, PREGUNTAS, GLOSARIO) y `generar.py`. Capturas tomadas de nuevo.
- **Manual (`documentacion/05_Guia_de_Ejecucion/Manual_SOA_P01_Grupo6.pdf`, 41 págs.):** regenerado con el portal actual (pendiente desde la sesión 11): sin Vista técnica, “Pruebas de contingencia”, tarjeta de incidente, indicadores con nombres simples, fallas con los nombres nuevos y sección de operación sin Render (solo túnel).
- **Documentos:** `DOCUMENTACION_COMPLETA.md` (+ PDF), `prototipo/README.md`, `10_guion_exposicion_web.md`, `04` (decisión 49) y `05`.
- **Pendiente:** commit y push (lo hace el equipo).

## 2026-12-09 · Sesión 15 — Demo en el VPS por túnel

- **Contexto:** se trabaja desde otra laptop (`C:\Users\lenovo\Videos\soa-grupo6-seguimiento-riesgo-escolar`). Repositorio al día con GitHub (`c18c2cd`, sin cambios pendientes); `npm test` **15/15**.
- **Pedido de Oscar:** cargar el proyecto en su VPS y que corra por túnel al menos 24 h, solo para demostración, para que en la exposición se vea lo que ya corre en local.
- **Nuevo `prototipo/vps/instalar_demo_vps.sh`** (decisión 50): instala Node 22 y cloudflared propios en `/opt/soa-p01` (no toca el Node de OpenClaw), usuario `soa-demo` sin privilegios, puertos libres (3000/4101–4111 o el siguiente bloque libre), `/etc/soa-p01/demo.env` con contraseña de prueba y secretos generados en el VPS, `RATE_LIMIT_POR_MIN=1200`, servicios `soa-p01-web` (portal solo con conexiones locales: `IPAddressDeny=any`, `IPAddressAllow=localhost`) y `soa-p01-tunel`, apagado automático a las 48 h y comando `soa-demo` (estado, enlace, reiniciar, nuevo-enlace, logs, encender, apagar, desinstalar). Sin cambios en el código del prototipo.
- **Flujo elegido por Oscar:** cambios en local → `npm test` → commit y push → el VPS toma el código de GitHub. El VPS clona el repositorio con una **clave de despliegue de solo lectura** y se actualiza con `soa-demo actualizar` (git pull, copia de `prototipo/`, reinicio solo de la web; el enlace no cambia). El instalador guarda el clon de origen en `/etc/soa-p01/repo` y la versión (commit) en `/etc/soa-p01/version`, que muestra `soa-demo estado`. Se descarta el paquete `.tar.gz` copiado a mano (queda en `Claude outputs/`, ignorado por git).
- **Ajustes por el estado del VPS** (documento del VPS que pasó Oscar: 1 vCPU, 3,8 GB, Ubuntu 24.04, Docker con OpenClaw en el puerto 3000, memory-api, apuestas con timers `apuestas-*`, riachuelo, Traefik, UFW desactivado): se descarta el puerto 3000 (primer bloque 3300/4301–4311); topes `CPUQuota=70%`, `MemoryMax=450M` (web, ~125 MB medidos) y `CPUQuota=30%`, `MemoryMax=200M` (túnel); no instala si hay menos de 500 MB libres; control de UID; comprobación final de que el portal no responde por la IP pública (si responde, lo apaga); clon en `/srv/soa-grupo6-demo` (fuera de `/docker`); clave de despliegue nueva `soa_grupo6_deploy` indicada solo en el clon, sin tocar `~/.ssh/config` ni la clave de apuestas; acceso con el alias `vpsroot`; sin `apt`.
- **Verificación local:** sintaxis del script y del comando `soa-demo`; `soa-demo actualizar` probado con un repositorio de prueba (trae un commit nuevo, reemplaza la copia y registra la versión); el paquete arranca con `PORT=3300` e `INTERNAL_PORT_BASE=4300`, la contraseña propia entra (200), `demo2026` queda rechazada (401) y la ayuda del ingreso no muestra contraseña. **Falta** la primera instalación en el VPS.
- **Documentos:** `04` (decisión 50), `05`, `08` (sección del VPS y lista de control), `prototipo/README.md` (sección 2.2) y `DOCUMENTACION_COMPLETA.md` (mapa, sección 16, limitaciones, estado e historial; + PDF regenerado).
- **Pendiente:** instalar en el VPS y probar el enlace desde el celular; commit y push (lo hace el equipo); evidencias, BPMN AS-IS, informe y presentación.

## 2026-12-09 · Sesión 16 — Revisión del diseño: fuera el Reloj del proceso

- **Pedido de Oscar:** antes de subir al VPS, revisar el diseño y las funciones corriendo en local por túnel. Primer cambio: quitar de Administración → Centro de control todo el panel “Reloj del proceso” (+1, +4, +15 días y su texto). Se le advirtió que es lo único que mostraba E-05 en pantalla; eligió quitarlo del todo.
- **Portal (`public/app.js`):** sin el panel, sin sus botones ni la línea “Fecha del proceso” del panel. La fecha del proceso sigue en la cabecera. La API `POST /orq/reloj/avanzar` no cambia (la usa la prueba E-05). Decisión 51.
- **Verificación:** `node --check` y `npm test` **15/15**.
- **Documentos:** `04` (decisión 51), `05`, `02` (criterio 6), `10`, `prototipo/README.md` y `DOCUMENTACION_COMPLETA.md` (escenarios, portal, simulado e historial; + PDF regenerado).
- **Pendiente:** al terminar la revisión del diseño, regenerar el guion (`06_Apoyo_del_equipo/Guion_demostracion_P01.pdf`, sin la escena 8) y el manual (`05_Guia_de_Ejecucion/`) con capturas nuevas, para hacerlo una sola vez con todos los cambios. Commit y push (lo hace el equipo).
- **Trazabilidad (decisión 52):** Oscar observó que tener que escribir el Correlation ID no es lógico. `vistaTraza` ahora abre con una lista legible de operaciones (estudiante + caso, o carga de notas y asistencia), con las etapas en orden como etiquetas de color y un botón *Ver recorrido*; un filtro la reduce mientras se escribe (`0461`, `CS-1206`, `derivado`, `carga`); Enter abre la única coincidencia o un ID pegado. El recorrido (`recorridoTraza`) agrega un resumen arriba, el ID visible y *← Volver a la lista*; la reconstrucción (logs + bitácora) no cambia. Los enlaces de Correlation ID de otras pantallas siguen abriendo el recorrido. Sin nombres de estudiantes (el administrador no lee SRV-01). Verificado con Playwright (lista, filtro, recorrido y Centro de control sin el reloj; sin errores en consola) y `npm test` **15/15**.
- **Queda igual por ahora:** el campo “Seguir una operación (Correlation ID, opcional)” de *Últimos intercambios* en el Centro de control (se le consultó a Oscar).
- **Toque escolar (decisión 53):** Oscar pidió más gama de colores (sobre todo en botones), animaciones con sonido en avisos, alertas e interacciones, perfiles animados de estudiantes “tipo Kahoot” y más temas de colegio. Nuevo `public/escuela.js` (sin dependencias): avatares SVG por código de estudiante (siempre alegres, sin datos personales) en Mi sección, tiras de casos, ficha del caso, Panel, Estudiantes y tabla del docente; sonidos Web Audio con botón 🔊/🔇; colores por acción en botones; iconos de colegio en menú e ingreso; efecto onda; papelitos al enviar datos del periodo y al cerrar un caso; campana y latido cuando llega un aviso nuevo. `styles.css`: paleta ampliada, franja de colores, fondo cuadriculado, indicadores con color, toast con icono y barra de tiempo, animaciones (con `prefers-reduced-motion`). `app.js`: objeto `E` (llamadas seguras a escuela.js), sonido en `toast` y `aviso`, bienvenida al ingresar, aviso nuevo en `actualizarCabecera`, celebración en el envío de datos y el cierre, avatares en 6 pantallas. Se corrigió que el coloreado automático tapara las pestañas (“Subir archivo”, “Derivar”): se excluyen `.selector` y `role=tab`. Verificado con Playwright en tutor, caso, directivo (Panel y Estudiantes), docente y administrador, sin errores en consola; `npm test` **15/15**.
- **Toque escolar, segunda pasada (decisión 53):** Oscar pidió más detalles de colegio y mejor experiencia. Se agregó: banderines de aula bajo la cabecera (con espacio extra en el menú y la vista para no tapar títulos), pizarra del día en el menú con saludo, fecha, frase escolar y búho animado, resaltador en los títulos de pantalla, iconos en títulos de sección y en los avisos, cintas adhesivas en tarjetas de a dos, ilustración propia del colegio en el ingreso, “¡Todo al día!” en Mi sección cuando no hay pendientes (`app.js`), números de indicadores que suben al aparecer, lápiz que escribe al cargar, barras de desplazamiento con color y pie de página con lápices de colores (`index.html`). Verificado con Playwright (ingreso, tutor, caso, directivo, docente, administrador; sin errores) y `npm test` **15/15**.
- **Demo de la exposición lista (decisión 54):** Oscar dejó el campo “Seguir una operación” del Centro de control como está y pidió dejar preparado el recorrido en vivo: docente envía datos → tutor atiende un caso y deriva otro a psicología → orientación → dirección → administración. Se recorrió entero en un navegador (Playwright) y se corrigieron dos cosas: “Llenar con datos de ejemplo” ahora pone el riesgo alto y el medio en estudiantes sin caso abierto (antes podía no abrir nada nuevo) y “Reiniciar” como administrador ya no deja un “Denegado” en la Auditoría. Recorrido completo sin errores (solo los 503 esperados durante la falla provocada), ≈ 77 s de clics. Nuevo **`documentacion/06_Apoyo_del_equipo/Guion_rapido_exposicion_P01.pdf`** (13 págs., letra grande: antes de empezar, 6 escenas con lo que haces / lo que dices / capturas, cierre y plan B) con su fuente `fuente_guion_rapido/` (`capturar.js` = ensayo automático, `generar.py`). Índices actualizados (`documentacion/README.md`, `06_Apoyo_del_equipo/README.md`) y `DOCUMENTACION_COMPLETA.md` (+ PDF). `npm test` **15/15**.
- **Pendiente:** regenerar el guion largo (`Guion_demostracion_P01.pdf`, sin la escena 8 del reloj y con el diseño nuevo) y el manual; commit y push; evidencias, BPMN AS-IS, informe y presentación.
- **Avisos vistos al abrir el caso (decisión 55):** Oscar preguntó la diferencia entre Avisos y Casos derivados (buzón de lo que pasó, con historial, vs. lista de trabajo de lo pendiente) y notó que abrir el caso desde la lista no bajaba la campana. Ahora `vistaCaso` marca como leídos los avisos de ese caso. Verificado con Playwright: orientación 1 → 0 al abrir el caso desde Casos derivados (en la bandeja queda como leído); tutor 3 → 2. `npm test` **15/15**.

## 2026-12-09 · Sesión 17 — Auditoría con agentes y correcciones

- **Pedido de Oscar:** usar agentes para una auditoría completa de punta a punta, para que el sistema esté validado ante cualquier escenario y se vea profesional.
- **Agentes:** se lanzaron 5 en paralelo, cada uno con su copia y su servidor: los 3 del proyecto (`contexto/agentes/`: rúbrica, coherencia, código y seguridad) y 2 nuevos (funcional de punta a punta y experiencia visual). Un límite de uso cortó a 3 de ellos a las 18:00; se retomaron a las 20:50.
- **Coherencia:** el código respeta el diseño; se corrigió documentación desactualizada (reloj, Vista técnica, Render, C-08, versión, criterio 6) y se declararon 6 diferencias menores de contratos (decisión 56).
- **Rúbrica:** con lo entregable hoy ≈ 12,5/20; con informe, presentación, evidencias y BPMN AS-IS ≈ 18–19,5. Recomendó en la demo decir que la falla es provocada, mostrar una solicitud y su respuesta, y agregar E-02.
- **Código y seguridad (23 hallazgos, 6 reproducidos) y visual (35):** corregidos los de prioridad alta y media (decisión 57). Pendientes de baja prioridad: revisiones quincenales que se posponen cada 30 s sin datos nuevos (B-1), carreras raras del ORQ (B-2, B-3), despacho del BUS por consumidor (B-4), semiabierto del circuito (B-5), sección asignada al docente (B-6), secreto en endpoints internos (B-8), verificación SHA de cloudflared y permisos del código en el VPS (B-9), límite por IP para solicitudes sin sesión (M-2), orden de “Lo que va ocurriendo” (M7), letra del diagrama (M4), cabecera móvil completa (M17), nombres de usuario en el historial (B5).
- **Verificación:** `npm test` **16/16** (prueba nueva: solo el administrador reinicia y la ayuda no revela la contraseña por el túnel); recorrido completo de la exposición con Playwright sin errores (78 s; solo los 503 esperados); comprobado: Reiniciar oculto para no administradores, Tab en la tabla del docente, mensajes simples con E-03 en Mi sección y Panel, Panel que se recupera solo, menú del celular.
- **Auditoría funcional (32 hallazgos, decisión 58):** corregidos los de prioridad alta y media (doble envío, periodo cerrado, texto del resultado, campana vs. bandeja, orientación con sus cerrados, Atrás del navegador, búsqueda sin tildes, vencidos, fechas futuras, cargos en el historial, entre otros). `npm test` **16/16** (prueba de orientación ampliada). Verificado con Playwright: solo el periodo en curso, doble clic = una carga, Atrás vuelve dentro del portal con la sesión, campana = bandeja, “huaman” encuentra a Huamán; recorrido completo de la demo sin errores (76 s).
- **Guion rápido regenerado** con capturas nuevas y las recomendaciones del auditor de rúbrica: contraseña distinta a la documentada, paso opcional de validación con `lote_con_errores_E-02.csv`, señalar una solicitud y su respuesta en Trazabilidad (`contrato=C-04`, resultado, duración) y decir que la falla se provoca a propósito.
- **Manual regenerado** (`documentacion/05_Guia_de_Ejecucion/Manual_SOA_P01_Grupo6.pdf`, 41 págs., se entrega): 29 capturas nuevas con el diseño actual; textos sin el reloj del proceso, sin la Vista técnica y sin “pegue un Correlation ID”; Trazabilidad por lista con “Ver recorrido”; botón de sonido; Reiniciar solo para el administrador; E-05 con `npm test`; 16 pruebas; contratos C-01..C-08. En `capturas.js` el plazo vencido se provoca por la API (no hay botón).
- **Pendiente:** commit y push de todo lo del 09/12; guion largo (`Guion_demostracion_P01.pdf`, no se entrega) todavía con la escena 8 del reloj; informe, presentación, evidencias y BPMN AS-IS (plan del auditor de rúbrica).

## 2026-12-09 · Sesión 18 — Cuentas nuevas, recuperación de contraseña, soporte e ingreso típico

- **Pedido de Oscar:** no había forma de crear cuentas para docentes o tutores nuevos ni de reincorporar a quien vuelve; cambiar el ingreso a uno típico con el escudo del colegio, con autocompletado para entrar rápido y dejando el cambio de perfil arriba a la derecha; agregar *Soporte y ayuda* que simule Jira, recuperación de contraseña y creación de cuentas; investigar otros detalles faltantes.
- **Decisiones (59):** todo en SRV-08 (dueño de la identidad), sin servicio nuevo. Sin autorregistro: la persona **solicita** y el administrador aprueba. Las cuentas nacen por activar y la contraseña la elige la persona con un código de un solo uso que llega por el correo de prueba (SRV-06, evento `cuenta.codigo_emitido`). El tutor nuevo llega al catálogo de SRV-01 por `cuenta.creada` (coreografía). Jira **simulado** con `adaptadorJira.js`.
- **Detalles faltantes que se agregaron:** reincorporar cuentas, reenviar código, motivo obligatorio al desactivar o rechazar, no desactivarse a sí mismo, dirección puede **cambiar** el tutor de un estudiante (antes solo asignar si no tenía) y ve un aviso si hay estudiantes con tutor desactivado, tutor desactivado no asignable, mostrar u ocultar contraseña, recordar usuario, indicador de fuerza de la contraseña, botón ❓ Ayuda tras ingresar, límite por IP de las rutas públicas, “Sus tickets en este equipo”, contraseña de 8 a 72 caracteres con letras y números. Corregido de paso en la documentación: el ingreso usa `CF-Connecting-IP` y bloquea 1 min tras 10 fallos (decía `X-Forwarded-For` y 5 min); el reinicio ya era solo del administrador.
- **Archivos:** `services/srv08-identidad/index.js` y `adaptadorJira.js` (nuevo), `srv01-estudiantes`, `srv06-notificaciones`, `bus` (4 suscripciones), `gateway` (rutas públicas y de ADMIN), `public/app.js`, `index.html`, `styles.css`, `escuela.js`, `test/e2e.test.js` (4 pruebas nuevas), `contratos/openapi.yaml` (59 operaciones), `asyncapi.yaml` (15 eventos) y su `README.md`.
- **Verificación:** `npm test` **20/20** en el contenedor y en la laptop; recorrido con Playwright: solicitar cuenta, ticket, recuperar contraseña, aprobar solicitud, crear tutor, activar y entrar con el tutor nuevo, desactivar (403 en el ingreso), mesa de ayuda, cambiar tutor como dirección, ingreso en celular (390 px); sin errores en consola (solo el 403 esperado).
- **Límites declarados:** los casos abiertos de un tutor desactivado conservan su responsable; el código viaja en un evento solo para que se vea en el correo de prueba.
- **Manual regenerado** (46 págs.: ingreso, contraseña olvidada, solicitar cuenta, soporte, Cambiar tutor, Cuentas, Mesa de ayuda) y **guion rápido** con escena 7 opcional (crear tutor de reemplazo → activar → entrar; 15 págs.), ambos probados de punta a punta con Playwright.
- **Pendiente:** commit y push (lo hace el equipo); en el VPS, `soa-demo actualizar` después del push.

- **Ajuste (09/12, 21:55):** Oscar vio "No se pudo cargar la lista de cuentas" y lo mismo en Mesa de ayuda: el portal era nuevo pero el servidor seguía encendido con la versión anterior (el gateway respondía 404 "Ruta no publicada"). Con el servidor reiniciado, ambas rutas responden 200. El portal ahora lo explica en lenguaje simple ("cierre y vuelva a encender con npm start"). Nuevo `documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.md`: guion en 12 puntos que sigue el orden de las diapositivas, más cuentas y soporte.
