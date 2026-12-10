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
| colorear | el color equivocado no pinta | se pinta y hay que corregirlo | igual que media |
| ahorcado | 8 errores | 6 errores | 4 errores |
| laberinto | 7×7 sin niebla | 9×9 con niebla | 11×11 con niebla |
| cesar | marca el giro correcto | giro libre | hay que escribir el mensaje |
| diferencias | sin castigo | sin castigo | cada fallo congela 2 s |
| cancion | escucha sin límite | 5 escuchas | 3 escuchas |
| acertijo (pistas visibles) | todas a la vista | todas a la vista | se destapan de a una |

Los valores explícitos de la `config` (`direcciones`, `piezas`, `max_errores`, `tamano`...) ganan a la dificultad.
`piezas` acepta 9, 16, 25 o 36; `tamano` del laberinto llega hasta 14.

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
- **Ronda de cambios del 9 de diciembre**: día 1 pregunta nueva; día 2 solo "crema volteada"; día 3 premio a
  elegir; día 4 con 16 parejas; día 6 con 12 palabras; día 8 rompecabezas 5×5 de un gatito pixel art original
  (no se usa ningún personaje con derechos); día 9 pasa a acertijo; día 10 con `aviso`; días 11, 12 y 18
  con premios nuevos; día 13 pasa a `colorear` (juego nuevo); día 15 con 4 palabras; día 16 con 3 películas;
  día 18 pasa a sopa de letras; día 21 sin el jugo de papaya; día 22 más largo y sin video; día 23 con 8
  diferencias sobre un dibujo; día 24 pasa a memoria.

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
| rompecabezas, laberinto, colorear | 1 | al completarlo |
| rascagana, ruleta, carta | 1 | al terminar de rascar, girar o leer |

En `diferencias`, las zonas (o los cambios del dibujo) van en `config` y el navegador puede verlas. Es aceptable para un juego de habilidad.

## Los 25 días de un vistazo

| Día | Tipo | Título | Premio |
|---|---|---|---|
| 1 | pregunta | Donde empezó todo | Vale por un Bon o Bon |
| 2 | acertijo | Del molde al plato | Vale por una crema volteada con coco |
| 3 | ordenar | Tu ranking dulce | Vale por un chocolate a elegir (Sublime, Triángulo, Princesa o Vizio) |
| 4 | memoria | Parejas en flor (16 parejas) | Vale por un ramo de girasoles |
| 5 | pregunta | Adivina quién canta (en espera) | Vale por una noche de karaoke de Carlos Rivera |
| 6 | sopaletras | Todo lo que te gusta (12 palabras) | Vale por un jugo de fresa |
| 7 | pregunta | Flores de cumpleaños | Vale por un abrazo de 1 minuto |
| 8 | rompecabezas | Un gatito en 25 piezas | Vale por una salida a donde tú elijas |
| 9 | acertijo | Dorado y a la brasa | Vale por un pollo a la brasa |
| 10 | atrapadulces | Lluvia de dulces (con aviso) | Vale por una bolsa de gomitas |
| 11 | acertijo | ¿Dónde estamos? (en espera) | Vale por una tarde de helados |
| 12 | pregunta | Termina la frase (en espera) | Vale por un desayuno sorpresa |
| 13 | colorear | Tus colores | Vale por un peluche |
| 14 | pregunta | Verdadero o falso (en espera) | Vale por un crepe |
| 15 | ahorcado | Letra por letra (4 palabras) | Vale por una cajita de Ferrero Rocher |
| 16 | emojis | Triple función | Vale por una salida al cine |
| 17 | cesar | Mensaje secreto | Vale por un "sí" a lo que pidas |
| 18 | sopaletras | Antojos de medianoche | Vale por un antojo a medianoche |
| 19 | rascagana | Rasca y gana | Vale por un favor |
| 20 | pregunta | ¿Cuánto me conoces? (en espera) | Vale por una hamburguesa |
| 21 | ruleta | La ruleta de la suerte | Lo que salga en la ruleta |
| 22 | laberinto | El camino del girasol (14×14) | Vale por un día de consentirte |
| 23 | diferencias | Encuentra las 8 diferencias | Vale por un postre a elección |
| 24 | memoria | Todo lo que ganaste | Vale por una cena especial |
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
      { "enunciado": "¿Cómo te describí la primera vez que te conocí?", "placeholder": "una palabra" }
    ]
  },
  "respuestas": ["rara", "muy rara", "una rara", "eras rara", "que eras rara"],
  "pistas": ["Es una sola palabra", "Empieza con R"],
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
  "titulo": "Del molde al plato",
  "tipo": "acertijo",
  "config": {
    "ambiente": "cocina",
    "enunciado": "Nazco en un molde, pero para lucirme me ponen cabeza abajo. Tiemblo cuando me tocas y mi sombrero es oscuro y dulce. ¿Qué soy?",
    "placeholder": "un postre"
  },
  "respuestas": ["crema volteada"],
  "pistas": ["Es un postre de cuchara y se come frío", "Tiene huevo y leche, y en tu casa lo preparan con mucho cariño"],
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
  "premio": "Vale por un chocolate a elegir: Sublime, Triángulo, Princesa o Vizio",
  "premio_sprite": "chocolate",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 4 · memoria

