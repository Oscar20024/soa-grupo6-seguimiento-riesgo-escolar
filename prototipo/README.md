# Prototipo SOA — Proceso P-01 · Seguimiento de estudiantes en riesgo escolar

I.E. Mayor FAP René García Castellano (Ica) · Curso Arquitectura Orientada al Servicio · Grupo 6 · Proyecto Final (Semana 18)

Prototipo **ejecutable** del flujo principal del proceso P-01 diseñado en APF1–APF3: carga del lote académico → evaluación de riesgo → registro del caso con responsable y plazo → aviso al tutor → intervención → seguimiento (revisión, cierre o escalamiento). Todos los datos son **ficticios**.

## 1. Requisitos y tecnologías

| Elemento | Versión | Uso |
|---|---|---|
| Node.js | ≥ 22.13 (probado en 22.23) | Entorno de ejecución de todos los componentes |
| `node:http`, `node:crypto`, `node:sqlite`, `node:test` | incluidos en Node 22 | Servidores HTTP, JWT/cifrado AES‑256‑GCM, base de datos por servicio, pruebas |
| Dependencias npm | **ninguna** | Se evitó a propósito para que el prototipo corra sin instalación en cualquier PC o VPS con Node 22 |
| Navegador moderno | — | Portal web (HTML + JavaScript sin frameworks) |

## 2. Ejecución local

```bash
cd prototipo
npm start                 # modo único (el que se usa con el túnel) → http://localhost:3000 (con datos de demostración)
npm run start:separado    # cada componente en su propio proceso del sistema operativo (funciona en Windows, macOS y Linux)
npm test                  # 20 pruebas de extremo a extremo (≈ 22 s)
npm run tunel             # Windows: comparte el portal por Internet (sección 2.1)
```

Manual de usuario y técnico con capturas anotadas: [`documentacion/05_Guia_de_Ejecucion/Manual_SOA_P01_Grupo6.pdf`](../documentacion/05_Guia_de_Ejecucion/Manual_SOA_P01_Grupo6.pdf).

Variables opcionales en `.env.example` (para usarlas: `node --env-file=.env start.js`). Si no se definen, los secretos se generan al azar al arrancar. Las bases SQLite se recrean con datos semilla en cada inicio.

**Usuarios de prueba** (contraseña de demostración: `demo2026`, o la definida en `DEMO_PASSWORD`):

| Usuario | Rol | Qué puede hacer |
|---|---|---|
| `docente01` | DOCENTE | Registrar los datos del periodo (tabla o CSV) y ver el resultado |
| `tutor014` | TUTOR (3.° B, TUT‑014) **y DOCENTE** | Mi sección, atender casos, derivar a orientación, avisos. Con *Trabajar como → Docente* (menú lateral) registra datos del periodo sin volver a ingresar |
| `tutor020` | TUTOR (3.° C, TUT‑020) **y DOCENTE** | Ídem para 3.° C (sirve para probar la autorización por objeto) |
| `orienta01` | ORIENTACION | Casos derivados a orientación y atención especializada |
| `director01` | DIRECTIVO | Panel institucional, todos los casos, derivar, avisos |
| `admin01` | ADMIN | Centro de control (diagrama en vivo, pruebas de contingencia, DLQ), **Cuentas** (crear, aprobar solicitudes, desactivar, reincorporar), **Mesa de ayuda** (Jira simulado), trazabilidad y auditoría; no ve datos de estudiantes |

**Cuentas nuevas y soporte (decisión 59):** el ingreso tiene *Ingreso rápido* con estos perfiles, *¿Olvidó su contraseña?*, *Activar mi cuenta nueva*, *Solicitar una cuenta* y *Soporte y ayuda*. Las cuentas que crea el administrador nacen por activar: el código de 6 dígitos llega al correo de prueba (se lee en *Cuentas → Correos de cuenta enviados*; en la misma PC del servidor también se muestra en pantalla). El correo y Jira están **simulados**.

### 2.1 Encender para la demo: túnel (Cloudflare Quick Tunnel) — forma oficial

