# 01 · El proyecto

## Datos generales

- **Curso:** Arquitectura Orientada al Servicio — Facultad de Ingeniería, Ingeniería de Sistemas e Informática.
- **Docente:** Custodio Loyola, Cristian Max.
- **Grupo 6:** Bustamante Pillaca, Mayra Carolina (U22216998) · Gutierrez Rojas, Oscar Antonio (U20217239) · Ramirez Gutierrez, Diego Kevin (U22224423).
- **Título:** “Diseño de una arquitectura orientada a servicios para la integración y gestión del seguimiento de estudiantes en riesgo escolar en la I.E. Mayor FAP René García Castellano, Ica - 2026”.
- **Evaluación actual:** Proyecto Final (Semana 18), 40 % del promedio, sobre 20 puntos. Ventana de entrega: martes 24/11/2026 4:41 p. m. → **jueves 10/12/2026 1:30 p. m.**

## Organización y problema

- Colegio de la Fuerza Aérea del Perú en Ica; usa **Cubicol** como plataforma académica de los Colegios FAP.
- Actores: docente/administrativo (carga lotes), **tutor** (usuario principal), orientación (psicología/convivencia), equipo directivo, administrador del sistema. Estudiantes y familias **no** acceden a la plataforma.
- Problema (APF1): asistencia, rendimiento, alertas, casos e intervenciones se registran en medios independientes y manuales → duplicidad, demoras, alertas sin responsable ni plazo, sin historial centralizado, reportes manuales, dependencia directa entre funciones.
- Problema tecnológico: falta de **interoperabilidad** entre capacidades de negocio → solución SOA + BPM.

## Objetivos

- **General:** diseñar una arquitectura orientada a servicios que integre la información académica y los procesos de alerta, gestión de casos, intervención y seguimiento, para mejorar la atención y la trazabilidad de estudiantes en riesgo (Ica, 2026).
- **Específicos (APF3):** modelar P-01 en BPMN 2.0; actualizar la arquitectura; justificar la coordinación; mecanismos de confiabilidad; controles de seguridad; monitoreo y trazabilidad.
- **Para el Proyecto Final** se agrega en la práctica: *implementar y validar un prototipo del flujo principal* (antes era recomendación del APF3, sección 13.2.1).

## Proceso P-01

Identificación, atención y seguimiento de estudiantes en riesgo escolar. Inicia con la carga del lote académico (o corte semanal) y termina cuando la evaluación queda sin riesgo, o el caso se cierra por mejora sostenida o se escala a orientación/dirección.

Indicadores del proceso: tiempo desde la alerta hasta la primera atención; % de casos atendidos en plazo; % cerrados con mejora; casos escalados por periodo.

## Alcance y supuestos

- Alcance académico: proceso P-01 y los servicios que lo soportan.
- Fuera de alcance: integración real con Cubicol o SIAGIE (requiere interfaz autorizada), acceso de estudiantes/familias, atención psicológica en sí.
- Datos ficticios; umbrales RN-03..RN-10 preliminares (validar con tutoría y orientación).
- Cumplimiento: Ley N.° 29733 y su reglamento (D. S. 016-2024-JUS) — datos de menores.

## Evolución APF1 → APF2 → APF3 → Final

| | APF1 | APF2 | APF3 | Proyecto Final |
|---|---|---|---|---|
| Enfoque | Problema y propuesta inicial | Diseño detallado | Integración BPM–SOA | Consolidación + **prototipo verificable** |
| Servicios | 7 | 8 (SRV-01..08) | Mismos 8 con operaciones y eventos | Mismos 8 **implementados** + ORQ, BUS, Gateway, OBS |
| Coordinación | — | ORQ + BUS, híbrido | Justificada por interacción | Demostrada en ejecución |
| Confiabilidad | Respaldos | E-01..E-05 | Política por interacción, outbox, E-06..E-08 | E-01, E-02, E-03, E-04, E-05, E-06, E-07 **probados** |
| Seguridad | Usuario/rol/HTTPS | OIDC, JWT | Matriz rol–operación, secretos | JWT, rol por ruta + por objeto, cifrado AES-256, bitácora inmutable |
| Monitoreo | Auditoría | Correlation ID | Logs, trazas, métricas, tablero | Correlation ID extremo a extremo + colector + métricas |
| Observación del APF3 | | | El prototipo quedó como recomendación | Se cumple en el Final |
