# SOA Grupo 6 · Seguimiento de estudiantes en riesgo escolar (P-01)

Proyecto Final del curso **Arquitectura Orientada al Servicio** (docente: Custodio Loyola, Cristian Max). Caso: I.E. Mayor FAP René García Castellano, Ica, 2026. Entrega: jueves 10/12/2026, 1:30 p. m.

Prototipo **funcional** del proceso P-01 diseñado en APF1–APF3. El docente registra los datos del periodo, el sistema evalúa el riesgo, abre un caso con responsable y plazo, avisa al tutor y hace el seguimiento hasta cerrar o derivar el caso. Son 11 componentes que se comunican por HTTP y eventos, cada uno con su propia base de datos. Todos los datos son ficticios.

## Qué hay en el repositorio

| Ruta | Contenido |
|---|---|
| [`documentacion/DOCUMENTACION_COMPLETA.md`](documentacion/DOCUMENTACION_COMPLETA.md) ([PDF](documentacion/DOCUMENTACION_COMPLETA.pdf)) | **Empezar aquí.** Todo el proyecto en un documento: alcance, requerimientos, servicios y conexiones, reglas, errores, seguridad, pruebas, operación, limitaciones, estado y pendientes. |
| [`CLAUDE.md`](CLAUDE.md) / [`AGENTS.md`](AGENTS.md) | Instrucciones para asistentes de IA: qué leer primero y reglas del equipo. |
| [`prototipo/`](prototipo/README.md) | Código ejecutable (Node.js 22, sin dependencias): gateway, SRV-01..08, orquestador (ORQ), mensajería (BUS), colector de logs (OBS) y portal web. Su README es la **guía de ejecución**. |
| [`prototipo/contratos/`](prototipo/contratos/README.md) | **Contratos**: `openapi.yaml` (43 rutas REST) y `asyncapi.yaml` (11 eventos), extraídos del código. |
| [`documentacion/`](documentacion/README.md) | **Todos los PDF del proyecto, ordenados** (ver su índice): `01_Informe_Final`, `02_Presentacion`, `03_Prototipo_y_Codigo`, `04_Evidencias`, `05_Guia_de_Ejecucion` (manual de usuario y técnico) y `06_Apoyo_del_equipo` (guion de demostración para estudiar, guía no técnica). |
| [`contexto/`](contexto/00_LEEME.md) | Memoria de trabajo: pauta y rúbrica, diseño APF3, decisiones, **estado y plan**, bitácora, auditorías, guion de exposición, túnel, agentes auditores y documentos originales del curso (`fuentes/originales/`). Empezar por `00_LEEME.md`. |
| [`documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.pdf`](documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.pdf) | **Guía para entender y presentar el prototipo** (45 páginas, lenguaje simple): el sistema explicado desde cero, la demostración paso a paso con capturas (qué ves, qué pulsas, qué dices), preguntas y glosario. |
| `render.yaml` | Blueprint de Render, **solo de referencia**: el prototipo se expone por túnel (decisión 45). |

## Ejecutar en otra computadora

1. Instalar **Node.js 22.13 o superior** (https://nodejs.org, versión LTS). No hace falta `npm install`: el proyecto no tiene dependencias.
2. Clonar y arrancar:
   ```bash
   git clone https://github.com/Oscar20024/soa-grupo6-seguimiento-riesgo-escolar.git
   cd soa-grupo6-seguimiento-riesgo-escolar/prototipo
   npm start            # → http://localhost:3000
   ```
3. Esperar la línea `[semilla] Datos de demostración cargados…` y abrir http://localhost:3000.
4. Ingresar con `docente01`, `tutor014`, `tutor020`, `orienta01`, `director01` o `admin01`. La contraseña local por defecto es `demo2026`; la pantalla de ingreso la muestra como ayuda.

Otros comandos (dentro de `prototipo/`):

| Comando | Para qué |
|---|---|
| `npm test` | 15 pruebas de extremo a extremo (~25 s) |
| `npm run start:separado` | Cada componente en su propio proceso |
| `npm run tunel` | Windows: encender y compartir por Internet con Cloudflare. **Forma oficial para la demo**: `contexto/08_ejecucion_por_tunel.md` |

Si algo no funciona: `node --version` debe decir v22.13 o superior. Si el puerto 3000 está ocupado por un servidor anterior, ciérrelo (`Ctrl + C`, o en Windows `Get-Process node | Stop-Process -Force`) y vuelva a ejecutar `npm start`.

## Estado (04/12/2026)

- ✅ Prototipo completo y probado (15/15 pruebas), portal v0.4, túnel.
- ✅ Contratos OpenAPI/AsyncAPI, documentación completa, manual v0.4, guía y guion en PDF.
- 🔎 Auditoría del portal del 02/12: `contexto/09_auditoria_web_2026-12-02.md`. Cómo exponer la web: `contexto/10_guion_exposicion_web.md`.
- ✅ Se expone solo por túnel desde la PC de Oscar (no se publica en Render).
- ⏳ Falta: evidencias, BPMN AS-IS, informe final, presentación y ensayo de la demo por túnel.

El detalle y el plan día por día están en [`contexto/05_estado_y_plan.md`](contexto/05_estado_y_plan.md). La historia de cambios está en [`contexto/06_bitacora.md`](contexto/06_bitacora.md).

## Continuar con un asistente de IA

Abrir esta carpeta (o el Project “SOA”) y escribir: *“Lee `CLAUDE.md`, `documentacion/DOCUMENTACION_COMPLETA.md`, `contexto/05_estado_y_plan.md` y las últimas entradas de `contexto/06_bitacora.md`, y continúa con el siguiente punto del plan. Actualiza el contexto al terminar.”*

## Integrantes

Bustamante Pillaca, Mayra Carolina · Gutierrez Rojas, Oscar Antonio · Ramirez Gutierrez, Diego Kevin.

No se incluyen credenciales reales ni datos personales de estudiantes. `demo2026` es una contraseña ficticia solo para los usuarios de prueba.
