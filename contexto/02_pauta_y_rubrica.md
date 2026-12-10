# 02 · Pauta del Proyecto Final (Semana 18) y rúbrica

Fuente: `Indicaciones_Proyecto_Final_SOA_Semana_18.pdf` + indicaciones de la plataforma (capturas).

## Qué pide, en una frase

Consolidar el **mismo caso** de APF1-3 (no empezar otro) y demostrar con **evidencia verificable** que el problema, el BPMN, la arquitectura SOA, los contratos y un **prototipo funcional** describen la misma solución.

## ¿Sistema real con backend o maqueta?

Interpretación del equipo (basada en el texto de la pauta):

- **Sí exige código que se ejecute**: “prototipo que permita observar el comportamiento de un flujo principal… siempre que exista evidencia verificable”; “interacción entre al menos dos componentes/servicios”; “mostrar una solicitud y su respuesta”; “demostrar al menos un escenario de error”; “evidencia de trazabilidad”; “indicar tecnologías, versiones, dependencias y pasos de ejecución”; “La documentación por sí sola no reemplaza la demostración”; “la ausencia de evidencia verificable limita el puntaje”.
- **No exige un sistema empresarial completo**: “No se exige construir un sistema empresarial completo ni integrar en producción todos los sistemas externos”. Basta **un flujo principal** de inicio a fin.
- **Datos simulados y mocks están permitidos** si se identifican y documentan, y “la simulación no exime de demostrar la lógica de integración bajo control del equipo”: los servicios propios y su coordinación deben ser reales; lo externo (Cubicol, correo, SIAGIE) puede ser mock.
- Una **maqueta visual** (pantallas sin backend) o un **monolito sin interacción entre componentes** no cumple el criterio 5 (3 pts) y debilita los criterios 4, 6 y 7 (7 pts más), porque no habría solicitudes/respuestas, errores ni registros reales que mostrar.

**Conclusión:** backend funcional con datos simulados, varios servicios que interactúan de verdad, y externos simulados y declarados. Es lo que se construyó en `prototipo/`.

## Requisitos por sección de la pauta

- **3.1 Negocio y evolución:** organización, actores, problema, objetivo, beneficios, alcance; resumen APF1/2/3 (qué se conserva, corrige, amplía); supuestos, restricciones, fuera de alcance.
- **3.2 BPMN:** proceso crítico, **AS-IS y TO-BE** (o situación inicial y objetivo), pools/lanes, flujos de secuencia y de mensaje, tareas humanas vs. automatizadas, reglas, servicios participantes, beneficios. ⚠️ El APF3 no tiene un AS-IS explícito en BPMN: **falta**.
- **3.3 Arquitectura:** diagrama general, capas, inventario (id, nombre, propósito, responsabilidad, tipo, proveedor, consumidores, operaciones, datos que gestiona), cohesión/bajo acoplamiento, relación actividades BPMN ↔ servicios. ⚠️ El inventario del APF3 no tiene columna “datos que gestiona” ni “propósito” separado: **completar**.
- **3.4 Contratos:** ≥ 3 operaciones con consumidor, proveedor, operación/evento, propósito, entrada, respuesta, errores posibles; estilo y formato; **adjuntar OpenAPI/AsyncAPI**; consistencia con el prototipo.
- **3.5 Integración:** síncrono/asíncrono, secuencia, orquestación/coreografía/híbrido justificado, rol de cada middleware, diagrama de secuencia.
- **3.6 Confiabilidad:** ≥ 2 escenarios con causa, detección, efecto, respuesta; timeout, reintentos, backoff, idempotencia, circuit breaker, DLQ, compensación; **fallo confirmado vs. resultado desconocido por timeout** y cómo verificar antes de repetir.
- **3.7 Seguridad/auditoría/monitoreo:** autenticación, autorización por rol/contexto, protección de datos, eventos auditables, Correlation ID, indicadores; sin credenciales reales.
- **3.8 Prototipo:** flujo principal de inicio a fin; ≥ 2 componentes interactuando; solicitud/respuesta o evento; ≥ 1 escenario de error; trazabilidad; tecnologías/versiones/dependencias/pasos.

