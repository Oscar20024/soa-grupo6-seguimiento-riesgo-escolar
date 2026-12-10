# 08 · Encender y compartir el prototipo por túnel (forma oficial)

**Decisión del 07/12/2026 (decisión 45):** el prototipo se expone **solo por túnel**, desde la PC de Oscar. No se publica en Render: es una web de **demostración** para la sustentación, no una aplicación para lanzar. `render.yaml` se conserva en el repositorio solo como referencia.

Herramienta: **Cloudflare Quick Tunnel** (`cloudflared`): gratis, sin cuenta, sin abrir puertos. Probado el 29/11 y el 07/12 en la PC de Oscar (Windows, VS Code, cloudflared 2026.12.0).

Carpeta del proyecto en la PC de Oscar (desde el 07/12): `C:\Users\oscos\OneDrive\Imágenes\Documentos\soa-grupo6-seguimiento-riesgo-escolar`

## Cómo funciona (la idea que hay que entender)

Hacen falta **dos cosas encendidas al mismo tiempo**, cada una en su propia ventana:

| Ventana | Qué corre | Qué pasa si se cierra |
|---|---|---|
| 1 · **La web** | `npm start` (los 11 componentes en `http://localhost:3000`) | El enlace da **“Bad gateway” (502)**: el túnel llega a la PC, pero no hay web |
| 2 · **El túnel** | `cloudflared` (publica el puerto 3000 en un enlace `https://….trycloudflare.com`) | El enlace deja de abrir; al volver a abrirlo, el enlace **cambia** |

Si solo se cae la web (ventana 1), se vuelve a encender y **el mismo enlace sigue sirviendo**: basta recargar.

## Forma recomendada: dos terminales (la que se usa para exponer)

Es la más segura porque se ve cada parte por separado.

**Terminal 1 · la web** (en VS Code: *Terminal → New Terminal*):
```powershell
cd "C:\Users\oscos\OneDrive\Imágenes\Documentos\soa-grupo6-seguimiento-riesgo-escolar\prototipo"
$env:DEMO_PASSWORD="<otra clave, no la de este documento>"
$env:HOST="127.0.0.1"; $env:RATE_LIMIT_POR_MIN="1200"
npm start
```
Esperar `[start] Prototipo SOA P-01 listo en http://localhost:3000` y `[semilla] Datos de demostración cargados…`. Comprobar en el navegador de la misma PC: `http://localhost:3000`.

**Terminal 2 · el túnel** (pulsar **+** para abrir otra terminal; no cerrar la 1):
```powershell
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
cloudflared tunnel --url http://127.0.0.1:3000
```
Copiar la dirección `https://<palabras>.trycloudflare.com` del recuadro “Your quick Tunnel has been created!”. Las líneas `INF` son avisos normales.

**Para entrar:** usuarios `docente01`, `tutor014`, `tutor020`, `orienta01`, `director01`, `admin01`; contraseña la de `DEMO_PASSWORD` (`UnaClaveDelGrupo`).

Notas de los comandos:
- La línea `$env:Path = …` solo hace falta en la terminal de VS Code justo después de instalar cloudflared; no hace daño dejarla.
- Usar **`127.0.0.1`** y no `localhost`: en Windows `localhost` puede ir primero por IPv6 (`::1`) y el portal escucha en IPv4.
- Instalación de cloudflared (solo la primera vez): `winget install --id Cloudflare.cloudflared`.

## Forma rápida: script (`npm run tunel`)

```powershell
cd "C:\Users\oscos\OneDrive\Imágenes\Documentos\soa-grupo6-seguimiento-riesgo-escolar\prototipo"
npm run tunel
```

El script `prototipo/compartir_tunel.ps1`:
1. recarga el PATH (la terminal de VS Code no ve programas recién instalados);
2. instala `cloudflared` con winget si falta;
3. abre una **ventana nueva de PowerShell** con `npm start` y `DEMO_PASSWORD=UnaClaveDelGrupo` (si el puerto 3000 ya está ocupado, comparte el servidor que ya corre);
4. espera hasta 60 s a que `http://127.0.0.1:3000/health` responda;
5. abre el túnel y muestra **solo el enlace** (copiado al portapapeles), la contraseña y los usuarios. Si el enlace empieza a dar 502, avisa que la web se apagó y cómo encenderla.

Otra contraseña: `powershell -ExecutionPolicy Bypass -File .\compartir_tunel.ps1 -Clave "OtraClave"`.

Importante: con el script la web queda en **la ventana azul aparte** que abre el script. Esa ventana no se cierra mientras se comparte.

## Alternativa: encendido en el VPS (decisión 50, 09/12)

Sirve para que el enlace dure toda la sustentación (hasta 48 h) sin depender de una laptop encendida. **Estado: script y `soa-demo actualizar` probados en local; falta la primera instalación en el VPS.**

