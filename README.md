# SOA Grupo 6 · Seguimiento de estudiantes en riesgo escolar (P-01)

Proyecto Final del curso **Arquitectura Orientada al Servicio** (docente: Custodio Loyola, Cristian Max). Caso: I.E. Mayor FAP René García Castellano, Ica, 2026. Entrega: jueves 10/12/2026, 1:30 p. m.

Prototipo **funcional** del proceso P-01 diseñado en APF1–APF3. El docente registra los datos del periodo, el sistema evalúa el riesgo, abre un caso con responsable y plazo, avisa al tutor y hace el seguimiento hasta cerrar o derivar el caso. Son 11 componentes que se comunican por HTTP y eventos, cada uno con su propia base de datos. Todos los datos son ficticios.

## Qué hay en el repositorio

| Ruta | Contenido |
|---|---|
| [`prototipo/`](prototipo/README.md) | Código ejecutable (Node.js 22, sin dependencias): gateway, SRV-01..08, orquestador (ORQ), mensajería (BUS), colector de logs (OBS) y portal web. Su README es la **guía de ejecución**. |
| [`contexto/manual/Manual_SOA_P01_Grupo6.pdf`](contexto/manual/Manual_SOA_P01_Grupo6.pdf) | **Manual de usuario y técnico** (36 páginas): cada pantalla con capturas anotadas, más la arquitectura, el orquestador, las decisiones y la operación. |
| [`contexto/`](contexto/00_LEEME.md) | Todo el contexto del proyecto: pauta y rúbrica, diseño APF3, decisiones, **estado y plan**, bitácora, túnel y prompts de agentes auditores. Empezar por `00_LEEME.md`. |
| [`documentacion/Guia_entender_el_sistema_P01.pdf`](documentacion/Guia_entender_el_sistema_P01.pdf) | **Guía no técnica** (14 páginas): propósito, personas, recorrido de un caso, reglas, requerimientos y funciones. También en `contexto/`. |
| [`documentacion/Guion_exposicion_web_P01.pdf`](documentacion/Guion_exposicion_web_P01.pdf) | **Guion para exponer la web** (20 páginas): recorrido pantalla por pantalla con capturas marcadas en rojo y qué decir en cada punto (ingreso y lógica del caso → docente → tutor → orientación → dirección → administrador). También en `contexto/`. |
| `render.yaml` | Blueprint para publicar en Render (un Web Service gratuito, raíz `prototipo`). |

## Ejecutar en otra computadora

1. Instalar **Node.js 22.13 o superior** (https://nodejs.org, versión LTS). No hace falta `npm install`: el proyecto no tiene dependencias.
2. Clonar y arrancar:
   ```bash
   git clone https://github.com/Oscar20024/soa-grupo6-seguimiento-riesgo-escolar.git
   cd soa-grupo6-seguimiento-riesgo-escolar/prototipo
   npm start            # → http://localhost:3000
   ```
3. Esperar la línea `[semilla] Datos de demostración cargados…` y abrir http://localhost:3000.
4. Ingresar con `docente01`, `tutor014`, `tutor020`, `orienta01`, `director01` o `admin01`. La contraseña local por defecto es `demo2026`; la pantalla de ingreso la muestra como ayuda.

Otros comandos (dentro de `prototipo/`):

| Comando | Para qué |
|---|---|
| `npm test` | 15 pruebas de extremo a extremo (~25 s) |
| `npm run start:separado` | Cada componente en su propio proceso |
| `npm run tunel` | Windows: compartir por Internet con Cloudflare (ver `contexto/08_ejecucion_por_tunel.md`) |

Si algo no funciona: `node --version` debe decir v22.13 o superior. Si el puerto 3000 está ocupado por un servidor anterior, ciérrelo (`Ctrl + C`, o en Windows `Get-Process node | Stop-Process -Force`) y vuelva a ejecutar `npm start`.

## Estado (02/12/2026)

- ✅ Prototipo completo y probado (15/15 pruebas), portal v0.4, manual en PDF, túnel.
- 🔎 Auditoría del portal del 02/12: `contexto/09_auditoria_web_2026-12-02.md`. Cómo exponer la web: `contexto/10_guion_exposicion_web.md`.
- ⏳ Falta: publicar en Render, contratos OpenAPI/AsyncAPI, evidencias, BPMN AS-IS, informe final y presentación.

El detalle y el plan día por día están en [`contexto/05_estado_y_plan.md`](contexto/05_estado_y_plan.md). La historia de cambios está en [`contexto/06_bitacora.md`](contexto/06_bitacora.md).

## Continuar con un asistente de IA

Abrir esta carpeta (o el Project “SOA”) y escribir: *“Lee `contexto/00_LEEME.md`, `05_estado_y_plan.md` y `06_bitacora.md` y continúa con el siguiente punto del plan. Actualiza el contexto al terminar.”*

## Integrantes

Bustamante Pillaca, Mayra Carolina · Gutierrez Rojas, Oscar Antonio · Ramirez Gutierrez, Diego Kevin.

No se incluyen credenciales reales ni datos personales de estudiantes. `demo2026` es una contraseña ficticia solo para los usuarios de prueba.
