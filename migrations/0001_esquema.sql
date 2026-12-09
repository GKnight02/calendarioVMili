-- migrations/0001_esquema.sql
CREATE TABLE dias (
  dia           INTEGER PRIMARY KEY CHECK (dia BETWEEN 1 AND 25),
  titulo        TEXT NOT NULL,
  tipo          TEXT NOT NULL,           -- 'pregunta', 'memoria', 'ordenar'...
  config        TEXT NOT NULL,           -- JSON público: enunciado, opciones, imágenes
  respuestas    TEXT,                    -- JSON privado: respuestas válidas (NULL en juegos de habilidad)
  puntaje_min   INTEGER,                 -- mínimo para juegos de habilidad
  pistas        TEXT,                    -- JSON: ["pista 1", "pista 2"]
  premio        TEXT NOT NULL,           -- 'Vale por una bolsa de gomitas'
  premio_sprite TEXT NOT NULL,           -- 'gomitas', 'pollo', 'girasol'...
  mensaje       TEXT                     -- nota tuya que aparece con el vale
);

CREATE TABLE progreso (
  dia           INTEGER PRIMARY KEY REFERENCES dias(dia),
  intentos      INTEGER NOT NULL DEFAULT 0,
  abierto_en    TEXT,                    -- primera vez que entró al día
  completado_en TEXT
);

CREATE TABLE vales (
  dia          INTEGER PRIMARY KEY REFERENCES dias(dia),
  estado       TEXT NOT NULL DEFAULT 'disponible'
               CHECK (estado IN ('disponible', 'pedido', 'canjeado')),
  ganado_en    TEXT NOT NULL,
  pedido_en    TEXT,
  canjeado_en  TEXT
);

CREATE TABLE eventos (
  id        INTEGER PRIMARY KEY AUTOINCREMENT,
  tipo      TEXT NOT NULL,               -- 'entrada', 'intento', 'completado', 'pedido', 'entregado'
  dia       INTEGER,
  detalle   TEXT,
  creado_en TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE INDEX eventos_tipo_dia ON eventos (tipo, dia, creado_en);