El prototipo se expone **solo por túnel** desde una PC del grupo (decisión 45): es una web de demostración, no se publica en internet. No requiere cuenta ni abrir puertos. Procedimiento completo, lista de control y problemas vistos: `contexto/08_ejecucion_por_tunel.md`.

Hacen falta **dos ventanas abiertas a la vez**: la web y el túnel.

1. Instalar una sola vez (PowerShell): `winget install --id Cloudflare.cloudflared`.
2. **Terminal 1 · la web**, con una contraseña propia **antes** de compartir (así el login no muestra la ayuda con la contraseña por defecto):
   ```powershell
   cd prototipo
   $env:DEMO_PASSWORD="UnaClaveDelGrupo"
   npm start
   ```
   Esperar `[start] Prototipo SOA P-01 listo en http://localhost:3000`.
3. **Terminal 2 · el túnel** (otra terminal; no cerrar la 1):
   ```powershell
   $env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
   cloudflared tunnel --url http://127.0.0.1:3000
   ```
   Copiar la dirección `https://<palabras-al-azar>.trycloudflare.com` del recuadro y compartirla junto con los usuarios y la contraseña. Usar `127.0.0.1` y no `localhost` (en Windows `localhost` puede ir por IPv6 y el portal escucha en IPv4). La línea `$env:Path` solo hace falta en VS Code justo después de instalar cloudflared.
4. Mantener ambas ventanas abiertas y la PC encendida y sin suspender. Si se cierra la terminal 2, el enlace deja de funcionar y al volver a abrirlo **cambia**. Si el enlace da **“Bad gateway” (502)**, se apagó la web: encenderla otra vez en la terminal 1 y recargar el mismo enlace.

**Forma rápida (Windows):** `npm run tunel` (script `compartir_tunel.ps1`: instala cloudflared si falta, abre la web en **otra ventana** con contraseña propia y muestra el enlace). Si se queda en “Iniciando el portal en una ventana nueva…”, usar la forma de dos terminales.

Notas: si existe `%USERPROFILE%\.cloudflared\config.yaml`, renombrarlo temporalmente (los túneles rápidos no funcionan con ese archivo). Cualquier usuario con sesión puede pulsar “↺ Reiniciar datos”, que afecta a todos los que estén probando. El límite de intentos de inicio de sesión usa la IP de `X-Forwarded-For`, que el túnel envía.

### 2.2 Encender la demo en un VPS (también por túnel)

Para que el enlace dure toda la sustentación sin depender de una laptop encendida (decisión 50). Flujo: cambios en local → `npm test` → push a GitHub → el VPS toma el código de GitHub. En un VPS Linux con systemd, como root, con el repositorio clonado (clave de despliegue de solo lectura):

```bash
bash /srv/soa-grupo6-demo/prototipo/vps/instalar_demo_vps.sh   # primera vez; opcional: CLAVE="..." HORAS=48
soa-demo actualizar                                        # después de cada push (el enlace no cambia)
soa-demo estado                                            # versión, enlace, contraseña y hora de apagado
```

Instala Node 22 y cloudflared propios en `/opt/soa-p01`, deja el portal solo con conexiones locales (se entra únicamente por el túnel) y se apaga sola a las 48 h. Detalle en `contexto/08_ejecucion_por_tunel.md`.

## 3. Render (no se usa; solo de referencia)

Desde el 07/12 el prototipo **no se publica en Render** (decisión 45). Se deja `render.yaml` en la raíz por si en el futuro se quisiera un enlace fijo:

1. Subir el repositorio completo a GitHub (la raíz contiene `render.yaml`, `prototipo/` y `contexto/`). Sin `.env`.
2. En Render: **New → Blueprint**, conectar GitHub y elegir el repositorio. El blueprint crea el servicio `soa-grupo6-p01` con *Root Directory* `prototipo`.
3. En *Environment*, escribir `DEMO_PASSWORD` (obligatorio: en Render el arranque se detiene si falta). `JWT_SECRET`, `SERVICE_CLIENT_SECRET` y `DATA_KEY` los genera el blueprint.
4. El plan gratuito se duerme tras 15 min sin tráfico y, al reiniciarse, los datos vuelven a la semilla.

