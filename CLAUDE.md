# Instrucciones para asistentes de IA

Proyecto Final de **Arquitectura Orientada al Servicio** (Grupo 6): prototipo SOA del proceso P-01, seguimiento de estudiantes en riesgo escolar en la I.E. Mayor FAP René García Castellano (Ica, 2026). Entrega: **jueves 10/12/2026, 1:30 p. m.**

## Antes de hacer cualquier cosa, leer en este orden

1. `documentacion/DOCUMENTACION_COMPLETA.md`: todo el proyecto en un documento (alcance, requerimientos, servicios, errores, limitaciones, estado).
2. `contexto/00_LEEME.md`: índice del contexto.
3. `contexto/05_estado_y_plan.md`: dónde nos quedamos, qué falta y el plan día por día.
4. `contexto/06_bitacora.md`: qué se hizo en cada sesión (leer las últimas entradas).
5. Según la tarea: `02_pauta_y_rubrica.md` (qué pide el docente), `03_diseno_apf3.md` (diseño de referencia), `04_decisiones_prototipo.md` (decisiones y diferencias con el APF3), `prototipo/contratos/` (OpenAPI y AsyncAPI).

## Reglas de trabajo del equipo

- **Siempre actualizar el contexto** después de cualquier cambio: el archivo de `contexto/` que corresponda, una entrada en `06_bitacora.md` y, si cambia el estado, `05_estado_y_plan.md`. Si cambia el sistema, también `documentacion/DOCUMENTACION_COMPLETA.md` (y regenerar su PDF con `python3 documentacion/fuente/generar_pdf.py`).
- **No romper las pruebas:** `cd prototipo && npm test` debe terminar en verde (15/15 al 04/12/2026). Agregar una prueba por cada función nueva.
- **Sin dependencias npm** en el prototipo (decisión ADR-01): solo módulos de Node 22.
- **Identificadores consistentes** entre código, contratos, pruebas e informe: SRV-01..08, C-01..C-08, E-01..E-08, RN-01..RN-10.
- **No presentar una simulación como integración real.** Lo simulado (Cubicol, correo, reloj, datos, componentes ligeros) se declara siempre (sección 17 del documento completo).
- **Sin datos reales ni secretos:** nada de contraseñas reales, tokens, `.env` ni datos personales de estudiantes. Los nombres de la semilla son inventados. El repositorio es privado porque `contexto/` lleva los nombres del equipo.
- **Git:** el equipo hace los commits y el push. No hacer push sin que lo pidan.
- Si cambia una ruta o un evento, actualizar `prototipo/contratos/openapi.yaml` o `asyncapi.yaml`.
- Si cambia el portal, regenerar el manual (`contexto/manual/README.md`) y, si cambian las pantallas de la demo, el guion de demostración (`documentacion/06_Apoyo_del_equipo/fuente_guion_demostracion/README.md`).
- **Todos los PDF del proyecto van en `documentacion/`, en su sección** (índice en `documentacion/README.md`: 01 informe, 02 presentación, 03 código, 04 evidencias, 05 guía de ejecución, 06 apoyo del equipo). Nunca en `contexto/` ni sueltos. Al crear o cambiar un PDF: agregarlo al índice y registrarlo en `contexto/06_bitacora.md` y en `documentacion/DOCUMENTACION_COMPLETA.md`.
- Idioma: español, lenguaje simple para docentes; términos técnicos solo en la parte técnica.

## Ejecutar

```bash
cd prototipo
npm start            # http://localhost:3000 · usuarios docente01, tutor014, tutor020, orienta01, director01, admin01 · contraseña local demo2026
npm test             # 15 pruebas de extremo a extremo
```

## Prompt para retomar

“Lee `CLAUDE.md`, `documentacion/DOCUMENTACION_COMPLETA.md`, `contexto/05_estado_y_plan.md` y las últimas entradas de `contexto/06_bitacora.md`, y continúa con el siguiente punto del plan. Actualiza el contexto al terminar.”

Para auditar: “Ejecuta los agentes de `contexto/agentes/` sobre el estado actual y corrige los hallazgos.”
