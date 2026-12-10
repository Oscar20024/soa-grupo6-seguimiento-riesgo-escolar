#!/usr/bin/env bash
# Demo del prototipo SOA P-01 (Grupo 6) en un VPS Linux, publicada SOLO por túnel de Cloudflare (decisión 50).
#
# Flujo (decisión 50): cambios en local -> npm test -> commit y push a GitHub -> en el VPS "soa-demo actualizar".
# Primera vez (como root; el clon va en /srv/soa-grupo6-demo, fuera de /docker para no mezclarse con los proyectos Compose):
#     bash /srv/soa-grupo6-demo/prototipo/vps/instalar_demo_vps.sh
# Después de cada push:   soa-demo actualizar   (trae los cambios de GitHub y reinicia la web; el enlace NO cambia)
# Opciones (variables de entorno):
#     HORAS=48         la demo se apaga sola después de ese tiempo (0 = no se apaga sola)
#     CLAVE="..."      contraseña de los usuarios de prueba (si no se da, se genera una)
#
# Convivencia con lo que ya corre en el VPS (srv1864174: OpenClaw, memory-api, apuestas, riachuelo, Traefik):
#  - Todo queda en /opt/soa-p01 y /etc/soa-p01, con el usuario de sistema soa-demo (UID < 1000: no coincide con los
#    UID 1000, 1500 ni 10001 que usan los contenedores y claude-audit). Unidades soa-p01-*: no se cruzan con apuestas-*.
#  - No usa Docker, Traefik, UFW, apt ni el puerto 3000 (OpenClaw). No reinicia ni recrea ningún contenedor.
#  - Node 22 y cloudflared propios (no toca otros programas). Topes: 70 % de CPU y 450 MB de RAM (usa ~125 MB).
#  - El portal solo acepta conexiones locales (el VPS no tiene UFW activo): desde internet, únicamente por el túnel.
#    El script lo comprueba al final y apaga la demo si el portal respondiera por la IP pública.
# Después de instalar:  soa-demo estado | actualizar | enlace | reiniciar | nuevo-enlace | logs | apagar | encender | desinstalar
set -euo pipefail

HORAS="${HORAS:-48}"
BASE=/opt/soa-p01
APP="$BASE/app"
CONF=/etc/soa-p01
USUARIO=soa-demo
ORIGEN="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"

msg() { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
falla() { printf '\n\033[1;31mERROR: %s\033[0m\n' "$*" >&2; exit 1; }
azar() { od -An -N"$1" -tx1 /dev/urandom | tr -d ' \n'; }

[ "$(id -u)" -eq 0 ] || falla "Ejecuta este script como root (o con sudo)."
command -v systemctl >/dev/null || falla "Este VPS no usa systemd."
[ -f "$ORIGEN/start.js" ] || falla "No encuentro start.js en $ORIGEN."
[[ "$HORAS" =~ ^[0-9]+$ ]] || falla "HORAS debe ser un número entero."
for p in curl tar sha256sum ss od; do
  command -v "$p" >/dev/null || falla "Falta '$p'. Instálalo con: apt-get update && apt-get install -y curl tar coreutils iproute2"
done

DISPONIBLE_MB=$(awk '/MemAvailable/ {print int($2/1024)}' /proc/meminfo)
if [ "${DISPONIBLE_MB:-0}" -lt 500 ]; then
  falla "Hay solo ${DISPONIBLE_MB} MB de RAM disponibles; la demo necesita ~150 MB y se deja margen para OpenClaw y apuestas. No se instaló nada."
fi

case "$(uname -m)" in
  x86_64) NARCH=x64; CARCH=amd64 ;;
  aarch64|arm64) NARCH=arm64; CARCH=arm64 ;;
  *) falla "Arquitectura no soportada: $(uname -m)" ;;
esac

# 0. Si ya estaba instalada, se detiene antes de reinstalar
systemctl stop soa-p01-apagado.timer soa-p01-tunel.service soa-p01-web.service >/dev/null 2>&1 || true
systemctl reset-failed soa-p01-apagado.timer soa-p01-apagado.service >/dev/null 2>&1 || true

# 1. Usuario sin privilegios y carpetas
msg "Preparando el usuario $USUARIO y la carpeta $BASE"
id "$USUARIO" >/dev/null 2>&1 || useradd --system --home-dir "$BASE/home" --shell /usr/sbin/nologin "$USUARIO"
case "$(id -u "$USUARIO")" in 1000|1500|10001) falla "El usuario $USUARIO tomó un UID que usan otros sistemas del VPS; revisar antes de seguir." ;; esac
mkdir -p "$BASE/bin" "$BASE/home" "$CONF"

