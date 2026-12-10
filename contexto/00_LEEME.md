# Contexto del proyecto — LÉEME PRIMERO

Carpeta de contexto del **Proyecto Final de Arquitectura Orientada al Servicio (Grupo 6)**. Sirve para que cualquier chat nuevo (o cualquier integrante) entienda en minutos qué es el proyecto, qué pide el docente, qué se diseñó, qué se implementó y qué falta.

**Regla de trabajo:** cada vez que se cambie algo del proyecto (código, decisión, alcance, observación del docente), se actualiza el archivo correspondiente y se agrega una entrada en `06_bitacora.md`.

## Archivos

| Archivo | Contenido | Cuándo actualizar |
|---|---|---|
| **`../documentacion/DOCUMENTACION_COMPLETA.md`** (y `.pdf`) | **Todo el proyecto en un documento**: mapa de la carpeta, alcance, requerimientos RF/RNF, reglas, roles, componentes y conexiones, flujo, estados, contratos, errores E-01..E-08, seguridad, portal, pruebas, operación, implementado/simulado/futuro, limitaciones, estado y glosario | Si cambia el sistema (regenerar el PDF) |
| **`../documentacion/README.md`** | **Índice de todos los PDF del proyecto**, ordenados en secciones 01–06 (informe, presentación, código, evidencias, guía de ejecución y apoyo del equipo). Todo PDF nuevo va ahí, nunca en `contexto/` | Al crear o mover un PDF |
| `../CLAUDE.md` / `../AGENTS.md` | Instrucciones para asistentes de IA (orden de lectura y reglas del equipo) | Si cambian las reglas |
| `../prototipo/contratos/` | `openapi.yaml` (43 rutas) y `asyncapi.yaml` (11 eventos), extraídos del código | Si cambia una ruta o un evento |
| `01_proyecto.md` | Organización, problema, objetivos, actores, equipo, fechas | Si cambia el alcance o hay observaciones del docente |
| `02_pauta_y_rubrica.md` | Qué pide el Proyecto Final (Semana 18), rúbrica de 20 puntos, entregables, pruebas mínimas e interpretación | Si el docente da nuevas indicaciones |
| `03_diseno_apf3.md` | Resumen del diseño APF3: servicios SRV-01..08, contratos C-01..06, eventos, reglas RN-01..10, estados, errores E-01..08, seguridad, indicadores | Si se corrige el diseño |
| `04_decisiones_prototipo.md` | Decisiones técnicas del prototipo (ADR), qué está implementado / simulado / futuro y **diferencias con el APF3** que hay que reflejar en el informe | Cada decisión nueva |
| `05_estado_y_plan.md` | Estado actual, backlog priorizado y cronograma hasta la entrega | Al cerrar cada sesión de trabajo |
| `06_bitacora.md` | Registro cronológico de cambios | Siempre |
| `07_auditoria_portal_2026-11-29.md` | Auditoría del portal con agentes y cambios derivados | Si se repite la auditoría |
| `09_auditoria_web_2026-12-02.md` | Auditoría del portal (requisitos, funciones, diseño, eficiencia, seguridad) y cambios v0.4 | Si se repite la auditoría |
| `10_guion_exposicion_web.md` | **Cómo exponer la web**: preparación, guion de 9 pasos con tiempos, qué decir, real vs. simulado, plan B y preguntas | Si cambia el portal o el reparto |
| `08_ejecucion_por_tunel.md` | **Cómo encender el prototipo para la demo** (forma oficial: túnel, dos terminales o `npm run tunel`), lista de control, pautas y problemas vistos (502, etc.) | Si cambia el procedimiento |
| `manual/` | Fuente del manual de usuario y técnico (HTML, capturas y scripts). El PDF está en `../documentacion/05_Guia_de_Ejecucion/` | Si cambia el portal |
| `fuentes/` | Texto extraído del APF3 y de las indicaciones del Proyecto Final; en `fuentes/originales/` el APF3 (.docx), la pauta (.pdf) y las capturas de las indicaciones de la plataforma | No se modifica |
| `agentes/` | Prompts de agentes auditores reutilizables (rúbrica, coherencia, código/seguridad) | Si se ajusta el criterio de auditoría |

El código está en `../prototipo/` (su `README.md` es la guía de instalación y ejecución).

**Repositorio:** `soa-grupo6-seguimiento-riesgo-escolar` en GitHub (privado; el docente se agrega como colaborador). Raíz: `README.md`, `CLAUDE.md`, `AGENTS.md`, `render.yaml`, `.gitignore`, `.gitattributes`, `documentacion/`, `contexto/`, `prototipo/`. Acceso para la demo: **solo por túnel** desde la PC de Oscar (decisión 45, 07/12); `render.yaml` queda solo como referencia.

## Cómo retomar en un chat nuevo

1. Adjuntar o abrir esta carpeta (o el Project “SOA”, donde se guarda una copia de estos archivos).
2. Escribir: *“Lee `contexto/00_LEEME.md`, `05_estado_y_plan.md` y `06_bitacora.md` y continúa con el siguiente punto del plan. Actualiza el contexto al terminar.”*
3. Para revisar calidad: *“Ejecuta los agentes de `contexto/agentes/` sobre el estado actual y corrige los hallazgos.”*

## Resumen en 5 líneas

- **Caso:** plataforma SOA para identificar, atender y dar seguimiento a estudiantes en riesgo escolar en la I.E. Mayor FAP René García Castellano (Ica, 2026). Proceso **P-01**.
- **Diseño (APF3):** 8 servicios (SRV-01..08) + orquestador (ORQ) + broker (BUS) + API Gateway; coordinación **híbrida** (orquestación del camino principal, coreografía para avisos/reportes/auditoría).
- **Proyecto Final:** consolidar APF1-3 + **prototipo verificable** del flujo principal con interacción entre servicios, un escenario de error y evidencia de trazabilidad. Entrega hasta el **jueves 10/12/2026, 1:30 p. m.**
- **Prototipo (hecho, portal v0.4):** Node 22 sin dependencias; 11 componentes HTTP independientes con su propia base SQLite; flujo P-01 completo, 7 escenarios de error, trazabilidad por Correlation ID, 13 pantallas en 5 perfiles, ruta del caso, asignación de tutor, cierre por orientación, calendario escolar, botón de reinicio de datos; 15 pruebas en verde; se expone solo por túnel (`08_ejecucion_por_tunel.md`); no se publica en Render. Contratos OpenAPI/AsyncAPI, manual de 41 páginas, guía no técnica, guion de exposición y documentación completa en `../documentacion/`.
- **Siguiente (07/12):** evidencias, BPMN AS-IS, informe, presentación y ensayo de la demo por túnel. Plan día por día en `05_estado_y_plan.md`.
