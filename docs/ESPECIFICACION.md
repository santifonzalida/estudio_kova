# Estética & Pilates — Especificación del sistema de turnos

Dec 10, 2026 · @Santi

## Resumen

El sistema permite que un centro de estética y pilates publique sus servicios y que las personas reserven sin crear cuenta: reservan como invitadas y confirman su lugar desde un correo. Un administrador gestiona clases, profesionales, alumnos y reservas desde un panel con login.

El diseño actual tiene 9 pantallas en dos grupos:

| Grupo | Pantalla | Para qué sirve |
| --- | --- | --- |
| Alumno | Landing | Datos del lugar, catálogo de servicios y reserva en 3 pasos |
| Alumno | Reserva de clase | Versión anterior y suelta del selector de clases |
| Alumno | Correo de confirmación | Mail con el botón para confirmar el lugar |
| Alumno | Reserva confirmada | Pantalla a la que lleva el botón del mail |
| Administrador | Login | Ingreso al panel |
| Administrador | Resumen de Pilates | Indicadores del día, clases de hoy y reservas sin confirmar |
| Administrador | Calendario de clases | Grilla semanal de clases, detalle y alta de clases |
| Administrador | Resumen de Turnos | Indicadores del día, turnos de hoy y sin confirmar |
| Administrador | Agenda | El día de cada profesional, detalle y alta de turnos |
| Administrador | Clientes | Tabla con filtros por estado y búsqueda |
| Administrador | Profesionales | Listado, activar o desactivar, y alta |
| Administrador | Usuarios | Quién entra al panel y a qué área |

Stack previsto: Angular en el frontend, NestJS en el backend y Postgres como base de datos.

## Flujo del alumno: la landing

Toda la reserva ocurre en una sola página: la landing muestra el lugar arriba y, debajo de un indicador de 3 pasos, reemplaza su contenido según el paso en curso.

### Encabezado del lugar

- **Columna izquierda:** foto grande del estudio, logo, nombre (“\[Nombre\] | Estética & Pilates”), enlaces a Instagram y Facebook, y una descripción del lugar.
- **Tarjeta derecha:** mapa con pin y botón “Abrir en Maps”, dirección, teléfono, “Contactanos por WhatsApp” y horario (Lun a Sáb).
- **Profesionales:** dentro de la misma tarjeta, cuatro avatares con nombre y rol (instructores de pilates, cosmiatra/masajista, manicurista) y el enlace “Ver todos”.

### Indicador de pasos

Una barra con **1 Servicio → 2 Horario → 3 Mis datos**. El paso actual se marca en verde, los completados muestran ✓ y la línea que los une se pinta. Al cambiar de paso la página se desplaza sola hasta esta barra.

### Paso 1: Servicio

- **Columna izquierda:** buscador “¿Qué servicio buscás?” y lista de categorías: Todos, Pilates, Spa & masajes, Faciales, Nails, Cejas y pestañas, Depilación definitiva.
- **Columna derecha:** cada categoría es un bloque desplegable que se abre con + y se cierra con ×. Todas vienen cerradas, para ver la lista completa de un vistazo. Elegir una categoría a la izquierda muestra solo ese bloque, abierto.
- **Tarjeta de servicio:** nombre, duración, precio en efectivo con su etiqueta, precio por transferencia, descripción cortada en 2 líneas, enlace “más información”, recuadro opcional “Este servicio incluye” y botón principal.
- **Pilates tiene una sola tarjeta**, “Clase de Pilates” (50 min), porque no hay niveles ni tipos distintos. Su botón dice “Conocer días y horarios disponibles”; en los demás servicios dice “Agendar servicio”.
- **Detalle del servicio:** “más información” abre una ventana con categoría, nombre, duración, los dos precios, descripción completa, qué incluye, quiénes lo realizan y el mismo botón principal.
- Cada reserva es individual: no existe la opción de reservar para 2 o más personas.

### Paso 2: Horario

Para **Pilates**:

1. Enlace “← Cambiar servicio”.
2. Título “Elegí día y horario” y la aclaración de elegir la clase que mejor quede. (El nivel va en la descripción de cada servicio: no todos son para cualquier nivel.)
3. Tira de días (6 días hábiles hacia adelante).
4. Lista de todas las clases del día: hora, duración, profesional y lugares libres. Las completas aparecen atenuadas y no se pueden elegir.

