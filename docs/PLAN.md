# Calendario de detalles pixel art — Plan de desarrollo

Resumen del documento original (Dec 7, 2026 · GKnight), adaptado a lo que ya está construido.

## Resumen
Web de 25 días con estética pixel art para Milagros. Cada día se desbloquea a las 00:00 de Lima;
ella supera un minijuego, acertijo o pregunta y gana un vale canjeable. Todo el progreso vive en
Cloudflare D1, no en el navegador.

## Funcionalidades
1. Entrada con frase secreta → cookie de sesión firmada de 60 días (sin localStorage).
2. Calendario: estante de madera con 25 cajitas (bloqueada / disponible / completada).
3. Girasol de progreso: crece con cada día superado y florece completo el día 25.
4. Pantalla del día: carga el minijuego; tras 2 fallos aparece una pista; tras 6, un botón de ayuda por WhatsApp.
5. Vale ganado: boleto de papel perforado con premio y mensaje.
6. Mis vales: "Canjear" pasa el vale a `pedido` y abre WhatsApp con el mensaje escrito.
7. Panel admin (`/admin`): progreso, intentos, vales pedidos, botón Entregar y vista previa de cualquier día.
8. Día final: carta que se revela línea por línea y anuncia el regalo principal.
9. Sonido 8 bits (Web Audio) con botón de silencio siempre visible.

## Arquitectura
Un solo Worker de Cloudflare sirve la SPA (React + Vite) y la API Hono en `/api/*`, única que toca D1.

| Capa | Elección |
|---|---|
| Frontend | React + Vite + TypeScript, sin router (estado `vista` en App.tsx, sincronizado con la URL) |
| Estilos | CSS puro + CSS Modules, tokens en `src/estilos/tokens.css` |
| Pixel art | Matrices de texto en `src/sprites/dibujos/*.ts` dibujadas en `<canvas>` |
| Animación | CSS con curvas suaves y rebote (tokens `--suave`, `--rebote`, `--ola`), paralaje y `requestAnimationFrame` |
| Backend | Hono sobre Workers (`worker/`) |
| Base de datos | D1 (`migrations/`) |
| Pruebas | Vitest; las rutas se prueban con `node:sqlite` como D1 falsa |

### Reglas de diseño del sistema
- El servidor manda: fecha de Lima, desbloqueo y corrección de respuestas se deciden en el Worker.
- Las respuestas nunca viajan al navegador (el ahorcado recibe solo la máscara y las posiciones de cada letra pedida).
- Juegos de habilidad: el navegador informa el puntaje y el servidor exige `puntaje_min`.
- Contenido separado del código: los 25 días son filas de `dias` (tipo + config JSON).
- Un componente por tipo de juego (`src/juegos/registro.ts`).

## Tipos de juego y su `config`
| tipo | config pública | se valida con |
|---|---|---|
| pregunta | `enunciado`, `placeholder?`, `opciones?` | respuestas |
| acertijo | `acertijo`, `personaje?`, `nombre?`, `placeholder?` | respuestas |
| ordenar / cronologia | `enunciado`, `items` (texto o `{texto, sprite?, detalle?}`) | respuestas: textos en orden separados por `\|` |
| memoria | `enunciado`, `sprites` (nombres) | puntaje = parejas |
| sopaletras | `enunciado`, `palabras`, `tamano?` | puntaje = palabras halladas |
| ahorcado | `enunciado`, `vidas?` (la máscara la agrega el servidor) | respuestas[0] es la palabra |
| atrapadulces | `enunciado`, `duracion`, `meta`, `velocidad?`, `dulces?` | puntaje = dulces |
| rompecabezas | `enunciado`, `imagen?` (ruta en public/media), `sprite?` | puntaje 1 |
| rascagana | `enunciado`, `texto`, `sprite?` | puntaje 1 |
| ruleta | `enunciado`, `opciones` (8), `gana` (índice) | puntaje 1 |
| laberinto | `enunciado`, `ancho`, `alto`, `semilla`, `meta?` (`corazon`/`caja`) | puntaje 1 |
| diferencias | `enunciado`, `sprite`, `cambios: [{x,y,c}]` | puntaje = diferencias halladas |
| cesar | `enunciado`, `cifrado` | respuestas |
| emojis | `enunciado`, `emojis` | respuestas |
| cancion | `enunciado`, `audio` (ruta), `opciones?` | respuestas |
| carta | `titulo`, `lineas`, `firma`, `regalo` | puntaje 1 |

Sprites disponibles por nombre: ver `/muestrario` o `src/sprites/dibujos/index.ts`.

