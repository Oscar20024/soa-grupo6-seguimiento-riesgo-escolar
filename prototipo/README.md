# Prototipo SOA — Proceso P-01 · Seguimiento de estudiantes en riesgo escolar

I.E. Mayor FAP René García Castellano (Ica) · Curso Arquitectura Orientada al Servicio · Grupo 6 · Proyecto Final (Semana 18)

Prototipo **ejecutable** del flujo principal del proceso P-01 diseñado en APF1–APF3: carga del lote académico → evaluación de riesgo → registro del caso con responsable y plazo → aviso al tutor → intervención → seguimiento (revisión, cierre o escalamiento). Todos los datos son **ficticios**.

## 1. Requisitos y tecnologías

| Elemento | Versión | Uso |
|---|---|---|
| Node.js | ≥ 22.13 (probado en 22.23) | Entorno de ejecución de todos los componentes |
| `node:http`, `node:crypto`, `node:sqlite`, `node:test` | incluidos en Node 22 | Servidores HTTP, JWT/cifrado AES‑256‑GCM, base de datos por servicio, pruebas |
| Dependencias npm | **ninguna** | Se evitó a propósito para que el prototipo corra sin instalación y en el plan gratuito de Render |
| Navegador moderno | — | Portal web (HTML + JavaScript sin frameworks) |

## 2. Ejecución local

```bash
cd prototipo
npm start                 # modo único (igual que en Render) → http://localhost:3000
npm run start:separado    # cada componente en su propio proceso del sistema operativo (funciona en Windows, macOS y Linux)
npm test                  # 11 pruebas de extremo a extremo (≈ 25 s)
```

Variables opcionales en `.env.example` (para usarlas: `node --env-file=.env start.js`). Si no se definen, los secretos se generan al azar al arrancar. Las bases SQLite se recrean con datos semilla en cada inicio.

**Usuarios de prueba** (contraseña de demostración: `demo2026`, o la definida en `DEMO_PASSWORD`):

| Usuario | Rol | Qué puede hacer |
|---|---|---|
| `docente01` | DOCENTE | Cargar lotes académicos |
| `tutor014` | TUTOR (3.° B, TUT‑014) | Ver sus casos, registrar intervenciones, derivar |
| `tutor020` | TUTOR (3.° C, TUT‑020) | Ídem para 3.° C (sirve para probar la autorización por objeto) |
| `orienta01` | ORIENTACION | Casos escalados |
| `director01` | DIRECTIVO | Indicadores, todos los casos, instancias, auditoría |
| `admin01` | ADMIN | Escenarios de error, trazabilidad, monitoreo, reloj simulado |

## 3. Despliegue en Render (plan gratuito)

1. Subir el repositorio completo a GitHub (la raíz contiene `render.yaml`, `prototipo/` y `contexto/`). Sin `.env`.
2. En Render: **New → Blueprint**, conectar GitHub y elegir el repositorio. El blueprint crea el servicio `soa-grupo6-p01` con *Root Directory* `prototipo`.
   - Alternativa manual: **New → Web Service** → repositorio → *Root Directory* `prototipo`, *Runtime* Node, *Build command* `echo ok`, *Start command* `npm start`, *Instance type* Free, *Health check path* `/health`, y crear a mano las variables `JWT_SECRET`, `SERVICE_CLIENT_SECRET`, `DATA_KEY` (valores largos al azar) y `DEMO_PASSWORD`.
3. En *Environment*, escribir `DEMO_PASSWORD` (obligatorio: en Render el arranque se detiene si falta, para no publicar la contraseña por defecto). `JWT_SECRET`, `SERVICE_CLIENT_SECRET` y `DATA_KEY` los genera el blueprint.
4. Abrir `https://<servicio>.onrender.com`. **Antes de exponer**, abrir la URL 2–3 minutos antes: el plan gratuito se duerme tras 15 min sin tráfico y tarda ~1 min en despertar. Al reiniciarse, los datos vuelven a la semilla (sistema de archivos efímero).

¿Por qué un solo Web Service? En el plan gratuito de Render los servicios **no pueden recibir tráfico de red privada** y cada instancia tiene 512 MB. Por eso los 11 componentes corren en el mismo contenedor, **cada uno con su propio servidor HTTP, puerto interno y base de datos**, y se comunican por HTTP igual que si estuvieran separados. Solo el gateway es público.

## 4. Arquitectura implementada

```
Portal web ──HTTPS+JWT──► API Gateway (público) ──► SRV-01..SRV-08, ORQ, BUS, OBS (127.0.0.1:4101-4111)
                                                    cada uno con su base SQLite (data/<servicio>.db)
ORQ ──C-01..C-04 (REST/JSON, timeout, reintentos, circuito)──► SRV-01, SRV-02, SRV-03, SRV-04
SRV-02/03/04/05/06 ──outbox──► BUS ──colas por consumidor, reintentos, DLQ──► ORQ, SRV-06, SRV-07, SRV-08
Todos ──logs JSON con correlationId──► OBS (logs y métricas)
```

