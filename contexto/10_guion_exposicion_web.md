# 10 · Cómo exponer la página web (guion de demostración)

> **Para estudiar y exponer, usar `documentacion/06_Apoyo_del_equipo/Guion_demostracion_P01.pdf`** (08/12: 11 escenas con capturas del portal, qué pulsar y qué decir, letra grande). La versión anterior para imprimir, `Guion_exposicion_web_P01.pdf`, está en la misma carpeta. En la escena de plazos, adelantar el reloj hasta pasar la fecha del plazo (+4 días y luego +1; con fin de semana de por medio hacen falta 6).

Para la sustentación del Proyecto Final (criterios 5 “Implementación y demostración” y 8 “Sustentación y defensa”, más la evidencia en vivo de los criterios 4, 6 y 7).

## 1. La idea que tiene que quedar

> “No mostramos pantallas: mostramos **un proceso que pasa por 11 componentes reales**. Lo simulado son los datos y los sistemas externos del colegio; la integración entre servicios es real y se puede verificar en vivo.”

La sensación de que “no es funcional para un escenario real” viene de confundir dos cosas. Los **datos** son ficticios, y eso es lo que pide la ley (son menores de edad). Lo que la pauta evalúa es la **lógica de integración**: que los servicios se llamen, fallen, se recuperen y dejen rastro. Eso no está simulado. Díganlo así, sin pedir disculpas, y demuéstrenlo con el Centro de control abierto.

## 2. Preparación

**El día anterior**
1. `git pull`, `cd prototipo`, `npm test` → deben salir **15/15**. Guarden esa salida en una captura (plan B).
2. Ensayen el guion completo una vez con el cronómetro, cada uno su parte.
3. Graben un video de 3 a 4 minutos del guion (por si falla todo el día de la exposición).

**30 minutos antes**
1. Encender por túnel con la **forma recomendada** de `08_ejecucion_por_tunel.md`: terminal 1 `npm start` (con `DEMO_PASSWORD`), terminal 2 `cloudflared tunnel --url http://127.0.0.1:3000`. Esperen `[semilla] Datos de demostración cargados…` y el enlace `https://….trycloudflare.com`. Pruébenlo desde el celular con datos móviles antes de pasarlo al profesor. Si el enlace da **502**, la web se apagó: vuelvan a encenderla en la terminal 1 y recarguen el mismo enlace.
2. Abran **dos ventanas** del navegador:
   - Ventana A (la que se proyecta): perfil que indique cada paso.
   - Ventana B (al costado o en el segundo monitor): **Administración → Centro de control**, para que se vea el diagrama iluminarse mientras se trabaja en la A.
3. En la ventana A: zoom del navegador al 110 %, **Vista técnica apagada** (se enciende solo si el profesor pide ver identificadores), y este guion impreso o en otra pantalla.
4. Pulsen **↺ Reiniciar** para partir de los datos iniciales: 5 casos, uno atendido, uno derivado, una estudiante sin tutor.

## 3. Guion (10 a 12 minutos)

Reparto sugerido: tres bloques de tres pasos, uno por integrante. Ajústenlo a lo que cada uno domina, pero **todos deben poder hacer cualquier paso** (criterio 8).

