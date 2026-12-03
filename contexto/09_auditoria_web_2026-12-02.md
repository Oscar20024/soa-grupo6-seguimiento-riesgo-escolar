# 09 · Auditoría del portal web (02/12/2026) y cambios v0.4

**Motivo:** el equipo sentía que la web “tiene huecos en funciones y diseño” y que “no se ve funcional para un escenario real”, aunque funcione con datos simulados.
**Cómo se auditó:** lectura completa de `contexto/` (pauta, rúbrica, APF3, decisiones, estado, bitácora, auditoría del 29/11), del código (`prototipo/`), recorrido del portal con Playwright en escritorio y móvil (capturas por perfil), pruebas de carga ligeras sobre la API y `npm test`.

## 1. Veredicto corto

El prototipo **sí cumple** lo que pide la pauta (sección 3.8 y pruebas de la sección 6): es un sistema real de 11 componentes que se hablan por HTTP y eventos, con su propia base de datos cada uno. Lo que daba sensación de “maqueta” no era la arquitectura sino tres cosas: **(a)** ciclos que no se cerraban en pantalla (un estudiante sin tutor que nadie podía arreglar, un caso derivado que nunca se podía cerrar), **(b)** un defecto que hacía que el panel de la dirección mostrara cifras distintas a las de los casos, y **(c)** la falta de una forma guiada de mostrarlo. Las tres se corrigieron.

## 2. Hallazgos

### Defectos (corregidos)

| # | Hallazgo | Evidencia | Corrección |
|---|---|---|---|
| D1 | **SRV-07 perdía la primera atención** si el evento `intervencion.registrada` (de SRV-05) llegaba antes que `caso.asignado` (de SRV-04). Son publicadores distintos con outbox propio, así que el orden FIFO del BUS no los ordena entre sí. | Con los datos iniciales, el Panel decía “Sin atender 4” y la lista de casos tenía 3 sin atender y 1 en atención; “% atendidos en plazo” también salía mal. | Proyección con *upsert*: si el caso aún no existe se crea una fila mínima y `caso.asignado` la completa sin pisar el estado. Prueba nueva: SRV-07 coherente con SRV-04. **Buen ejemplo para explicar consistencia eventual en la sustentación.** |
| D2 | **La sesión caducaba a los 15 min** (JWT de la sección 11.2) sin renovación. En una exposición de más de 15 min el portal se cerraba con “La sesión venció”. | `shared/jwt.js`, `expires_in: 900`; el portal no renovaba. | `POST /auth/renovar` (SRV-08, auditado) y renovación automática en el portal cuando faltan 4 min. Equivale al *refresh token* de OIDC del diseño objetivo. |
| D3 | El botón flotante **“↺ Reiniciar datos” tapaba contenido**: formularios del caso, avisos del panel y botones del Centro de control. | Capturas de las 6 pantallas. | Se movió a la cabecera, junto a “Ver como”; la confirmación se abre bajo la cabecera. |
| D4 | El embudo “Atendidos por su tutor” contaba casos **derivados sin atención** como atendidos. | `vistaPanel`, filtro `!ASIGNADO`. | Solo cuenta EN_ATENCION, EN_SEGUIMIENTO y CERRADO. |
| D5 | Texto con doble punto: “antes del 7 dic.. Si vence”. Fechas de la ruta del caso en UTC (“3 dic.” cuando en Lima era 2 dic.). | Ficha del caso. | Redacción corregida y fechas con zona `America/Lima`. |

### Huecos funcionales (cerrados)

