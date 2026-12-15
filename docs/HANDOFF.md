# Handoff de diseño — Sistema de turnos Estética & Pilates

Este paquete contiene el diseño aprobado del sistema y su especificación. Usalo como referencia visual y funcional para implementar la aplicación real.

## Qué hay en esta carpeta

| Archivo | Contenido |
| --- | --- |
| `ESPECIFICACION.md` | Especificación funcional: pantallas, flujos, estados de una reserva, reglas de negocio, paleta y pendientes. **Leela primero.** |
| `diseno/*.dc.html` | Las 9 pantallas del diseño (mockups interactivos). |
| `diseno/canvas.json` | Índice del lienzo: nombre y tamaño de cada pantalla. |

### Cómo leer los `.dc.html`

Son mockups de una herramienta de diseño, **no código para copiar**:

- El marcado está dentro de `<x-dc>`. Usa `{{ variable }}`, `<sc-for>` (bucles) y `<sc-if>` (condicionales).
- Los datos de ejemplo y la lógica de estado están en la clase `Component`, en el `<script type="text/x-dc">` al final de cada archivo.
- Los estilos están inline. Tomá de ahí colores, espaciados, radios y tamaños de fuente.
- El `<script src="./support.js">` es del runtime de diseño y no hace falta.

| Archivo | Pantalla |
| --- | --- |
| `Landing.dc.html` | Landing pública + reserva en 3 pasos (pantalla principal del alumno) |
| `Main.dc.html` | Reserva de clase suelta (versión vieja; ver pendientes) |
| `Email.dc.html` | Correo de confirmación |
| `Confirmacion.dc.html` | Reserva confirmada |
| `Login.dc.html` | Login del administrador |
| `Dashboard.dc.html` | Dashboard |
| `Calendario.dc.html` | Calendario semanal de clases |
| `Profesionales.dc.html` | Profesionales |
| `Alumnos.dc.html` | Alumnos |

## Stack

- **Frontend:** Angular con standalone components, Tailwind CSS y estado con signals.
- **Backend:** NestJS.
- **Base de datos:** Postgres.

## Decisiones ya tomadas

- **Reserva sin cuenta:** el alumno reserva como invitado. La reserva queda *pendiente* y se confirma desde un enlace en el correo, con un token. Si no se confirma en X horas, vence y libera el lugar.
- **Reserva individual:** cada reserva es para una sola persona. No hay opción "para 2 o más".
- **Pilates es un único servicio** ("Clase de Pilates"), sin niveles ni tipos. Las clases solo se distinguen por día, hora, profesional y cupo.
- **Dos tipos de servicio**, con un campo `tipo` en el servicio:
  - `CLASE` (Pilates): horario fijo y cupo para varias personas.
  - `TURNO` (estética): una persona con una profesional.
- **El paso 2 de la landing cambia según el tipo.** La variante `TURNO` (elegir profesional, día y hora) está en `diseno/Turno.dc.html`.
- **Invitados y alumnos:** un invitado pasa a ser alumno cuando confirma su primera reserva.
- **Cupo:** los pendientes ocupan cupo.
- **Panel del administrador:** desde el dashboard se puede confirmar a mano o reenviar el correo.

## Tokens de diseño

```
acento        #2F5D4C   acento-suave  #E3ECE7
texto         #17201B   texto-2       #56605A
fondo         #F7F7F4   superficie    #FFFFFF   borde  #DDE1DC
pendiente-bg  #FBEFD9   pendiente-txt #7A4B00
peligro       #A3311F
Fuentes: Outfit (títulos, 500–700) · Inter (texto, 400–600)
```

## Antes de implementar

Revisá la sección "Pendientes e inconsistencias" de `ESPECIFICACION.md`:

- Varias pantallas todavía muestran los tipos viejos de Pilates (Reformer, Mat, etc.). Al implementar, usá el criterio de la landing: un solo servicio Pilates.
- Los textos entre corchetes (`[Nombre]`, `[PRECIO]`, `[X]`) son datos por completar. No inventes valores.
- Nombres de personas y cifras son datos de ejemplo.

## Sugerencia de primer paso

1. Proponé el modelo de datos: servicio, categoría, profesional, clase o turno, reserva con estados `PENDIENTE` | `CONFIRMADA` | `VENCIDA` | `CANCELADA`, y alumno.
2. Proponé los endpoints de NestJS para el flujo de reserva y confirmación por correo.
3. Mostrame el plan antes de escribir código.
