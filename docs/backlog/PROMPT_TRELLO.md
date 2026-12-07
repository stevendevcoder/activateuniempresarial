# Prompt para cargar el backlog en Trello (Claude in Chrome)

**Uso:** abre Trello en Chrome con tu sesión iniciada, abre el tablero del proyecto, activa
Claude in Chrome y pega el texto del bloque de abajo. Antes, reemplaza `<URL_DEL_TABLERO>`.
Claude lee el backlog de este mismo repositorio en GitHub (el enlace funciona cuando esta rama ya esté fusionada a `main`); si todavía no lo está, adjunta
`docs/backlog/BACKLOG.md` en el chat junto con el prompt.

---

```text
Necesito que montes el backlog Scrum de mi proyecto universitario "ACTIVATE Uniempresarial" en mi tablero de Trello. Trabaja solo en este tablero: <URL_DEL_TABLERO>

FUENTE DE DATOS
Lee el backlog completo en:
https://github.com/stevendevcoder/activateuniempresarial/blob/main/docs/backlog/BACKLOG.md
(si no puedes abrirlo, usa el archivo BACKLOG.md que te adjunto). No inventes historias: crea exactamente las 43 historias (HU-01 a HU-43) que aparecen ahí, con sus datos.

1) LISTAS (de izquierda a derecha; si ya existen con ese nombre, reutilízalas y no las dupliques)
   - "📘 Info del proyecto"
   - "📥 Product Backlog"
   - "🏃 Sprint 1 · Base (12-25 oct)"
   - "🏃 Sprint 2 · Operación (26 oct-8 nov)"
   - "🏃 Sprint 3 · Móvil híbrida (9-22 nov)"
   - "🏃 Sprint 4 · Despliegue y calidad (23 nov-7 dic)"
   - "🔄 En progreso"
   - "👀 En revisión / PR"
   - "✅ Hecho"
   Si el tablero trae listas por defecto vacías ("Lista de tareas", "En proceso", "Hecho"), archívalas solo si están vacías; si tienen tarjetas, déjalas y avísame.

2) ETIQUETAS (crea una por grupo, con estos colores)
   - "Autenticación y seguridad" (rojo): EP01, EP02, EP16
   - "Gestión administrativa" (azul): EP03, EP04, EP15
   - "Contenido y rutinas" (morado): EP05, EP06, EP07
   - "Pausas y cronogramas" (verde): EP08/09, EP11, EP12
   - "Analítica" (amarillo): EP13, EP14
   - "Móvil híbrida" (naranja): EP10, EP19, EP20
   - "IA y caché" (cielo): EP17, EP18
   - "DevOps / CD" (negro): EP21, EP22
   - "Calidad y docs" (lima): EP23, EP24
   - "Mejora" (rosado): historias HU-39 a HU-43
   Además, prioridad: "Must" (rojo), "Should" (amarillo), "Could" (gris).

3) TARJETAS DE INFORMACIÓN (lista "📘 Info del proyecto")
   - "Definition of Done": descripción con los 6 puntos de la DoD del backlog, como checklist.
   - "Definition of Ready": los 3 puntos de la DoR.
   - "Roles Scrum": Product Owner, Scrum Master y equipo, tal como están en el backlog.
   - "Objetivos de los sprints": la tabla de sprints (fechas y objetivo).

4) UNA TARJETA POR HISTORIA
   - Título: "HU-XX · <resumen corto de la historia> (<pts> pts)"
       ej.: "HU-01 · Iniciar sesión con correo y contraseña (5 pts)"
   - Descripción (Markdown):
       **Historia:** Como … quiero … para …
       **Épica:** EPxx – <nombre de la épica>
       **Prioridad:** Must/Should/Could · **Estimación:** N puntos
   - Checklist "Criterios de aceptación": un ítem por cada criterio (están separados por "•" en la tabla). Si la historia está ✅ Hecho, marca todos los ítems como completos.
   - Checklist "Definition of Done": los 6 puntos de la DoD (marcados si la historia está ✅).
   - Etiquetas: la de su grupo de épica + la de su prioridad.
   - Ubicación:
       ✅ Hecho        → lista "✅ Hecho"
       🔄 En progreso  → lista "🔄 En progreso"
       ⏳ Pendiente    → lista "📥 Product Backlog"
     y en el título no cambies nada más. Para no perder a qué sprint pertenecía, agrega al final de la descripción: "**Sprint:** N".
   - Fecha de vencimiento: el último día de su sprint (las de la sección de mejoras, sin fecha).
   - No asignes miembros: los compañeros todavía no aceptaron la invitación al tablero.

5) REGLAS
   - Antes de crear una tarjeta, revisa si ya existe una con el mismo "HU-XX"; si existe, actualízala en lugar de duplicarla.
   - Trabaja por lotes (una lista o sprint a la vez) y, al terminar cada lote, dime cuántas tarjetas creaste.
   - No borres ni archives tarjetas existentes, no cambies la configuración del tablero, la visibilidad ni los miembros, y no actives Power-Ups.
   - Si Trello te pide aceptar algo, iniciar sesión o pagar, detente y pregúntame.

6) AL TERMINAR
   Verifica que existan 43 tarjetas HU (37 en Hecho, 1 en En progreso y 5 en Product Backlog) y dame un resumen: listas creadas, etiquetas creadas, tarjetas por lista y cualquier problema que hayas tenido.
```

---

## Versión corta (si el contexto de la extensión es limitado)

```text
En el tablero de Trello <URL_DEL_TABLERO>, crea las listas "Product Backlog", "Sprint 1", "Sprint 2", "Sprint 3", "Sprint 4", "En progreso", "En revisión" y "Hecho". Luego lee https://github.com/stevendevcoder/activateuniempresarial/blob/main/docs/backlog/BACKLOG.md y crea una tarjeta por cada historia HU-01…HU-43 con título "HU-XX · resumen (N pts)", la historia y la épica en la descripción, y un checklist "Criterios de aceptación". Pon las ✅ en "Hecho", las 🔄 en "En progreso" y las ⏳ en "Product Backlog". No dupliques tarjetas, no borres nada, no asignes miembros y pregúntame antes de aceptar cualquier diálogo.
```