**Flujo de trabajo:** cambios en la laptop → `npm test` (15/15) → commit y push a GitHub → en el VPS `soa-demo actualizar`. El VPS solo **lee** el repositorio (clave de despliegue de solo lectura); nunca se edita código en el VPS.

**Primera vez (una sola vez):**

1. Entrar al VPS como root con el alias de la laptop (`ssh vpsroot`; sin el alias da `Permission denied (publickey)`) y crear una clave de solo lectura **nueva** (la del sistema de apuestas no sirve: GitHub no deja usar la misma clave en dos repositorios):
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/soa_grupo6_deploy -N "" -C "vps-demo-soa-grupo6"
   cat ~/.ssh/soa_grupo6_deploy.pub
   ```
   (git ya está instalado en el VPS; no hace falta `apt`.)
2. En GitHub: repositorio → **Settings → Deploy keys → Add deploy key**. Título `VPS demo`, pegar la clave y **no** marcar “Allow write access”.
3. En el VPS, clonar y encender:
   ```bash
   git clone -c core.sshCommand="ssh -i ~/.ssh/soa_grupo6_deploy -o IdentitiesOnly=yes" git@github.com:Oscar20024/soa-grupo6-seguimiento-riesgo-escolar.git /srv/soa-grupo6-demo
   bash /srv/soa-grupo6-demo/prototipo/vps/instalar_demo_vps.sh
   ```
   Al final muestra **enlace, usuarios, contraseña, versión (commit) y hora de apagado**.
   - Otra contraseña: `CLAVE="UnaClaveDelGrupo" bash …/instalar_demo_vps.sh`. Otro plazo: `HORAS=24 …` (`HORAS=0` = no se apaga sola).

**Cada vez que se sube un cambio:** en el VPS, `soa-demo actualizar`. Trae el último commit de `main`, reemplaza la copia de la demo y reinicia solo la web: **el enlace no cambia** y los datos vuelven a los de ejemplo. Si cambió el propio `instalar_demo_vps.sh`, volver a ejecutarlo (eso sí reinicia el túnel y cambia el enlace; conserva la contraseña). El clon completo queda en el VPS (incluye `contexto/` con los nombres del equipo): es un servidor propio y privado.

**Convivencia con lo que ya corre en el VPS** (OpenClaw, memory-api, sistema de apuestas, plataforma Riachuelo, Traefik): la demo no usa Docker, Traefik, UFW, `apt` ni el puerto 3000 (lo publica OpenClaw), no reinicia ningún contenedor y no toca `~/.ssh/config` (la clave se indica solo en el clon). El clon va en `/srv/soa-grupo6-demo`, fuera de `/docker`, para no mezclarse con los proyectos Compose. Topes: 70 % de CPU y 450 MB de RAM para la web (usa ~125 MB), 30 % y 200 MB para el túnel. El usuario `soa-demo` es de sistema (UID < 1000), distinto de los UID 1000, 1500 y 10001 que usan los contenedores. Si hay menos de 500 MB de RAM libres, el script no instala nada. Como el VPS no tiene UFW activo, al final comprueba que el portal **no** responda por la IP pública y, si respondiera, lo apaga. `soa-demo desinstalar` borra `/opt/soa-p01`, `/etc/soa-p01`, las unidades y el usuario; el clon de `/srv/soa-grupo6-demo` se borra aparte.

Qué instala: Node 22 y cloudflared propios en `/opt/soa-p01` (no toca el Node de OpenClaw ni otros programas), el usuario `soa-demo` sin privilegios, la configuración en `/etc/soa-p01/demo.env` y dos servicios: `soa-p01-web` (se levanta solo si se cae) y `soa-p01-tunel`. El portal solo acepta conexiones locales: desde internet únicamente por el túnel.

Comando `soa-demo` en el VPS:

| Comando | Qué hace |
|---|---|
| `soa-demo estado` | Muestra si la web y el túnel están activos, la versión (commit), el enlace, la contraseña y cuándo se apaga |
| `soa-demo actualizar` | Trae lo último de GitHub y reinicia la web; **el enlace no cambia** |
| `soa-demo enlace` | Solo el enlace actual |
| `soa-demo reiniciar` | Vuelve a los datos de ejemplo; **el enlace no cambia** |
| `soa-demo nuevo-enlace` | Reinicia el túnel; **el enlace cambia** |
| `soa-demo logs` | Últimos mensajes de la web y del túnel |
| `soa-demo apagar` / `encender` | Apaga o enciende la demo (al encender sale un enlace nuevo) |
| `soa-demo desinstalar` | Borra todo lo que instaló el script |

Si el VPS se reinicia, la demo no vuelve sola (así no queda encendida sin control): `soa-demo encender` y usar el enlace nuevo.

## Ajustes de la auditoría del 09/12 (importante)

- **Usar una contraseña distinta a la que figura en este documento** (`UnaClaveDelGrupo` está en el repositorio). Pasarla solo al docente.
- `HOST=127.0.0.1`: el portal solo se alcanza por el túnel, no desde la Wi-Fi del aula. `RATE_LIMIT_POR_MIN=1200`: por el túnel varias personas comparten las cuentas de prueba. El script `npm run tunel` y el instalador del VPS ya lo hacen solos.
- **Solo el administrador puede pulsar ↺ Reiniciar.** No reiniciar con una prueba de contingencia activa ni justo después de enviar datos con una falla (esperar a que todo se resuelva).
- Si la carpeta del proyecto está dentro de **OneDrive**, definir `$env:DATA_DIR="$env:TEMP\soa-p01"` antes de `npm start`: OneDrive puede bloquear las bases mientras sincroniza.
- Contraseña equivocada: el bloqueo es de **1 minuto tras 10 intentos** por usuario e IP.

## Antes de la sustentación (lista de control)

1. 30 min antes: encender con la **forma recomendada** (dos terminales) o, si está en el VPS, `soa-demo estado` para tener el enlace y confirmar que está activa.
2. Abrir el enlace **desde otro equipo o el celular con datos móviles** e ingresar con `admin01`: Centro de control con 11/11 componentes.
3. Pulsar **↺ Reiniciar** para partir de los datos iniciales.
4. Enviar el enlace y la contraseña al docente solo cuando ya se probó.
5. PC conectada a la corriente, **suspensión desactivada** y sin actualizaciones pendientes de Windows.
6. Plan B si falla internet: la misma demo en `http://localhost:3000` proyectando la pantalla (no depende de internet).