| # | Hueco | Por qué importaba | Qué se hizo |
|---|---|---|---|
| H1 | **Estudiante sin tutor sin solución.** El docente veía “no se evaluará hasta que dirección le asigne uno”, pero la dirección no tenía cómo hacerlo. | RN-01 quedaba como un callejón sin salida; un profesor lo nota en segundos. | Pantalla **Estudiantes** para el equipo directivo (directorio con tutor y situación, búsqueda, descarga) y **Asignar tutor**: `PATCH /estudiantes/{codigo}/tutor` en SRV-01 (solo DIRECTIVO, valida sección), evento `estudiante.tutor_asignado` → bitácora. Aviso en el Panel con enlace. |
| H2 | **El caso derivado nunca se cerraba.** ESCALADO era estado final: orientación atendía pero los casos se acumulaban para siempre. | Ciclo de vida incompleto; pendiente P2-2 del plan. | Orientación puede **cerrar el caso derivado** con el resultado de la atención (ESCALADO → CERRADO, motivo obligatorio, `If-Match`). Aviso al tutor y a la dirección. Dirección y tutor no pueden hacerlo (403). |
| H3 | La ficha no mostraba **en qué punto del proceso** estaba el caso. | El historial era una lista; no se veía el BPMN. | **Ruta del caso**: abierto → primera atención (con plazo) → seguimiento → cerrado, o la rama de derivación, con la fecha de cada paso. Es el elemento visual distintivo del portal. |
| H4 | Sin forma de **sacar información** del sistema. | Un colegio real pide listas en Excel y fichas impresas. | **Descargar lista (Excel)** en Casos y Estudiantes (CSV con `;` y BOM, abre bien en Excel en español) e **Imprimir ficha** del caso (estilos de impresión: solo el contenido). |
| H5 | Demostrar requería recordar un guion de 8 pasos y cambiar de perfil a mano. | La sustentación vale 2 puntos y todos deben poder hacerla. | Guion de 9 pasos en `10_guion_exposicion_web.md` (perfil, qué hacer, qué explicar y criterio de la rúbrica). Se probó como panel dentro del portal y se quitó a pedido del equipo. |
| H6 | Pantallas que tardan no daban señal. | Sensación de “no hace nada” en el túnel o en Render. | Estado “cargando” que solo aparece si la pantalla tarda más de 0,2 s (sin parpadeo). Favicon institucional. |

### Eficiencia

| Medida | Resultado | Comentario |
|---|---|---|
| Latencia local (40 solicitudes por ruta) | p95: `GET /casos` 4,8 ms; `/reportes/indicadores` 2,3 ms; `/orq/instancias` 2,3 ms; `/registro` 4,6 ms; `/auditoria` 2,8 ms | Muy por debajo del umbral de la Tabla 26 (p95 > 1 s consulta). |
| Centro de control | Descargaba ~180 KB de logs **cada 2 s** (~5 MB por minuto) | En túnel o Render eso se nota. Ahora pide solo el último minuto (`/obs/logs?ultimosMs=60000`): ~4 veces menos. |
| Sondeo del portal | Cabecera cada 10 s; Panel, Inicio y Avisos cada 6 s; Control cada 2 s; nada con la pestaña oculta | Dentro del límite de 300 solicitudes/min por usuario. Las vistas solo se repintan si cambió la firma de los datos. |
| Pruebas | 14/14 en ~20 s | En la PC del equipo y en una copia limpia. |

### Requisitos (pauta y APF3)

| Requisito | Estado | Nota |
|---|---|---|
| Flujo principal de inicio a fin, ≥ 2 componentes, solicitud/respuesta, error, trazabilidad (3.8) | ✅ | Ahora también el ciclo completo de un caso derivado y de un estudiante sin tutor. |
| Pruebas mínimas de la sección 6 | ✅ | El guion de `10` las señala (“Prueba 1…4”) para mostrarlas en vivo. |
| Contratos OpenAPI/AsyncAPI (3.4) | ⏳ | Sigue pendiente (P1). Incluir las operaciones nuevas (ver `05`). |
| BPMN AS-IS (3.2), informe, presentación, evidencias | ⏳ | Sin cambios; ver `05_estado_y_plan.md`. |
| Separar implementado / simulado / futuro | ✅ | Explicado para la exposición en `10_guion_exposicion_web.md`, sección 4. |

### Seguridad (observaciones)

- El **reinicio de datos** lo puede usar cualquier perfil con sesión. Aceptable en demostración (decisión 30), pero en Render cualquiera con la contraseña de prueba podría borrar lo que se está mostrando. Recomendación: usar el túnel o una `DEMO_PASSWORD` que solo conozca el equipo.
- Las operaciones nuevas aplican los dos niveles de autorización: rol por ruta en el gateway y regla por objeto en el servicio (tutor de la misma sección en SRV-01; solo casos derivados para orientación en SRV-04).
- La renovación de sesión exige un token vigente y queda en la bitácora (`RENOVAR_SESION`).

## 3. Archivos cambiados

`public/app.js`, `public/index.html`, `public/styles.css`, `public/ejemplos/lote_con_errores_E-02.csv` (nuevo, descargable en `/ejemplos/`), `services/gateway`, `services/srv01-estudiantes`, `services/srv04-casos`, `services/srv06-notificaciones`, `services/srv07-reportes`, `services/srv08-identidad`, `services/obs`, `services/bus`, `test/e2e.test.js` (3 pruebas nuevas), `package.json` (0.2.0).

## 4. Pendientes que deja la auditoría

- Regenerar el **manual PDF** (muestra el portal v0.3).
- Reasignar el responsable de un caso (P2-1) y anular una intervención (P2-3).
- Mínimo de días dictados antes de aplicar RN-03 (P2-5).
- Contratos, evidencias, BPMN AS-IS, informe y presentación (P1).