# 2. Node 22 propio de la demo (no reemplaza el Node del VPS)
msg "Node 22 propio de la demo"
if [ ! -x "$BASE/node/bin/node" ]; then
  SUMAS=$(curl -fsSL https://nodejs.org/dist/latest-v22.x/SHASUMS256.txt)
  LINEA=$(printf '%s\n' "$SUMAS" | grep -E " node-v22\.[0-9.]+-linux-$NARCH\.tar\.gz$" | head -n1 || true)
  [ -n "$LINEA" ] || falla "No se encontró Node 22 para linux-$NARCH."
  ARCHIVO=$(awk '{print $2}' <<<"$LINEA")
  curl -fsSL -o "/tmp/$ARCHIVO" "https://nodejs.org/dist/latest-v22.x/$ARCHIVO"
  (cd /tmp && printf '%s\n' "$LINEA" | sha256sum -c --quiet -) || falla "La descarga de Node no pasó la verificación SHA-256."
  rm -rf "$BASE/node" && mkdir -p "$BASE/node"
  tar -xzf "/tmp/$ARCHIVO" -C "$BASE/node" --strip-components=1
  rm -f "/tmp/$ARCHIVO"
fi
echo "Node $("$BASE/node/bin/node" -v)"

# 3. cloudflared (túnel rápido de Cloudflare: gratis, sin cuenta, sin abrir puertos)
msg "cloudflared"
if [ ! -x "$BASE/bin/cloudflared" ]; then
  curl -fsSL -o "$BASE/bin/cloudflared" "https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-$CARCH"
  chmod 755 "$BASE/bin/cloudflared"
fi
"$BASE/bin/cloudflared" --version

# 4. Copia del prototipo
msg "Copiando el prototipo a $APP"
if [ "$ORIGEN" != "$APP" ]; then
  rm -rf "$APP" && mkdir -p "$APP"
  tar -C "$ORIGEN" --exclude=./data --exclude=./node_modules -cf - . | tar -C "$APP" -xf -
fi
chown -R "$USUARIO:$USUARIO" "$BASE/home" "$APP"

# Clon de git del que sale la demo (lo usa "soa-demo actualizar")
REPO=""
if command -v git >/dev/null && git -C "$ORIGEN" rev-parse --show-toplevel >/dev/null 2>&1; then
  REPO=$(git -C "$ORIGEN" rev-parse --show-toplevel)
  printf '%s\n' "$REPO" >"$CONF/repo"
  git -C "$REPO" log -1 --format='%h · %ad · %s' --date=format:'%d/%m %H:%M' >"$CONF/version"
  echo "Versión: $(cat "$CONF/version")"
else
  rm -f "$CONF/repo"; echo "Versión: copia sin git (soa-demo actualizar no estará disponible)" >"$CONF/version"
fi

# 5. Puertos libres (portal + 11 componentes internos). El 3000 no se usa: lo publica OpenClaw.
libre() { ! ss -tln "sport = :$1" | tail -n +2 | grep -q .; }
PUERTO=""; PBASE=""
for par in "3300 4300" "3600 4600" "3900 4900" "5300 5400"; do
  read -r p b <<<"$par"; ok=1
  libre "$p" || ok=0
  for i in $(seq 1 11); do libre $((b + i)) || ok=0; done
  if [ "$ok" -eq 1 ]; then PUERTO=$p; PBASE=$b; break; fi
done
[ -n "$PUERTO" ] || falla "Los puertos 3300/3600/3900/5300 (y sus internos) están ocupados."
echo "Portal en 127.0.0.1:$PUERTO, componentes internos en $((PBASE + 1))-$((PBASE + 11))"

# 6. Configuración (contraseña de prueba y secretos generados en el propio VPS)
CLAVE="${CLAVE:-}"
if [ -z "$CLAVE" ] && [ -f "$CONF/demo.env" ]; then CLAVE=$(grep '^DEMO_PASSWORD=' "$CONF/demo.env" | cut -d= -f2- || true); fi
[ -n "$CLAVE" ] || CLAVE="Grupo6-$(azar 3)"
umask 027
cat >"$CONF/demo.env" <<EOF
PORT=$PUERTO
INTERNAL_PORT_BASE=$PBASE
DEMO_PASSWORD=$CLAVE
JWT_SECRET=$(azar 32)
SERVICE_CLIENT_SECRET=$(azar 32)
DATA_KEY=$(azar 32)
RATE_LIMIT_POR_MIN=1200
LOG_STDOUT=0
HOST=127.0.0.1
EOF
chown root:"$USUARIO" "$CONF/demo.env"; chmod 640 "$CONF/demo.env"
umask 022

# 7. Servicios del sistema
msg "Creando los servicios soa-p01-web y soa-p01-tunel"
cat >/etc/systemd/system/soa-p01-web.service <<EOF
[Unit]
Description=Demo SOA P-01 (Grupo 6): portal y 11 componentes
After=network-online.target

[Service]
User=$USUARIO
WorkingDirectory=$APP
EnvironmentFile=$CONF/demo.env
ExecStart=$BASE/node/bin/node --disable-warning=ExperimentalWarning start.js
Restart=always
RestartSec=3
# Solo conexiones locales: desde internet se entra únicamente por el túnel
IPAddressDeny=any
IPAddressAllow=localhost
# Topes para no quitarle recursos a OpenClaw, memory-api, apuestas ni riachuelo (1 vCPU, 3,8 GB)
CPUQuota=70%
MemoryHigh=300M
MemoryMax=450M
NoNewPrivileges=yes
ProtectSystem=strict
ProtectHome=yes
PrivateTmp=yes
ReadWritePaths=$APP $BASE/home

[Install]
WantedBy=multi-user.target
EOF

cat >/etc/systemd/system/soa-p01-tunel.service <<EOF
[Unit]
Description=Túnel de Cloudflare para la demo SOA P-01
After=soa-p01-web.service network-online.target
Wants=network-online.target

[Service]
User=$USUARIO
Environment=HOME=$BASE/home
ExecStart=$BASE/bin/cloudflared tunnel --no-autoupdate --url http://127.0.0.1:$PUERTO
Restart=on-failure
RestartSec=5
CPUQuota=30%
MemoryMax=200M
NoNewPrivileges=yes

[Install]
WantedBy=multi-user.target
EOF

cat >/usr/local/bin/soa-demo <<'EOF'
#!/usr/bin/env bash
# Atajos para manejar la demo SOA P-01 en el VPS
enlace() { journalctl -u soa-p01-tunel -o cat --no-pager 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -n1; }
case "${1:-}" in
  enlace) enlace ;;
  actualizar)
    REPO=$(cat /etc/soa-p01/repo 2>/dev/null || true)
    { [ -n "$REPO" ] && [ -d "$REPO/.git" ]; } || { echo "La demo no se instaló desde un clon de git."; exit 1; }
    echo "Trayendo cambios de GitHub…"
    git -C "$REPO" pull --ff-only || { echo "No se pudo actualizar (mensaje de arriba). La demo sigue con la versión anterior."; exit 1; }
    rm -rf /opt/soa-p01/app && mkdir -p /opt/soa-p01/app
    tar -C "$REPO/prototipo" --exclude=./data --exclude=./node_modules -cf - . | tar -C /opt/soa-p01/app -xf - \
      || { echo "No se pudo copiar la versión nueva; revise el clon y vuelva a ejecutar el instalador."; exit 1; }
    chown -R soa-demo:soa-demo /opt/soa-p01/app
    git -C "$REPO" log -1 --format='%h · %ad · %s' --date=format:'%d/%m %H:%M' >/etc/soa-p01/version
    systemctl restart soa-p01-web
    for _ in $(seq 1 60); do systemctl is-active --quiet soa-p01-web && curl -fsS "http://127.0.0.1:$(grep '^PORT=' /etc/soa-p01/demo.env | cut -d= -f2)/health" >/dev/null 2>&1 && break; sleep 1; done
    echo "Versión en el VPS: $(cat /etc/soa-p01/version)"
    echo "Web reiniciada con los datos de ejemplo. El enlace no cambia: $(enlace)" ;;
  estado)
    for s in soa-p01-web soa-p01-tunel; do printf '%-15s %s\n' "$s" "$(systemctl is-active "$s")"; done
    echo "Versión:     $(cat /etc/soa-p01/version 2>/dev/null)"
    echo "Enlace:      $(enlace)"
    echo "Contraseña:  $(grep '^DEMO_PASSWORD=' /etc/soa-p01/demo.env | cut -d= -f2-)"
    echo "Usuarios:    docente01, tutor014, tutor020, orienta01, director01, admin01"
    systemctl list-timers soa-p01-apagado.timer --no-pager 2>/dev/null | sed -n '1,2p' ;;
  reiniciar) systemctl restart soa-p01-web && echo "Web reiniciada con los datos de ejemplo. El enlace no cambia." ;;
  nuevo-enlace) systemctl restart soa-p01-tunel; sleep 10; echo "Enlace nuevo: $(enlace)" ;;
  logs) journalctl -u soa-p01-web -u soa-p01-tunel -n 60 --no-pager ;;
  encender) systemctl start soa-p01-web soa-p01-tunel; sleep 10; echo "Enlace: $(enlace)" ;;
  apagar) systemctl stop soa-p01-apagado.timer soa-p01-tunel soa-p01-web 2>/dev/null; echo "Demo apagada." ;;
  desinstalar)
    systemctl stop soa-p01-apagado.timer soa-p01-tunel soa-p01-web 2>/dev/null
    rm -f /etc/systemd/system/soa-p01-web.service /etc/systemd/system/soa-p01-tunel.service
    systemctl daemon-reload; rm -rf /opt/soa-p01 /etc/soa-p01; userdel soa-demo 2>/dev/null
    rm -f /usr/local/bin/soa-demo; echo "Demo eliminada del VPS." ;;
  *) echo "Uso: soa-demo estado | actualizar | enlace | reiniciar | nuevo-enlace | logs | encender | apagar | desinstalar" ;;