## Pruebas mínimas a evidenciar (sección 6)

| Prueba | Debe comprobar | Evidencia |
|---|---|---|
| Flujo exitoso | El proceso alcanza el resultado | Captura/salida/registro |
| Validación de datos | Solicitud inválida se rechaza | Entrada y respuesta de error |
| Fallo o indisponibilidad | El sistema detecta y responde | Registro/estado |
| Trazabilidad/auditoría | Se relacionan eventos y servicios | Log, Correlation ID o reporte |

## Rúbrica (20 puntos)

| # | Criterio | Pts | Cómo lo cubrimos |
|---|---|---|---|
| 1 | Problema y continuidad APF1-2-3 | 2 | Cap. I-II del informe; tabla de evolución (01_proyecto.md) |
| 2 | BPMN y relación BPM-SOA | 2 | BPMN APF3 + **AS-IS nuevo** + matriz actividad–servicio, verificada contra el ORQ |
| 3 | Diseño y arquitectura SOA | 4 | Diagrama actualizado con lo implementado/simulado/futuro, inventario completo |
| 4 | Contratos e integración | 3 | OpenAPI + AsyncAPI extraídos del código, secuencia real (traza) |
| 5 | Implementación y demostración | 3 | Prototipo en vivo por túnel desde la PC de Oscar (la pauta no exige publicarlo en internet; decisión 45) + `npm test` + guion de demo |
| 6 | Confiabilidad y errores | 2 | E-01, E-03, E-04, E-06, E-07 desde Pruebas de contingencia; E-02 con el lote con errores; E-05 con `npm test` (sin botones del reloj desde el 09/12) |
| 7 | Seguridad, auditoría, monitoreo | 2 | JWT, rol/objeto, cifrado, bitácora inmutable, trazabilidad, métricas |
| 8 | Sustentación y defensa | 2 | Todos dominan el proyecto completo; ensayo con preguntas probables |

## Entregables y formato

1. **Informe final (PDF)** — estructura obligatoria: Portada · Resumen ejecutivo · Cap. I Contexto y problema · Cap. II Evolución · Cap. III Proceso (AS-IS, TO-BE, reglas, BPMN) · Cap. IV Arquitectura · Cap. V Contratos e integración · Cap. VI Confiabilidad · Cap. VII Seguridad, auditoría y monitoreo · Cap. VIII Implementación y validación · Conclusiones y recomendaciones · Referencias y anexos.
2. **Presentación (PPTX o PDF)** — hilo: problema → proceso → arquitectura → integración → demostración → resultados.
3. **Prototipo y artefactos** — ZIP o repositorio autorizado (código, contratos, configuraciones no sensibles).
4. **Evidencias** — capturas, pruebas, solicitudes/respuestas, auditoría, errores.
5. **Guía de ejecución** — requisitos, instalación, inicio, datos de prueba (`prototipo/README.md`).

Organización sugerida: `Grupo_NombreProyecto/ · 01_Informe_Final.pdf · 02_Presentacion.pdf/.pptx · 03_Prototipo_y_Codigo/ · 04_Evidencias/ · 05_Guia_de_Ejecucion.pdf o README`.

## Reglas de calidad que suelen costar puntos

- Diagramas con título, legibles y explicados; numeración consistente de figuras y tablas.
- **Identificadores consistentes** entre servicios, contratos, casos de prueba y código (SRV-xx, C-xx, E-xx, RN-xx).
- Citar fuentes y reconocer herramientas/bibliotecas.
- No presentar una simulación como integración real; separar implementado / simulado / futuro.
- No mencionar tecnologías que no se usan como si estuvieran implementadas (Flowable, RabbitMQ, Keycloak, Grafana están en el **diseño objetivo**, no en el prototipo).
- Todos los integrantes deben poder explicar cualquier parte; demo preparada con datos de prueba y **evidencia alternativa** si falla internet o el túnel (demo en `localhost`, salida de `npm test`, capturas y video).