¿Por qué un solo Web Service? En el plan gratuito de Render los servicios **no pueden recibir tráfico de red privada** y cada instancia tiene 512 MB. Por eso los 11 componentes corren en el mismo contenedor, **cada uno con su propio servidor HTTP, puerto interno y base de datos**, y se comunican por HTTP igual que si estuvieran separados. Solo el gateway es público.

## 4. Arquitectura implementada

```
Portal web ──HTTPS+JWT──► API Gateway (público) ──► SRV-01..SRV-08, ORQ, BUS, OBS (127.0.0.1:4101-4111)
                                                    cada uno con su base SQLite (data/<servicio>.db)
ORQ ──C-01..C-04 (REST/JSON, timeout, reintentos, circuito)──► SRV-01, SRV-02, SRV-03, SRV-04
SRV-01/02/03/04/05/06 y ORQ ──outbox──► BUS ──colas por consumidor, reintentos, DLQ──► ORQ, SRV-06, SRV-07, SRV-08
Todos ──logs JSON con correlationId──► OBS (logs y métricas)
```

| Componente | Estado | Nota |
|---|---|---|
| API Gateway, SRV-01 a SRV-08, ORQ, BUS, OBS | **Implementado** | Código propio, servidores HTTP independientes |
| ORQ (orquestador) | **Implementado como orquestador ligero** | Ejecuta el BPMN P-01 en código con estado persistente y temporizadores. Diseño objetivo: Flowable |
| BUS (broker) | **Implementado como broker ligero** | Colas durables por consumidor, reintentos y DLQ. Diseño objetivo: RabbitMQ |
| SRV-08 identidad | **Implementado (simplificado)** | Emite JWT HS256, contraseñas con scrypt, bloqueo de 1 minuto tras 10 intentos. Diseño objetivo: Keycloak (OIDC + PKCE, RS256, MFA) |
| OBS | **Implementado (simplificado)** | Colector en memoria. Diseño objetivo: Loki + Prometheus + Grafana + Jaeger |
| Servidor de correo | **Simulado (mock)** | `services/srv06-notificaciones/adaptadorCorreo.js`; no envía correos reales |
| Fuente académica Cubicol | **Simulada** con archivos CSV | Adaptador `srv02-academico/adaptadorCsv.js` |
| Datos de matrícula | **Semilla ficticia** | 20 estudiantes: 3.° B (10, uno retirado) y 3.° C (10, uno sin tutor) |
| Reloj del proceso | **Simulado** | Fecha del proceso en la cabecera. Solo las pruebas automáticas lo adelantan (`POST /orq/reloj/avanzar`) para RN-08/09/10; desde el 09/12 no hay botones en pantalla |
| Cubicol API, SIAGIE, PostgreSQL por esquema, TLS interno, MFA | **Evolución futura** | |

## 5. Guion de demostración (≈ 8 min)

El sistema arranca con **datos de demostración** generados por el flujo real (el botón **↺ Reiniciar** de la cabecera vuelve a este estado en unos segundos): 3.° B y 3.° C cargados, 5 casos, uno ya atendido por su tutor y otro derivado a orientación. **Ver como** (cabecera) cambia de perfil sin cerrar sesión. El guion completo de la exposición, con tiempos y respuestas a preguntas, está en `contexto/10_guion_exposicion_web.md`.

| Rol | Pantallas |
|---|---|
| Docente | Datos del periodo (registro y sus envíos anteriores) |
| Tutor | Mi sección (casos por atender, fichas de colores de todos sus estudiantes) y Avisos. La ficha del caso muestra la **ruta del caso** (abierto → primera atención → seguimiento → cerrado) y se puede imprimir |
| Orientación | Casos derivados (registrar atención y **cerrar el caso** con el resultado) y Avisos |
| Equipo directivo | Panel (embudo del proceso, casos por sección y situación, casos que requieren atención, últimos avisos), Casos (con descarga para Excel), **Estudiantes** (directorio y asignación de tutor) y Avisos |
| Administración | Centro de control (diagrama en vivo, indicadores técnicos, fallas simuladas), Trazabilidad (lista de operaciones filtrable y recorrido de cada una) y Auditoría |

