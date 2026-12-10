# Calendario de detalles

Web de 25 días con un minijuego y un vale por día. El plan está en [docs/PLAN.md](docs/PLAN.md) y el contenido de cada día en [docs/CONTENIDO.md](docs/CONTENIDO.md).

## Lo que falta antes de subir los cambios

### 1. Contenido (en `docs/CONTENIDO.md`)

Días en espera: no se pueden ganar hasta completarlos.

- [ ] **Día 5**: canción de Carlos Rivera, 3 opciones falsas, una pista y el audio de unos 5 s en `public/media/*.mp3`
- [ ] **Día 11**: el lugar especial, sus 3 pistas, las formas válidas de escribirlo y una pista extra
- [ ] **Día 12**: la frase bonita (inicio y final) y cuándo se la dijiste
- [ ] **Día 14**: revisar las 5 afirmaciones de verdadero o falso
- [ ] **Día 20**: 5 preguntas sobre ti con sus opciones y respuestas

Textos personales:

- [ ] Los 25 `mensaje` (la nota de cada vale, de 1 a 3 frases)
- [ ] **Día 25**: la carta (8 a 15 líneas), la foto de la firma en `public/media/` y, opcional, un audio leyéndola

Revisar lo que se puso de ejemplo:

- [ ] Día 1: pistas "Es una sola palabra" y "Empieza con R"
- [ ] Día 7: pista "Las amarillas fueron en otra ocasión"
- [ ] Día 8: decidir si queda el gatito pixel art o se usa una imagen propia (`"imagen"` en su config)
- [ ] Día 15: palabras GIRASOL, CREMA VOLTEADA y JUGO DE FRESA
- [ ] Día 16: películas Titanic, Up y Coco
- [ ] Día 17 (opcional): cambiar "te quiero mucho" por otra frase

### 2. Revisar que todo funcione

```bash
npm run contenido   # avisa de campos faltantes y TODO, y genera el SQL
npm run build
npm test
npm run db:local    # o aplica el SQL a la D1 local
npm run dev         # en otra terminal: npm run e2e
```

Los cuatro primeros comandos tienen que terminar sin errores. `npm run e2e` debe pasar los 25 días. Hoy solo fallan el 5 y el 20 porque están en espera.

### 3. Guardar los cambios en git

```bash
git add -A
git commit -m "Contenido de los 25 días"
git push
```

### 4. Subir a Cloudflare

**Primera vez** (si nunca se desplegó):

1. `npx wrangler login`
2. `npx wrangler d1 create calendario-db` y pega el `database_id` en `wrangler.jsonc`
3. `npm run db:remoto`
4. `npx wrangler secret put FRASE_ENTRADA`, luego `CLAVE_ADMIN` y `FIRMA_COOKIE` (32+ caracteres)
5. `npm run deploy`

**Si ya está publicado:** no edites `0004_dias_reales.sql`, porque ya se aplicó en la nube. Genera un archivo nuevo y aplícalo así:

```bash
npm run contenido -- migrations/0005_cambios.sql   # UPSERT: no borra progreso ni vales
npm run db:remoto
npm run deploy
```

Para el siguiente cambio usa `0006_...`, y así.

### 5. Antes de mandarle el enlace

- [ ] Probar desde el celular con datos móviles
- [ ] Revisar la lista de pruebas en [docs/PLAN.md](docs/PLAN.md#pruebas-antes-de-enviárselo)
- [ ] Vaciar el progreso de prueba:
  `npx wrangler d1 execute calendario-db --remote --command "DELETE FROM progreso; DELETE FROM vales; DELETE FROM eventos;"`

## Comandos

| Comando | Qué hace |
|---|---|
| `npm run dev` | Web + API en http://localhost:5173 |
| `npm run db:local` | Aplica migraciones a la D1 local |
| `npm run contenido` | Revisa `docs/CONTENIDO.md` y genera el SQL |
| `npm test` | Tests del Worker, incluido jugar los 25 días |
| `npm run e2e` | Juega los 25 días en el navegador (con `npm run dev` corriendo) |
| `npm run db:remoto` | Aplica migraciones en la nube |
| `npm run deploy` | Compila y publica el Worker |