esac
EOF
chmod 755 /usr/local/bin/soa-demo

systemctl daemon-reload
INICIO=$(date '+%Y-%m-%d %H:%M:%S')

# 8. Encender la web y esperar a que responda
msg "Encendiendo la web"
systemctl start soa-p01-web
for _ in $(seq 1 60); do curl -fsS "http://127.0.0.1:$PUERTO/health" >/dev/null 2>&1 && break; sleep 1; done
if ! curl -fsS "http://127.0.0.1:$PUERTO/health" >/dev/null 2>&1; then
  journalctl -u soa-p01-web -n 40 --no-pager || true
  falla "La web no respondió en 60 s (arriba están sus últimos mensajes)."
fi
echo "Web encendida."

# Comprobación: el portal NO debe responder por la IP pública (UFW está desactivado en este VPS)
for IPPUB in $(hostname -I 2>/dev/null); do
  case "$IPPUB" in 127.*|172.*|10.*|192.168.*|*:*) continue ;; esac   # solo IPv4 pública (el portal escucha en IPv4)
  if curl -s --max-time 3 -o /dev/null "http://$IPPUB:$PUERTO/health"; then
    systemctl stop soa-p01-web
    falla "El portal respondió por la IP pública $IPPUB: el bloqueo no funcionó. Se apagó por seguridad."
  fi