16 parejas: 8 flores y 8 dulces. En el celular se acomodan en 6 columnas y en pantallas anchas en 8.

```json
{
  "dia": 4,
  "titulo": "Parejas en flor",
  "tipo": "memoria",
  "config": {
    "ambiente": "floreria",
    "enunciado": "Encuentra las 16 parejas",
    "cartas": [
      "girasol",
      "tulipan",
      "rosa",
      "girasoles",
      "margarita",
      "lirio",
      "clavel",
      "nomeolvides",
      "bombon",
      "chocolate",
      "ferrero",
      "gomitas",
      "crepe",
      "crema_volteada",
      "postre",
      "helado"
    ]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 16,
  "premio": "Vale por un ramo de girasoles",
  "premio_sprite": "girasoles",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 5 · pregunta (3 partes)

Parte 1: letra. Parte 2: cuál NO es de Carlos Rivera (`Cielo Rojo` es inventada: la real es "Cielo Azul").
Parte 3: audio (`audio` dentro de la parte): pon el fragmento en `public/media` y su ruta aquí.

```json
{
  "dia": 5,
  "titulo": "Adivina quién canta",
  "tipo": "pregunta",
  "config": {
    "ambiente": "karaoke",
    "categoria": "Carlos Rivera",
    "preguntas": [
      {
        "enunciado": "¿De qué canción es esta letra?\n\nRespira lento\nRegresa el tiempo\nQue yo de amarte\nNo me arrepiento",
        "opciones": ["Te Esperaba", "Que Lo Nuestro Se Quede Nuestro", "Todavía No Te Olvido", "Si Te Vas"]
      },
      {
        "enunciado": "¿Cuál de estas NO es una canción de Carlos Rivera?",
        "opciones": ["Otras Vidas", "Cielo Rojo", "Te Esperaba", "Amo Mi Locura"]
      },
      {
        "enunciado": "Escucha el fragmento. ¿Qué canción es?",
        "audio": "media/TODO.mp3",
        "opciones": ["Me Muero", "Regrésame Mi Corazón", "Voy a Amarte", "Recuérdame"]
      }
    ]
  },
  "respuestas": ["Que Lo Nuestro Se Quede Nuestro|Cielo Rojo|Me Muero"],
  "pistas": ["Dos de las tres las has cantado en voz alta", "La inventada suena a otra que sí existe, pero con un color distinto"],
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
    "enunciado": "Encuentra las 12 palabras",
    "tamano": 12,
    "semilla": 6,
    "direcciones": ["horizontal", "vertical"],
    "palabras": ["FRESA", "PAPAYA", "CREPE", "GIRASOL", "FERRERO", "TULIPAN", "ROSA", "COCO", "BOMBON", "GOMITAS", "CHOCOLATE", "PRINCESA"]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 12,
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

Rompecabezas de 5×5 con un dibujo pixel art original (`gatito_lunar`, en `src/sprites/dibujos/escenas.ts`).
Si prefieres otra imagen, ponla en `public/media` y agrega `"imagen": "media/archivo.webp"` (cuadrada): gana al sprite.

```json
{
  "dia": 8,
  "titulo": "Un gatito en 25 piezas",
  "tipo": "rompecabezas",
  "config": {
    "ambiente": "album",
    "enunciado": "Arma el dibujo del gatito",
    "sprite": "gatito_lunar",
    "piezas": 25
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

### Día 9 · acertijo

```json
{
  "dia": 9,
  "titulo": "Dorado y a la brasa",
  "tipo": "acertijo",
  "config": {
    "ambiente": "polleria",
    "enunciado": "Doy vueltas y vueltas sobre el carbón, llego dorado con papas fritas y ensalada, y nunca me falta el ají. ¿Qué soy?",
    "placeholder": "una comida"
  },
  "respuestas": ["pollo a la brasa", "un pollo a la brasa", "el pollo a la brasa", "pollo a la braza", "pollito a la brasa", "pollo"],
  "pistas": ["Se come con la mano, sin vergüenza", "Lo pides en cuarto, medio o entero"],
  "puntaje_min": null,
  "premio": "Vale por un pollo a la brasa",
  "premio_sprite": "pollo",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 10 · atrapadulces

`aviso` se ve en la pantalla de título y en un cartelito sobre el juego.

```json
{
  "dia": 10,
  "titulo": "Lluvia de dulces",
  "tipo": "atrapadulces",
  "config": {
    "ambiente": "dulceria",
    "enunciado": "Atrapa al menos 15 dulces en 20 segundos",
    "duracion_seg": 20,
    "dulces": ["gomitas", "bombon", "chocolate", "ferrero"],
    "aviso": "Ojo: evita las gotas de lluvia. Cada una que atrapes te quita 2 dulces."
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
  "premio": "Vale por una tarde de helados",
  "premio_sprite": "helado",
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
  "premio": "Vale por un desayuno sorpresa",
  "premio_sprite": "taza",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 13 · colorear

Pinta por números: cada color de la paleta tiene un número y ella pinta los cuadritos del osito
con sus colores (negro, azul y marrón). `nombres` da el nombre y el orden de cada color.
En media, si pinta con el color equivocado se ve y lo corrige pintando encima.

```json
{
  "dia": 13,
  "titulo": "Tus colores",
  "tipo": "colorear",
  "config": {
    "ambiente": "pintura",
    "enunciado": "Pinta este osito con tus colores favoritos",
    "dibujo": "osito",
    "nombres": { "N": "Negro", "B": "Azul", "M": "Marrón", "K": "Marrón claro" }
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por un peluche",
  "premio_sprite": "osito",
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

Cuatro palabras seguidas, unidas por `|` en `respuestas` (viven solo en el servidor: el navegador recibe
las máscaras y pregunta letra por letra). Los 8 pétalos se comparten entre las cuatro: al adivinar
una pasa a la siguiente con los que le queden, y si se caen todos vuelve a empezar desde la primera.
`pistas_palabras` es el texto que se ve arriba de cada palabra.

```json
{
  "dia": 15,
  "titulo": "Letra por letra",
  "tipo": "ahorcado",
  "config": {
    "ambiente": "jardin",
    "enunciado": "Adivina las 4 palabras secretas",
    "pistas_palabras": ["Tu chocolate favorito", "La flor de este calendario", "Tu postre favorito", "Tu jugo favorito"],
    "max_errores": 8
  },
  "respuestas": ["FERRERO ROCHER|GIRASOL|CREMA VOLTEADA|JUGO DE FRESA"],
  "pistas": null,
  "puntaje_min": null,
  "premio": "Vale por una cajita de Ferrero Rocher",
  "premio_sprite": "ferrero",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 16 · emojis

Tres películas, una por función. Escribe cada una y al final se revisan juntas; si falla,
se le dice cuáles están bien. En `respuestas`, cada fila son las tres unidas por `|`: para cada
película vale cualquiera de las formas que aparezcan en esa posición.

```json
{
  "dia": 16,
  "titulo": "Triple función",
  "tipo": "emojis",
  "config": {
    "ambiente": "cine",
    "enunciado": "¿Qué películas son?",
    "peliculas": [
      { "emojis": "🚢🧊💑💔" },
      { "emojis": "👴🎈🏠🐕" },
      { "emojis": "💀🎸👦🌼" }
    ],
    "placeholder": "nombre de la película"
  },
  "respuestas": ["Titanic|Up|Coco", "El Titanic|Up una aventura de altura|Coco"],
  "pistas": ["Un barco, una casa que vuela y una guitarra"],
  "puntaje_min": null,
  "premio": "Vale por una salida al cine",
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

### Día 18 · sopaletras

Dificultad media: también hay palabras en diagonal.

```json
{
  "dia": 18,
  "titulo": "Antojos de medianoche",
  "tipo": "sopaletras",
  "config": {
    "ambiente": "estrellas",
    "enunciado": "Encuentra los 8 antojos",
    "tamano": 11,
    "semilla": 18,
    "palabras": ["PIZZA", "HELADO", "CANCHITA", "GALLETAS", "ALFAJOR", "PICARONES", "CHOCOLATE", "SALCHIPAPA"]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 8,
  "premio": "Vale por un antojo a medianoche",
  "premio_sprite": "luna",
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

La recta final sube la emoción: la ruleta, el laberinto más largo, las diferencias, la memoria sin vistazo y la carta del día 25.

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
      "Vale por lo que tú quieras",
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

14×14 con niebla. La semilla 72 da uno de los caminos más largos para ese tamaño (292 pasos;
el de antes, 11×11, tenía 160).

```json
{
  "dia": 22,
  "titulo": "El camino del girasol",
  "tipo": "laberinto",
  "config": {
    "ambiente": "girasol",
    "enunciado": "Lleva el girasol hasta el corazón",
    "tamano": 14,
    "semilla": 72
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por un día de consentirte",
  "premio_sprite": "girasol",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 23 · diferencias

Dos versiones de un dibujo pixel art (`casita_jardin`, 32×32). Cada cambio pinta un bloque desde
(`x`, `y`) de `w`×`h` píxeles (1 si no se pone) con la letra `c` de la paleta: unos se notan
(la ventanita del techo, la chimenea) y otros son de un solo píxel (el pomo de la puerta, una estrella).
`dificultad: medio` para que tocar mal no congele la mesa.

```json
{
  "dia": 23,
  "titulo": "Encuentra las 8 diferencias",
  "tipo": "diferencias",
  "config": {
    "ambiente": "detective",
    "enunciado": "Encuentra las 8 diferencias",
    "dificultad": "medio",
    "sprite": "casita_jardin",
    "cambios": [
      { "x": 18, "y": 6, "c": "K", "w": 2, "h": 2 },
      { "x": 14, "y": 10, "c": "Y", "w": 2, "h": 2 },
      { "x": 18, "y": 18, "c": "Y", "w": 3 },
      { "x": 15, "y": 22, "c": "M" },
      { "x": 1, "y": 12, "c": "H" },
      { "x": 27, "y": 22, "c": "H", "h": 4 },
      { "x": 6, "y": 3, "c": "Y" },
      { "x": 5, "y": 27, "c": "Y" }
    ]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 8,
  "premio": "Vale por un postre a elección",
  "premio_sprite": "postre",
  "media_premio": null,
  "mensaje": "TODO"
}
```

### Día 24 · memoria

Memoria difícil (sin vistazo) con los premios del calendario.

```json
{
  "dia": 24,
  "titulo": "Todo lo que ganaste",
  "tipo": "memoria",
  "config": {
    "ambiente": "recuerdos",
    "enunciado": "Encuentra las 10 parejas",
    "cartas": ["microfono", "pollo", "hamburguesa", "pelicula", "mapa", "carta", "corazon", "ruleta", "helado", "taza"]
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 10,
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
- [ ] Día 5 (en espera): elegir la canción de Carlos Rivera, sus 3 opciones falsas y una pista
- [ ] Día 11 (en espera): el lugar especial, sus 3 pistas, las formas válidas de escribirlo y una pista extra
- [ ] Día 12 (en espera): la frase bonita (inicio y final) y cuándo se la dijiste
- [ ] Día 14 (en espera): revisar las 5 afirmaciones
- [ ] Día 17 (opcional): cambiar "te quiero mucho" por otra frase
- [ ] Día 20 (en espera): 5 preguntas sobre ti con sus opciones y respuestas
- [ ] Día 25: la carta completa (8 a 15 líneas)
- [ ] Revisar las pistas del día 1 ("Es una sola palabra", "Empieza con R") y del 7 ("Las amarillas fueron en otra ocasión")
- [ ] Revisar las palabras del día 15 y las películas del día 16 (las puse yo: Titanic, Up y Coco)

### Archivos para `public/media`

- [ ] Día 5: fragmento de unos 5 segundos de la canción, en `.mp3`
- [ ] Día 25: foto de tu firma y, si quieres, un audio tuyo leyendo la carta

Los días 8 y 23 ya no necesitan fotos (usan dibujos), el 18 ya no usa fotos y el 22 ya no lleva video.

### Sprites (ya dibujados)

- **Premios**: bombon, crema_volteada, chocolate, girasoles, microfono, jugo_fresa, corazon, mapa,
  pollo, gomitas, helado, taza, osito, crepe, ferrero, pelicula, vale, hamburguesa, ruleta,
  girasol, postre, cena, luna, regalo.
- **Cartas del día 4**: girasol, tulipan, rosa, girasoles, margarita, lirio, clavel, nomeolvides,
  bombon, chocolate, ferrero, gomitas, crepe, crema_volteada, postre, helado.
- **Cartas del día 24**: microfono, pollo, hamburguesa, pelicula, mapa, carta, corazon, ruleta, helado, taza.
- **Dulces del día 10**: gomitas, bombon, chocolate, ferrero.
- **Escenas de 32×32**: gatito_lunar (día 8) y casita_jardin (día 23), dibujos originales.
- **Para pintar (día 13)**: osito.

Todos genéricos, sin logos ni empaques de marcas reales.
