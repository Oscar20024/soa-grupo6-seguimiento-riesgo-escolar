# Manual de usuario y técnico (PDF)

- `Manual_SOA_P01_Grupo6.pdf`: 36 páginas. **Parte A**, uso del portal por rol (docente, tutor, orientación, equipo directivo, administración), con capturas reales anotadas con recuadros y flechas rojas numeradas. **Parte B**, guía técnica (arquitectura, orquestador, decisiones, recorrido de una carga, contratos, confiabilidad, seguridad, errores E-01..E-08, operación, túnel, Render y límites).
- `fuente/`: HTML y CSS del manual, 28 capturas (`img/`), `capturas.js` (Playwright: levanta el portal, recorre los perfiles, dibuja las anotaciones y toma las capturas) y `generar.js` (HTML → PDF con Chromium y une la portada con pypdf).

## Regenerar (si cambia el portal)
1. `cd prototipo && npm start` con `DEMO_PASSWORD=demo2026` (puerto 3000).
2. `node contexto/manual/fuente/capturas.js` (necesita Playwright y Chrome; ajustar en el script la ruta de `require` de Playwright y la del CSV `lote_con_errores_E-02.csv`). El script reinicia los datos antes de empezar.
3. `node contexto/manual/fuente/generar.js` (necesita Python con `pypdf`).
4. Revisar el PDF página por página: que ninguna leyenda quede sola en una página.
