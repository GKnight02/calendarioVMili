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
| crucigrama | dice qué palabras están bien | igual que fácil | solo dice cuántas |
| cajafuerte | 3 símbolos, 10 intentos | 4 símbolos, 8 intentos | 4 que pueden repetirse, 8 intentos |
| escapada | aviso largo, pocas falsas alarmas | aviso corto | aviso cortísimo, más falsas alarmas |
| cesar | marca el giro correcto | giro libre | hay que escribir el mensaje |
| diferencias | sin castigo | sin castigo | cada fallo congela 2 s |
| cancion | escucha sin límite | 5 escuchas | 3 escuchas |
| acertijo (pistas visibles) | todas a la vista | todas a la vista | se destapan de a una |

Los valores explícitos de la `config` (`direcciones`, `piezas`, `max_errores`, `tamano`...) ganan a la dificultad.
`piezas` acepta 9, 16, 25 o 36; `tamano` del laberinto llega hasta 30.

### Ambiente

`"ambiente"` en la `config` decide el decorado del juego (colores de la consola, adornos y,
en `pregunta`, la forma de la tarjeta). Si lo quitas, el juego usa el suyo por defecto.
Los disponibles están en `src/juegos/ambientes.ts` y se ven en `/sala`:
`calendario`, `cocina`, `chocolateria`, `floreria`, `karaoke`, `mercado`, `cumpleanos`,
`album`, `polleria`, `dulceria`, `viaje`, `carta`, `pintura`, `pizarra`, `jardin`, `cine`,
`heladeria`, `desayuno`, `hamburgueseria`, `boveda`, `recuerdos`, `raspadita`, `perfil`, `feria`, `granja`, `girasol`, `detective`, `estrellas`.

## Convenciones del contenido

- `respuestas`: lista de respuestas válidas. El servidor ignora mayúsculas, tildes y signos.
- En `ordenar` y `cronologia`, la respuesta es el orden correcto unido por `|`.
- En preguntas con varias partes, la respuesta es cada respuesta unida por `|`, en el mismo orden.
- `puntaje_min` solo aplica a juegos de habilidad (los que tienen `respuestas: null`).
- `mensaje` es la dedicatoria que el caballero G le dice a ella junto al vale (lo escribió Claude a pedido tuyo: cámbialo cuando quieras; el pie "— Caballero G" lo pone la interfaz).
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
  elegir; día 4 con 16 parejas; día 6 con 12 palabras; día 7 pasa a `ramo` (juego nuevo de flores); día 8 rompecabezas 5×5 de un perrito pixel art original
  (no se usa ningún personaje con derechos); día 9 pasa a `polluelo` (juego nuevo de plataformas); día 10 con `aviso`; día 11 pasa a `heladero` (juego nuevo, estilo Simón); día 12 pasa a `panqueques` y día 20 a `hamburguesa` (juegos nuevos); días 12 y 18
  con premios nuevos; día 13 pasa a `colorear` (juego nuevo) y, en la ronda siguiente, a `pizzeria` (juego nuevo de cuatro pasos: amasar, salsa, ingredientes y horno); día 15 con 4 palabras; día 16 pasa a `combo` (juego nuevo, estilo tres en raya en la dulcería del cine);
  día 18 pasa a sopa de letras; día 21 sin el jugo de papaya; día 22 más largo y sin video; día 23 con 8
  diferencias sobre un dibujo; día 24 pasa a `cielo` (juego nuevo de cinco partes: "Cielo de cinco estrellas"); día 14 pasa a `peluchera` (juego nuevo de máquina de garra, dificultad media) y su mensaje ya no habla de verdadero o falso.
- **Ronda de cambios del 11 de diciembre**: día 15 pasa a `crucigrama` (juego nuevo de palabras, 10 palabras con
  cruces, el servidor revisa palabra por palabra); día 17 pasa a `cajafuerte` (juego nuevo: descifrar la combinación
  de la caja del "sí") y su mensaje ya no habla de descifrar un mensaje; día 18 pasa a `escapada` (juego nuevo de
  sigilo: cruzar el pasillo sin despertar al perrito); día 22 crece a 24×24 con cámara, más cruces (`ramas`) y 3 gotas
  que juntar antes de que se abra el corazón (`llaves`).
