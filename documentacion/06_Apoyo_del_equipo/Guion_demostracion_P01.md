# Guion de la demostración · Prototipo SOA P-01

**Seguimiento de estudiantes en riesgo escolar · I.E. Mayor FAP René García Castellano (Ica) · Grupo 6**
Tiempo total: unos 15 minutos. **Lo que haces** son los clics en pantalla. **Lo que dices** es el texto para leer o decir con tus palabras.

> **Antes de empezar (5 minutos antes)**
> - Enciende la demo **con el código actualizado**: cierra el servidor (Ctrl + C) y vuelve a ejecutar `npm start`. En el VPS, usa `soa-demo actualizar`. Si el servidor quedó con una versión anterior, *Cuentas* y *Mesa de ayuda* no cargan.
> - Abre el enlace del túnel. Ingresa como **Administración**, pulsa **↺ Reiniciar → Reiniciar** y luego **Salir**.
> - Para cambiar de perfil sin cerrar sesión usa **Ver como**, arriba a la derecha.

---

## 1. Presentación del sistema (1 min)

**Lo que haces:** muestra la pantalla de ingreso con el escudo del colegio.

**Lo que dices:**
- En el colegio, la información académica y el seguimiento de los estudiantes estaban dispersos: hojas de Excel, cuadernos y mensajes. Las alertas no tenían un responsable claro ni un plazo.
- Construimos un prototipo con **arquitectura orientada a servicios** que conecta el registro de datos, la evaluación del riesgo, los casos, las atenciones y el seguimiento.
- Nuestro principio es simple: **ninguna alerta sin responsable**. Cada estudiante en riesgo medio o alto recibe un caso con tutor responsable, plazo e historial.

## 2. Herramientas y tecnologías utilizadas (1,5 min)

**Lo que haces:** muestra la diapositiva de arquitectura. Si quieres, abre *Centro de control* (Administración) para ver el diagrama en vivo.

**Lo que dices:**
- Lo construimos con **Node.js 22, sin librerías externas**, para que el código de cada patrón quede visible. Cada servicio tiene su **propia base de datos SQLite** y los servicios se comunican solo por **HTTP (REST/JSON)** y **eventos**.
- Los contratos están documentados en **OpenAPI** (llamadas) y **AsyncAPI** (eventos). La demo se publica con un **túnel de Cloudflare**.
- Componentes principales:
  - **API Gateway:** es la única puerta de entrada. Recibe las solicitudes, valida el token, aplica el permiso por rol y las distribuye al servicio que corresponde.
  - **ORQ (orquestador):** coordina el proceso P-01 paso a paso: evaluar, abrir el caso, controlar plazos y hacer revisiones cada 15 días.
  - **BUS:** distribuye mensajes y eventos (por ejemplo, *caso.asignado*) con una cola por consumidor, reintentos y una cola de mensajes fallidos (DLQ).
  - **SRV-01 a SRV-08:** ejecutan las funciones especializadas: estudiantes, datos académicos, riesgo, casos, intervenciones, notificaciones, reportes, e identidad y auditoría.
  - **OBS (observabilidad):** recibe los registros de todos los servicios. Permite supervisar las operaciones y reconstruir su recorrido.
- Usamos **coordinación híbrida**. El camino principal lo **orquesta** el ORQ. Los avisos, reportes y la auditoría reaccionan a **eventos** (coreografía): si uno falla, el proceso sigue.

## 3. Inicio de sesión y perfiles (1,5 min)

**Lo que haces:**
1. Señala la pantalla de ingreso: escudo, usuario, contraseña (el ojo la muestra), *Recordar mi usuario*, *¿Olvidó su contraseña?*.
2. Señala el **Ingreso rápido**: Docente, Tutor 3.° B, Tutor 3.° C, Orientación, Dirección y Administración.
3. Entra como **Docente** con un clic.

**Lo que dices:**
- Hay **cinco perfiles** y cada uno ve solo lo que le toca:
  - El **docente** registra los datos del periodo.
  - El **tutor** atiende los casos de su sección.
  - **Orientación** atiende los casos derivados.
  - El **equipo directivo** supervisa todo.
  - El **administrador** ve el funcionamiento técnico, pero no ve datos de los estudiantes.
- El ingreso rápido y *Ver como* son ayudas de demostración. En el uso real, cada persona entra con su usuario.

## 4. Registro de información académica (1,5 min)

**Lo que haces:**
1. En *Datos del periodo*, elige la sección.
2. Pulsa **Llenar con datos de ejemplo** y revisa la tabla: faltas, tardanzas y cursos con nota C.
3. Pulsa **Enviar**.