| # | Tiempo | Perfil | Qué hacer | Qué explicar | Cubre |
|---|---|---|---|---|---|
| 1 | 1 min | Administración | Centro de control: 11/11 componentes y el diagrama. | Portal → API Gateway → orquestador (ORQ) y mensajería (BUS) → 8 servicios. Cada uno es un proceso con su puerto y su base de datos. Solo el gateway es público. | Criterio 3 |
| 2 | 1,5 min | Docente | Sección 3.° B → *Llenar con datos de ejemplo* → *Enviar datos del periodo*. Mirar la ventana B. | SRV-02 valida con SRV-01 (C-01) y publica `lote.procesado`. El ORQ evalúa a cada estudiante: C-01 → C-02 → C-03 → C-04. SRV-06 avisa al tutor. El resultado aparece por eventos (consistencia eventual). | Prueba 1, criterio 5 |
| 3 | 1 min | Docente | Escribir 50 faltas en un estudiante (la tabla lo marca), o *Subir archivo* con el CSV con errores (`prototipo/datos/lote_con_errores_E-02.csv`, o http://localhost:3000/ejemplos/lote_con_errores_E-02.csv). | Si más del 5 % de las filas tiene error, el lote se rechaza con 422 y el detalle de cada fila (RFC 9457). | Prueba 2, criterio 6 |
| 4 | 1,5 min | Tutor de 3.° B | Abrir el caso de “Atender primero”, leer *¿Por qué se abrió este caso?*, registrar una entrevista. Señalar la **ruta del caso**. | C-06 con Idempotency-Key: un doble clic no duplica. SRV-05 cifra el texto (AES-256-GCM) y publica `intervencion.registrada`; el ORQ pasa el caso a En atención y programa la revisión de 15 días. | Criterios 4 y 7 |
| 5 | 2 min | Administración | Activar *No llegan las notas y asistencia*. Con *Ver como* → Docente, enviar 3.° C. Volver: líneas rojas, “Esperando datos”. Desactivar y *Reintentar ahora*. | Timeout 5 s, 3 reintentos (2-4-8 s), circuito abierto 60 s. Nada se pierde: la instancia espera y se reanuda. Distinguir **fallo confirmado** (4xx, no se reintenta) de **resultado desconocido por timeout** (se reintenta con la misma clave). | Prueba 3, criterio 6 |
| 6 | 1 min | Administración → Equipo directivo | Reloj del proceso *+4 días* (recordatorio y aviso a dirección) y *+1 día* (derivación automática). Ver el Panel. | Los temporizadores del BPMN viven en el ORQ: 3 días hábiles (alto) o 5 (medio) y 24 h más para escalar (RN-08, RN-10). | Criterios 2 y 6 |
| 7 | 1 min | Equipo directivo | Estudiantes → Antonella no tiene tutor → *Asignar*. Como Docente, reenviar 3.° C (*Enviar actualización*): se abre su caso. | RN-01: sin tutor no se evalúa. SRV-01 es dueño de la matrícula; el cambio publica `estudiante.tutor_asignado` y queda en la bitácora. | Criterio 3 |
| 8 | 1 min | Orientación | Abrir el caso derivado, registrar una sesión, *Cerrar caso* con el resultado. | Autorización en dos niveles: rol por ruta en el gateway y por objeto en el servicio. El detalle de orientación solo lo ve orientación (Tabla 24). | Criterio 7 |
| 9 | 1,5 min | Administración | Trazabilidad → una operación reciente: registros de varios componentes en orden con +ms. Auditoría: no se puede editar ni borrar. | El Correlation ID nace en el gateway y viaja en HTTP y en los eventos; el de cada estudiante es `<lote>.<código>`, así se ve un alumno o el lote completo. | Prueba 4, criterio 7 |

Cierre (30 s): “Lo que vieron es el proceso P-01 del BPMN funcionando de punta a punta, con sus fallas y su rastro. Para producción se cambian las piezas ligeras por las del diseño objetivo sin cambiar los contratos.”

## 4. Real, simulado y futuro (decirlo antes de que lo pregunten)

| Es real (se ejecuta y se puede verificar) | Está simulado (y por qué) | Queda para producción |
|---|---|---|
| 11 procesos HTTP independientes, cada uno con su base SQLite | Datos de estudiantes: ficticios (Ley 29733, menores) | Integración con Cubicol y SIAGIE (requiere autorización) |
| Contratos C-01..C-06, timeouts, reintentos con espera creciente, circuito, idempotencia | Cubicol → archivo CSV con su adaptador | Flowable en lugar del ORQ ligero |
| Eventos por el BUS con colas por consumidor, reintentos, DLQ y outbox | Correo → adaptador con fallas inyectables | RabbitMQ en lugar del BUS ligero |
| Orquestador con estado persistente, temporizadores y compensación | Reloj del proceso adelantable (para ver plazos en minutos) | Keycloak (OIDC, MFA) en lugar de SRV-08 |
| JWT, rol por ruta + por objeto, cifrado AES-256, bitácora de solo agregado | Fallas activadas desde un panel (para repetirlas a voluntad) | PostgreSQL, Grafana/Loki/Prometheus, TLS interno |
| 15 pruebas automáticas de extremo a extremo | “Ver como” y Reiniciar: ayudas de sustentación, no funciones del producto | — |

## 5. Plan B

- **Se cae internet o el túnel:** sigan en `http://localhost:3000` desde la misma PC, proyectando la pantalla; la web no depende de internet (las fuentes tipográficas caen a las del sistema).
- **El enlace da “Bad gateway” (502):** el túnel está bien y la web se apagó. Enciéndanla otra vez (`npm start`) sin cerrar el túnel y recarguen.
- **Algo se traba a mitad de la demo:** *↺ Reiniciar* (2 segundos) y retomar desde el paso del guion.
- **No arranca la PC:** salida de `npm test` (15/15), capturas del manual PDF y el video grabado.
- **La sesión:** ahora se renueva sola; ya no se cierra a los 15 minutos.

## 6. Preguntas probables (además de las de `05_estado_y_plan.md`)

| Pregunta | Respuesta corta | Dónde mostrarlo |
|---|---|---|
| ¿Esto funcionaría con datos reales? | Sí: el formato de entrada está aislado en un adaptador (`adaptadorCsv.js`); con Cubicol se cambia el adaptador, no los servicios. | Docente → subir CSV |
| ¿Qué pasa si dos eventos llegan desordenados? | Lo encontramos en la auditoría: Reportes recibía la atención antes que el caso. Se resolvió con una proyección idempotente que acepta cualquier orden. | Panel (cifras coherentes con Casos) |
| ¿Quién puede cerrar un caso? | El ORQ por mejora sostenida (RN-09) y orientación en los casos derivados, con motivo. Dirección y tutor no. | Orientación → Cerrar caso |
| Si un profesor es docente y tutor, ¿tiene dos cuentas? | No: una cuenta con dos roles. Trabaja con uno a la vez (“Trabajar como”) y el cambio queda en la bitácora. No todo docente es tutor: `docente01` no puede tomar el rol de tutor (403). | Tutor de 3.° B → Trabajar como → Docente |
| ¿Y si un estudiante no tiene tutor? | No se evalúa (RN-01); el panel avisa y la dirección lo asigna; el siguiente envío lo evalúa. | Estudiantes |
| ¿Cuánto aguanta? | p95 por debajo de 5 ms en local; el umbral del diseño es 1 s. | Centro de control (indicadores) |

## 7. Qué evitar

- Decir “es una simulación” sin aclarar qué parte: suena a maqueta.
- Mencionar Flowable, RabbitMQ o Keycloak como si estuvieran implementados.
- Encender la Vista técnica desde el inicio: llena la pantalla de códigos. Úsenla cuando el profesor pida ver un contrato o un Correlation ID.
- Leer el guion en voz alta: es el apunte del presentador; expliquen con sus palabras.
