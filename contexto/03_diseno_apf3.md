# 03 · Diseño de referencia (APF3) — resumen

Fuente: `APF3_Proyecto_SOA_Grupo6.docx`. Este es el diseño que el prototipo implementa; cualquier diferencia está en `04_decisiones_prototipo.md`.

## Arquitectura en 5 capas + banda transversal

1. **Consumidores y canal:** usuarios por rol + portal web (sin reglas de negocio).
2. **Acceso y seguridad:** API Gateway (TLS, JWT, rol por ruta, límite de tasa, genera X-Correlation-Id), registro de servicios, SRV-08 (Keycloak).
3. **Coordinación y mensajería:** ORQ (Flowable, BPMN 2.0, estado persistente, temporizadores, reintentos, compensación) y BUS (RabbitMQ, exchange `seguimiento.eventos`, colas durables por consumidor, DLQ).
4. **Servicios y datos:** SRV-01..08, cada uno dueño de su esquema PostgreSQL; SRV-07 proyección de lectura.
5. **Sistemas externos:** Excel/CSV, Cubicol (futuro), servidor de correo SMTP, SIAGIE (futuro).
- **Transversal:** logs JSON (Loki), métricas (Prometheus), trazas (OpenTelemetry + Jaeger), tablero (Grafana), gestión de secretos, respaldos cifrados.

Decisiones: sin ESB (una sola fuente externa por archivos); REST/JSON + AMQP/JSON (no SOAP); un esquema por servicio; RabbitMQ y no Kafka (bajo volumen).

## Inventario de servicios

| Código | Servicio | Tipo | Responsabilidad | Límite |
|---|---|---|---|---|
| SRV-01 | Estudiantes | Aplicación | Matrícula vigente, grado, sección, tutor | No decide el riesgo |
| SRV-02 | Académico | Aplicación | Asistencia, tardanzas, calificaciones; validar e importar lotes (adaptador de archivos) | No interpreta indicadores |
| SRV-03 | Riesgo y Alertas | Negocio | Reglas RN-03..06 configurables, alertas | No crea casos ni conoce al tutor |
| SRV-04 | Gestión de Casos | Negocio | Crear, asignar, escalar, cerrar; estados y plazos | No decide cuándo re-evaluar |
| SRV-05 | Intervenciones y Seguimiento | Negocio | Entrevistas, llamadas, tutorías, acuerdos | No cambia el estado del caso (publica evento) |
| SRV-06 | Notificaciones | Infraestructura | Correo y bandeja interna a partir de eventos | No modifica el proceso |
| SRV-07 | Reportes | Aplicación | Indicadores consolidados (proyección) | Nunca escribe en datos ajenos |
| SRV-08 | Identidad y Auditoría | Infraestructura | Autenticar, tokens, roles, bitácora | La autorización por objeto la decide cada servicio |

ORQ, BUS, Gateway y registro **no** son servicios de negocio (no aportan capacidad nueva).

## Contratos síncronos

| Id | Consumidor → Proveedor | Operación | Timeout | Reintentos | Idempotencia |
|---|---|---|---|---|---|
| C-01 | ORQ → SRV-01 | `GET /estudiantes?seccion&estado=vigente` (y `GET /estudiantes/{codigo}`) | 3 s | 3 (2-4-8 s) | GET |
| C-02 | ORQ → SRV-02 | `GET /academico/indicadores?estudiante&periodo` | 5 s | 3 | GET |
| C-03 | ORQ → SRV-03 | `POST /riesgo/evaluaciones` | 5 s | 2 (2-4 s) | evaluacionId = código + periodo + fecha de corte |
| C-04 | ORQ → SRV-04 | `POST /casos` (Idempotency-Key = alertaId) | 3 s | 3 | clave + índice único RN-07 |
| C-05 | SRV-04 → BUS | evento `caso.asignado` | — | BUS 1-5-15-30-60 min | eventoId |
| C-06 | Tutor → Gateway → SRV-05 | `POST /casos/{id}/intervenciones` | 5 s | sin reintento automático | Idempotency-Key del formulario |

Cabeceras comunes: `Authorization` (JWT), `X-Correlation-Id`, `Idempotency-Key` en creaciones; errores RFC 9457 (`application/problem+json`) con `correlationId`. Solo se reintentan timeout, 503, 429; nunca 400/401/403/409/422. Backoff: `2 s × 2^(n-1) + aleatorio(0..1 s)`. Circuito: 5 fallos → abierto 60 s → semiabierto.