Para **servicios de estética** se elige profesional (o “Sin preferencia”), día y hora, y se muestran solo los horarios libres de los próximos 30 días (`diseno/Turno.dc.html`).

### Paso 3: Mis datos

Formulario de invitado con “← Cambiar horario”, nombre y apellido, teléfono, correo electrónico, la casilla “Es mi primera clase en el estudio” y el aviso de que el lugar queda pendiente hasta confirmar por correo.

Al enviar, el formulario se reemplaza por **“Revisá tu correo · Reserva pendiente”**, con el correo ingresado y la opción “Hacer otra reserva”.

### Resumen lateral (pasos 2 y 3)

Una columna “Tu reserva” muestra categoría, servicio, duración, precio, día, horario y profesional, y se completa a medida que se elige. Su botón dice “Continuar” en el paso 2 (desactivado hasta elegir una clase) y “Reservar” en el paso 3.

## Correo y confirmación

El correo es el único paso que convierte una reserva pendiente en confirmada: el alumno no necesita cuenta ni contraseña.

### Correo de confirmación

- **Remitente y asunto:** "Estudio \[Nombre\] Pilates \<reservas@\[tudominio\]>" y "Confirmá tu clase del martes 1/12 a las 11:00".
- **Cuerpo:** saludo con el nombre, aviso de que la reserva se hizo como invitado y un cuadro con clase, profesional, día y horario (por ejemplo, 11:00 a 11:50 hs).
- **Botón "Confirmar mi lugar":** lleva a la pantalla de reserva confirmada.
- **Aviso de vencimiento:** si no se confirma en \[X\] horas, el lugar se libera. Incluye el enlace "Cancelá acá".
- **Pie:** dirección, WhatsApp y el motivo del envío.

### Pantalla de reserva confirmada

- Ícono de check, etiqueta "Reserva confirmada" y el título "¡Te esperamos, Sofía!".
- Clase, profesional, día y horario confirmados.
- Indicaciones: las de cada servicio, que se cargan en el panel (en Pilates: llegar 10 minutos antes y traer medias antideslizantes), y cancelar hasta \[X\] horas antes desde el mismo correo.
- Botones "Agregar al calendario" y "Reservar otra clase".

El correo y esta pantalla todavía nombran la clase como "Reformer intermedio", un tipo que la landing ya no usa (ver Pendientes).

## Panel del administrador

El panel se divide en dos áreas, **Pilates** (clases grupales) y **Turnos** (servicios uno a uno con un profesional). El menú lateral tiene tres secciones:

- **Pilates:** Resumen, Calendario de clases y Alumnos.
- **Turnos:** Resumen y Agenda.
- **General:** Clientes, Servicios, Profesionales, Usuarios y Configuración.

Abajo del menú están el correo de quien entró y "Cerrar sesión". En celular el menú se apila arriba.

**Quién ve qué.** Cada usuario tiene un área:

| Área | Ve |
| --- | --- |
| Administración | Todo |
| Pilates | Su sección, Clientes y Configuración |
| Turnos | Su sección, Clientes y Configuración |

Servicios, Profesionales y Usuarios son solo de Administración. Configuración la ven todos porque ahí cada uno cambia su contraseña, pero los datos del estudio solo los ve Administración. Al entrar, cada uno llega al resumen de su área. Un instructor de Pilates también puede atender turnos: en la Agenda sus clases aparecen como horario ocupado. Hay una sola lista de clientes y el sitio público no cambia.

### Login

- **Columna verde:** el nombre del estudio y "Panel de administración".
- **Formulario:** correo, contraseña con "¿La olvidaste?", "Mantener la sesión iniciada" y el botón "Ingresar".
- **Enlace de regreso:** "← Volver al sitio de reservas".

### Resumen de Pilates

- **Encabezado:** "Pilates · \[fecha\]", "Resumen de Pilates" y "+ Nueva clase".
- **Indicadores:** alumnos de hoy (en cuántas clases), reservas de clases sin confirmar, alumnos activos (con los nuevos del mes) y ocupación semanal con barra.
- **Clases de hoy:** cada clase con hora, nombre, profesional, ocupación (por ejemplo, 4/6) y barra de cupo; la barra cambia de color cuando la clase está llena.
- **Reservas pendientes de confirmación:** las de clases, cada una con iniciales, nombre, clase, día y hora, la etiqueta "Invitado · hace X" y dos acciones: "Reenviar correo" y "Confirmar".

