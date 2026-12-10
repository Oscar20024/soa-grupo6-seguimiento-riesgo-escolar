# 05 · Estado actual y plan

_Última actualización: miércoles 09/12/2026 (tarde), demo en el VPS por túnel. **Entrega: jueves 10/12/2026, 1:30 p. m.** (queda 1 día)._

## Dónde nos quedamos

- **El prototipo está terminado y estable** (portal v0.5, paquete 0.2.0). Flujo P-01 completo, 7 escenarios de error (6 en pantalla; E-05 con `npm test` desde la decisión 51), trazabilidad por Correlation ID y 15 pantallas en 5 perfiles, más el ingreso con cuentas y soporte. **20/20 pruebas en verde** (09/12, noche).
- **Cuentas y soporte (09/12, decisión 59):** ingreso típico con escudo, ingreso rápido y *Ver como*; solicitar cuenta, activar cuenta nueva y recuperar contraseña con código por correo de prueba; pantallas **Cuentas** y **Mesa de ayuda** (Jira simulado) del administrador; tutores nuevos en el catálogo de SRV-01 por eventos; la dirección puede cambiar el tutor de un estudiante.
- **Auditoría del 02/12 (noche)** aplicada: 5 defectos corregidos y 6 huecos cerrados (ver `09_auditoria_web_2026-12-02.md`). Guion de exposición en `10_guion_exposicion_web.md`.
- **Documentación completa (04/12):** `documentacion/DOCUMENTACION_COMPLETA.md` y `.pdf` (todo el proyecto en un documento), contratos `prototipo/contratos/openapi.yaml` y `asyncapi.yaml`, manual regenerado con el portal v0.4 (39 páginas), instrucciones para IA (`CLAUDE.md`, `AGENTS.md`) y originales de la pauta y del APF3 en `contexto/fuentes/originales/`.
- **Arranque verificado en una PC nueva** (02/12): solo con los archivos del repositorio y Node 22, `npm start` levanta los 11 componentes y la semilla carga 5 casos por el flujo real.
- **Repositorio en GitHub:** rama `main`, último commit `877074a` (incluye la documentación del 04/12). El 07/12 se clonó en `C:\Users\oscos\OneDrive\Imágenes\Documentos\soa-grupo6-seguimiento-riesgo-escolar`; los cambios del 07/12 (túnel y contexto) faltan subir. Privado: https://github.com/Oscar20024/soa-grupo6-seguimiento-riesgo-escolar
- **Se expone solo por túnel** de Cloudflare desde la PC de Oscar (decisión 45, 07/12): **no se publica en Render**, porque es una web de demostración. Procedimiento oficial en `08_ejecucion_por_tunel.md` (dos terminales: `npm start` + `cloudflared tunnel --url http://127.0.0.1:3000`). El 07/12 el túnel abrió bien, pero el enlace dio 502 porque la web se había apagado; quedó documentado con su solución. 15/15 pruebas en verde el 07/12.
- **Revisión del diseño por Oscar (09/12, en curso):** se quitó el panel “Reloj del proceso” del Centro de control (decisión 51) Trazabilidad pasó a una lista filtrable sin escribir el ID (decisión 52) se agregó el toque escolar: colores por acción, avatares animados, sonidos y animaciones (decisión 53), y la demo de la exposición quedó lista y probada con su **guion rápido** (`06_Apoyo_del_equipo/Guion_rapido_exposicion_P01.pdf`, decisión 54); 15/15. **Hecho (noche del 09/12):** auditoría con 5 agentes y correcciones (decisiones 56-58), manual y guion rápido regenerados, 16/16 pruebas. Falta: guion largo (no se entrega).
- **Demo en el VPS (09/12, decisión 50):** `prototipo/vps/instalar_demo_vps.sh` instala y enciende la demo en el VPS de Oscar con su túnel, para que el enlace dure toda la sustentación (se apaga sola a las 48 h). Flujo: local → `npm test` → push a GitHub → en el VPS `soa-demo actualizar` (el enlace no cambia). Probado en local; falta la primera instalación en el VPS (clave de despliegue + clon). Procedimiento en `08_ejecucion_por_tunel.md`. Se trabaja desde la laptop `C:\Users\lenovo\Videos\soa-grupo6-seguimiento-riesgo-escolar` (al día con GitHub en `c18c2cd`; 15/15 pruebas el 09/12).
- **Manual de usuario y técnico en PDF** (46 páginas, capturas del portal v0.5 del 09/12 noche): `documentacion/05_Guia_de_Ejecucion/Manual_SOA_P01_Grupo6.pdf` (fuente en `contexto/manual/`).
- **Lo que falta**: informe, presentación, evidencias, BPMN AS-IS y ensayar la demo completa por el túnel.

