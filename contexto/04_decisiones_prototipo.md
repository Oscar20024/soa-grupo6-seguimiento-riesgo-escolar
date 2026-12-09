# 04 · Decisiones del prototipo (ADR) y diferencias con el APF3

Cada decisión tiene: contexto → decisión → justificación → consecuencia. Las **diferencias con el APF3** (sección final) deben aparecer en el informe (Cap. II “Evolución” y Cap. VIII).

## ADR-01 · Node.js 22 sin dependencias externas
- **Contexto:** el prototipo debe ejecutarse en Render gratis y en la PC de cualquier integrante y del docente; se evaluará “tecnologías, versiones, dependencias y pasos”.
- **Decisión:** Node.js ≥ 22.13 usando solo módulos incluidos (`node:http`, `node:crypto`, `node:sqlite`, `node:test`, `fetch`).
- **Justificación:** cero instalación, cero vulnerabilidades de terceros, el código de reintentos/circuito/outbox queda **visible y explicable** (en una sustentación vale más que “lo hace la librería”).
- **Consecuencia:** se escribió un mini‑framework HTTP propio (`shared/app.js`). `node:sqlite` es experimental en Node 22 (se oculta el aviso con `--disable-warning=ExperimentalWarning`).

## ADR-02 · Un Web Service de Render con 11 componentes HTTP independientes
- **Contexto:** en el plan gratuito de Render los Web Services no reciben tráfico de red privada, tienen 512 MB y se duermen tras 15 min; el sistema de archivos es efímero; Postgres gratis vence a los 30 días.
- **Decisión:** `MODO=unico`: un proceso Node que levanta 11 servidores HTTP (gateway público + SRV‑01..08, ORQ, BUS, OBS en `127.0.0.1:4101‑4111`), **cada uno con su propia base SQLite**, comunicándose solo por HTTP. `MODO=separado`: cada componente en su propio proceso (demuestra que son desplegables por separado).
- **Justificación:** se conserva lo esencial de SOA (contratos, bajo acoplamiento, base por servicio, fallas aisladas) dentro de las restricciones de costo. Solo el gateway queda expuesto: los servicios internos no son accesibles desde internet.
- **Consecuencia:** los datos se reinician con cada despliegue (se recrean con la semilla); hay que “despertar” el servicio antes de exponer.

## ADR-03 · Componentes simulados (declarados como tales)
| Diseño objetivo | Prototipo | Qué se conserva |
|---|---|---|
| Flowable (motor BPMN) | **ORQ ligero** en `services/orq` | Estado persistente por instancia, historial de pasos, temporizadores RN‑08/09/10, compensación, reintentos, reanudación |
| RabbitMQ | **BUS ligero** en `services/bus` | Exchange lógico, cola durable por consumidor, entrega al menos una vez, reintentos 1‑5‑15‑30‑60 “min”, DLQ, reintento manual |
| Keycloak (OIDC/PKCE, RS256, MFA) | **SRV‑08** emite JWT HS256 | Login, roles, token de servicio con alcances, bloqueo tras 5 intentos, hash scrypt |
| PostgreSQL por esquema | SQLite por servicio | Base propia por servicio, transacciones, índices únicos, triggers |
| Loki/Prometheus/Grafana/Jaeger | **OBS** (colector en memoria) + pantallas de Monitoreo y Trazabilidad | Logs JSON, búsqueda por Correlation ID, 4xx/5xx, p95 |
| SMTP institucional | **Adaptador mock** | Interfaz de envío con fallas inyectables |
| Cubicol | CSV + adaptador | Formato aislado en `adaptadorCsv.js` |
| Tiempo real de semanas | **Reloj simulado** del ORQ | Permite demostrar plazos en minutos |

## ADR-04 · Inyección de fallas para la demo
- Endpoints internos `/_demo/fallas` por servicio, controlados desde el portal (solo ADMIN, auditado): `srv02.consultaIndicadoresCaida` (E‑01), `srv04.respuestaPerdida` (E‑06, se desactiva sola), `srv04.caido` (E‑03), `bus.caido` (E‑07), `srv06.caido` (E‑04 DLQ), `srv06.correoCaido` (E‑04 correo), `srv01.caido`.
- Justificación: demostrar errores de forma repetible y sin depender de apagar procesos.

## ADR-05 · Tiempos
- Por defecto se usan **los valores del APF3** (timeouts 3‑5 s, backoff 2‑4‑8 s, circuito 5 fallos/60 s) para que la demo coincida con el informe. Los reintentos del BUS usan “minutos” de 400 ms y la reanudación de instancias en espera, 30 s (APF3: 1 h) — escala de demo declarada. `ESCALA_TIEMPO=0.05` acelera todo en las pruebas.

