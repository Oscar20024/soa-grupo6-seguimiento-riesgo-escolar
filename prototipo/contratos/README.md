# Contratos del prototipo

Extraídos del código el 04/12/2026 (portal v0.4, paquete 0.2.0). Si cambia una ruta o un evento, actualizar aquí.

| Archivo | Qué describe |
|---|---|
| `openapi.yaml` (OpenAPI 3.1) | Las 43 rutas REST: públicas (por el API Gateway, `/api/v1/...`) e internas (`x-interno: true`). Para cada una: servicio dueño (`x-servicio`), contrato del APF3 (`x-contrato`: C-01..C-06, más C-07 y C-08 propuestos), roles del gateway (`x-roles`), alcance del token de servicio (`x-scope`), política de timeout y reintentos (`x-politica`), cuerpos, respuestas y errores RFC 9457. |
| `asyncapi.yaml` (AsyncAPI 3.0) | Los 11 eventos del BUS: quién publica y quién consume, sobre común (`eventoId`, `tipo`, `version`, `ocurridoEn`, `correlationId`, `publicador`) y datos de cada evento. |

## Contratos del APF3 en el prototipo

| Id | Quién → a quién | Operación | Estilo |
|---|---|---|---|
| C-01 | ORQ → SRV-01 (y SRV-02 → SRV-01 al validar lotes) | `GET /estudiantes/{codigo}` y `GET /estudiantes?seccion=` | REST síncrono |
| C-02 | ORQ → SRV-02 | `GET /academico/indicadores?estudiante=&periodo=` | REST síncrono |
| C-03 | ORQ → SRV-03 | `POST /riesgo/evaluaciones` | REST síncrono, idempotente por `evaluacionId` |
| C-04 | ORQ → SRV-04 | `POST /casos` con `Idempotency-Key = alertaId` | REST síncrono |
| C-05 | SRV-04 → BUS → SRV-06/07/08 | evento `caso.asignado` | Asíncrono |
| C-06 | Portal → Gateway → SRV-05 | `POST /casos/{id}/intervenciones` con `Idempotency-Key` | REST síncrono |
| C-07 (propuesto) | SRV-05 → SRV-04 | `GET /casos/{id}` (autorización por objeto) | REST síncrono, sin reintento |
| C-08 (propuesto) | ORQ → SRV-04 | `PATCH /casos/{id}/estado` | REST síncrono, 3 s, 2 reintentos |

## Cómo verlos

- Pegar el archivo en https://editor.swagger.io (OpenAPI) o https://studio.asyncapi.com (AsyncAPI).
- Comprobarlos contra el sistema en ejecución: con *Vista técnica* activa en el portal, cada pantalla muestra el contrato y
  el Correlation ID; en *Administración → Trazabilidad* se ve la solicitud real de cada paso.
