# Contenido de los 25 días — Calendario de detalles

Dec 8, 2026 · GKnight

Fase 6 del plan: el contenido real de los 25 días. Cada bloque JSON de un día es una fila
de la tabla `dias`. **Este archivo es la fuente**: la migración se genera desde aquí.

## Cómo cambiar el contenido

1. Edita el bloque JSON del día (premio, preguntas, tipo de juego, lo que sea).
2. Genera la migración:
   - Antes de publicar: `npm run contenido` (reescribe `migrations/0004_dias_reales.sql`).
     Luego borra `.wrangler/state` y corre `npm run db:local` otra vez, porque una migración
     ya aplicada no se vuelve a aplicar.
   - Ya publicado: `npm run contenido -- migrations/0005_cambios.sql` (archivo nuevo) y
     `npm run db:remoto`. Son `UPSERT`: no se pierde el progreso ni los vales.
3. El script revisa que cada `config` tenga los campos de su tipo y avisa de los `TODO`.

### Dificultad

Sale sola del número de día: **1–10 fácil, 11–20 media, 21–25 difícil**. Si mueves un juego
de día, su dificultad cambia con él. Para forzarla, pon `"dificultad": "facil" | "medio" | "dificil"`
en la `config`. Lo que cambia con la dificultad:

| Juego | Fácil | Media | Difícil |
|---|---|---|---|
| Todos los de respuesta | pista tras 1 fallo | pista tras 2 fallos | pista tras 3 fallos |
| memoria | vistazo largo (2,5 s) | vistazo corto (1,2 s) | sin vistazo |
| sopaletras | horizontal y vertical | + diagonal | + al revés |
| atrapadulces | más lento, pocas gotas | normal | rápido, más gotas |
| rompecabezas | 3×3 con guía | 4×4 con guía | 4×4 sin guía |
| ahorcado | 8 errores | 6 errores | 4 errores |
| laberinto | 7×7 sin niebla | 9×9 con niebla | 11×11 con niebla |
| cesar | marca el giro correcto | giro libre | hay que escribir el mensaje |
| diferencias | sin castigo | sin castigo | cada fallo congela 2 s |
| cancion | escucha sin límite | 5 escuchas | 3 escuchas |
| acertijo (pistas visibles) | todas a la vista | todas a la vista | se destapan de a una |

Los valores explícitos de la `config` (`direcciones`, `piezas`, `max_errores`, `tamano`...) ganan a la dificultad.

### Ambiente

`"ambiente"` en la `config` decide el decorado del juego (colores de la consola, adornos y,
en `pregunta`, la forma de la tarjeta). Si lo quitas, el juego usa el suyo por defecto.
Los disponibles están en `src/juegos/ambientes.ts` y se ven en `/sala`:
`calendario`, `cocina`, `chocolateria`, `floreria`, `karaoke`, `mercado`, `cumpleanos`,
`album`, `polleria`, `dulceria`, `viaje`, `carta`, `pintura`, `pizarra`, `jardin`, `cine`,
`boveda`, `recuerdos`, `raspadita`, `perfil`, `feria`, `girasol`, `detective`, `estrellas`.

## Convenciones del contenido

- `respuestas`: lista de respuestas válidas. El servidor ignora mayúsculas, tildes y signos.
- En `ordenar` y `cronologia`, la respuesta es el orden correcto unido por `|`.
- En preguntas con varias partes, la respuesta es cada respuesta unida por `|`, en el mismo orden.
- `puntaje_min` solo aplica a juegos de habilidad (los que tienen `respuestas: null`).
- `mensaje` es la nota que ella ve junto al vale. La escribes tú, nunca Claude.
- Rutas de archivos: `media/archivo.ext` dentro de `public/media`. Usa nombres aleatorios (`k8f2q.webp`).
- Los `tipo` son las claves de `src/juegos/registro.ts` (en minúsculas: `sopaletras`, `atrapadulces`, `rascagana`).

## Cambios respecto al documento original

Hechos al implementar, para respetar las reglas de CLAUDE.md o el pedido de dificultad:

- **Tipos en minúsculas** (`sopaletras`, `atrapadulces`, `rascagana`), como en `registro.ts`.
- **Día 15 (ahorcado)**: la palabra va en `respuestas`, no en `config`. El servidor manda solo
  la máscara y las posiciones de cada letra pedida, así la respuesta nunca llega al navegador.
  Por eso tiene `respuestas` y no `puntaje_min`.