## ADR-06 · Correlation ID
- Lo genera el gateway (`c-xxxx-xxxx-xxxx`). El ORQ crea el de cada instancia como `<correlationId del lote>.<código del estudiante>`, así se puede ver **un estudiante** o **todo el lote** (búsqueda por prefijo). Cuando el tutor actúa sobre un caso, el portal reenvía el Correlation ID del caso para que la intervención quede en la misma operación de negocio.

## Diferencias con el APF3 (llevar al informe)
1. **C-01**: el ORQ usa `GET /estudiantes/{codigo}` (por instancia) en lugar de `GET /estudiantes?seccion`; la variante por sección la usa SRV‑02 para validar lotes. Ambas están en el inventario del APF3 (Tabla 14).
2. **C-03 evaluacionId** = código + periodo + fecha de corte **+ huella de los indicadores**: un reintento con los mismos datos devuelve la misma evaluación, pero un lote corregido con la misma fecha sí se re‑evalúa (sin esto, una corrección quedaba ignorada — hallazgo de las pruebas).
3. **Nuevo evento `asignacion.pendiente`** (ORQ → SRV‑06/07/08) para el aviso a dirección de la compensación E‑03 (el APF3 lo describía sin nombrar el evento).
4. **ORQ también consume `caso.escalado` y `caso.cerrado`** para terminar la instancia cuando una persona deriva o cierra el caso; **SRV‑07 consume `recordatorio.plazo`** para el indicador “atendidos en plazo”.
5. **EN_ATENCION → EN_SEGUIMIENTO** se aplica cuando se **ejecuta** la primera revisión (no cuando se programa).
6. **Cierre por RN‑09**: en v0.1 lo ejecuta el ORQ automáticamente; el APF3 dice “tutor, validado por ORQ”. Pendiente decidir si se agrega el botón “Cerrar caso” del tutor (ver plan).
7. **PENDIENTE_ASIGNACION** vive en la instancia del ORQ (SRV‑04 está caído en E‑03, no puede registrar nada); al recuperarse se crea el caso ASIGNADO directamente.
8. **Clave de idempotencia**: se conserva sin vencimiento (APF3: 7 días) porque los datos se reinician en cada despliegue.
9. **Escalamiento manual del tutor** (“Derivar / escalar”) usa `PATCH /casos/{id}/estado` (rol TUTOR solo puede pasar a ESCALADO sus casos).
10. **Token de usuario**: solo en memoria del navegador (no `localStorage`), coherente con “sin datos sensibles en el navegador”.
11. **RN-09 “sin riesgo”** cuenta SIN_RIESGO **y BAJO** (el riesgo bajo no genera caso según la compuerta “¿Nivel de riesgo?”, así que se trata como resuelto). Justificar en el informe o cambiar a solo SIN_RIESGO.
12. **Estado de la instancia ORQ `REVISION_PROGRAMADA`** (antes `EN_SEGUIMIENTO`) para no confundirlo con el estado del caso en SRV-04.
13. **Equipo directivo** solo puede pasar un caso a ESCALADO (o asignar un PENDIENTE). EN_ATENCION, EN_SEGUIMIENTO y CERRADO los aplica el ORQ (Tabla 9); así el ORQ nunca queda desincronizado. El 409 se demuestra con **If-Match desactualizado** y con el escalamiento RN-10 de un caso ya atendido.
14. **El administrador ya no ve instancias del ORQ** (nivel de riesgo y tutor son datos del estudiante, Tabla 24); para trazabilidad usa correlationIds de la bitácora y logs técnicos con **códigos**, nunca nombres.
15. **Reintentos solo ante timeout, 503, 429 o error de conexión** (se quitaron 502/504 para ajustarse a la Tabla 20).
16. **C-06**: el gateway aplica 5 s a `POST /casos/{id}/intervenciones`; SRV-05 consulta a SRV-04 (`GET /casos/{id}`, sin reintento) para la autorización por objeto. Esta llamada SRV-05 → SRV-04 **no estaba en el inventario del APF3**: agregarla (p. ej., como C-07 interno).
17. **ORQ → SRV-04 `PATCH /casos/{id}/estado`** no tenía número de contrato en el APF3: usa la política “interna” (3 s, 2 reintentos). Proponer numerarlo (C-08) en el informe.
18. **Políticas del BUS y SRV-06 en escala de demo**: timeout de entrega 3 s (APF3: 30 s); correo con 3 reintentos 1-5-15 “min” (APF3: hasta 60 min). Al llegar a la DLQ solo se registra log ERROR (APF3: también alerta técnica) → el panel de Monitoreo muestra la DLQ.
19. **Avisos al administrador** de E-01/E-04 se registran como log WARN/ERROR visibles en Monitoreo; no se envía aviso dedicado.
20. **Seguridad del canal BUS**: `/publicar` y `/eventos` no exigen credencial; se protegen porque solo escuchan en 127.0.0.1 (APF3: usuario RabbitMQ por servicio + TLS). Declararlo como simplificación.
21. **Logs sin `traceId`** (no hay OpenTelemetry); el correlationId cumple el rol de unir registros.

