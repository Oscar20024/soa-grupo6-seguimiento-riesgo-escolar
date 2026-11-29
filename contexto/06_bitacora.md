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