- **Día 22 (laberinto)**: `tamano` 11 en vez de 9, para que sea difícil.
- **Día 22**: el premio del documento decía "+ un video mío" en la tabla pero no en el JSON; quedó
  "Vale por un día de consentirte" y el video va en `media_premio`.
- **Todos**: se agregó `ambiente` a cada `config`.

## Ajustes técnicos que necesita este contenido

### Migración `0003_contenido.sql`

```sql
-- Archivo que se muestra solo al ganar (video, audio o foto). Nunca va en config.
ALTER TABLE dias ADD COLUMN media_premio TEXT;
-- Copia del premio al momento de ganar. Necesario para la ruleta (día 21).
ALTER TABLE vales ADD COLUMN premio TEXT;
```

### Cambios de lógica

1. **Premio con media**: cuando ella completa un día, la respuesta del servidor incluye
   `media_premio` si existe. `GET /api/dias/:n` nunca lo envía antes.
2. **Ruleta**: el navegador solo anima. Al girar llama a `POST /api/dias/21/puntaje` con
   `{puntaje: 1}`. El servidor elige un segmento al azar con `crypto.getRandomValues`, guarda
   el texto en `vales.premio` y devuelve el índice para que la ruleta se detenga ahí. Si se
   recarga la página, muestra el premio ya guardado, sin volver a girar.
3. **Vales**: `GET /api/vales` muestra `vales.premio`. Para todos los días menos el 21, ese
   valor es el `premio` de la tabla `dias`.
4. **Preguntas con varias partes**: el componente `pregunta` recibe `config.preguntas`, una lista
   de una o más preguntas que se muestran una por una. Cada una tiene `enunciado` y, si es de
   opción múltiple, `opciones`. Al final se envía una sola respuesta con las partes unidas por `|`.

### Qué mide el puntaje en cada juego de habilidad

| Tipo | Puntaje que envía | Cuándo se envía |
|---|---|---|
| memoria | parejas encontradas | al encontrar la última pareja |
| sopaletras | palabras encontradas | al encontrar la última palabra |
| atrapadulces | dulces atrapados | al acabar `duracion_seg`; si no llega al mínimo, puede reintentar |
| diferencias | diferencias encontradas | al encontrar la última |
| rompecabezas, laberinto | 1 | al completarlo |
| rascagana, ruleta, carta | 1 | al terminar de rascar, girar o leer |

En `diferencias`, las zonas van en `config` y el navegador puede verlas. Es aceptable para un juego de habilidad.

## Los 25 días de un vistazo

| Día | Tipo | Título | Premio |
|---|---|---|---|
| 1 | pregunta | Donde empezó todo | Vale por un Bon o Bon |
| 2 | acertijo | Un postre al revés | Vale por una crema volteada con coco |
| 3 | ordenar | Tu ranking dulce | Vale por un Princesa |
| 4 | memoria | Parejas en flor | Vale por un ramo de girasoles |
| 5 | cancion | Adivina quién canta | Vale por una noche de karaoke de Carlos Rivera |
| 6 | sopaletras | Todo lo que te gusta | Vale por un jugo de fresa |
| 7 | pregunta | Flores de cumpleaños | Vale por un abrazo de 1 minuto |
| 8 | rompecabezas | Nosotros en 9 piezas | Vale por una salida a donde tú elijas |
| 9 | pregunta | Decisión importante | Vale por un pollo a la brasa |
| 10 | atrapadulces | Lluvia de dulces | Vale por una bolsa de gomitas |
| 11 | acertijo | ¿Dónde estamos? | Vale por volver a ese lugar |
| 12 | pregunta | Termina la frase | Vale por una carta escrita a mano |
| 13 | pregunta | Tus colores | Vale por un detalle en tus colores |
| 14 | pregunta | Verdadero o falso | Vale por un crepe |
| 15 | ahorcado | Letra por letra | Vale por una cajita de Ferrero Rocher |
| 16 | emojis | Película en emojis | Vale por una noche de película |
| 17 | cesar | Mensaje secreto | Vale por un "sí" a lo que pidas |
| 18 | cronologia | Nuestra historia en fotos | Vale por una sesión de fotos juntos |
| 19 | rascagana | Rasca y gana | Vale por un favor |
| 20 | pregunta | ¿Cuánto me conoces? | Vale por una hamburguesa |
| 21 | ruleta | La ruleta de la suerte | Lo que salga en la ruleta |
| 22 | laberinto | El camino del girasol | Vale por un día de consentirte + un video mío |
| 23 | diferencias | Encuentra las 5 diferencias | Vale por un postre a elección |
| 24 | acertijo | El último acertijo | Vale por una cena especial |
| 25 | carta | Para ti | El regalo principal, entregado en persona |

