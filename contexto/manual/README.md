# Manual de usuario y técnico (PDF)

- El PDF está en **`documentacion/05_Guia_de_Ejecucion/Manual_SOA_P01_Grupo6.pdf`** (desde el 08/12/2026 todos los PDF viven en `documentacion/`): **46 páginas, portal v0.5** (regenerado el 09/12/2026 por la noche: ingreso típico con escudo, contraseña olvidada y cuenta nueva, solicitar cuenta, Soporte y ayuda, Estudiantes → Cambiar tutor, Cuentas y Mesa de ayuda del administrador; antes: sin reloj del proceso ni Vista técnica, Trazabilidad por lista, Reiniciar solo para el administrador). Aquí queda solo la fuente.
  - **Parte A**, uso del portal por rol (docente, tutor, orientación, equipo directivo, administración), con 30 capturas reales anotadas con recuadros y flechas rojas numeradas. Incluye la ruta del caso, el cambio de rol (“Trabajar como”), el cierre del caso por orientación, la pantalla Estudiantes con la asignación de tutor y las descargas para Excel.
  - **Parte B**, guía técnica: arquitectura, orquestador, decisiones, recorrido de una carga, contratos, confiabilidad, seguridad, errores E-01..E-08, operación, túnel, Render y límites.
- `fuente/`:
  - `manual.html`, `portada.html` y `estilo.css`: el contenido del manual.
  - `img/`: las capturas.
  - `capturas.js` (Playwright): reinicia los datos, recorre los perfiles, dibuja las anotaciones y toma las capturas.
  - `generar.js`: pasa el HTML a PDF con Chromium y une la portada con pypdf.

## Regenerar (si cambia el portal)

1. `cd prototipo && npm start` (puerto 3000) y en la otra terminal la misma `DEMO_PASSWORD` (por defecto `demo2026`).
2. En otra terminal: `node contexto/manual/fuente/capturas.js`.
   - Necesita Playwright (`npm i -g playwright` o en el proyecto) y Chrome. Con `CHROME_PATH` se usa el Chrome del sistema.
   - El script reinicia los datos antes de empezar.
3. Si cambió una pantalla, ajustar los selectores y las leyendas en `capturas.js` y `manual.html`.
4. `node contexto/manual/fuente/generar.js`. Necesita Python con `pypdf` y deja el PDF directamente en `documentacion/05_Guia_de_Ejecucion/`.
5. Revisar el PDF página por página: ninguna leyenda debe quedar sola en una página.