**Lo que dices:**
- El docente no necesita saber de informática: escribe números en una tabla, o sube un archivo CSV exportado de Excel.
- El sistema **valida mientras escribe**. Si más del 5 % de las filas tiene errores, rechaza la carga y explica cada error (escenario E-02).

## 5. Evaluación y generación de alertas (1 min)

**Lo que haces:** muestra el resultado del envío: quién quedó en riesgo alto, medio o bajo, y la línea *"se avisó a su tutor"*.

**Lo que dices:**
- El **orquestador** recibe la carga y, por cada estudiante, consulta su matrícula y tutor (SRV-01), toma sus indicadores (SRV-02) y pide la evaluación (SRV-03).
- Las reglas acordadas (RN-03 a RN-06) usan el porcentaje de faltas, las tardanzas y los cursos con C.
- Con riesgo medio o alto, **SRV-04 abre un caso** con responsable y plazo: 3 días hábiles si es alto, 5 si es medio. Luego publica el evento *caso.asignado*, y SRV-06 avisa al tutor por la bandeja y por correo.

## 6. Atención y seguimiento (2 min)

**Lo que haces:**
1. **Ver como → Tutor de 3.° B**. Muestra *Mi sección* y la campana de **Avisos**.
2. Abre un caso nuevo: motivo del riesgo, ruta del caso y plazo.
3. **Registrar atención**: tipo *Entrevista*, descripción y acuerdos → **Guardar**.
4. (Opcional) En otro caso, **Derivar a orientación** con un motivo.

**Lo que dices:**
- El tutor ve primero lo más urgente, ordenado por plazo.
- Al registrar la atención, el caso pasa a **En atención** y el orquestador programa una **revisión cada 15 días**. Con dos revisiones sin riesgo y al menos una atención, el caso se **cierra solo** (RN-09).
- Si vence el plazo sin atención, el sistema avisa al tutor y a dirección, y un día después **deriva el caso automáticamente** a orientación (RN-10).

## 7. Gestión directiva y orientación (1,5 min)

**Lo que haces:**
1. **Ver como → Orientación**: *Casos derivados*. Abre el caso, registra la atención especializada y **Cerrar caso** con su motivo.
2. **Ver como → Equipo directivo**: muestra el *Panel* (cifras, embudo "del dato a la atención", casos por sección y por situación).
3. En *Estudiantes*: asigna tutor a quien no tiene, o usa **Cambiar** para pasar un estudiante a otro tutor.

**Lo que dices:**
- Orientación (psicología) recibe los casos derivados y los cierra cuando termina la atención especializada.
- La dirección ve el proceso completo con indicadores en tiempo real. Puede derivar casos y asignar o cambiar tutores. Sin tutor no se evalúa el riesgo (RN-01).

## 8. Seguridad y confidencialidad (1 min)

**Lo que haces:** sin clics. Si quieres, muestra la diapositiva de seguridad.

**Lo que dices:**
- **Autenticación:** el servicio de identidad (SRV-08) entrega un token JWT de 15 minutos que se renueva solo mientras se usa el portal. Las contraseñas se guardan cifradas con scrypt. Tras 10 intentos fallidos, la cuenta se bloquea 1 minuto.
- **Autorización en dos niveles:**
  - El gateway revisa el **rol** en cada ruta.
  - Cada servicio revisa el **objeto**: un tutor solo ve su sección. Si intenta otra, recibe un 403.
- **Datos sensibles:** las atenciones se guardan **cifradas con AES-256-GCM**. El administrador no ve nombres de estudiantes. Todos los datos de la demo son ficticios.

## 9. Trazabilidad y auditoría (1,5 min)

**Lo que haces:**
1. **Ver como → Administración**. Entra en **Trazabilidad**.
2. Escribe el código del estudiante (por ejemplo **0456**) y pulsa Enter.
3. Señala una línea con `contrato=C-04`: el destino, el resultado (201) y la duración en milisegundos.
4. Muestra **Auditoría**.

**Lo que dices:**
- Cada operación lleva un **Correlation ID** que viaja por todas las llamadas y eventos. Con él se reconstruye el recorrido completo: quién llamó a quién, con qué contrato, qué resultado obtuvo y cuánto tardó.
- La **auditoría es inmutable**: la base de datos impide modificar o borrar registros, ni siquiera el administrador puede hacerlo.

## 10. Confiabilidad y pruebas (1,5 min)

**Lo que haces:**
1. En **Centro de control → Pruebas de contingencia**, marca **Mensajería interna caída**. Aparece *Incidente en curso* y el BUS marcado **CON FALLA**.
2. Desmárcala. Aparece *Incidente resuelto* y los avisos pendientes salen solos.