### Calendario de clases

- **Barra superior:** navegación por semana ("30 nov – 5 dic"), filtro por instructor, "Datos de la clase" y "+ Nueva clase".
- **Grilla semanal:** 6 columnas, de lunes a sábado, con el día actual resaltado. Cada clase muestra hora, nombre, profesional abreviado y ocupación. Los turnos no aparecen acá: están en la Agenda.
- **Detalle de una clase:** día, hora, nombre, profesional y sala; contadores de confirmados, invitados y libres; la lista de personas con su estado; y las acciones "Editar clase", "Editar todas las semanas" (solo si la clase se repite), "Agregar alumno" y "Cancelar clase y avisar por correo".
- **Editar todas las semanas:** instructor, día, hora, duración, cupo y sala de la serie, que se aplican a todas las clases que vienen. Muestra cuántos alumnos fijos tiene; el cupo no puede ser menor. Si cambia el día o la hora, avisa antes que los alumnos fijos se mueven con la clase y que las reservas sueltas o de prueba se cancelan y se les avisa por correo, y pide confirmación. Al guardar dice cuántas clases cambiaron, cuántas reservas sueltas se cancelaron y si alguna clase de esta semana quedó como estaba porque el horario nuevo ya pasó.
- **Alta de clase:** instructor, día, hora, duración (la de "Datos de la clase"), cupo (6 por defecto) y "Repetir todas las semanas". Todas las clases de Pilates son iguales: no hay niveles ni tipos, así que no se elige el tipo.
- **Datos de la clase:** nombre, duración, precio de la clase suelta o de prueba (efectivo y transferencia), la cuota mensual de cada plan (1, 2 y 3 clases por semana, también en efectivo y por transferencia), descripción corta, descripción completa, qué incluye e indicaciones. Son los mismos para todas las clases y es lo que muestra el sitio en la tarjeta de Pilates; en "más información" aparecen los planes que tienen precio. Las clases ya creadas mantienen su duración.

### Alumnos (Pilates)

- **Regla:** cada alumno tiene un plan mensual (1, 2 o 3 clases por semana) y un lugar fijo en tantos horarios como clases tiene el plan. Los horarios son las clases que se repiten todas las semanas.
- **Lista:** nombre, correo, sus horarios con el instructor ("Lun 18:00 (L. Ferreyra) · Jue 18:00 (L. Ferreyra)"), el plan, si corresponde "Empieza el 5/1" o "Hasta el 31/12", y cómo está con las cuotas: "Al día", "Pendiente · vence el 10/12", "Cuota vencida" o "2 cuotas vencidas". "Pagos" y "Editar" en cada uno.
- **Filtros:** pestañas Todos, Al día, Pendientes y Vencidas, cada una con su cantidad. Quien debe un mes anterior cuenta como vencido aunque haya pagado el mes en curso.
- **Nuevo alumno:** nombre, apellido, correo, teléfono, el plan (con su cuota), los horarios fijos (cada uno con su instructor y cuántos lugares fijos tiene ocupados; los completos no se pueden elegir) y "Empieza el" (hoy por defecto), con "Guardar". Si la persona ya había reservado, se usa su misma ficha.
- **Al guardar:** queda anotado como confirmado en cada clase de sus horarios. Si alguna fecha ya estaba completa por reservas sueltas, el aviso dice cuáles quedaron sin lugar.
- **Editar:** los mismos datos menos la fecha de inicio. Cambiar de horario libera sus lugares en el horario que deja. "Dar de baja" (con confirmación) libera sus lugares desde mañana.
- **Cuotas:** hay una por mes, desde el mes en que empieza. Vence el día 10; si empieza después del 10, vence el día que empieza. El primer mes se cobra proporcional a las clases que le quedan. Una cuota vencida solo se marca: el alumno conserva su lugar fijo. Ver [0018](decisiones/0018-cuotas-mensuales.md).
- **Pagos:** abre en lugar del formulario las cuotas del alumno, de la más nueva a la más vieja, con su estado ("Pagada", "Vencida" o "Vence el 10/12"), el plan, si es proporcional ("3 de 4 clases") y los dos precios. "Registrar pago" pide la forma de pago (propone el precio de esa forma como monto, que se puede cambiar), la fecha (hoy por defecto, no puede ser futura) y una nota opcional, con "Guardar". Una cuota pagada dice cuánto, cómo, cuándo y quién lo cargó, con "Deshacer pago" (con confirmación).
- **En el calendario:** en el detalle de una clase, los alumnos fijos dicen "Alumno fijo". Quitar a uno de esa clase libera su lugar solo en esa fecha.