- **Ronda de cambios del 13 de diciembre**: día 19 pasa de `rascagana` a `tuberias` (juego nuevo, "Enciende la
  brasa": girar tubos para llevar el gas al horno; 5×5 y 6×6 con giros contados), con dificultad forzada a difícil
  y mensaje nuevo. Primero se probó un `nonograma`, pero era muy complicado; ese juego queda en la sala (`/sala`).
  Día 23 pasa de `diferencias` a `foto` (juego nuevo, "Foto en un parpadeo": mirar una escena de spa que se
  mueve unos segundos y responder sus detalles; 2 fotos, difícil).
- **Ronda de cambios del 14 de diciembre**: día 24 pasa de `cielo` a `cena` (juego nuevo, "La cena de cinco
  tiempos": cinco retos distintos, uno por tiempo) con mensaje nuevo. El cielo de cinco estrellas queda en la sala.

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
| pizzeria | 1 | al sacar la pizza del horno en su punto |
| ramo | ramos entregados | al entregar el último ramo |
| polluelo | 1 | al llegar con mamá gallina |
| combo | 1 | al cumplir el pedido dentro de los movimientos |
| peluchera | peluches del pedido entregados (8) | al entregar el último peluche del pedido; si se acaban los intentos, "Otra vez" |
| cielo | 5 (una por estrella) | al encender la quinta estrella; cada parte fallida solo se repite |
| cajafuerte | 1 | al abrir la caja; si se acaban los intentos, la combinación cambia |
| escapada | antojos recogidos (3) | al abrir la refri; si la descubren, vuelve al último antojo |
| rascagana, ruleta, carta | 1 | al terminar de rascar, girar o leer |

En `diferencias`, las zonas (o los cambios del dibujo) van en `config` y el navegador puede verlas. Es aceptable para un juego de habilidad.

## Los 25 días de un vistazo

| Día | Tipo | Título | Premio |
|---|---|---|---|
| 1 | pregunta | Donde empezó todo | Vale por un Bon o Bon |
| 2 | acertijo | Del molde al plato | Vale por una crema volteada con coco |
| 3 | ordenar | Tu ranking dulce | Vale por un chocolate a elegir (Sublime, Triángulo, Princesa o Vizio) |
| 4 | memoria | Parejas en flor (16 parejas) | Vale por un abrazo de 1 minuto |
| 5 | pregunta | Adivina quién canta (en espera) | Vale por un masaje de manos de 10 minutos |
| 6 | sopaletras | Todo lo que te gusta (12 palabras) | Vale por un desayuno |
| 7 | ramo | Ramos a pedido (4 ramos) | Vale por una bolsa de gomitas |
| 8 | rompecabezas | Un perrito en 25 piezas | Vale por un crepe |
| 9 | polluelo | Mamá gallina | Vale por una cajita de Ferrero Rocher |
| 10 | atrapadulces | Lluvia de dulces (con aviso) | Vale por un postre a elección |
| 11 | heladero | Pedido de helados (8 rondas) | Vale por una tarde de helados |
| 12 | panqueques | Panqueques al punto (8 panqueques) | Vale por un favor |
| 13 | pizzeria | La pizzería de G (4 pasos) | Vale por una pizza |
| 14 | peluchera | La peluchera (8 peluches) | Vale por un peluche |
| 15 | crucigrama | Crucigrama de tus cosas (10 palabras) | Vale por un ramo |
| 16 | combo | Combo de cine (20 movimientos) | Vale por una salida al cine |
| 17 | cajafuerte | La caja del sí (4 símbolos, 8 intentos) | Vale por un "sí" a lo que pidas |
| 18 | escapada | Antojos de medianoche (3 antojos) | Vale por un antojo a medianoche |
| 19 | tuberias | Enciende la brasa (2 partes, difícil) | Vale por ir a comer pollo a la brasa |
| 20 | hamburguesa | Arma tu hamburguesa (8 pisos) | Vale por una hamburguesa |
| 21 | ruleta | La ruleta de la suerte | Lo que salga en la ruleta |
| 22 | laberinto | El camino del girasol (24×24, 3 gotas) | Vale por una salida a donde tú elijas |
| 23 | foto | Foto en un parpadeo (2 fotos, difícil) | Vale por un día de consentirte |
| 24 | cena | La cena de cinco tiempos (5 tiempos, difícil) | Vale por una cena especial |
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
  "mensaje": "Mi dama, el día que te conocí mi armadura se aflojó sola. Este Bon o Bon es el primer tributo de este caballero a tu reino."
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
  "mensaje": "Dicen que un caballero resiste mil batallas, pero yo caigo rendido ante una crema volteada contigo. Que tu sonrisa tiemble tanto como ella."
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
  "mensaje": "He cruzado montañas y castillos, y ningún chocolate se compara con lo dulce que eres tú, Mili. Elige el que quieras, mi reina."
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
  "premio": "Vale por un abrazo de 1 minuto",
  "premio_sprite": "corazon",
  "media_premio": null,
  "mensaje": "Cada abrazo tuyo es un escudo que me protege de todo. Hoy te debo uno de un minuto entero, aunque ya sabes que no me voy a querer soltar."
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
        "audio": "media/q7m2x.mp3",
        "inicio_seg": 60,
        "duracion_seg": 10,
        "opciones": ["Me Muero", "Regrésame Mi Corazón", "Voy a Amarte", "Recuérdame"]
      }
    ]
  },
  "respuestas": ["Que Lo Nuestro Se Quede Nuestro|Cielo Rojo|Me Muero"],
  "pistas": ["Dos de las tres las has cantado en voz alta", "La inventada suena a otra que sí existe, pero con un color distinto"],
  "puntaje_min": null,
  "premio": "Vale por un masaje de manos de 10 minutos",
  "premio_sprite": "corazon",
  "media_premio": null,
  "mensaje": "Si pudiera, pediría a todos los juglares del reino que cantaran lo que siento por ti. Mientras tanto, tendrás mis manos para cuidarte."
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
  "premio": "Vale por un desayuno",
  "premio_sprite": "taza",
  "media_premio": null,
  "mensaje": "Cada mañana a tu lado vale más que todos los tesoros del reino. Despertar contigo sería mi mejor victoria."
}
```

### Día 7 · ramo (juego nuevo)

Florería: llegan pedidos de ramos ("2 rosas, 1 girasol...") y en una huerta de 9 macetas brotan flores (brote, flor abierta,
marchita). Hay que cortar solo las del pedido mientras están abiertas. Una flor que no es del pedido o una abeja cuesta una
vida (4 en fácil). Cada ramo lleva una flor más que el anterior (3, 4, 5, 6...). Con `ramos: 4` dura poco más de un minuto.
Es de habilidad: `puntaje_min` debe ser igual a `ramos`.

```json
{
  "dia": 7,
  "titulo": "Ramos a pedido",
  "tipo": "ramo",
  "config": {
    "ambiente": "floreria",
    "enunciado": "Corta las flores que pide cada ramo",
    "ramos": 4
  },
  "respuestas": null,
  "pistas": [],
  "puntaje_min": 4,
  "premio": "Vale por una bolsa de gomitas",
  "premio_sprite": "gomitas",
  "media_premio": null,
  "mensaje": "Las flores se marchitan, mi dama, pero lo que siento por ti florece cada día. Estas gomitas son para que endulces tu camino."
}
```

### Día 8 · rompecabezas

Rompecabezas de 5×5 con un dibujo pixel art original (`perro_lunar`, en `src/sprites/dibujos/escenas.ts`).
Si prefieres otra imagen, ponla en `public/media` y agrega `"imagen": "media/archivo.webp"` (cuadrada): gana al sprite.

```json
{
  "dia": 8,
  "titulo": "Un perrito en 25 piezas",
  "tipo": "rompecabezas",
  "config": {
    "ambiente": "album",
    "enunciado": "Arma el dibujo del perrito",
    "sprite": "perro_lunar",
    "piezas": 25
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por un crepe",
  "premio_sprite": "crepe",
  "media_premio": null,
  "mensaje": "Armaste el dibujo pieza por pieza, igual que armaste mi corazón sin darte cuenta. Mi crepe favorito sería uno compartido contigo."
}
```

### Día 9 · polluelo (juego nuevo)

Un polluelo quiere llegar con su mamá gallina. Es un juego de plataformas por una granja: el polluelo se mueve a los
lados y salta (mantener apretado salta más alto; hay un instante de gracia al dejar un borde y se recuerda un salto
pulsado justo antes de aterrizar). Hay zanjas de 2 a 4 baldosas, un tablón de apoyo en las anchas, fardos y cajones
para saltar, una escalera de cajas, tablones colgados hasta un muro, dos carretas que van y vienen sobre zanjas largas,
semillas para recoger y banderitas de puesto. Si cae a una zanja pierde una vida y vuelve al último puesto; sin vidas
empieza de nuevo (fácil 5, media 4, difícil 3; en difícil las carretas van más rápido y hay menos instante de gracia).
Dura unos 30 segundos corriendo sin parar y 1 a 2 minutos jugando con cuidado.
El nivel está en `src/juegos/Polluelo/nivel.ts`; hay un jugador automático (`bot.ts`) que lo termina en los tests,
así que cualquier cambio del nivel que lo vuelva imposible rompe `npm test`.
Es de habilidad: `puntaje_min` es 1 (llegar con mamá).

```json
{
  "dia": 9,
  "titulo": "Mamá gallina",
  "tipo": "polluelo",
  "config": {
    "ambiente": "granja",
    "enunciado": "Lleva al polluelo con su mamá sin caer en las zanjas"
  },
  "respuestas": null,
  "pistas": [],
  "puntaje_min": 1,
  "premio": "Vale por una cajita de Ferrero Rocher",
  "premio_sprite": "ferrero",
  "media_premio": null,
  "mensaje": "Ni el polluelo más valiente llega tan lejos como yo por ti. Que estos Ferrero te recuerden que contigo todo me sabe a oro."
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
  "premio": "Vale por un postre a elección",
  "premio_sprite": "postre",
  "media_premio": null,
  "mensaje": "Atrapaste dulces como atrapaste mi corazón: sin esfuerzo y sin soltarlo jamás. Elige el postre, que yo pongo la compañía."
}
```

## Días 11 a 20 · media

La segunda semana es sobre todo de habilidad: helados, panqueques y la torre de hamburguesa.
Los mensajes de cada vale ya los dice el caballero G; revísalos y ajústalos con tus palabras.

### Día 11 · heladero (juego nuevo)

El heladero dicta un pedido de sabores (Fresa, Vainilla, Chocolate, Maracuyá) y hay que repetirlo en el mismo
orden, como un Simón. Cada ronda suma un sabor. Con `rondas: 8` el pedido llega a 9 sabores y la partida dura
unos 2 minutos. En media tiene 3 vidas; si se acaban "se derrite el pedido" y empieza de cero.
Es de habilidad: `puntaje_min` debe ser igual a `rondas`. Pasa por el servidor como cualquier puntaje.

```json
{
  "dia": 11,
  "titulo": "Pedido de helados",
  "tipo": "heladero",
  "config": {
    "ambiente": "heladeria",
    "enunciado": "Repite el pedido del heladero",
    "rondas": 8
  },
  "respuestas": null,
  "pistas": [],
  "puntaje_min": 8,
  "premio": "Vale por una tarde de helados",
  "premio_sprite": "helado",
  "media_premio": null,
  "mensaje": "Tengo el corazón derretido como un helado al sol, y la culpa la tienes tú. Una tarde de helados juntos, mi reina."
}
```

### Día 12 · panqueques (juego nuevo)

Tres sartenes al fuego. Cada panqueque se cocina por un lado, hay que tocarlo cuando está dorado para voltearlo
y otra vez cuando la segunda cara también lo está para servirlo en el plato. Crudo o quemado cuesta una vida
(3 en media). Con `meta: 8` la partida dura menos de un minuto. Es de habilidad: `puntaje_min` debe ser igual a `meta`.

```json
{
  "dia": 12,
  "titulo": "Panqueques al punto",
  "tipo": "panqueques",
  "config": {
    "ambiente": "desayuno",
    "enunciado": "Sirve los panqueques en su punto",
    "meta": 8
  },
  "respuestas": null,
  "pistas": [],
  "puntaje_min": 8,
  "premio": "Vale por un favor",
  "premio_sprite": "vale",
  "media_premio": null,
  "mensaje": "Nada se me da mejor que servirte, mi dama. Pide un favor y este caballero lo cumplirá, aunque tenga que cruzar el reino entero."
}
```

### Día 13 · pizzeria (juego nuevo)

La pizzería de G: la pizza se arma en cuatro pasos y cada uno se juega distinto.
1) **Amasar**: la bolita se aplasta con cada golpe y se estira hasta ser una masa redonda (10, 12 o 14 golpes según la dificultad).
2) **Salsa**: se pinta con el dedo (o el ratón) sobre la masa; hay que cubrir el 90 % sin dejar huecos. Después cae el queso.
3) **Ingredientes**: una comanda (una mini pizza) muestra qué va en cada una de las 8 rebanadas: pepperoni, champiñón o albahaca.
Se elige el ingrediente en la bandeja y se toca su rebanada; un error cuesta una vida y, sin vidas, se vuelve a empezar este paso.
4) **Horno**: la pizza se hornea sola y hay que "sacarla" cuando la aguja está en la franja dorada (muy pronto está cruda, muy tarde se quema; se puede repetir).
`pedido` es opcional: 8 ingredientes (`pepperoni`, `hongo`, `albahaca`) girando desde la rebanada de arriba hacia la derecha.
Es de habilidad: `puntaje_min` es 1 (el navegador envía 1 al sacar la pizza en su punto). La lógica está en `src/juegos/Pizzeria/pizza.ts`.

```json
{
  "dia": 13,
  "titulo": "La pizzería de G",
  "tipo": "pizzeria",
  "config": {
    "ambiente": "pizzeria",
    "enunciado": "Arma la pizza de la comanda y sácala del horno en su punto"
  },
  "respuestas": null,
  "pistas": [],
  "puntaje_min": 1,
  "premio": "Vale por una pizza",
  "premio_sprite": "pizza",
  "media_premio": null,
  "mensaje": "Hasta el mejor pizzero del reino se rinde ante ti. Esta pizza lleva mi cariño en cada rebanada, y la mejor rebanada siempre será la tuya."
}
```

### Día 14 · peluchera (juego nuevo)

Una máquina de garra: una cinta lleva siete peluches hacia la salida, acelerando y frenando. Se mueve la garra
(flechas, arrastrando el dedo o con el teclado), se baja y se lleva hasta la salida un peluche del pedido. El pedido
son **8 peluches**, dos de cada tipo: osito, conejito, gatito (gris azulado) y patito (amarillo); cada uno tacha su
casilla. Si cae casi al centro lo agarra firme; si apenas lo roza se resbala a mitad de camino y hay que apretar a
tiempo. Con cada entrega la cinta acelera, y el osito dorado regala 2 intentos. Hay 15 intentos (dificultad media)
y todo sale de la dificultad; una partida dura entre 2 y 3 minutos. Es de habilidad: `puntaje_min` es 8, uno por
peluche del pedido. `pedido` (3 a 12) e `intentos` se pueden ajustar en `config`.

```json
{
  "dia": 14,
  "titulo": "La peluchera",
  "tipo": "peluchera",
  "config": {
    "ambiente": "peluchera",
    "enunciado": "Saca los peluches del pedido"
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 8,
  "premio": "Vale por un peluche",
  "premio_sprite": "osito",
  "media_premio": null,
  "mensaje": "Tú sí que sabes agarrar lo que quieres: a mí me agarraste el corazón de un solo intento. Te mereces un peluche que te abrace cuando yo no pueda."
}
```

### Día 15 · crucigrama (juego nuevo)

Un crucigrama de 10 palabras sobre ella (11×11 casillas, 10 cruces). Se escribe con el teclado del juego
o el de la compu; tocar dos veces un cruce cambia entre horizontal y vertical. Cuando la grilla está llena,
"Revisar" manda todo y el servidor responde qué palabras están bien: en fácil y media esas quedan fijas en
verde; en difícil solo dice cuántas. Las letras viven solo en `respuestas` (el navegador recibe dónde va cada
palabra, su largo y su pista, nunca las letras). Dificultad media.

Cada palabra lleva `fila` y `col` de su primera casilla (desde 0), `dir` (`h` o `v`) y `largo`. La respuesta
une las palabras con `|` **en el mismo orden que `palabras`**. Si cambias una palabra, revisa que los cruces
sigan coincidiendo (el script avisa si no). Los números de la grilla se ponen solos.

```json
{
  "dia": 15,
  "titulo": "Crucigrama de tus cosas",
  "tipo": "crucigrama",
  "config": {
    "ambiente": "cuaderno",
    "enunciado": "Llena el crucigrama: todas las respuestas son cosas tuyas y de este calendario",
    "palabras": [
      { "pista": "Carlos ___: el cantante de tus karaokes", "fila": 3, "col": 0, "dir": "h", "largo": 6 },
      { "pista": "El chocolate que lo empezó todo", "fila": 3, "col": 10, "dir": "v", "largo": 7 },
      { "pista": "El pollo más rico es a la...", "fila": 10, "col": 1, "dir": "h", "largo": 5 },
      { "pista": "Lo llevaste saltando zanjas hasta su mamá gallina", "fila": 6, "col": 3, "dir": "h", "largo": 8 },
      { "pista": "La flor que crece en la maceta con cada día que superas", "fila": 0, "col": 5, "dir": "v", "largo": 7 },
      { "pista": "La amasaste, le pusiste salsa y la sacaste del horno en su punto", "fila": 6, "col": 3, "dir": "v", "largo": 5 },
      { "pista": "Te ganaste una bolsa armando ramos a pedido", "fila": 0, "col": 1, "dir": "v", "largo": 7 },
      { "pista": "El chocolate que pusiste primero en tu ranking dulce", "fila": 1, "col": 3, "dir": "h", "largo": 8 },
      { "pista": "Lo que te ganaste ayer en la máquina de garra", "fila": 0, "col": 8, "dir": "v", "largo": 7 },
      { "pista": "Repitiendo pedidos te ganaste una tarde de...", "fila": 8, "col": 5, "dir": "h", "largo": 6 }
    ]
  },
  "respuestas": ["RIVERA|BONOBON|BRASA|POLLUELO|GIRASOL|PIZZA|GOMITAS|PRINCESA|PELUCHE|HELADO"],
  "pistas": ["Casi todas las respuestas salieron de los días 1 al 14", "Si una se resiste, empieza por las letras de las palabras que la cruzan"],
  "puntaje_min": null,
  "premio": "Vale por un ramo",
  "premio_sprite": "girasoles",
  "media_premio": null,
  "mensaje": "Letra por letra, día por día, aprendí tu nombre de memoria y mi corazón lo repite sin cansarse. Un ramo para ti, mi flor favorita."
}
```

### Día 16 · combo (juego nuevo)

Combo de cine: tablero de 7×7 con seis piezas de la dulcería (palomitas, refrescos, boletos, gomitas,
chocolates y claquetas). Se cambian dos piezas vecinas para juntar 3 o más iguales; las que
estallan caen y las de arriba rellenan, así que hay cascadas. Una línea de 4 deja una estrella que limpia
su fila y su columna (y las estrellas que encuentre en el camino). El pedido de la función pide cierta
cantidad de palomitas, refrescos y boletos, y hay un número fijo de movimientos: si se acaban antes de
cumplir el pedido, puede jugar otra vez. Si no queda ninguna jugada, el tablero se baraja solo. Si se
queda quieta unos segundos, se ilumina una jugada. Con la dificultad media son 20 movimientos y un
pedido de 14 palomitas, 12 refrescos y 10 boletos.

`pedidos` y `movimientos` son opcionales y mandan sobre la dificultad. Las claves de `pedidos` son
`palomitas`, `refresco`, `boleto`, `gomitas`, `chocolate` y `claqueta`. Es de habilidad: `puntaje_min` es 1
(el navegador envía 1 al cumplir el pedido). Ver `src/juegos/Combo/`.

```json
{
  "dia": 16,
  "titulo": "Combo de cine",
  "tipo": "combo",
  "config": {
    "ambiente": "cine",
    "enunciado": "Prepara el pedido de la función antes de que empiece la peli"
  },
  "respuestas": null,
  "pistas": [],
  "puntaje_min": 1,
  "premio": "Vale por una salida al cine",
  "premio_sprite": "pelicula",
  "media_premio": null,
  "mensaje": "Las mejores historias del reino no están en el cine: están en cada momento a tu lado. Que la próxima función la veamos juntos."
}
```

### Día 17 · cajafuerte (juego nuevo)

La caja fuerte del "sí": hay que adivinar una combinación de 4 símbolos (corazón, girasol, luna, nota, llave
y tulipán, sin repetirse). Tras cada intento la bitácora marca un corazón por cada símbolo en su lugar y una
estrellita por cada uno que está pero en otro lugar. Con la dificultad media son 8 intentos; si se acaban, la
caja se traba, la combinación cambia y vuelve a empezar. Al acertar se retiran los cerrojos, gira la rueda y
la puerta se abre en 3D mostrando el "Sí".

Es de habilidad: la combinación sale al azar en el navegador y al abrir se envía 1 (`puntaje_min`: 1).
Opcionales: `simbolos` (de 4 a 8 sprites), `largo` (3 a 5), `intentos` (5 o más) y `repetidos` (`true` para
que un símbolo pueda salir dos veces, como en difícil). Ver `src/juegos/CajaFuerte/`.

```json
{
  "dia": 17,
  "titulo": "La caja del sí",
  "tipo": "cajafuerte",
  "config": {
    "ambiente": "boveda",
    "enunciado": "Abre la caja fuerte: adentro te espera un sí"
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por un \"sí\" a lo que pidas",
  "premio_sprite": "corazon",
  "media_premio": null,
  "mensaje": "Abriste la caja fuerte, pero lo que siento por ti no necesita clave: es claro como el día. Pide lo que quieras y este caballero dirá que sí."
}
```

### Día 18 · escapada (juego nuevo)

Escapada a la cocina: es medianoche y el caballero G cruza el pasillo de puntitas para traerle sus antojos
(chocolate, palomitas y pizza) sin despertar al perrito que duerme junto a la cocina. Mientras ella mantiene
apretado (la pantalla, el botón, la barra espaciadora o la flecha derecha), él camina; al soltar, se queda quieto.
Cuando el perrito mueve la oreja está por despertar; si abre los ojos y el caballero se mueve, ladra, se
prenden las luces y vuelve al último antojo que recogió. A veces es falsa alarma. Las tablas oscuras del piso
crujen y lo despiertan a medias. Un monitor en la esquina muestra al perrito aunque esté fuera de pantalla.
Al llegar se abre la refri y sale el helado.

Es de habilidad: al abrir la refri se envía el número de antojos, así que `puntaje_min` es ese número (3).
Opcionales: `antojos` (de 1 a 5 sprites) y `largo` del pasillo (300 a 1200; por defecto 720, poco más de un
minuto con las esperas). Ver `src/juegos/Escapada/`.

```json
{
  "dia": 18,
  "titulo": "Antojos de medianoche",
  "tipo": "escapada",
  "config": {
    "ambiente": "medianoche",
    "enunciado": "Trae los antojos sin despertar al perrito"
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 3,
  "premio": "Vale por un antojo a medianoche",
  "premio_sprite": "luna",
  "media_premio": null,
  "mensaje": "Cuando sale la luna y el castillo duerme, yo sigo despierto pensando en ti. Un antojo de medianoche, y que sea contigo."
}
```

### Día 19 · tuberias (juego nuevo)

"Enciende la brasa": un tablero de azulejos con piezas de tubo revueltas. El gas sale de un balón a la
izquierda y tiene que llegar al horno de la derecha. Tocar una pieza la gira un cuarto de vuelta, y los tubos
con gas se encienden a medida que el camino avanza, así que siempre se ve hasta dónde llegó. Cuando el gas
llega al horno se manda el tablero y el servidor lo revisa. Si está bien, la brasa se prende y se pasa al
segundo horno. Unos 5 a 10 minutos.

- **Parte 1:** un tablero de 5×5, sin límite.
- **Parte 2:** un tablero de 6×6 con 32 giros contados. Cualquier camino que funcione pasa por 21 piezas
  y necesita al menos 21 giros. Si se acaban los giros, el tablero vuelve como al inicio, sin castigo.
  El límite solo se aplica en difícil, y la dificultad está forzada a difícil.

`config.partes` lleva cada tablero ya revuelto. Es público: no dice cómo se resuelve. Cada casilla es un
dígito hex con sus bocas: arriba 1, derecha 2, abajo 4, izquierda 8. Por ejemplo, `5` es │, `a` es ─, `3` es
└ y `7` es ├. Las filas van separadas por `/`. `gas` es la fila por donde entra el gas (izquierda) y `horno`
la fila por donde sale (derecha), ambas contadas desde 0. `giros` es opcional.

`respuestas` guarda los tableros resueltos, unidos por `|`. Gana cualquier tablero que tenga las mismas
piezas giradas y por el que el gas llegue al horno. El script revisa varias cosas:

- que la respuesta use las piezas del tablero;
- que el gas llegue al horno;
- que el tablero revuelto no llegue ya al horno sin girar nada;
- que los giros alcancen.

```
Parte 1 revuelta           Parte 1 resuelta
     ─││┘┐                      │──└└
gas ═┘─││─                 gas ═┐───│
     │┬┐┘└                      │├┌┐┘
     ─┘│─┐═ horno               │┐││┌═ horno
     ┐│┐┐┐                      └─┘└┘

Parte 2 revuelta           Parte 2 resuelta (21 giros)
     ┬┌└─└─                     ┬┐└─└─
     │─┘┬┐└═ horno              ││┘┬┐┌═ horno
     ─┌┘┘┐─                     │└┐┘┐│
     ─├┐│└─                     │├┘│└│
gas ═┐┬┤─┐│                gas ═┘┴┤─┐│
     ─┤┘│─┌                     ─┤└──┘
```

```json
{
  "dia": 19,
  "titulo": "Enciende la brasa",
  "tipo": "tuberias",
  "config": {
    "ambiente": "polleria",
    "dificultad": "dificil",
    "enunciado": "Gira los tubos para que el gas llegue del balón al horno y se prenda la brasa",
    "partes": [
      { "tablero": "a559c/9a55a/5ec93/a95ac/c5ccc", "gas": 1, "horno": 3 },
      { "tablero": "e63a3a/5a9ec3/a699ca/a7c53a/cedac5/ad95a6", "gas": 4, "horno": 1, "giros": 32 }
    ]
  },
  "respuestas": ["5aa33/caaa5/576c9/5c556/3a939|ec3a3a/559ec6/53c9c5/579535/9bdac5/ad3aa9"],
  "pistas": ["Empieza por las piezas de las orillas: solo sirven si miran hacia adentro del tablero", "Si un tubo no se enciende, el problema está en la pieza de antes: gírala hasta que el gas pase"],
  "puntaje_min": null,
  "premio": "Vale por ir a comer pollo a la brasa",
  "premio_sprite": "pollo",
  "media_premio": null,
  "mensaje": "Giraste cada tubito hasta que llegó el gas y se prendió la brasa, igual que tú encendiste mis días. El pollo a la brasa va por mi cuenta, mi reina."
}
```

### Día 20 · hamburguesa (juego nuevo)

Una grúa balancea cada ingrediente (pan, carne, queso, tomate, lechuga...) y hay que soltarlo justo sobre la pila.
Centrado es "perfecto"; algo desviado se acomoda y la pila tambalea; muy de lado se cae de la mesa y cuesta una
vida (3 en media). Con `pisos: 8` la partida dura poco más de un minuto. El pan de arriba cierra la hamburguesa.
Es de habilidad: `puntaje_min` debe ser igual a `pisos`.

```json
{
  "dia": 20,
  "titulo": "Arma tu hamburguesa",
  "tipo": "hamburguesa",
  "config": {
    "ambiente": "hamburgueseria",
    "enunciado": "Apila los ingredientes sin que se caiga",
    "pisos": 8
  },
  "respuestas": null,
  "pistas": [],
  "puntaje_min": 8,
  "premio": "Vale por una hamburguesa",
  "premio_sprite": "hamburguesa",
  "media_premio": null,
  "mensaje": "Armaste una torre sin que se cayera, igual que mi cariño por ti, que solo crece. Una hamburguesa para la mejor guerrera del reino."
}
```

## Días 21 a 25 · difícil

La recta final sube la emoción: la ruleta, el laberinto enorme con sus gotas, las diferencias, el cielo de cinco estrellas y la carta del día 25.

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
  "mensaje": "El destino giró su rueda y me trajo hasta ti. Pase lo que pase en la ruleta, contigo siempre salgo ganando."
}
```

### Día 22 · laberinto

24×24 celdas (antes 14×14) con niebla, y ya no entra entero en la pantalla: la cámara sigue al girasol.
`ramas: 0.3` le da muchos más cruces y callejones sin salida que antes (87 cruces), y `llaves: 3` esconde
3 gotas en los callejones más lejanos: el corazón tiene candado hasta juntarlas todas, y pasa a la celda más
lejana de la salida. Con la semilla 315 el recorrido completo pasa por 1103 baldosas (el de antes, 292).
`tamano` llega hasta 30 y `llaves` hasta 5.

```json
{
  "dia": 22,
  "titulo": "El camino del girasol",
  "tipo": "laberinto",
  "config": {
    "ambiente": "girasol",
    "enunciado": "Junta las 3 gotas y lleva el girasol hasta el corazón",
    "tamano": 24,
    "semilla": 315,
    "llaves": 3,
    "ramas": 0.3
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "Vale por una salida a donde tú elijas",
  "premio_sprite": "mapa",
  "media_premio": null,
  "mensaje": "Cruzaste el laberinto sin perderte; yo, aunque me pierda, siempre encuentro el camino hasta ti. Elige a dónde vamos, mi dama."
}
```

### Día 23 · foto (juego nuevo)

"Foto en un parpadeo": aparece una foto de un rincón de spa por unos segundos, con visor de cámara y una
barra que se acaba. Mientras se mira, pasan cosas: una vela se apaga, una mariposa cruza, un gatito camina,
la luna se asoma por la ventana. Al acabarse el tiempo suena el clic de la cámara, la foto desaparece y
vienen las preguntas, una por una, con opciones; las de color muestran la muestra de color. Al responder
la última, el servidor revisa la escena entera. Si alguna está mal no dice cuál: se vuelve a mirar la
misma foto y se responde todo otra vez. Son 2 fotos, unos 5 a 8 minutos.

- **Foto 1:** 8 segundos y 4 preguntas.
- **Foto 2:** 9 segundos, más cosas y más movimiento, y 5 preguntas más finas: cuántas velas quedaban
  prendidas *al final*, hacia dónde iba el gatito y dónde se posó la mariposa.

En difícil se mira el tiempo exacto. En media son 2 segundos más y en fácil, 4.

Cada objeto es un sprite en (`x`, `y`): el centro de su base, en % del escenario. La pared va hasta el 72 %,
la repisa queda a la altura del 40 % y el piso empieza en el 72 %. Los objetos pueden llevar estas opciones:

- `tono`: la letra de la paleta que reemplaza al fresa de la toalla, el frasco o la mariposa.
- `aparece` y `se_va`: en segundos.
- `mueve`: `{ x, y, desde, dura }`, hacia dónde se mueve y cuándo.
- `cambia`: `{ sprite, en }`; la vela que se apaga pasa a `vela_apagada`.
- `flota`: se mece suave.
- `grande`: tamaño doble.

Las preguntas llevan `texto`, `opciones` y, si son de color, `colores`. `respuestas` guarda las opciones
correctas de cada escena, en orden, unidas por ` / `, y las escenas unidas por `|`.

```json
{
  "dia": 23,
  "titulo": "Foto en un parpadeo",
  "tipo": "foto",
  "config": {
    "ambiente": "spa",
    "enunciado": "Mira bien la foto del spa: luego desaparece y te pregunto los detalles",
    "escenas": [
      {
        "segundos": 8,
        "objetos": [
          { "sprite": "frasco", "x": 10, "y": 40, "tono": "B" },
          { "sprite": "frasco", "x": 20, "y": 40, "tono": "H" },
          { "sprite": "toalla", "x": 36, "y": 40, "tono": "R" },
          { "sprite": "vela", "x": 10, "y": 92 },
          { "sprite": "vela", "x": 20, "y": 92, "cambia": { "sprite": "vela_apagada", "en": 5 } },
          { "sprite": "vela", "x": 30, "y": 92 },
          { "sprite": "taza", "x": 48, "y": 92 },
          { "sprite": "tulipan", "x": 64, "y": 92 },
          { "sprite": "margarita", "x": 80, "y": 92 },
          { "sprite": "mariposa", "x": -8, "y": 24, "tono": "Y", "flota": true, "mueve": { "x": 108, "y": 18, "desde": 1.5, "dura": 4.5 } }
        ],
        "preguntas": [
          { "texto": "¿Cuántas velas había en el piso?", "opciones": ["2", "3", "4", "5"] },
          { "texto": "¿De qué color era la toalla de la repisa?", "opciones": ["Roja", "Azul", "Verde", "Amarilla"], "colores": ["R", "B", "H", "Y"] },
          { "texto": "¿Qué le pasó a una de las velas?", "opciones": ["Se apagó", "Se cayó", "Se encendió", "Nada"] },
          { "texto": "¿Qué pasó volando?", "opciones": ["Una mariposa", "Un pajarito", "Una hoja", "Nada"] }
        ]
      },
      {
        "segundos": 9,
        "objetos": [
          { "sprite": "frasco", "x": 8, "y": 40, "tono": "B" },
          { "sprite": "frasco", "x": 17, "y": 40, "tono": "Y" },
          { "sprite": "frasco", "x": 26, "y": 40, "tono": "B" },
          { "sprite": "frasco", "x": 35, "y": 40, "tono": "H" },
          { "sprite": "toalla", "x": 46, "y": 40, "tono": "Y" },
          { "sprite": "luna", "x": 76, "y": 30, "aparece": 4.5 },
          { "sprite": "vela", "x": 8, "y": 92, "cambia": { "sprite": "vela_apagada", "en": 3 } },
          { "sprite": "vela", "x": 18, "y": 92 },
          { "sprite": "vela", "x": 28, "y": 92, "cambia": { "sprite": "vela_apagada", "en": 6.5 } },
          { "sprite": "vela", "x": 38, "y": 92 },
          { "sprite": "margarita", "x": 52, "y": 92 },
          { "sprite": "taza", "x": 66, "y": 92 },
          { "sprite": "rosa", "x": 80, "y": 92 },
          { "sprite": "gato", "x": 108, "y": 99, "mueve": { "x": 60, "y": 99, "desde": 2, "dura": 4 } },
          { "sprite": "mariposa", "x": -8, "y": 20, "tono": "B", "flota": true, "mueve": { "x": 52, "y": 80, "desde": 3, "dura": 3 } }
        ],
        "preguntas": [
          { "texto": "¿Cuántos frascos azules había en la repisa?", "opciones": ["1", "2", "3", "4"] },
          { "texto": "¿Cuántas velas seguían prendidas al final?", "opciones": ["1", "2", "3", "4"] },
          { "texto": "¿Hacia dónde caminaba el gatito?", "opciones": ["Hacia la izquierda", "Hacia la derecha", "No se movió", "No había gatito"] },
          { "texto": "¿Dónde se posó la mariposa?", "opciones": ["En la margarita", "En la rosa", "En la taza", "En la repisa"] },
          { "texto": "¿De qué color era la mariposa?", "opciones": ["Roja", "Azul", "Verde", "Amarilla"], "colores": ["R", "B", "H", "Y"] }
        ]
      }
    ]
  },
  "respuestas": ["3 / Roja / Se apagó / Una mariposa|2 / 2 / Hacia la izquierda / En la margarita / Azul"],
  "pistas": ["Cuenta las cosas apenas aparezca la foto y deja los colores para el final", "Lo que pasa durante la foto también cuenta: mira qué se mueve y qué cambia"],
  "puntaje_min": null,
  "premio": "Vale por un día de consentirte",
  "premio_sprite": "girasol",
  "media_premio": null,
  "mensaje": "Te fijaste en cada detallito de la foto, igual que yo me fijo en cada detalle tuyo. Un día entero para consentirte, mi reina."
}
```

### Día 24 · cena (juego nuevo)

Cinco tiempos, cinco retos distintos; cada uno que se supera deja algo servido en la mesa (pan, copa, vela, plato
y servilleta) y con los cinco la mesa queda lista para dos. Un fallo solo repite ese tiempo. Los tiempos:

1. **El pan**: deslizar el cuchillo para cortarlo en dos mitades iguales. El pan es más gordo de un lado, así que
   la mitad no está en el centro; al cortar se ve el porcentaje de cada lado (en difícil, 2 panes entre 46% y 54%).
2. **La bandeja**: poner cada cosa (copa, vela, taza, pan, postre, jarra, plato) en la bandeja del mozo, en el
   orden en que llegan. Cada cosa tiene su peso; si se tuerce demasiado se cae todo, y al final tiene que quedar
   derechita (en difícil, 5 cosas).
3. **El candelabro**: un anillo de velas que gira despacio; tocar una prende o apaga esa y sus dos vecinas. Hay que
   dejarlas todas prendidas, y de vez en cuando la brisa apaga una (en difícil, 8 velas).
4. **La salsa**: decorar el plato uniendo los puntos de un solo trazo, sin levantar el dedo ni repetir líneas
   (en difícil, "un sobre con techito" y "dos casitas", que obligan a empezar en la esquina correcta).
5. **La servilleta**: mirar cómo se dobla dos veces y se perfora, y elegir cuál de cuatro servilletas abiertas
   es la que queda (en difícil, 2 servilletas; la segunda con dos golpes).

Todo sale de la dificultad (aquí difícil) y cada partida es distinta: no hay respuestas fijas que guardar.
Es de habilidad: `puntaje_min` es 5, uno por tiempo.

```json
{
  "dia": 24,
  "titulo": "La cena de cinco tiempos",
  "tipo": "cena",
  "config": {
    "ambiente": "cena",
    "enunciado": "Sirve la cena en cinco tiempos"
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 5,
  "premio": "Vale por una cena especial",
  "premio_sprite": "cena",
  "media_premio": null,
  "mensaje": "Serviste los cinco tiempos sin que se te caiga nada. Ahora me toca a mí: una cena especial, tú y yo, con velas de verdad."
}
```

### Día 25 · carta

La carta se lee **una página por línea** (8 páginas): cada una con su viñeta (sobre, carta, llave, mapa, luna, regalo,
arbolito y corazón; se pueden cambiar con `vinetas`), nieve de fondo y una hoja que pasa en 3D. En la última aparece
la firma ("tu caballero G") y el botón "¿Quién es G?". Entonces se abre un telón, el caballero redobla tambores, se
quita el yelmo entre humo y su nombre se escribe sobre una placa: eso sale de `revelacion` (`lineas` que se dicen
antes de abrir el telón, `nombre` y `apodo`). Después viene "Abrir mi regalo". La firma puede ser también una foto
de tu firma real (`media/...`) y, si quieres, un audio tuyo leyéndola como `media_premio`.

```json
{
  "dia": 25,
  "titulo": "Para ti",
  "tipo": "carta",
  "config": {
    "enunciado": "Para ti",
    "lineas": [
      "Querida Milagros:",
      "Para ser honesto, esta es una de las pocas veces que escribo una carta, pero eres una de las personas a quienes quería dedicarle algo así.",
      "Cuando nos conocimos tuve mis dudas. No sabía si debía permitirme enamorarme otra vez. Durante mucho tiempo mi vida mantuvo esa puerta cerrada. Pero a veces, aunque una puerta se cierre, llega alguien con la llave correcta para abrirla. Gracias por ser tú esa persona.",
      "Sé que ninguno de los dos sabe cómo terminará esto, pero así es la vida, ¿no? Nunca sabemos lo que vendrá, sea bueno o malo. Hemos tenido altibajos mientras nos conocemos, pero nunca he querido huir ni he dejado que eso me detenga. Quiero seguir adelante contigo, siempre y cuando tú me lo permitas.",
      "Quizás este no sea el momento perfecto, y quizás yo no sea la persona que imaginabas. Aun así, hay algo que necesito decirte: siento que entre nosotros hay algo especial, algo que vale la pena descubrir.",
      "Tal vez esta carta no sea el mejor regalo de Navidad, pero es mi forma de darte algo que sale de mí y que espero te guste. Muchas veces me das las gracias, pero yo también tengo mucho que agradecerte, porque me has mostrado una faceta nueva de mi vida. Por eso quiero que mi regalo sea este: ser alguien a quien de verdad te den ganas de conocer.",
      "Feliz Navidad, Milagros.",
      "Con cariño,"
    ],
    "firma": "tu caballero G",
    "revelacion": {
      "lineas": ["Una última cosa, Milagros.", "Todo este tiempo, el caballero G tuvo un nombre."],
      "nombre": "Gerardo A. V.",
      "apodo": "tu caballero G"
    }
  },
  "respuestas": null,
  "pistas": null,
  "puntaje_min": 1,
  "premio": "El regalo principal, entregado en persona",
  "premio_sprite": "regalo",
  "media_premio": null,
  "mensaje": "Mi dama, llegamos al último día del reino y solo quiero que sepas que este caballero siempre estará de tu lado. Gracias por dejarme entrar en tu historia."
}
```

## Lo que tienes que completar tú

### Textos

- [ ] Los 25 `mensaje` ya están escritos por el caballero G: léelos y ajústalos con tus palabras
- [ ] Día 5 (en espera): elegir la canción de Carlos Rivera, sus 3 opciones falsas y una pista
- [ ] Día 11 (en espera): el lugar especial, sus 3 pistas, las formas válidas de escribirlo y una pista extra
- [ ] Día 25: revisar las dos frases de `revelacion.lineas` (las escribí yo para el telón)
- [ ] Revisar las pistas del día 1 ("Es una sola palabra", "Empieza con R") y del 7 ("Las amarillas fueron en otra ocasión")
- [ ] Día 15: revisar las 10 pistas del crucigrama (las escribí con datos de este archivo) y las 2 pistas extra

### Archivos para `public/media`

- [ ] Día 5: fragmento de unos 5 segundos de la canción, en `.mp3`
- [ ] Día 25 (opcional): un audio tuyo leyendo la carta y, si prefieres, una foto de tu firma real

Los días 8 y 23 ya no necesitan fotos (usan dibujos), el 18 ya no usa fotos y el 22 ya no lleva video.

### Sprites (ya dibujados)

- **Premios**: bombon, crema_volteada, chocolate, girasoles, microfono, jugo_fresa, corazon, mapa,
  pollo, gomitas, helado, taza, osito, crepe, ferrero, pelicula, vale, hamburguesa, ruleta,
  girasol, postre, cena, luna, regalo.
- **Cartas del día 4**: girasol, tulipan, rosa, girasoles, margarita, lirio, clavel, nomeolvides,
  bombon, chocolate, ferrero, gomitas, crepe, crema_volteada, postre, helado.
- **Cartas del día 24**: microfono, pollo, hamburguesa, pelicula, mapa, carta, corazon, ruleta, helado, taza.
- **Dulces del día 10**: gomitas, bombon, chocolate, ferrero.
- **Escenas de 32×32**: perro_lunar (día 8) y casita_jardin (día 23), dibujos originales.
- **Pizzería (día 13)**: la pizza se dibuja por código; sprites `ing_pepperoni`, `ing_hongo`, `ing_albahaca`. El osito para pintar sigue disponible (juego `colorear`).
- **Caballero G**: 11 poses de 32x32 (`caballero_a`, `caballero_saluda`, `caballero_rosa`...) en `src/sprites/dibujos/caballero.ts`.

Todos genéricos, sin logos ni empaques de marcas reales.
