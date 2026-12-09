# Fuente del guion de demostración

| Archivo | Qué hace |
|---|---|
| `contenido.py` | **El texto de la guía**: `PARTE1` (capítulos para entender el sistema desde cero, en HTML), `ESCENAS` (captura, “Lo que estás viendo”, “Lo que haces”, “Lo que dices”, notas), `PREGUNTAS`, `GLOSARIO`, preparación, cierre y plan B. Para cambiar lo que se dice, editar aquí. |
| `generar.py` | Arma el HTML y lo imprime a PDF (A4 vertical, letra grande) en `../Guion_demostracion_P01.pdf`. |
| `capturas.js` + `base.js` | Recorren la demo con Playwright en dos ventanas (Administración y el perfil que actúa) y guardan las capturas anotadas en `img/`. |
| `img/` | Capturas usadas por el PDF. |

## Regenerar

1. Solo cambió el texto: `python3 generar.py` (necesita Node con `playwright` y Chrome; con `CHROME_PATH` se usa el Chrome del sistema).
2. Cambió el portal: encender la web (`cd prototipo && $env:DEMO_PASSWORD="UnaClaveDelGrupo"; npm start`), luego `node capturas.js` (deja `.png` en `img/`; borrar los `.jpg` viejos) y después `python3 generar.py`.
3. Opcional, para usar la tipografía del portal: en esta carpeta, `npm i @fontsource/barlow @fontsource/barlow-semi-condensed --prefix fonts`.
4. Revisar el PDF página por página y registrar el cambio en `contexto/06_bitacora.md`.
