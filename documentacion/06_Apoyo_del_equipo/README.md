# 06 · Apoyo del equipo (no se entrega)

Material para entender el sistema y preparar la exposición.

| Archivo | Para qué sirve |
|---|---|
| **`Guion_rapido_exposicion_P01.pdf`** | **Guion rápido de la demostración en vivo** (15 páginas, letra grande, ≈ 9 min + 1,5 opcional): antes de empezar, y 6 escenas con lo que haces, lo que dices y capturas reales: docente envía datos → tutor atiende un caso → tutor deriva otro a psicología → orientación atiende y cierra → dirección supervisa y asigna tutor → administración (incidente, trazabilidad, auditoría) → (opcional) cuentas: crear un tutor de reemplazo, activarlo con su código y entrar con él; cierre y plan B. Recorrido probado de punta a punta el 09/12/2026. |
| **`Guion_demostracion_P01.pdf`** | **Entender y presentar el prototipo P-01** (45 páginas, A4 vertical, lenguaje simple para quien ve el proyecto por primera vez). Parte 1: el sistema explicado desde cero (problema, perfiles, historia de un caso, reglas, plazos, SOA con analogías, fallas, seguridad, real vs. de prueba). Parte 2: las 11 escenas de la demo con captura, lo que estás viendo, lo que haces y lo que dices. Parte 3: preguntas, glosario y plan B. Versión del 09/12/2026. |
| `Guion_exposicion_web_P01.pdf` | Guion anterior de la exposición web (20 páginas, 02/12). Lo reemplaza el guion de demostración. |
| `Guia_entender_el_sistema_P01.pdf` | Guía no técnica (14 páginas): propósito, personas, recorrido de un caso, reglas y funciones. |
| `fuente_guion_demostracion/` | Fuente para regenerar el guion de demostración (ver su README). |
| `fuente_guion_rapido/` | Fuente del guion rápido: `capturar.js` recorre la demo completa en un navegador y guarda las capturas (sirve también de **ensayo automático**: falla si algún paso no funciona; `DEMO_PASSWORD=... node capturar.js`), y `generar.py` arma el PDF. |