| Componente | Estado | Nota |
|---|---|---|
| API Gateway, SRV-01 a SRV-08, ORQ, BUS, OBS | **Implementado** | Código propio, servidores HTTP independientes |
| ORQ (orquestador) | **Implementado como orquestador ligero** | Ejecuta el BPMN P-01 en código con estado persistente y temporizadores. Diseño objetivo: Flowable |
| BUS (broker) | **Implementado como broker ligero** | Colas durables por consumidor, reintentos y DLQ. Diseño objetivo: RabbitMQ |
| SRV-08 identidad | **Implementado (simplificado)** | Emite JWT HS256, contraseñas con scrypt, bloqueo tras 5 intentos. Diseño objetivo: Keycloak (OIDC + PKCE, RS256, MFA) |
| OBS | **Implementado (simplificado)** | Colector en memoria. Diseño objetivo: Loki + Prometheus + Grafana + Jaeger |
| Servidor de correo | **Simulado (mock)** | `services/srv06-notificaciones/adaptadorCorreo.js`; no envía correos reales |
| Fuente académica Cubicol | **Simulada** con archivos CSV | Adaptador `srv02-academico/adaptadorCsv.js` |
| Datos de matrícula | **Semilla ficticia** | 15 estudiantes en 3.° B y 3.° C |
| Reloj del proceso | **Simulado** | Permite adelantar días para RN-08/09/10 |
| Cubicol API, SIAGIE, PostgreSQL por esquema, TLS interno, MFA | **Evolución futura** | |

## 5. Guion de demostración (≈ 8 min)

1. **docente01 → Carga académica →** *Llenar con datos de ejemplo* (genera datos inventados con al menos un riesgo alto, uno medio y uno bajo) → *Enviar datos del periodo*. Aparece el código de seguimiento de la carga.
2. **director01 → Instancias P-01:** ver cada estudiante: ALTO/MEDIO con caso y BAJO sin caso. En 3.° C, el estudiante sin tutor asignado no se evalúa (RN-01).
3. **tutor014 → Bandeja** (aviso de caso) **→ Mis casos →** abrir el caso → *Guardar* intervención (presionar dos veces: no se duplica). El caso pasa a EN_ATENCION.
4. **admin01 → Trazabilidad:** clic en el `correlationId` del caso → línea de tiempo con gateway, ORQ, SRV‑01…06, BUS y bitácora.
5. **Escenario de error:** admin activa “E‑01 Fuente académica no responde” → docente elige 3.° C, *Llenar con datos de ejemplo* y *Enviar* → la instancia queda EN_ESPERA_DATOS con los reintentos 2‑4‑8 s visibles en la traza → desactivar → se reanuda sola.
6. **Validación:** docente → *Subir archivo de Excel (CSV)* → elegir `prototipo/datos/lote_con_errores_E-02.csv` → *Enviar*. El servidor rechaza la carga y explica cada fila en lenguaje simple (E‑02). En la tabla, el navegador ya marca los datos imposibles antes de enviar.
7. **Plazos:** admin adelanta +4 días → recordatorio RN‑10; +1 día más → escalamiento automático; orientación ve el caso.
8. **Monitoreo:** salud de servicios, métricas, colas y DLQ, circuitos y correos.

## 6. Pruebas automáticas (`npm test`)

| Prueba de la pauta | Prueba en `test/e2e.test.js` |
|---|---|
| Flujo exitoso | PRUEBA 1 (lote → caso → aviso → intervención → seguimiento) y RN‑09 (cierre) |
| Validación de datos | PRUEBA 2 (lote con 3 de 4 filas inválidas → 422; intervención incompleta → 400) y 2b (401/403/409) |
| Fallo o indisponibilidad | PRUEBA 3a (E‑01), 3b (E‑06), 3c (E‑03), 3d (E‑07), 3e (E‑04/DLQ) y E‑05 (RN‑10) |
| Trazabilidad/auditoría | PRUEBA 4 (logs de 9 componentes + bitácora + historial por `correlationId`) |

## 7. Estructura

```
prototipo/
├─ start.js                 arranque (modo único o separado)
├─ config/                  registro de servicios y tiempos de confiabilidad (Tabla 20)
├─ shared/                  mini-framework HTTP, cliente con reintentos/circuito, JWT, outbox, consumidor idempotente, logs
├─ services/<componente>/   gateway, srv01…srv08, orq, bus, obs
├─ public/                  portal web
├─ datos/                   archivo de ejemplo con errores para demostrar E-02
└─ test/e2e.test.js         pruebas de extremo a extremo
```

No se incluyen contraseñas reales, tokens ni datos personales; `demo2026` es una contraseña ficticia solo para usuarios de prueba.