**Lo que dices:**
- **Esta falla la provocamos a propósito; la reacción del sistema es real.**
- Usamos timeouts, reintentos con espera creciente, **circuit breaker** (5 fallos → pausa de 60 s), **idempotencia** (no se duplica un caso aunque la respuesta se pierda), **outbox** (el evento espera si el BUS está caído) y **DLQ**.
- Tenemos **20 pruebas automáticas de extremo a extremo**, todas en verde: flujo exitoso, validación, fallos (E-01, E-03, E-04, E-06, E-07), trazabilidad, seguridad, cuentas, recuperación de contraseña y soporte.

## 11. Nuevo: cuentas, contraseñas y soporte (2 min)

**Lo que haces:**
1. Como Administración, entra en **Cuentas**:
   - Revisa las cifras (activas, por activar, desactivadas, solicitudes).
   - En **Crear una cuenta**, escribe el nombre, elige **Tutor o tutora de aula** y la sección **3.° C**, y pulsa **Crear cuenta**. Aparece el usuario (`tutor021`) y su **código de activación**.
   - Muestra **Desactivar** (pide motivo) y **Reincorporar**, y abajo los **Correos de cuenta enviados**.
2. **Salir**. En el ingreso, pulsa **Activar mi cuenta nueva**: usuario, código y una contraseña propia → **Guardar contraseña**. Ingresa con esa cuenta: entra como tutor de 3.° C.
3. Muestra **Solicitar una cuenta** y **Soporte y ayuda**: preguntas frecuentes, crear un ticket (clave SOP-xxxx) y consultarlo.
4. Como Administración, abre **Mesa de ayuda**: tablero **Por hacer → En curso → Resuelto**.

**Lo que dices:**
- Un docente o tutor nuevo **no se registra solo**: lo da de alta el administrador, o lo aprueba a partir de una solicitud. Así solo entra el personal autorizado.
- Nadie ve la contraseña. La persona la elige con un **código de un solo uso** que le llega al correo: vence en 15 minutos (24 horas si la cuenta es nueva) y se anula tras 5 intentos.
- Si alguien deja el colegio, su cuenta se **desactiva** sin borrar su historial. Si vuelve, se **reincorpora** con el mismo usuario.
- Al crear la cuenta, SRV-08 publica el evento **cuenta.creada** y SRV-01 agrega al tutor a su catálogo **sin que los servicios se llamen entre sí**. Es la coreografía aplicada a una función nueva.
- El soporte registra tickets en una mesa de ayuda que **simula Jira**: el adaptador se puede reemplazar por la API real de Jira sin cambiar el portal.

## 12. Limitaciones y cierre (1 min)

**Lo que haces:** muestra la diapositiva de conclusiones.

**Lo que dices:**
- **Implementado:** gateway, ORQ, BUS, SRV-01 a SRV-08, OBS, la gestión de cuentas y 20 pruebas automáticas.
- **Simulado (y lo declaramos):**
  - Cubicol se reemplaza por archivos CSV.
  - El correo y Jira son adaptadores de prueba.
  - Los datos de los estudiantes son ficticios.
  - Las fallas del Centro de control se provocan a propósito.
  - Usamos componentes ligeros en lugar de Flowable, RabbitMQ y Keycloak.
- **Pendiente:**
  - Retomar instancias tras reiniciar el orquestador (E-08).
  - Reasignar el responsable de un caso abierto.
  - Integrar Cubicol y SIAGIE.
  - Usar PostgreSQL y contenedores por servicio.
- **Frase de cierre:** *El dato del docente se convirtió en un caso con responsable, el tutor actuó o derivó, orientación cerró con constancia, la dirección supervisó, y el sistema demostró que resiste fallas y deja rastro de todo. Ninguna alerta sin responsable.*

---

### Plan B

| Si pasa esto | Haz esto |
|---|---|
| *Cuentas* o *Mesa de ayuda* dicen "No se pudo cargar" | El servidor quedó con la versión anterior: ciérralo (Ctrl + C), ejecuta `npm start` (en el VPS, `soa-demo actualizar`) y recarga la página. |
| El enlace da 502 | La web está apagada: enciéndela y recarga el mismo enlace. |
| No aparece "se avisó a su tutor" | Vuelve a pulsar *Llenar con datos de ejemplo* y *Enviar*. Si sigue igual, usa **↺ Reiniciar**. |
| No ves el código de activación | Está en **Cuentas**, en el recuadro verde y en *Correos de cuenta enviados*. *Reenviar código* manda otro. |