## Días 1 a 10 · fácil

La primera semana es suave: preguntas que sabe de memoria y juegos cortos. La idea es que se enganche.

### Día 1 · pregunta

```json
{
  "dia": 1,
  "titulo": "Donde empezó todo",
  "tipo": "pregunta",
  "config": {
    "ambiente": "calendario",
    "preguntas": [
      { "enunciado": "¿Qué día empezó todo?", "placeholder": "día y mes" }
    ]
  },
  "respuestas": ["2 de agosto", "02/08", "2/8", "dos de agosto", "2 agosto"],
  "pistas": ["Fue en invierno", "Hubo un Bon o Bon de por medio"],
  "puntaje_min": null,
  "premio": "Vale por un Bon o Bon",
  "premio_sprite": "bombon",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 2 · acertijo

```json
{
  "dia": 2,
  "titulo": "Un postre al revés",
  "tipo": "acertijo",
  "config": {
    "ambiente": "cocina",
    "enunciado": "Me sirven al revés, llevo caramelo en la cabeza y coco encima. ¿Qué soy?",
    "placeholder": "un postre"
  },
  "respuestas": ["crema volteada", "crema volteada con coco", "volteada", "volteada de coco", "flan", "flan de coco"],
  "pistas": ["Aquí no le decimos flan", "Es tu postre favorito"],
  "puntaje_min": null,
  "premio": "Vale por una crema volteada con coco",
  "premio_sprite": "crema_volteada",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 3 · ordenar

```json
{
  "dia": 3,
  "titulo": "Tu ranking dulce",
  "tipo": "ordenar",
  "config": {
    "ambiente": "chocolateria",
    "enunciado": "Ordena tus chocolates favoritos, del que más te gusta al que menos",
    "items": ["Sublime", "Triángulo", "Princesa", "Vizio"]
  },
  "respuestas": ["Princesa|Sublime|Vizio|Triángulo"],
  "pistas": ["El primero tiene nombre de realeza", "El último tiene forma geométrica"],
  "puntaje_min": null,
  "premio": "Vale por un Princesa",
  "premio_sprite": "chocolate",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 4 · memoria

```json
{
  "dia": 4,
  "titulo": "Parejas en flor",
  "tipo": "memoria",
  "config": {
    "ambiente": "floreria",
    "enunciado": "Encuentra las 8 parejas",
    "cartas": ["girasol", "tulipan", "rosa", "ferrero", "jugo_fresa", "papaya", "crepe", "bombon"]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 8,
  "premio": "Vale por un ramo de girasoles",
  "premio_sprite": "girasoles",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 5 · cancion

Tú eliges la canción y recortas un fragmento de unos 5 segundos (sin la parte donde dice el título).
Las 4 opciones son títulos de canciones de Carlos Rivera, solo una correcta.

```json
{
  "dia": 5,
  "titulo": "Adivina quién canta",
  "tipo": "cancion",
  "config": {
    "ambiente": "karaoke",
    "enunciado": "¿Qué canción de Carlos Rivera es?",
    "audio": "media/TODO.mp3",
    "opciones": ["TODO", "TODO", "TODO", "TODO"]
  },
  "respuestas": ["TODO: título exacto de la correcta"],
  "pistas": ["TODO: una pista sobre la canción"],
  "puntaje_min": null,
  "premio": "Vale por una noche de karaoke de Carlos Rivera",
  "premio_sprite": "microfono",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 6 · sopaletras

`semilla` hace que la sopa de letras salga siempre igual, aunque recargue la página o cambie de celular.

```json
{
  "dia": 6,
  "titulo": "Todo lo que te gusta",
  "tipo": "sopaletras",
  "config": {
    "ambiente": "mercado",
    "enunciado": "Encuentra las 8 palabras",
    "tamano": 10,
    "semilla": 6,
    "direcciones": ["horizontal", "vertical"],
    "palabras": ["FRESA", "PAPAYA", "CREPE", "GIRASOL", "FERRERO", "TULIPAN", "ROSA", "COCO"]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 8,
  "premio": "Vale por un jugo de fresa",
  "premio_sprite": "jugo_fresa",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 7 · pregunta

```json
{
  "dia": 7,
  "titulo": "Flores de cumpleaños",
  "tipo": "pregunta",
  "config": {
    "ambiente": "cumpleanos",
    "preguntas": [
      {
        "enunciado": "¿Qué flores te regalé en tu cumpleaños?",
        "opciones": ["Girasoles", "Rosas y tulipanes", "Lirios", "Margaritas"]
      }
    ]
  },
  "respuestas": ["Rosas y tulipanes"],
  "pistas": ["Las amarillas fueron en otra ocasión", "Fueron dos tipos de flores"],
  "puntaje_min": null,
  "premio": "Vale por un abrazo de 1 minuto",
  "premio_sprite": "corazon",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 8 · rompecabezas

```json
{
  "dia": 8,
  "titulo": "Nosotros en 9 piezas",
  "tipo": "rompecabezas",
  "config": {
    "ambiente": "album",
    "enunciado": "Arma nuestra foto",
    "imagen": "media/TODO.webp",
    "piezas": 9
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por una salida a donde tú elijas",
  "premio_sprite": "mapa",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 9 · pregunta

Todas las opciones son correctas: es una broma, gana igual. Su elección queda guardada en `eventos`,
así sabes cómo pedirle el pollo.

```json
{
  "dia": 9,
  "titulo": "Decisión importante",
  "tipo": "pregunta",
  "config": {
    "ambiente": "polleria",
    "preguntas": [
      {
        "enunciado": "¿Cómo quieres tu pollo a la brasa?",
        "opciones": ["Con papas fritas", "Con ensalada", "Con las dos cosas", "Solo pollo, sin distracciones"]
      }
    ]
  },
  "respuestas": ["Con papas fritas", "Con ensalada", "Con las dos cosas", "Solo pollo, sin distracciones"],
  "pistas": null,
  "puntaje_min": null,
  "premio": "Vale por un pollo a la brasa",
  "premio_sprite": "pollo",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 10 · atrapadulces

```json
{
  "dia": 10,
  "titulo": "Lluvia de dulces",
  "tipo": "atrapadulces",
  "config": {
    "ambiente": "dulceria",
    "enunciado": "Atrapa al menos 15 dulces en 20 segundos",
    "duracion_seg": 20,
    "dulces": ["gomitas", "bombon", "chocolate", "ferrero"]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 15,
  "premio": "Vale por una bolsa de gomitas",
  "premio_sprite": "gomitas",
  "media_premio": null,
  "mensaje": "TODO"
}
```

## Días 11 a 20 · media

La segunda semana mezcla recuerdos de ustedes (días 11 y 12) con juegos de habilidad.
Aquí está la mayoría de los TODO, porque son datos que solo tú sabes.

### Día 11 · acertijo

Un lugar importante para ustedes (la primera cita, donde se dieron el primer beso...).
Las 3 pistas se ven desde el inicio; las de `pistas` aparecen si falla.

```json
{
  "dia": 11,
  "titulo": "¿Dónde estamos?",
  "tipo": "acertijo",
  "config": {
    "ambiente": "viaje",
    "enunciado": "Adivina el lugar con estas 3 pistas",
    "pistas_visibles": ["TODO: pista 1", "TODO: pista 2", "TODO: pista 3"],
    "placeholder": "nombre del lugar"
  },
  "respuestas": ["TODO: nombre del lugar", "TODO: otra forma de decirlo"],
  "pistas": ["TODO: pista extra"],
  "puntaje_min": null,
  "premio": "Vale por volver a ese lugar",
  "premio_sprite": "mapa",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 12 · pregunta

Una frase bonita que le hayas dicho alguna vez. Ella escribe el final.

```json
{
  "dia": 12,
  "titulo": "Termina la frase",
  "tipo": "pregunta",
  "config": {
    "ambiente": "carta",
    "preguntas": [
      {
        "enunciado": "Completa lo que te dije: «TODO: inicio de la frase...»",
        "placeholder": "el final de la frase"
      }
    ]
  },
  "respuestas": ["TODO: final de la frase"],
  "pistas": ["TODO: cuándo te lo dije"],
  "puntaje_min": null,
  "premio": "Vale por una carta escrita a mano",
  "premio_sprite": "carta",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 13 · pregunta

```json
{
  "dia": 13,
  "titulo": "Tus colores",
  "tipo": "pregunta",
  "config": {
    "ambiente": "pintura",
    "preguntas": [
      {
        "enunciado": "¿Cuáles son tus tres colores favoritos?",
        "opciones": ["Rosado, morado y blanco", "Negro, azul y marrón", "Rojo, negro y dorado", "Azul, verde y amarillo"]
      }
    ]
  },
  "respuestas": ["Negro, azul y marrón"],
  "pistas": ["Son los colores de este calendario"],
  "puntaje_min": null,
  "premio": "Vale por un detalle en tus colores",
  "premio_sprite": "regalo",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 14 · pregunta (5 partes)

```json
{
  "dia": 14,
  "titulo": "Verdadero o falso",
  "tipo": "pregunta",
  "config": {
    "ambiente": "pizarra",
    "preguntas": [
      { "enunciado": "Tu jugo favorito es el de naranja", "opciones": ["Verdadero", "Falso"] },
      { "enunciado": "Tus chocolates favoritos son los Ferrero Rocher", "opciones": ["Verdadero", "Falso"] },
      { "enunciado": "Tu cantante favorito es Carlos Rivera", "opciones": ["Verdadero", "Falso"] },
      { "enunciado": "Prefieres el jugo de fresa mezclado con otras frutas", "opciones": ["Verdadero", "Falso"] },
      { "enunciado": "Te gusta que te hablen bonito", "opciones": ["Verdadero", "Falso"] }
    ]
  },
  "respuestas": ["Falso|Verdadero|Verdadero|Falso|Verdadero"],
  "pistas": ["Hay 3 verdaderas y 2 falsas"],
  "puntaje_min": null,
  "premio": "Vale por un crepe",
  "premio_sprite": "crepe",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 15 · ahorcado

La palabra vive solo en el servidor (`respuestas`): el navegador recibe la máscara y pregunta
letra por letra. Pierde si comete `max_errores` errores y puede reintentar.

```json
{
  "dia": 15,
  "titulo": "Letra por letra",
  "tipo": "ahorcado",
  "config": {
    "ambiente": "jardin",
    "enunciado": "Adivina la palabra secreta: es tu chocolate favorito",
    "max_errores": 6
  },
  "respuestas": ["FERRERO ROCHER"],
  "pistas": null,
  "puntaje_min": null,
  "premio": "Vale por una cajita de Ferrero Rocher",
  "premio_sprite": "ferrero",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 16 · emojis

Una película que hayan visto juntos, contada con 3 a 5 emojis.

```json
{
  "dia": 16,
  "titulo": "Película en emojis",
  "tipo": "emojis",
  "config": {
    "ambiente": "cine",
    "enunciado": "¿Qué película es?",
    "emojis": "TODO",
    "placeholder": "nombre de la película"
  },
  "respuestas": ["TODO: título", "TODO: título en inglés si lo vieron así"],
  "pistas": ["TODO: cuándo la vimos"],
  "puntaje_min": null,
  "premio": "Vale por una noche de película",
  "premio_sprite": "pelicula",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 17 · cesar

Cada letra está corrida un lugar (A→B, B→C...). Si cambias la frase, escribe solo la nueva en
`respuestas`, sin ñ ni tildes, y recalcula `cifrado` (el script avisa si no coinciden).

```json
{
  "dia": 17,
  "titulo": "Mensaje secreto",
  "tipo": "cesar",
  "config": {
    "ambiente": "boveda",
    "enunciado": "Descifra el mensaje: cada letra se movió un lugar en el abecedario",
    "cifrado": "UF RVJFSP NVDIP",
    "desplazamiento": 1,
    "placeholder": "el mensaje"
  },
  "respuestas": ["te quiero mucho"],
  "pistas": ["La A se volvió B", "Son tres palabras"],
  "puntaje_min": null,
  "premio": "Vale por un \"sí\" a lo que pidas",
  "premio_sprite": "corazon",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 18 · cronologia

Cuatro fotos de ustedes de distintas épocas. Los `id` son letras para que el orden no se adivine
por el nombre del archivo.

```json
{
  "dia": 18,
  "titulo": "Nuestra historia en fotos",
  "tipo": "cronologia",
  "config": {
    "ambiente": "recuerdos",
    "enunciado": "Ordena nuestras fotos de la más antigua a la más reciente",
    "fotos": [
      { "id": "a", "src": "media/TODO.webp" },
      { "id": "b", "src": "media/TODO.webp" },
      { "id": "c", "src": "media/TODO.webp" },
      { "id": "d", "src": "media/TODO.webp" }
    ]
  },
  "respuestas": ["TODO: ids en orden, por ejemplo c|a|d|b"],
  "pistas": ["TODO: una pista de la foto más antigua"],
  "puntaje_min": null,
  "premio": "Vale por una sesión de fotos juntos",
  "premio_sprite": "camara",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 19 · rascagana

```json
{
  "dia": 19,
  "titulo": "Rasca y gana",
  "tipo": "rascagana",
  "config": {
    "ambiente": "raspadita",
    "enunciado": "Hoy no hay reto: rasca la tarjeta"
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por un favor",
  "premio_sprite": "vale",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 20 · pregunta (5 partes, sobre ti)

Cinco preguntas sobre ti, con 3 o 4 opciones cada una. Que sean cosas que ella sabe, no trampas.

```json
{
  "dia": 20,
  "titulo": "¿Cuánto me conoces?",
  "tipo": "pregunta",
  "config": {
    "ambiente": "perfil",
    "preguntas": [
      { "enunciado": "TODO: pregunta 1", "opciones": ["TODO", "TODO", "TODO"] },
      { "enunciado": "TODO: pregunta 2", "opciones": ["TODO", "TODO", "TODO"] },
      { "enunciado": "TODO: pregunta 3", "opciones": ["TODO", "TODO", "TODO"] },
      { "enunciado": "TODO: pregunta 4", "opciones": ["TODO", "TODO", "TODO"] },
      { "enunciado": "TODO: pregunta 5", "opciones": ["TODO", "TODO", "TODO"] }
    ]
  },
  "respuestas": ["TODO: r1|r2|r3|r4|r5"],
  "pistas": ["TODO"],
  "puntaje_min": null,
  "premio": "Vale por una hamburguesa",
  "premio_sprite": "hamburguesa",
  "media_premio": null,
  "mensaje": "TODO"
}
```

## Días 21 a 25 · difícil

La recta final sube la emoción: la ruleta, tu video el día 22, las diferencias y la carta del día 25.

### Día 21 · ruleta

El servidor elige el segmento. Cambia los segmentos a tu gusto: todos deben ser premios que estés
dispuesto a dar.

```json
{
  "dia": 21,
  "titulo": "La ruleta de la suerte",
  "tipo": "ruleta",
  "config": {
    "ambiente": "feria",
    "enunciado": "Gira la ruleta",
    "segmentos": [
      "Vale por unas gomitas",
      "Vale por un Ferrero Rocher",
      "Vale por un jugo de papaya",
      "Vale por un abrazo de oso",
      "Vale por un masaje de 10 minutos",
      "Vale por un postre sorpresa"
    ]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Lo que salga en la ruleta",
  "premio_sprite": "ruleta",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 22 · laberinto

Al llegar al corazón se reproduce tu video. Que dure menos de 1 minuto y esté comprimido.

```json
{
  "dia": 22,
  "titulo": "El camino del girasol",
  "tipo": "laberinto",
  "config": {
    "ambiente": "girasol",
    "enunciado": "Lleva el girasol hasta el corazón",
    "tamano": 11,
    "semilla": 22
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por un día de consentirte",
  "premio_sprite": "girasol",
  "media_premio": "media/TODO.mp4",
  "mensaje": "TODO"
}
```

### Día 23 · diferencias

Dos versiones de una misma foto o ilustración con 5 cambios. Las `zonas` van en porcentaje del ancho
y alto (`x`, `y`) con un radio `r`. Claude Code puede calcularlas comparando las dos imágenes.

```json
{
  "dia": 23,
  "titulo": "Encuentra las 5 diferencias",
  "tipo": "diferencias",
  "config": {
    "ambiente": "detective",
    "enunciado": "Encuentra las 5 diferencias",
    "imagen_a": "media/TODO-a.webp",
    "imagen_b": "media/TODO-b.webp",
    "zonas": [
      { "x": 0, "y": 0, "r": 6 },
      { "x": 0, "y": 0, "r": 6 },
      { "x": 0, "y": 0, "r": 6 },
      { "x": 0, "y": 0, "r": 6 },
      { "x": 0, "y": 0, "r": 6 }
    ]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 5,
  "premio": "Vale por un postre a elección",
  "premio_sprite": "postre",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 24 · acertijo

La respuesta es el girasol que la acompañó todo el calendario.

```json
{
  "dia": 24,
  "titulo": "El último acertijo",
  "tipo": "acertijo",
  "config": {
    "ambiente": "estrellas",
    "enunciado": "Empecé como semilla el primer día de este calendario y crecí contigo cada día. ¿Qué soy?",
    "placeholder": "una palabra"
  },
  "respuestas": ["girasol", "el girasol", "un girasol", "la flor", "girasoles"],
  "pistas": ["Mira al costado del estante", "Soy amarillo y miro al sol"],
  "puntaje_min": null,
  "premio": "Vale por una cena especial",
  "premio_sprite": "cena",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 25 · carta

La carta se revela línea por línea. Escríbela en frases cortas, de 8 a 15 líneas. La firma puede ser
una foto de tu firma real y, si quieres, un audio tuyo leyéndola como `media_premio`.

```json
{
  "dia": 25,
  "titulo": "Para ti",
  "tipo": "carta",
  "config": {
    "enunciado": "Para ti",
    "lineas": ["TODO: línea 1", "TODO: línea 2", "TODO: línea 3"],
    "firma": "media/TODO-firma.webp"
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "El regalo principal, entregado en persona",
  "premio_sprite": "regalo",
  "media_premio": null,
  "mensaje": "TODO"
}
```

## Lo que tienes que completar tú

### Textos

- [ ] Los 25 `mensaje`: la nota que ella ve con cada vale (1 a 3 frases, con tus palabras)
- [ ] Día 5: elegir la canción de Carlos Rivera, sus 3 opciones falsas y una pista
- [ ] Día 11: el lugar especial, sus 3 pistas, las formas válidas de escribirlo y una pista extra
- [ ] Día 12: la frase bonita (inicio y final) y cuándo se la dijiste
- [ ] Día 16: la película, sus emojis y una pista
- [ ] Día 17 (opcional): cambiar "te quiero mucho" por otra frase
- [ ] Día 20: 5 preguntas sobre ti con sus opciones y respuestas
- [ ] Día 21: revisar que los 6 premios de la ruleta te convengan
- [ ] Día 25: la carta completa (8 a 15 líneas)
- [ ] Revisar las pistas de los días 1 y 7 ("Fue en invierno", "Las amarillas fueron en otra ocasión")

### Archivos para `public/media`

- [ ] Día 5: fragmento de unos 5 segundos de la canción, en `.mp3`
- [ ] Día 8: una foto de ustedes, cuadrada, en `.webp` de menos de 200 KB
- [ ] Día 18: 4 fotos de ustedes de distintas épocas, y su orden correcto
- [ ] Día 22: tu video, de menos de 1 minuto, en `.mp4` comprimido
- [ ] Día 23: dos versiones de una imagen con 5 diferencias
- [ ] Día 25: foto de tu firma y, si quieres, un audio tuyo leyendo la carta

### Sprites (ya dibujados)

- **Premios**: bombon, crema_volteada, chocolate, girasoles, microfono, jugo_fresa, corazon, mapa,
  pollo, gomitas, carta, regalo, crepe, ferrero, pelicula, camara, vale, hamburguesa, ruleta,
  girasol, postre, cena.
- **Cartas del día 4**: girasol, tulipan, rosa, ferrero, jugo_fresa, papaya, crepe, bombon.
- **Dulces del día 10**: gomitas, bombon, chocolate, ferrero.

Todos genéricos, sin logos ni empaques de marcas reales.
