-- migrations/0003_contenido.sql
-- Archivo que se muestra solo al ganar (video, audio o foto). Nunca va en config.
ALTER TABLE dias ADD COLUMN media_premio TEXT;

-- Copia del premio al momento de ganar. Necesario para la ruleta (día 21).
ALTER TABLE vales ADD COLUMN premio TEXT;

-- Los vales que ya existían guardan el premio de su día.
UPDATE vales SET premio = (SELECT premio FROM dias WHERE dias.dia = vales.dia) WHERE premio IS NULL;