## Estado por entregable de la pauta

| Entregable (pauta, sección 5) | Estado | Dónde | Qué falta |
|---|---|---|---|
| 3 · Prototipo y código | ✅ Hecho | `prototipo/` | Solo mejoras opcionales (P2) |
| 5 · Guía de ejecución | ✅ Hecho | `prototipo/README.md` + `README.md` raíz + manual, Parte B8 | Exportarla a PDF si se entrega como `05_Guia_de_Ejecucion.pdf` |
| Manual de usuario y técnico | ✅ Hecho (extra), v0.4 | `documentacion/05_Guia_de_Ejecucion/` (fuente en `contexto/manual/`) | Regenerarlo si cambia el portal |
| Documentación completa | ✅ Hecho (04/12) | `documentacion/DOCUMENTACION_COMPLETA.md` y `.pdf` | Base para el informe final |
| Contratos (pauta 3.4: “adjuntar OpenAPI/AsyncAPI”) | ✅ Hecho (04/12) | `prototipo/contratos/openapi.yaml` (59 operaciones), `asyncapi.yaml` (15 eventos) | Revisarlos con el agente de coherencia; citarlos en el capítulo V |
| 4 · Evidencias (sección 6: éxito, validación, fallo, trazabilidad) | ⏳ Parcial | Capturas del manual; salida de `npm test` | Carpeta `documentacion/04_Evidencias/` con solicitudes y respuestas, logs y salida de pruebas; script `npm run evidencias` |
| Acceso para la demo | ✅ Por túnel (decisión 45); también desde el VPS (decisión 50) | `08_ejecucion_por_tunel.md`, `prototipo/compartir_tunel.ps1`, `prototipo/vps/instalar_demo_vps.sh` | Recorrer el guion completo por el enlace del túnel desde otro equipo. Render descartado (`render.yaml` solo de referencia) |
| BPMN AS-IS (pauta 3.2) | ⏳ Pendiente | — | Diagrama del proceso manual actual (el APF3 solo tiene el TO-BE) |
| Diagramas actualizados | ⏳ Parcial | Arquitectura y estados del ORQ en el manual (B1, B2) | Secuencia real a partir de una traza; arquitectura implementado/simulado/futuro para el informe |
| 1 · Informe final (PDF) | ⏳ No iniciado | — | Capítulos I–VIII (ver `02_pauta_y_rubrica.md`). Base: `documentacion/DOCUMENTACION_COMPLETA.md`, `03`, `04`, el manual y la bitácora |
| 2 · Presentación | ⏳ No iniciada | — | Hilo: problema → proceso → arquitectura → integración → demo → resultados |
| Colaboradores en GitHub | ❓ Por confirmar | Settings → Collaborators | Invitar al docente y a los 2 integrantes |

## Plan hasta la entrega