## API
| Método | Ruta | Quién | Qué hace |
|---|---|---|---|
| POST | /api/entrar | Ella | Compara `{frase}` con `FRASE_ENTRADA` y crea la cookie |
| GET | /api/estado | Ella | Hoy en Lima, los 25 días con su estado, etapa del girasol |
| GET | /api/dias/:n | Ella | Título, tipo y config si está abierto (403 si no). Nunca respuestas |
| POST | /api/dias/:n/responder | Ella | `{respuesta}` → `{correcto, pistas, vale}` |
| POST | /api/dias/:n/puntaje | Ella | `{puntaje}` comparado con `puntaje_min` |
| POST | /api/dias/:n/letra | Ella | Ahorcado: posiciones de una letra |
| GET | /api/vales | Ella | Sus vales |
| POST | /api/vales/:n/pedir | Ella | Pasa a `pedido` y devuelve el enlace wa.me |
| POST | /api/admin/entrar | Tú | Frase + `CLAVE_ADMIN` → cookie de admin |
| GET | /api/admin/resumen | Tú | Progreso, intentos, vales y eventos |
| POST | /api/admin/vales/:n/entregar | Tú | Marca el vale como canjeado |
| GET/POST | /api/admin/dias/:n[/responder\|/puntaje\|/letra] | Tú | Vista previa sin fecha y sin guardar progreso |

Reglas: hoy = `Intl.DateTimeFormat` con `America/Lima`; el día n abre cuando `hoy >= FECHA_INICIO + (n − 1)`;
completar es idempotente; máximo 20 intentos por minuto por día; progreso + vale + evento van en un `DB.batch`;
`FECHA_SIMULADA` solo en `.dev.vars`.

## Secretos y variables
| Nombre | Tipo | Dónde |
|---|---|---|
| FRASE_ENTRADA | Secreto | `.dev.vars` / `wrangler secret put` |
| CLAVE_ADMIN | Secreto | `.dev.vars` / `wrangler secret put` |
| FIRMA_COOKIE | Secreto (32+ caracteres) | `.dev.vars` / `wrangler secret put` |
| FECHA_INICIO | Variable | `wrangler.jsonc` (2026-12-01 → el 25 cae en Navidad) |
| WHATSAPP | Variable | `wrangler.jsonc`, número con código de país sin + |
| FECHA_SIMULADA | Solo local | `.dev.vars` |

## Fases
- [x] 0 Preparación (proyecto, CLAUDE.md, skill pixel-calendario)
- [x] 1 Esqueleto y base de datos
- [x] 2 API y reglas del servidor (+ tests)
- [x] 3 Sistema visual pixel art (+ `/muestrario`)
- [x] 4 Pantallas principales
- [x] 5 Minijuegos (17 tipos)
- [ ] 6 Contenido real: completar `migrations/0002_dias.sql` (todos los TODO)
- [x] 7 Panel admin y WhatsApp
- [x] 8 Pulido (sonido, apertura de caja, estados, reduced-motion, < 500 KB)
- [ ] 9 Despliegue

## Despliegue en Cloudflare
1. `npx wrangler login`
2. `npx wrangler d1 create calendario-db` y pega el `database_id` en `wrangler.jsonc`.
3. `npm run db:remoto` (aplica las migraciones en la nube).
4. `npx wrangler secret put FRASE_ENTRADA`, `CLAVE_ADMIN`, `FIRMA_COOKIE`.
5. `npm run deploy`.
6. Prueba desde el celular con datos móviles.
7. (Opcional) Dominio propio: Workers → calendario → Settings → Domains & Routes.

Cambiar contenido ya publicado: nueva migración (`0003_correccion.sql`) con `UPDATE dias SET ... WHERE dia = n;`
y `npm run db:remoto`. No edites migraciones ya aplicadas.

## Pruebas antes de enviárselo
- [ ] Frase correcta entra; incorrecta muestra error amable
- [ ] Cerrar y reabrir mantiene la sesión; otro celular ve el mismo progreso
- [ ] Cambiar la hora del celular no desbloquea días; `/api/dias/20` antes de tiempo da 403
- [ ] Ninguna respuesta aparece en Red/Fuentes
- [ ] Mayúsculas/sin tildes se aceptan; tras 2 fallos aparece la pista
- [ ] Los 25 días se juegan de principio a fin desde `/admin`
- [ ] Completar dos veces no crea dos vales
- [ ] "Canjear" abre WhatsApp y el vale aparece como pedido en el panel
- [ ] Sprites nítidos en su celular; botón de silencio visible
- [ ] Todos los TODO reemplazados
- [ ] Vaciar `progreso`, `vales` y `eventos` antes de mandarle el enlace:
  `npx wrangler d1 execute calendario-db --remote --command "DELETE FROM progreso; DELETE FROM vales; DELETE FROM eventos;"`
