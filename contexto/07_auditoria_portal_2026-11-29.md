# 07 · Auditoría del portal con agentes (29/11/2026) y cambios v0.2

Motivo: el equipo percibía el portal “muy simple, sin forma de usarlo y no funcional”. Se lanzaron 3 agentes que usaron el portal con Playwright y analizaron capturas.

## Hallazgos principales

**Auditor de usabilidad por rol**
- Ninguna pantalla cerraba el ciclo: el docente enviaba la carga y no veía resultado; el tutor veía códigos y no el motivo del riesgo.
- Jerga técnica para usuarios no técnicos: SRV-xx, C-06, Idempotency-Key, correlationId, If-Match, estados en mayúsculas.
- Defectos: el formulario prellenado duplicaba la atención con un segundo clic tardío; un estudiante sin tutor se descartaba sin aviso; en móvil la página se desbordaba.

**Auditor funcional**
- El sistema arrancaba vacío. Faltaban la ficha con el motivo del riesgo, la lista de la sección para el tutor, el panel directivo con datos útiles, el contador de avisos y el historial de cargas del docente.
- ESCALADO es un estado final: orientación atiende, pero el caso no vuelve al tutor.

**Auditor de la demo ante el profesor**
- **Bloqueante:** fuga de temporizadores. Cada refresco creaba otro `setInterval`, y a los ~27 s el gateway respondía 429 y la demo se caía.
- No había nada que hiciera *visible* la interacción entre servicios. Los cambios de usuario costaban ~2 min de los 8 de la demo, y E-01 tenía ~90 s de espera muerta.

## Cambios aplicados (portal v0.2)

| Problema | Cambio |
|---|---|
| Fuga de temporizadores (429) | Un solo temporizador global por vista (`REFRESCO` en `ir()`); se limpia al cambiar de vista; no refresca con la pestaña oculta |
| Duplicado de atención | Formulario vacío con placeholders; botón deshabilitado mientras guarda; la Idempotency-Key se conserva mientras el formulario esté abierto |
| Sistema vacío | `semilla.js`: al arrancar, carga 3.° B y 3.° C **por el flujo real** y registra una atención (se desactiva con `SEMILLA=0`; las pruebas lo hacen) |
| Códigos en lugar de personas | Nombres ficticios en SRV-01; el portal muestra nombres y sección en todos los roles salvo ADMIN |
| Sin motivo del riesgo | El ORQ envía `detalleRiesgo` (indicadores y reglas) en C-04; SRV-04 lo guarda; la ficha del caso muestra “¿Por qué se abrió este caso?” |
| Docente sin resultado | `GET /reportes/lotes` (SRV-07): alertas por carga relacionadas por el prefijo del Correlation ID; resumen alto/medio/bajo con nombres; vista “Mis cargas”; aviso antes de reenviar la misma sección y periodo; fila marcada si el estudiante no tiene tutor |
| Tutor sin punto de partida | “Inicio” con contadores, lista para atender primero y en seguimiento; “Mi sección”; filtros y búsqueda en casos |
| Derivación sin motivo | Pestaña “Derivar a orientación” con motivo obligatorio (tutor y dirección) |
| Avisos | Contador de no leídos en el menú, `PATCH /notificaciones/{id}/leida`, clic abre el caso |
| Panel directivo pobre | Indicadores clicables, barras por situación, sección y nivel, tabla “Requieren atención” (vencidos y por vencer) |
| Instancias técnicas | “Seguimiento por estudiante” con nombres, estados en lenguaje llano, filtros y búsqueda; JSON solo en vista técnica |
| Jerga | Diccionario de etiquetas (`ETQ`) y `llano()`; interruptor **Vista técnica** en la cabecera para la sustentación |
| Cambios de usuario lentos | Selector **Ver como** en la cabecera (modo demostración; la contraseña de prueba queda solo en memoria) |
| Interacción invisible | **Arquitectura en vivo** (ADMIN): diagrama SVG que ilumina llamadas síncronas, eventos y fallas de los últimos 8 s a partir de los logs de OBS, con lista de intercambios y filtro por Correlation ID |
| Espera muerta en E-01 | Botón “Reintentar ahora” (`POST /orq/reintentar`, ADMIN, auditado): cierra los circuitos del ORQ y reintenta las instancias en espera |
| Móvil | Tablas con desplazamiento horizontal, indicadores en 2 columnas, aviso flotante abajo |

## Pendientes que quedan (llevar al plan)
- Devolver un caso de ESCALADO a EN_ATENCION (orientación, con motivo) y cierre propuesto por el tutor y validado por el ORQ (Tabla 9).
- Asignar tutor a un estudiante sin tutor (hoy solo se avisa en la tabla del docente).
- Panel de solicitud/respuesta JSON en la traza.