### No implementado todavía (declarar como evolución o completar)
- `intervencion.anulada` (el ORQ ya la consume; falta endpoint en SRV-05), `PATCH /casos/{id}/responsable` (reasignación), `GET /reportes/casos`, transición ESCALADO → EN_ATENCION por el directivo.
- Alcance por objeto de DOCENTE (“sus cursos”) y ORIENTACION en lecturas de SRV-01/SRV-02; ORIENTACION no puede escalar ni ver reportes agregados (Tabla 24 dice que sí).
- **E-08 (reinicio del ORQ) no es demostrable aún**: las bases se recrean al arrancar; con `RESET_ON_START=0` falla porque las tablas no usan `IF NOT EXISTS`, las semillas no son idempotentes, el temporizador no retoma instancias `INICIADA` y la secuencia de IDs y el reloj simulado viven en memoria.
- Si en una revisión RN-01 deja de cumplirse (estudiante retirado), la instancia termina pero el caso sigue abierto en SRV-04: falta escalar o avisar.

### Cambios de la v0.2 del portal (29/11) que hay que reflejar en contratos e informe
22. **C-04 lleva un campo opcional `detalleRiesgo`** (indicadores, reglas activadas y motivos), que SRV-04 guarda y devuelve en `GET /casos/{id}`. Es compatible hacia atrás.
23. **Eventos enriquecidos:** `lote.procesado` incluye `cargadoPor`; `caso.asignado` incluye `seccion`.
24. **Operaciones nuevas:** `GET /reportes/lotes` (SRV-07; DOCENTE ve sus cargas, DIRECTIVO todas), `PATCH /notificaciones/{id}/leida` (SRV-06; solo el destinatario), `POST /orq/reintentar` (ORQ; solo ADMIN y solo demostración).
25. **Datos iniciales por el flujo real** (`semilla.js`), no con inserciones directas: cada caso de la semilla tiene trazabilidad completa.
26. **Nombres ficticios** en SRV-01 (combinaciones inventadas). ADMIN no ve nombres (Tabla 24).
27. **Modo demostración:** selector “Ver como” (la contraseña de prueba queda solo en memoria del navegador) y “Vista técnica”. Declararlos como ayudas de sustentación, no como funciones del producto.
28. **Calendario escolar en SRV-02** (`calendario.js`, `GET /academico/periodos`). SRV-02 es dueño de la información académica, así que también calcula la fecha de corte automática y los días de clase hasta esa fecha, sin contar fines de semana ni días no laborables. El docente solo corrige los días si hubo suspensión de clases. Las fechas de los bimestres son referenciales; en producción vendrían de Cubicol.
29. **Detección temprana sin esperar al fin del periodo:** el porcentaje de faltas (RN-03) se calcula sobre los días dictados hasta la fecha de corte, y los datos se envían acumulados cada semana (corte semanal del BPMN). Propuesta para validar: un mínimo de días antes de aplicar RN-03.

### Cambios del 29/11 al 02/12 (demostración, operación y documentación)
30. **Reinicio de datos desde el portal** (`POST /api/v1/demo/reiniciar`, botón “↺ Reiniciar datos”). Detiene los 11 componentes, cierra y recrea sus bases, reinicia los circuitos y vuelve a sembrar por el flujo real; las sesiones se mantienen porque el gateway no se reinicia. Es una ayuda de demostración: declararla así y no como función del producto. Cualquier usuario con sesión puede usarla, lo que es aceptable solo en demo.
31. **Compartir por túnel** (`npm run tunel`, `prototipo/compartir_tunel.ps1`, Cloudflare Quick Tunnel). Desde el 07/12 es la **única forma de exponer** el prototipo (decisión 45). Obliga a definir `DEMO_PASSWORD` para no mostrar la contraseña por defecto. Procedimiento en `08_ejecucion_por_tunel.md`.
32. **Ayuda de contraseña en el ingreso** (`GET /api/v1/auth/ayuda`). Solo muestra `demo2026` cuando la instalación usa la contraseña por defecto (local sin `DEMO_PASSWORD`). En Render y en el túnel no se muestra.
33. **Manual en PDF** (fuente en `contexto/manual/`, PDF en `documentacion/05_Guia_de_Ejecucion/` desde el 08/12). Se genera con capturas reales tomadas por un script (Playwright) que recorre el portal. Sirve como guía de usuario, guía técnica y evidencia visual del prototipo.

