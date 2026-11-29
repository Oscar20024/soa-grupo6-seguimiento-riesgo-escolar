# 05 · Estado actual y plan

_Última actualización: 2026-11-29 (sesión 1, revisión final antes de subir a GitHub). Nota estimada por el auditor de rúbrica: ≈ 9/20 si se entregara hoy; 17-19/20 completando el plan._

## Estado

| Entregable | Estado | Dónde |
|---|---|---|
| Prototipo v0.1 (flujo P-01 + 7 escenarios de error + trazabilidad + portal) | ✅ Hecho y auditado (3 agentes), 11/11 pruebas en verde | `prototipo/` |
| Portal v0.2 (auditado por 3 agentes: usabilidad, funcionalidad, demo) | ✅ Hecho | `contexto/07_auditoria_portal_2026-11-29.md` |
| Portal v0.3 simplificado (12 pantallas, centro de control, datos de demostración en todos los roles) | ✅ Hecho | `06_bitacora.md` (sesión 4) |
| Guía de ejecución | ✅ Actualizada con el guion v0.2 | `prototipo/README.md` |
| Repositorio GitHub | ⏳ Creado (privado) https://github.com/Oscar20024/soa-grupo6-seguimiento-riesgo-escolar — falta push y agregar docente e integrantes como colaboradores | raíz del repo |
| Despliegue en Render | ⏳ Pendiente: Blueprint desde el repo (usa `render.yaml` de la raíz, `rootDir: prototipo`) + `DEMO_PASSWORD` | `render.yaml` |
| Contratos OpenAPI 3.1 / AsyncAPI 3.0 | ⏳ Pendiente | `prototipo/contratos/` |
| Evidencias (capturas, salidas de pruebas, logs) | ⏳ Pendiente | `04_Evidencias/` |
| BPMN AS-IS + TO-BE actualizado | ⏳ Pendiente | — |
| Diagramas actualizados (arquitectura con implementado/simulado, secuencia real) | ⏳ Pendiente | — |
| Informe final (PDF) | ⏳ No iniciado (por indicación del equipo, más adelante) | — |
| Presentación | ⏳ No iniciada | — |

## Backlog priorizado

**P1 — necesario para la nota**
1. Contratos: `openapi.yaml` (C-01..C-04, C-06, carga de lote, PATCH estado) y `asyncapi.yaml` (10 eventos) **generados a partir del código** y revisados con el agente de coherencia.
2. Desplegar en Render y verificar el guion de demo completo en la URL pública.
3. Script `npm run evidencias` que ejecute los escenarios y guarde solicitudes/respuestas/logs en `evidencias/` (sirve como evidencia alternativa si falla internet).
4. BPMN AS-IS (proceso manual actual) — la pauta lo pide y el APF3 no lo tiene.
5. Inventario completo con “propósito”, “consumidores” y “datos que gestiona”.
6. Sección “fallo confirmado vs. resultado desconocido por timeout” (pauta 3.6): ya está demostrado con E‑06; falta redactarlo.

**P2 — mejora la defensa**
0a. Reasignar el responsable de un caso (dirección; `PATCH /casos/{id}/responsable`, Tabla 22).
0. Devolver caso ESCALADO → EN_ATENCION (orientación) y cierre propuesto por el tutor y validado por el ORQ; asignar tutor a un estudiante sin tutor (ver `07`).
7. Botón “Cerrar caso” del tutor validado por el ORQ (alinea con Tabla 9) o justificar el cierre automático.
8. Anulación de intervención (`intervencion.anulada`) — compensación ya modelada en el ORQ, falta el endpoint en SRV‑05.
9. Reasignación de responsable (`PATCH /casos/{id}/responsable`) para la compensación “tutor ya no está a cargo”.
10. E‑08 (reinicio del ORQ): hacer el arranque re‑entrante (`CREATE TABLE IF NOT EXISTS`, semillas idempotentes, retomar instancias `INICIADA`, persistir secuencia y reloj) y demostrarlo con `RESET_ON_START=0` en local. Ver `04`, “No implementado”.
11. Página “Acerca de / arquitectura” en el portal que muestre implementado vs. simulado.

8b. Ajustar la matriz de permisos a la Tabla 24 (orientación puede escalar y ver reportes agregados; alcance por objeto del docente) o documentar la simplificación.
8c. `GET /reportes/casos` (SRV-07) o quitarlo del inventario; aviso cuando un estudiante en seguimiento deja de cumplir RN-01.

**P3 — opcional**
12. Docker Compose con `MODO=separado` por contenedor; adaptador AMQP real (CloudAMQP) detrás de la misma interfaz del BUS.

## Cronograma sugerido (entrega jueves 10/12, 1:30 p. m.)

| Fecha | Meta |
|---|---|
| Dom 29/11 – Lun 30/11 | Repo en GitHub (privado); despliegue en Render; cada integrante corre `npm start` y `npm test` en su PC y recorre el guion de demo |
| Mar 01/12 – Mié 02/12 | Contratos OpenAPI/AsyncAPI, script de evidencias, BPMN AS‑IS |
| Jue 03/12 – Sáb 05/12 | Informe final (capítulos I–VIII) con diagramas actualizados |
| Dom 06/12 – Lun 07/12 | Presentación y guion de demo; reparto de partes |
| Mar 08/12 – Mié 09/12 | Ensayo completo con preguntas; auditoría final con agentes; empaquetado |
| Jue 10/12 | Entrega antes de la 1:30 p. m. |

## Preguntas probables del docente (preparar respuesta)

- ¿Qué está implementado y qué simulado? ¿Por qué no usaron Flowable/RabbitMQ/Keycloak reales?
- Muestre el contrato de C‑04 y la solicitud real en la traza. ¿Qué pasa si la respuesta se pierde?
- ¿Cómo saben si un timeout es fallo o éxito desconocido? (E‑06: misma Idempotency‑Key; SRV‑04 devuelve el mismo caso).
- ¿Por qué híbrido y no solo coreografía?
- Reconstruyan la operación de un estudiante con el Correlation ID.
- ¿Qué impide que un tutor vea casos de otra sección? (rol en gateway + objeto en SRV‑04; prueba 2b).
- ¿Qué pasa si el BUS se cae? (outbox, E‑07).