done
echo "Comprobado: el portal no responde por la IP pública."

# 9. Abrir el túnel y leer el enlace
msg "Abriendo el túnel"
systemctl start soa-p01-tunel
ENLACE=""
for _ in $(seq 1 60); do
  ENLACE=$(journalctl -u soa-p01-tunel --since "$INICIO" -o cat --no-pager 2>/dev/null | grep -oE 'https://[a-z0-9-]+\.trycloudflare\.com' | tail -n1 || true)
  [ -n "$ENLACE" ] && break; sleep 1
done
[ -n "$ENLACE" ] || { journalctl -u soa-p01-tunel -n 30 --no-pager || true; falla "El túnel no entregó un enlace."; }

ESTADO="sin comprobar"
for _ in $(seq 1 30); do
  CODIGO=$(curl -s -o /dev/null -w '%{http_code}' --max-time 5 "$ENLACE/health" || true)
  if [ "$CODIGO" = "200" ]; then ESTADO="responde (200)"; break; fi
  sleep 2
done

# 10. Apagado automático
APAGA="no se apaga sola"
if [ "$HORAS" -gt 0 ]; then
  systemd-run --quiet --unit=soa-p01-apagado --on-active="${HORAS}h" /bin/systemctl stop soa-p01-tunel.service soa-p01-web.service
  APAGA="se apaga sola el $(TZ=America/Lima date -d "+$HORAS hours" '+%d/%m/%Y a las %H:%M') (hora de Perú)"
fi

cat <<EOF

=====================================================================
  Demo SOA P-01 encendida en el VPS
  Enlace:      $ENLACE   ($ESTADO)
  Usuarios:    docente01, tutor014, tutor020, orienta01, director01, admin01
  Contraseña:  $CLAVE
  Apagado:     $APAGA
  Versión:     $(cat "$CONF/version")
  Comandos:    soa-demo estado | actualizar | enlace | reiniciar | nuevo-enlace | logs | apagar | desinstalar
  Ojo: si se reinicia el túnel o el VPS, el enlace cambia (ver con: soa-demo enlace).
=====================================================================
EOF