1. **Administración → Centro de control**, en una segunda pestaña o ventana que quede visible.
2. **Docente → Datos del periodo →** *Llenar con datos de ejemplo* → *Enviar datos del periodo*. El resultado aparece solo (riesgo alto, medio o bajo, con nombres) y en el Centro de control se iluminan Gateway → SRV-02 → SRV-01, BUS → ORQ → SRV-01…04 y BUS → SRV-06/07/08.
3. **Tutor de 3.° B → Mi sección**: tarjetas de colores, casos por atender con su plazo y avisos con contador. Abrir un caso → *¿Por qué se abrió este caso?* → *Guardar atención*. El caso pasa a **En atención**; presionar dos veces no duplica (Idempotency-Key).
4. **Equipo directivo → Panel**: el embudo “del dato a la atención” (evaluados → con alerta → con caso → atendidos → derivados) muestra el proceso P-01 completo.
5. **Orientación → Casos derivados**: el caso que la dirección derivó, con la atención especializada registrada.
6. **Falla E-01**: Centro de control → *No llegan las notas y asistencia*. Docente, 3.° C → *Llenar con datos de ejemplo* → *Enviar*. La línea ORQ → SRV-02 se pone roja y el Panel avisa que hay estudiantes esperando datos. Desactivar la falla → *Reintentar ahora* → el proceso continúa.
7. **Validación E-02**: Docente → *Subir archivo de Excel (CSV)* → `prototipo/datos/lote_con_errores_E-02.csv` (también en http://localhost:3000/ejemplos/lote_con_errores_E-02.csv) → *Enviar*. El servidor rechaza la carga y explica cada fila.
8. **Trazabilidad**: en *Trazabilidad*, filtrar por el código del estudiante o el número de caso (por ejemplo `0461`) y pulsar *Ver recorrido* → reconstrucción completa. (Los plazos E-05 ya no se muestran en pantalla: se explican y se prueban con `npm test`, decisión 51.)

## 6. Pruebas automáticas (`npm test`)

| Prueba de la pauta | Prueba en `test/e2e.test.js` |
|---|---|
| Flujo exitoso | PRUEBA 1 (lote → caso → aviso → intervención → seguimiento) y RN‑09 (cierre) |
| Validación de datos | PRUEBA 2 (lote con 3 de 4 filas inválidas → 422; intervención incompleta → 400) y 2b (401/403/409) |
| Fallo o indisponibilidad | PRUEBA 3a (E‑01), 3b (E‑06), 3c (E‑03), 3d (E‑07), 3e (E‑04/DLQ) y E‑05 (RN‑10) |
| Trazabilidad/auditoría | PRUEBA 4 (logs de 9 componentes + bitácora + historial por `correlationId`) |
| Funciones agregadas el 02/12 | Orientación cierra un caso derivado; RN-01 asignar tutor y evaluar en el siguiente lote; renovación de sesión y coherencia SRV-07 ↔ SRV-04 |

## 7. Estructura

```
prototipo/
├─ start.js                 arranque (modo único o separado)
├─ config/                  registro de servicios y tiempos de confiabilidad (Tabla 20)
├─ shared/                  mini-framework HTTP, cliente con reintentos/circuito, JWT, outbox, consumidor idempotente, logs
├─ services/<componente>/   gateway, srv01…srv08, orq, bus, obs
├─ public/                  portal web (index.html, app.js, styles.css y escuela.js: avatares, sonidos y animaciones)
├─ datos/                   archivo de ejemplo con errores para demostrar E-02
└─ test/e2e.test.js         pruebas de extremo a extremo
```

No se incluyen contraseñas reales, tokens ni datos personales; `demo2026` es una contraseña ficticia solo para usuarios de prueba.