### Cambios del 02/12 (auditoría del portal, v0.4) — llevar a contratos e informe
34. **SRV-07 tolera eventos desordenados entre publicadores**: `intervencion.registrada`, `recordatorio.plazo`, `caso.escalado` y `caso.cerrado` crean una fila mínima si el caso aún no está en la proyección; `caso.asignado` la completa sin pisar el estado. El FIFO del BUS ordena por consumidor, no entre publicadores distintos.
35. **Renovación de sesión** `POST /auth/renovar` (SRV-08, cualquier rol con token vigente, auditado como `RENOVAR_SESION`). El portal renueva cuando faltan 4 min. Simula el *refresh token* de OIDC.
36. **Orientación cierra casos derivados**: transición nueva ESCALADO → CERRADO (Tabla 9 la tenía como final), solo rol ORIENTACION, motivo obligatorio (≥ 10 caracteres), `If-Match` opcional. `caso.cerrado` lleva ahora `motivo` y `cerradoPor`; SRV-06 avisa al tutor y a dirección cuando cierra orientación. El portal exige al menos una atención de orientación antes de cerrar.
37. **Asignar tutor** `PATCH /estudiantes/{codigo}/tutor` y catálogo `GET /tutores` en SRV-01 (solo DIRECTIVO; el tutor debe ser de la sección; matrícula vigente). Evento nuevo `estudiante.tutor_asignado` (SRV-01 → SRV-08) por outbox. El estudiante se evalúa en el siguiente lote (no se re-evalúa al instante).
38. **OBS** acepta `ultimosMs` en `GET /obs/logs` para que el Centro de control pida solo el último minuto.
39. **Portal v0.4**: ruta del caso, pantalla Estudiantes (dirección), descarga CSV de casos y estudiantes, impresión de la ficha, reinicio movido a la cabecera, estado “cargando”.
40. `datos/lote_con_errores_E-02.csv` también se publica en `public/ejemplos/` para descargarlo desde el navegador (`/ejemplos/lote_con_errores_E-02.csv`).
42. **Una persona, varios roles.** No todo docente es tutor: `docente01` solo es DOCENTE; `tutor014` y `tutor020` son TUTOR y DOCENTE. SRV-08 guarda `roles` por usuario; el token lleva `roles` y un **rol activo** (`rol`), que es el único que autoriza en el gateway y en los servicios. `POST /auth/rol` cambia el rol activo sin pedir la contraseña, valida contra los roles guardados (no contra el token) y queda en la bitácora (`CAMBIO_ROL`, OK o DENEGADO_ROL). En el portal: “Trabajar como” en el menú lateral. Diseño objetivo: roles de Keycloak asignados a la persona.
41. **Se quitó el botón Guion del portal** (02/12, a pedido del equipo): el guion de la exposición queda solo en `10_guion_exposicion_web.md`.

### Cambios del 04/12 (documentación)
43. **Contratos extraídos del código** (`prototipo/contratos/openapi.yaml`, OpenAPI 3.1, 43 rutas; `asyncapi.yaml`, AsyncAPI 3.0, 11 eventos). Extensiones propias: `x-servicio`, `x-contrato`, `x-roles`, `x-scope`, `x-politica`, `x-interno`. Se proponen **C-07** (SRV-05 → SRV-04, `GET /casos/{id}` para la autorización por objeto) y **C-08** (ORQ → SRV-04, `PATCH /casos/{id}/estado`), que no tenían número en el APF3. `intervencion.anulada` queda documentado como reservado (el BUS lo enruta pero nadie lo publica).
44. **Documentación en dos niveles:** `documentacion/` reúne lo que se lee o se entrega (documento completo, manual, guía, guion) y `contexto/` es la memoria de trabajo para el equipo y la IA. `CLAUDE.md` y `AGENTS.md` en la raíz fijan el orden de lectura y las reglas del equipo para cualquier asistente.