## Eventos (sobre: eventoId, tipo, version, ocurridoEn, correlationId, datos)

| Evento | Publicador | Consumidores |
|---|---|---|
| lote.procesado | SRV-02 | ORQ, SRV-07, SRV-08 |
| alerta.generada | SRV-03 | SRV-07, SRV-08 |
| caso.asignado | SRV-04 | SRV-06, SRV-07, SRV-08 |
| intervencion.registrada | SRV-05 | ORQ, SRV-07, SRV-08 |
| intervencion.anulada | SRV-05 | ORQ, SRV-07, SRV-08 |
| recordatorio.plazo | ORQ | SRV-06, SRV-08 |
| caso.cerrado / caso.escalado | SRV-04 | SRV-06, SRV-07, SRV-08 |
| notificacion.fallida | SRV-06 | SRV-08 |

## Reglas de negocio

- RN-01 solo matrícula vigente y con tutor. RN-02 no evaluar con datos incompletos o fecha de corte > 7 días → “en espera de datos”.
- RN-03 inasistencias injustificadas 10-20 % medio, ≥ 20 % alto. RN-04 ≥ 6 tardanzas bajo. RN-05 2 áreas con C medio, ≥ 3 alto. RN-06 nivel = el más grave; ≥ 2 medios → alto.
- RN-07 una alerta → máx. un caso; un estudiante → máx. un caso abierto.
- RN-08 primera atención: 3 días hábiles (alto), 5 (medio).
- RN-09 revisión cada 15 días; 2 revisiones seguidas sin riesgo + ≥ 1 intervención → cerrar; 2 revisiones sin disminución → escalar.
- RN-10 vence RN-08 → recordatorio al tutor + aviso a dirección; 24 h más → escalamiento automático.
- Compuerta de lote: > 5 % de filas con error → rechazar con reporte por fila; ≤ 5 % → aceptar las válidas.

## Estados del caso (SRV-04, transiciones válidas; otra → 409)

(nuevo)→ASIGNADO (ORQ) · (nuevo)→PENDIENTE_ASIGNACION (compensación) · PENDIENTE_ASIGNACION→ASIGNADO (directivo) · ASIGNADO→EN_ATENCION (ORQ al recibir intervención) · EN_ATENCION→EN_SEGUIMIENTO (ORQ, primera revisión) · EN_SEGUIMIENTO→CERRADO (tutor validado por ORQ) · ASIGNADO/EN_ATENCION/EN_SEGUIMIENTO→ESCALADO.

## Escenarios de error

E-01 SRV-02/fuente no responde → reintentos, circuito, “en espera de datos”. E-02 lote con errores → rechazo/aceptación parcial. E-03 falla registro del caso → compensación PENDIENTE_ASIGNACION + aviso a dirección. E-04 notificación no entregada → reintentos, DLQ, bandeja interna. E-05 tutor no atiende en plazo → RN-10. E-06 respuesta perdida en C-04 → reintento con misma clave. E-07 BUS caído → outbox. E-08 reinicio del ORQ → retoma desde el último paso.

## Seguridad

OIDC + PKCE con Keycloak; JWT 15 min; MFA para directivo, orientación y admin; tokens de servicio (client credentials) con alcance mínimo; usuario RabbitMQ por servicio. Autorización en 2 niveles: rol por ruta (gateway) + por objeto (servicio). Matriz Tabla 24 (p. ej., admin no ve datos de estudiantes; tutor solo su sección; detalle de entrevistas de orientación solo para orientación). TLS 1.2+; AES-256 en campos sensibles de SRV-05; correos sin datos personales; logs solo con códigos. Concurrencia optimista (If-Match → 409). Bitácora de solo agregado. Secretos fuera del código; rotación 90 días. Ley 29733.

## Monitoreo

Logs JSON con campos fijos (ts, nivel, servicio, correlationId, traceId, operacion, usuario, objeto, resultado, duracionMs, idempotencyKey). Correlation ID: lo genera el gateway (portal) o el ORQ (temporizador/lote), viaja en HTTP y AMQP, se persiste en ORQ y bitácora, se devuelve en respuestas y errores. Indicadores Tabla 26: disponibilidad < 99 %, p95 > 1 s/3 s, 5xx > 2 %, circuito abierto > 5 min, cualquier mensaje en DLQ, colas > 100, instancias en espera > 24 h, casos vencidos, tiempo a primera atención.