| Fecha | Meta | Responsable sugerido |
|---|---|---|
| Mié 02/12 – Vie 04/12 | ✅ Portal v0.4, contratos, documentación completa, manual v0.4 | Hecho |
| Vie 04/12 – Sáb 05/12 | ~~Render~~ (descartado el 07/12); evidencias (`documentacion/04_Evidencias/`) y BPMN AS-IS | Atrasado: pasa al lun 07/12 – mar 08/12 |
| Lun 07/12 | ✅ Túnel como forma oficial de encender, documentado. Falta: commit y push de esos cambios | Oscar |
| Mar 08/12 | ✅ Guion de demostración en PDF con capturas, versión de estudio con letra grande (`documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.pdf`); `documentacion/` ordenada en secciones 01–06 con índice (decisión 46); corregidos el cierre por orientación y el error de “Mi sección” con servicios caídos (15/15). Falta: commit y push | Oscar |
| Mar 08/12 (noche) | ✅ Fallas simuladas visibles en el Centro de control (tarjeta EN VIVO, avisos animados, componente marcado) y guion actualizado (decisión 47). Falta: regenerar el manual, commit y push | Oscar |
| Mié 09/12 | ✅ Centro de control en lenguaje simple (nombres de fallas, tarjeta, avisos e indicadores) y guion actualizado | Oscar |
| Mié 09/12 (madrugada) | ✅ Sin la palabra “simulación” en pantalla (“Pruebas de contingencia”, “Incidente en curso / resuelto”, “CON FALLA”); guion y capturas actualizados | Oscar |
| Mié 09/12 (1 a. m.) | ✅ Vista técnica retirada; guion rehecho desde cero en lenguaje simple (45 págs.: entender el sistema, demostración, preguntas y glosario); manual regenerado (41 págs.). Falta: commit y push | Oscar |
| Mié 09/12 (tarde) | ⏳ Demo en el VPS por túnel (decisión 50): script listo y probado en local; falta instalarlo en el VPS y ensayar con el enlace | Oscar |
| Sáb 05/12 – Dom 06/12 | Informe final, caps. I–VIII | Repartir por capítulos |
| Lun 07/12 | Presentación y reparto del guion de demo (manual, sección A, y README, sección 5) | Todos |
| Mar 08/12 – Mié 09/12 | Ensayo con preguntas; auditoría final con los agentes de `contexto/agentes/`; armar la carpeta de entrega | Todos |
| Jue 10/12 | Entrega antes de la 1:30 p. m. | Oscar |

Carpeta de entrega sugerida por la pauta: `Grupo6_SeguimientoRiesgo/ · 01_Informe_Final.pdf · 02_Presentacion.pptx · 03_Prototipo_y_Codigo/ (o enlace al repositorio) · 04_Evidencias/ · 05_Guia_de_Ejecucion (README o PDF)`. En el repositorio, `documentacion/` ya tiene esa misma numeración (índice en `documentacion/README.md`).

## Backlog

**P1: necesario para la nota**
1. ~~Contratos~~ ✅ hechos el 04/12 (`prototipo/contratos/`). Pendiente solo revisarlos con el agente de coherencia.
2. ~~Render~~ → **Túnel** (decisión 45): probar el guion completo por el enlace del túnel desde otro equipo o el celular, siguiendo la lista de control de `08_ejecucion_por_tunel.md`.
3. **Evidencias**: script `npm run evidencias` que ejecute los 4 tipos de prueba de la sección 6 y guarde solicitudes, respuestas y logs en `documentacion/04_Evidencias/`. También sirve como respaldo si falla internet.
4. **BPMN AS-IS** del proceso manual actual.
5. **Inventario completo** con “propósito”, “consumidores” y “datos que gestiona” (la tabla de B1 del manual es una base).
6. Redactar **“fallo confirmado vs. resultado desconocido por timeout”** (pauta 3.6): ya se demuestra con E-06, falta el texto.
7. **Declarar en el informe** las diferencias con el APF3 listadas en `04_decisiones_prototipo.md` (puntos 1–33).