### Cambios del 07/12 (operación)
45. **Se expone solo por túnel; no se publica en Render.** El prototipo es una web de demostración para la sustentación, no una aplicación para lanzar. Se enciende en la PC de Oscar con dos terminales (`npm start` y `cloudflared tunnel --url http://127.0.0.1:3000`) o con `npm run tunel`; procedimiento oficial en `08_ejecucion_por_tunel.md`. `render.yaml` queda en el repositorio solo como referencia (ADR-02 sigue explicando por qué los 11 componentes caben en un solo proceso). Consecuencias: el enlace cambia en cada sesión y depende de que la PC esté encendida; el plan B es la misma demo en `localhost`. El script del túnel usa ahora `127.0.0.1` en lugar de `localhost` y avisa cuando el enlace da 502 porque la web se apagó.

### Cambios del 08/12 (documentación)
46. **Todos los PDF viven en `documentacion/`, ordenados por sección** (`documentacion/README.md`). Las secciones 01–05 siguen la organización sugerida por el docente para la entrega (`01_Informe_Final`, `02_Presentacion`, `03_Prototipo_y_Codigo`, `04_Evidencias`, `05_Guia_de_Ejecucion`); `06_Apoyo_del_equipo` guarda el material de estudio que no se entrega. Se eliminan las copias duplicadas que había en `contexto/` y sueltas en `documentacion/`. Regla: todo PDF nuevo va a su sección, se agrega al índice y se registra en la bitácora y en `DOCUMENTACION_COMPLETA.md`. Las fuentes que generan PDF se quedan junto a su origen (`documentacion/fuente/`, `contexto/manual/fuente/`, `documentacion/06_Apoyo_del_equipo/fuente_guion_demostracion/`).
47. **Las fallas provocadas se muestran de forma explícita en el Centro de control** (tarjeta de falla activa, avisos animados y componente marcado en el diagrama), construidas solo con los registros de OBS. Se mantiene “Simular fallas” porque la pauta exige demostrar un fallo; la tarjeta explica la respuesta prevista y la recuperación para que el escenario se entienda sin conocer los logs.
48. **En pantalla no se usa la palabra “simulación”** (09/12). El panel se llama “Pruebas de contingencia”, la tarjeta “Incidente en curso / Incidente resuelto” y el diagrama marca “CON FALLA”; en Auditoría la acción figura como “Prueba de contingencia”. En la sustentación ya se sabe que la falla se provoca a propósito, y la sección 17 de `DOCUMENTACION_COMPLETA.md` lo sigue declarando (regla de no presentar una simulación como integración real). El estado técnico `CAIDO_SIMULADO` de `/health` no cambia.
49. **Se retira la Vista técnica** (09/12, reemplaza en parte la decisión 27). Nadie ve identificadores técnicos en pantalla (contratos, reglas, versiones, If-Match); el administrador conserva los Correlation ID en Trazabilidad porque es su herramienta, y su Auditoría pasa a lenguaje simple. Los identificadores siguen en el informe, los contratos, las pruebas y Trazabilidad. El 409 por If-Match desactualizado se demuestra con las pruebas automáticas, ya no desde la pantalla.

### Cambios del 09/12 (operación)
50. **También se puede encender en el VPS de Oscar, siempre por túnel** (amplía la decisión 45). Para que la demo no dependa de que una laptop siga encendida, el prototipo corre en el VPS (Hostinger) como dos servicios del sistema: `soa-p01-web` (los 11 componentes) y `soa-p01-tunel` (Cloudflare Quick Tunnel). Lo instala `prototipo/vps/instalar_demo_vps.sh`: Node 22 y cloudflared propios en `/opt/soa-p01` (no toca el Node ni los programas del VPS), usuario sin privilegios, puertos libres elegidos solos, portal que solo acepta conexiones locales (se entra solo por el túnel), contraseña de prueba y secretos generados en el VPS, límite de solicitudes 1200/min (por el túnel muchos usuarios comparten la misma cuenta de prueba) y **apagado automático a las 48 h**. Sigue sin publicarse como producto: no hay dominio fijo ni Render. El enlace cambia si se reinicia el túnel o el VPS; si se reinicia solo la web, el enlace sigue. Plan B: la misma demo en la laptop (túnel o `localhost`). **Flujo:** se cambia en local, se prueba (`npm test`), se sube a GitHub y el VPS se actualiza con `soa-demo actualizar` desde un clon con clave de despliegue de solo lectura; nunca se edita código en el VPS. **Convivencia:** el VPS ya corre OpenClaw, memory-api, el sistema de apuestas y la plataforma Riachuelo con Traefik; la demo no usa Docker, Traefik, UFW ni el puerto 3000, no reinicia contenedores, tiene topes de CPU (70 %) y RAM (450 MB), y comprueba que el portal no responda por la IP pública.