### Servicios

- Solo los servicios con turno, agrupados por categoría. Pilates no aparece: su clase se edita en "Datos de la clase" y sus instructores se marcan en Profesionales.

### Resumen de Turnos

- **Encabezado:** "Turnos · \[fecha\]", "Resumen de Turnos", "Ver agenda" y "+ Nuevo turno".
- **Indicadores:** turnos de hoy (con cuántos profesionales), sin confirmar, horarios libres que quedan hoy (de a media hora, con el próximo) y turnos de la semana (de hoy al sábado).
- **Turnos de hoy:** agrupados por profesional, con horario, servicio, cliente y estado.
- **Sin confirmar:** los turnos de invitados, con "Reenviar correo" y "Confirmar".

### Agenda

- **Barra superior:** navegación por día (saltea los domingos), "Hoy", filtro por profesional y "+ Nuevo turno".
- **Grilla del día:** una columna por profesional que atiende turnos ese día, con su horario. Muestra los turnos (verde si están confirmados, ámbar si no), las clases que da (rayadas) y lo bloqueado o fuera de horario (gris).
- **Detalle de un turno:** día, horario, servicio, profesional, estado, datos del cliente y si es su primera vez, con "Confirmar turno", "Reenviar correo" y "Cancelar turno y avisar por correo".
- **Alta de turno:** servicio, profesional, día, una de las horas libres y los datos del cliente. Si la agenda está filtrada por un profesional, ya viene elegido.

### Profesionales

- **Tarjetas:** iniciales, nombre, especialidad, clases por semana, cantidad de alumnos, interruptor Activo/Inactivo y "Editar".
- **Alta y edición de profesional:** nombre, correo, teléfono, los servicios que realiza (casillas por categoría; en Pilates, una sola: "Instructor de pilates"), "Mostrar en el sitio de reservas" y "Guardar". Solo quien tiene "Instructor de pilates" puede dar clases.

### Clientes

- **Encabezado:** la regla "Los invitados pasan a clientes cuando confirman su primera reserva, de clase o de turno" y el botón "+ Nuevo cliente".
- **Filtros:** pestañas Todos, Activos, Invitados e Inactivos, cada una con su cantidad, y un buscador por nombre o correo.
- **Tabla:** cliente (con correo), teléfono, estado, abono (por ejemplo, "8 clases/mes" o "Vencido"), próxima clase y "Ver ficha".

### Configuración

- **Datos del estudio** (solo Administración): nombre, dirección, teléfono, WhatsApp y horario, tal como se muestran en el sitio de reservas. Por ahora se cambian en el código.
- **Cambiar contraseña** (todos): la actual, la nueva (al menos 8 caracteres) y repetirla, con "Guardar".

### Usuarios

- **Lista:** nombre, correo, área y "Editar". Marca a quien todavía no entró ("Todavía no entró") y a quien está desactivado.
- **Nuevo usuario:** nombre, apellido, correo, contraseña inicial y área (Administración, Pilates o Turnos), con lo que esa persona va a ver en el menú.
- **Edición:** los mismos datos, la contraseña es opcional y "Puede entrar al panel" para desactivar. Nadie puede cambiar su propia área ni desactivarse.
- **Contraseña inicial:** la persona la cambia la primera vez que entra; hasta entonces el panel la lleva a Configuración y solo le muestra "Cambiar contraseña". Cambiar el área, desactivar o poner una contraseña nueva cierra sus sesiones abiertas.

## Estados y reglas de negocio

Toda reserva nace pendiente, con el lugar retenido, y pasa a confirmada por correo o por el administrador; si nadie la confirma en \[X\] horas, vence y el lugar se libera.