**P2: mejora la defensa (si sobra tiempo)**
1. Reasignar el responsable de un caso (dirección; `PATCH /casos/{id}/responsable`, Tabla 22). ✅ *Asignar tutor a un estudiante sin tutor: hecho el 02/12.*
2. ✅ *Orientación cierra el caso derivado (ESCALADO → CERRADO) con motivo: hecho el 02/12.* Falta: cierre propuesto por el tutor y validado por el ORQ (Tabla 9), o justificar el cierre automático.
3. Anular una intervención (`intervencion.anulada`): el ORQ ya la consume, falta el endpoint en SRV-05.
4. E-08 demostrable: arranque re-entrante (`CREATE TABLE IF NOT EXISTS`, semillas idempotentes, retomar instancias, persistir la secuencia y el reloj) con `RESET_ON_START=0`.
5. Mínimo de días dictados antes de aplicar RN-03 (por ejemplo, 10), por validar con tutoría.
6. Matriz de permisos exacta de la Tabla 24 (orientación puede escalar y ver reportes; alcance por objeto del docente) o documentar la simplificación.
7. Aviso cuando un estudiante en seguimiento deja de cumplir RN-01 (retiro).

**P3: después del curso (evolución hacia el diseño objetivo)**
- Flowable en lugar del ORQ ligero, RabbitMQ (o CloudAMQP) detrás de la misma interfaz del BUS, Keycloak (OIDC + PKCE, RS256, MFA), PostgreSQL con un esquema por servicio.
- Docker Compose con un contenedor por componente (`MODO=separado`).
- Loki, Prometheus, Grafana y Jaeger en lugar de OBS.
- Integración con la API de Cubicol y SIAGIE (requiere autorización), correo SMTP real y TLS interno.
- Calendario escolar real tomado de Cubicol en lugar de las fechas referenciales de `calendario.js`.

## Preguntas probables del docente (preparar respuesta)

| Pregunta | Respuesta corta | Dónde mostrarlo |
|---|---|---|
| ¿Qué está implementado y qué simulado? ¿Por qué no Flowable, RabbitMQ o Keycloak reales? | Componentes propios ligeros que conservan lo esencial; costo cero y sin dependencias externas. Simulados: Cubicol (CSV), correo, reloj, datos | Manual B3 y B9; `04` |
| ¿Por qué no está publicado en internet? | Es una demostración del proceso, no un producto para lanzar; se comparte por túnel desde una PC del grupo. Lo que se evalúa es la integración, y esa corre igual en local o por túnel | `08_ejecucion_por_tunel.md`; decisión 45 |
| Muestre el contrato de C-04 y la solicitud real. ¿Qué pasa si la respuesta se pierde? | Misma Idempotency-Key = alertaId; SRV-04 devuelve el mismo caso | Falla “Respuesta perdida” + Trazabilidad (WARN) |
| ¿Cómo distinguen un fallo de un resultado desconocido por timeout? | Solo se reintenta lo transitorio; el reintento con la misma clave es seguro | E-06, `shared/cliente.js` |
| ¿Por qué híbrido y no solo coreografía? | Camino principal con orden, plazos y compensación → orquestación; avisos, reportes y auditoría → eventos | Manual B3 |
| Reconstruyan la operación de un estudiante | Correlation ID `<lote>.<código>` | Administración → Trazabilidad |
| ¿Qué impide que un tutor vea otra sección? | Rol en el gateway + autorización por objeto en SRV-04/05 | Prueba 2b; iniciar sesión con `tutor020` |
| ¿Y si se cae el BUS? | Outbox: los eventos esperan y salen al volver | Falla “Mensajería caída” |
| ¿Quién es el orquestador y qué decide? | ORQ (`services/orq`, :4109): instancia por estudiante, C-01..C-04, temporizadores RN-08/09/10, compensación | Manual B2 |
| ¿Cómo detectan el riesgo a tiempo si un alumno falta mucho a inicios de mes? | % sobre días dictados hasta la fecha de corte + envíos semanales acumulados | Docente → ayuda de días; `04`, punto 29 |
