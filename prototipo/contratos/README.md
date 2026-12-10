# Contratos del prototipo

Extraídos del código el 04/12/2026 (portal v0.4, paquete 0.2.0) y actualizados el 09/12/2026 con la gestión de cuentas, la recuperación de contraseña y la mesa de ayuda (decisión 59). Si cambia una ruta o un evento, actualizar aquí.

| Archivo | Qué describe |
|---|---|
| `openapi.yaml` (OpenAPI 3.1) | Las 59 operaciones REST: públicas (por el API Gateway, `/api/v1/...`) e internas (`x-interno: true`). Para cada una: servicio dueño (`x-servicio`), contrato del APF3 (`x-contrato`: C-01..C-06, más C-07 y C-08 propuestos), roles del gateway (`x-roles`), alcance del token de servicio (`x-scope`), política de timeout y reintentos (`x-politica`), cuerpos, respuestas y errores RFC 9457. |
| `asyncapi.yaml` (AsyncAPI 3.0) | Los 15 eventos del BUS (11 del proceso P-01 y 4 de gestión de cuentas: `cuenta.creada`, `cuenta.desactivada`, `cuenta.reactivada`, `cuenta.codigo_emitido`): quién publica y quién consume, sobre común (`eventoId`, `tipo`, `version`, `ocurridoEn`, `correlationId`, `publicador`) y datos de cada evento. |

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

## Gestión de cuentas y mesa de ayuda (decisión 59, 09/12)

No son contratos del APF3 (C-01..C-08 no cambian): son operaciones de soporte del sistema, todas de SRV-08.

| Qué | Rutas | Notas |
|---|---|---|
| Solicitar cuenta, recuperar o activar contraseña | `POST /auth/solicitudes`, `POST /auth/recuperar`, `POST /auth/restablecer` | Públicas, con límite propio por IP en el gateway |
| Administrar cuentas | `GET/POST /usuarios`, `PATCH /usuarios/{u}/estado`, `POST /usuarios/{u}/codigo`, `GET /usuarios/solicitudes`, `PATCH /usuarios/solicitudes/{id}` | Solo ADMIN |
| Mesa de ayuda (Jira **simulado**) | `POST /soporte/tickets` (pública), `GET /soporte/tickets/{clave}` (pública, sin contacto), `GET /soporte/tickets` y `PATCH /soporte/tickets/{clave}` (ADMIN) | Adaptador `services/srv08-identidad/adaptadorJira.js` |

## Cómo verlos

- Pegar el archivo en https://editor.swagger.io (OpenAPI) o https://studio.asyncapi.com (AsyncAPI).
- Comprobarlos contra el sistema en ejecución: en Administración → Trazabilidad → Ver recorrido se ve cada llamada con su contrato y
  el Correlation ID; en *Administración → Trazabilidad* se ve la solicitud real de cada paso.
