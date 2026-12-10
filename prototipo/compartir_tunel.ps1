# Compartir el prototipo por Internet con un túnel rápido de Cloudflare.
# Uso (PowerShell, dentro de la carpeta prototipo):
#   npm run tunel                         -> contraseña por defecto del grupo
#   powershell -ExecutionPolicy Bypass -File .\compartir_tunel.ps1 -Clave "OtraClave"
# Deja abiertas las dos ventanas mientras otros prueban. Ctrl+C en ambas para terminar.
param(
  [string]$Clave = "UnaClaveDelGrupo",
  [int]$Puerto = 3000
)
$ErrorActionPreference = "Continue"
Set-Location $PSScriptRoot

function Recargar-Path {
  $env:Path = [Environment]::GetEnvironmentVariable("Path", "Machine") + ";" + [Environment]::GetEnvironmentVariable("Path", "User")
}

# 1. VS Code no ve los programas recién instalados: se recarga la ruta.
Recargar-Path

# 2. Instalar cloudflared si falta.
if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
  Write-Host "Instalando cloudflared (una sola vez)..." -ForegroundColor Yellow
  winget install --id Cloudflare.cloudflared --accept-source-agreements --accept-package-agreements
  Recargar-Path
  if (-not (Get-Command cloudflared -ErrorAction SilentlyContinue)) {
    Write-Host "No se encontró cloudflared. Cierre VS Code, ábralo de nuevo y repita." -ForegroundColor Red
    exit 1
  }
}

# 3. Levantar el portal en otra ventana (si el puerto ya está ocupado, se usa el servidor que ya corre).
$ocupado = Get-NetTCPConnection -LocalPort $Puerto -State Listen -ErrorAction SilentlyContinue
if ($ocupado) {
  Write-Host "Ya hay un servidor en el puerto $Puerto. Se compartirá ese (su contraseña es la que se definió al iniciarlo)." -ForegroundColor Yellow
  Write-Host "Para empezar de cero: cierre esa ventana o ejecute  Get-Process node | Stop-Process -Force  y vuelva a correr este script." -ForegroundColor Yellow
} else {
  Write-Host "Iniciando el portal en una ventana nueva..." -ForegroundColor Cyan
  # La contraseña pasa por variable de entorno (no dentro del comando), así una comilla en la clave no rompe nada.
  # HOST=127.0.0.1: el portal solo se alcanza por el túnel, no desde la Wi-Fi del aula. Límite de solicitudes más alto
  # porque por el túnel varias personas comparten las cuentas de prueba (auditoría 09/12).
  $env:DEMO_PASSWORD = $Clave; $env:PORT = "$Puerto"; $env:HOST = "127.0.0.1"; $env:RATE_LIMIT_POR_MIN = "1200"
  Start-Process powershell -ArgumentList "-NoExit", "-Command", "npm start" -WorkingDirectory $PSScriptRoot
}

# 4. Esperar a que el portal responda.
$listo = $false
for ($i = 0; $i -lt 60; $i++) {
  # 127.0.0.1 y no "localhost": en Windows "localhost" puede ir primero por IPv6 (::1) y el portal escucha en IPv4.
  try { Invoke-WebRequest "http://127.0.0.1:$Puerto/health" -UseBasicParsing -TimeoutSec 2 | Out-Null; $listo = $true; break }
  catch { Start-Sleep -Seconds 1 }
}
if (-not $listo) {
  Write-Host "El portal no respondió en 60 s. Revise la otra ventana (si se cerró o muestra un error, vuelva a correr este script)." -ForegroundColor Red
  exit 1
}
Write-Host "Portal listo en http://localhost:$Puerto" -ForegroundColor Green

# 5. Abrir el túnel y mostrar solo el enlace (también se copia al portapapeles).
Write-Host "Abriendo el túnel (tarda unos segundos)..." -ForegroundColor Cyan
$avisado502 = $false
& cloudflared tunnel --url "http://127.0.0.1:$Puerto" 2>&1 | ForEach-Object {
  $linea = "$_"
  if ($linea -match '(https://[a-z0-9-]+\.trycloudflare\.com)') {
    $url = $Matches[1]
    try { Set-Clipboard -Value $url } catch {}
    Write-Host ""
    Write-Host "  ENLACE PARA COMPARTIR (copiado al portapapeles):" -ForegroundColor Green
    Write-Host "  $url" -ForegroundColor Green
    Write-Host ""
    if ($ocupado) { Write-Host "  Contraseña: la del servidor que ya estaba corriendo" } else { Write-Host "  Contraseña: $Clave" }
    Write-Host "  Usuarios: docente01, tutor014, tutor020, orienta01, director01, admin01"
    Write-Host "  Si no abre al instante, espere 30 s y recargue. Ctrl+C para cerrar el túnel."
    Write-Host ""
  } elseif ($linea -match 'Unable to reach the origin service') {
    # Error 502 en el navegador: el túnel funciona, pero la web ya no está encendida en esta PC.
    if (-not $avisado502) {
      Write-Host ""
      Write-Host "  El enlace da 'Bad gateway' (502): la web no está encendida en el puerto $Puerto." -ForegroundColor Red
      Write-Host "  No cierre esta ventana. En OTRA terminal:  `$env:DEMO_PASSWORD='$Clave'; npm start" -ForegroundColor Yellow
      Write-Host "  Cuando diga 'listo en http://localhost:$Puerto', recargue el mismo enlace." -ForegroundColor Yellow
      Write-Host ""
      $avisado502 = $true
    }
  } elseif ($linea -match ' ERR ') {
    Write-Host $linea -ForegroundColor Red
  }
}
