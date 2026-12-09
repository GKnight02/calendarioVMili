# Calendario de detalles
Web de 25 días para Milagros. El plan completo está en docs/PLAN.md: síguelo. El contenido de los 25 días está en docs/CONTENIDO.md.

## Stack fijo
React + Vite + TypeScript, CSS puro con CSS Modules, Hono en Cloudflare Workers, D1.
No agregues librerías de UI, Tailwind, React Router ni gestores de estado.
Pregunta antes de instalar cualquier dependencia nueva.

## Reglas
- Usa la skill pixel-calendario antes de tocar cualquier cosa visual.
- El servidor decide fecha, desbloqueo y respuestas. Nunca envíes respuestas al navegador.
- No uses localStorage ni sessionStorage para nada.
- Textos personales: deja TODO; los escribo yo.
- Todo en español: nombres de archivos, variables de dominio y textos de interfaz.
- Cada fase termina con `npm run build` y `npm test` sin errores.

## Comandos
- `npm run db:local` aplica migraciones a la D1 local (hazlo una vez antes de `npm run dev`).
- `npm run dev` levanta web + API en http://localhost:5173 (usa `.dev.vars`).
- `npm test` corre los tests del Worker (Node + `node:sqlite` como D1 falsa), incluido jugar los 25 días.
- `npm run e2e` juega los 25 días en Edge/Chrome sin ventana (con `npm run dev` corriendo; `E2E_URL` si Vite usa otro puerto). Deja capturas en la carpeta temporal.
- `npm run contenido` revisa `docs/CONTENIDO.md` y genera `migrations/0004_dias_reales.sql` (el contenido se cambia ahí, no en SQL).
- `/admin` abre el panel; `/muestrario` muestra todos los sprites y componentes.