## Pautas

- **Definir siempre `DEMO_PASSWORD` antes de compartir.** Sin ella, la pantalla de ingreso muestra `demo2026` como ayuda a cualquiera que tenga el enlace.
- El enlace **cambia cada vez que se abre el túnel**; no se anota en el contexto porque es temporal.
- Mantener las dos ventanas abiertas y la PC sin suspender. Para terminar: `Ctrl + C` en ambas.
- “↺ Reiniciar datos” afecta a **todos** los que estén probando: avisar antes de usarlo.
- Si recién abierto no carga, esperar ~30 s y recargar.

## Problemas vistos y solución

| Síntoma | Causa | Solución |
|---|---|---|
| **“Bad gateway, Error code 502”** en el navegador; en la terminal del túnel `ERR … dial tcp 127.0.0.1:3000 … el equipo de destino denegó expresamente dicha conexión` (07/12) | El túnel funciona, pero **la web no está encendida**: se cerró o se detuvo la ventana de `npm start` | No cerrar el túnel. En otra terminal: `$env:DEMO_PASSWORD="UnaClaveDelGrupo"; npm start`. Al ver “listo”, recargar el mismo enlace |
| `npm run tunel` se queda en “Iniciando el portal en una ventana nueva…” y no muestra el enlace (07/12) | El script espera a que la web responda; en la PC de Oscar no pasó de ese paso. Se sospecha de `localhost` resolviendo a IPv6 (desde el 07/12 el script usa `127.0.0.1`) | Esperar hasta 60 s. Si no avanza, `Ctrl + C` y usar la **forma recomendada** (dos terminales) |
| `npm start` dice `EADDRINUSE` | Ya hay otra web corriendo en el puerto 3000 (otra ventana o un proceso trabado) | Usar la que ya corre, o `Get-Process node \| Stop-Process -Force` y volver a encender. Ojo: eso también cierra el túnel, y el enlace cambia |
| `cloudflared : El término 'cloudflared' no se reconoce…` justo después de instalar | La terminal de VS Code no recargó el PATH | Línea `$env:Path = …` de arriba, o reiniciar VS Code |
| `winget`: “Se encontró un paquete existente ya instalado” | Ya estaba instalado | Normal; seguir |
| Mensajes INF largos, “Cannot determine default configuration path”, “does not support loading the system root certificate pool” | Avisos informativos de cloudflared | Ignorar; lo importante es el recuadro con el enlace |
| En la ventana de la web aparece `WARN … Intervención sin instancia activa asociada` (CS-1207) | Viene de los datos de ejemplo que se cargan al iniciar | Normal; no es un error |
| El túnel no arranca y existe `%USERPROFILE%\.cloudflared\config.yaml` | Los quick tunnels no funcionan con ese archivo | Renombrarlo temporalmente |
| Campos del periodo vacíos o datos antiguos | Seguía corriendo un servidor viejo | `Get-Process node \| Stop-Process -Force` y volver a encender |
| PowerShell bloquea el script (“la ejecución de scripts está deshabilitada”) | Directiva de ejecución de Windows | Usar `npm run tunel` (ya incluye `-ExecutionPolicy Bypass`) |
