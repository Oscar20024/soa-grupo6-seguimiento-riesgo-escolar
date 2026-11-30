# 08 · Compartir el prototipo por túnel (procedimiento repetible)

Sirve para que otras personas (equipo, profesor, docentes del colegio) prueben el portal desde su navegador mientras corre en una PC del grupo. Herramienta: **Cloudflare Quick Tunnel** (`cloudflared`): gratis, sin cuenta, sin abrir puertos. Probado el 2026-11-29 en la PC de Oscar (Windows, VS Code, cloudflared 2026.11.2).

## Forma rápida (script)

```powershell
cd C:\Users\lenovo\Downloads\SOA_Grupo6_contexto_y_prototipo_v0.1\prototipo
npm run tunel
```

El script `prototipo/compartir_tunel.ps1`:
1. recarga el PATH (la terminal de VS Code no ve programas recién instalados);
2. instala `cloudflared` con winget si falta;
3. abre una **ventana nueva** con `npm start` y `DEMO_PASSWORD=UnaClaveDelGrupo` (si el puerto 3000 ya está ocupado, comparte el servidor que ya corre);
4. espera a que `/health` responda;
5. abre el túnel y muestra **solo el enlace**, que además copia al portapapeles, junto con la contraseña y los usuarios.

Otra contraseña: `powershell -ExecutionPolicy Bypass -File .\compartir_tunel.ps1 -Clave "OtraClave"`.

## Forma manual (los comandos que se usaron)

Terminal 1:
```powershell
cd C:\Users\lenovo\Downloads\SOA_Grupo6_contexto_y_prototipo_v0.1\prototipo
$env:DEMO_PASSWORD="UnaClaveDelGrupo"
npm start
```
Esperar la línea `[start] Prototipo SOA P-01 listo en http://localhost:3000`.

Terminal 2:
```powershell
winget install --id Cloudflare.cloudflared          # solo la primera vez
$env:Path = [Environment]::GetEnvironmentVariable("Path","Machine") + ";" + [Environment]::GetEnvironmentVariable("Path","User")
cloudflared tunnel --url http://localhost:3000
```
Copiar la dirección `https://<palabras>.trycloudflare.com` del recuadro “Your quick Tunnel has been created!”.

## Pautas

- **Definir siempre `DEMO_PASSWORD` antes de compartir.** Sin ella, la pantalla de ingreso muestra `demo2026` como ayuda a cualquiera que tenga el enlace.
- El enlace **cambia en cada ejecución**; no se registra en el contexto porque es temporal.
- Mantener las dos ventanas abiertas y la PC sin suspender. Para terminar: Ctrl+C en ambas.
- “↺ Reiniciar datos” afecta a **todos** los que estén probando: avisar antes de usarlo.
- Si recién abierto no carga, esperar ~30 s y recargar.
- Para un enlace fijo (sustentación), usar Render (README, sección 3).

## Problemas vistos y solución

| Síntoma | Causa | Solución |
|---|---|---|
| `cloudflared : El término 'cloudflared' no se reconoce…` justo después de instalar | La terminal de VS Code no recargó el PATH | Línea `$env:Path = …` de arriba, o reiniciar VS Code |
| `winget`: “Se encontró un paquete existente ya instalado” | Ya estaba instalado | Normal; seguir |
| Mensajes INF largos, “Cannot determine default configuration path”, “does not support loading the system root certificate pool” | Avisos informativos de cloudflared | Ignorar; lo importante es el recuadro con el enlace y “Environment is healthy” |
| El túnel no arranca y existe `%USERPROFILE%\.cloudflared\config.yaml` | Los quick tunnels no funcionan con ese archivo | Renombrarlo temporalmente |
| Campos del periodo vacíos o datos antiguos | Seguía corriendo un servidor viejo | `Get-Process node \| Stop-Process -Force` y volver a iniciar |
| PowerShell bloquea el script (“la ejecución de scripts está deshabilitada”) | Directiva de ejecución de Windows | Usar `npm run tunel` (ya incluye `-ExecutionPolicy Bypass`) |