&#91;embedded content: ciclo de una reserva · 5 estados\]

- **Cupo:** los invitados pendientes ocupan lugar. Una clase completa no se puede elegir; con 1 libre muestra "Último lugar" y con 2 o menos se marca en ámbar.
- **Reserva individual:** cada reserva es para una sola persona.
- **Confirmación manual:** desde el dashboard el administrador puede confirmar una reserva o reenviar el correo.
- **Cancelación:** el alumno cancela hasta \[X\] horas antes desde el correo. El administrador puede cancelar una clase entera, y el sistema avisa por correo a quienes la reservaron.
- **Alumnos:** un invitado pasa a alumno cuando confirma su primera reserva. En el panel un alumno figura como Invitado, Activo o Inactivo, con su abono.
- **Dos tipos de servicio:** una *clase* (Pilates) tiene horario fijo y cupo para varias personas; un *turno* (estética) es de una persona con una profesional. El paso 2 de la landing cambia según el tipo; en el backend alcanza con un campo `tipo` (`CLASE` | `TURNO`) en el servicio.

## Estilo visual

El diseño usa un estilo propio y sereno: verde salvia sobre fondos casi blancos, con títulos en Outfit y texto en Inter. No usa ningún sistema de diseño previo.

| Rol | Color | Uso |
| --- | --- | --- |
| Acento | #2F5D4C | Botones principales, selección, enlaces, bloque abierto |
| Acento suave | #E3ECE7 | Etiquetas "Activo" y "Confirmado", avatares, resumen |
| Texto | #17201B | Texto principal |
| Texto secundario | #56605A | Ayudas, duraciones, metadatos |
| Fondo | #F7F7F4 / #F3F4F1 | Fondo de la landing / del panel |
| Superficie | #FFFFFF | Tarjetas y paneles |
| Borde | #DDE1DC | Bordes de tarjetas y separadores |
| Pendiente | #FBEFD9 con texto #7A4B00 | "Invitado", "Reserva pendiente", últimos lugares |
| Peligro | #A3311F | "Cancelar clase y avisar por correo" |

- **Tipografía:** Outfit (500–700) para títulos y números grandes; Inter (400–600) para el resto.
- **Formas:** tarjetas con bordes de 14–20 px de radio, botones de 10–12 px y etiquetas tipo píldora.
- **Accesibilidad:** áreas táctiles de al menos 44 px, etiquetas reales en cada campo y botones con nombre en los íconos.
- **Adaptable:** las columnas se apilan en pantallas angostas y las tablas anchas se desplazan dentro de su caja.

## Pendientes e inconsistencias

La landing ya trata Pilates como un único servicio, pero cinco pantallas siguen usando los tipos viejos y hay datos sin completar.

- [ ] Unificar "Pilates" en la reserva suelta, el dashboard, el calendario (incluido el campo "Tipo de clase" del alta), el correo y la confirmación. Hoy muestran Reformer inicial, Reformer intermedio, Mat, Prenatal y Stretching.
- [ ] Ajustar "Clases que dicta" en el alta de profesional: hoy lista Reformer, Mat, Prenatal y Stretching, y no incluye los servicios de estética.
- [ ] Decidir el destino de la pantalla suelta "Reserva de clase": borrarla o dejarla como acceso directo. El login y la pantalla de confirmación todavía enlazan a ella.
- [ ] Diseñar el paso 2 para servicios de estética: elegir profesional, día y hora libre.
- [ ] Unificar la marca: la landing dice "\[Nombre\] | Estética & Pilates" y el resto "Estudio \[Nombre\] Pilates".
- [ ] Revisar "Alumnos": el panel habla solo de alumnos e instructores; falta definir cómo aparecen los clientes de estética.
- [ ] Reemplazar el mapa dibujado por uno real (por ejemplo, Leaflet con OpenStreetMap) y la foto de muestra por una foto del estudio.
- [ ] Completar los datos: nombre, descripción, dirección, teléfono, WhatsApp, horario, precios y el plazo \[X\] de vencimiento.
- [ ] Definir el menú "Configuración": figura solo en el dashboard y no tiene pantalla.

Los nombres de personas, los cupos y las cifras del diseño son datos de ejemplo.
