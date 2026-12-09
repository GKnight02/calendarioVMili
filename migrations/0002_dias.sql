-- migrations/0002_dias.sql
-- Los 25 días. Contiene RESPUESTAS: el repositorio debe ser privado.
-- Todo lo marcado con TODO es tuyo: preguntas, pistas, premios y mensajes.
-- Cada `config` debe coincidir con lo que espera su juego (ver src/juegos/*/index.tsx).
-- Respuestas: lista JSON; se comparan sin mayúsculas, tildes ni signos.
-- Ordenar/Cronología: los ítems en orden correcto, separados por "|".

INSERT INTO dias (dia, titulo, tipo, config, respuestas, puntaje_min, pistas, premio, premio_sprite, mensaje) VALUES
(1, 'Donde empezó todo', 'pregunta',
 '{"enunciado":"¿Qué día empezó todo?","placeholder":"día y mes"}',
 '["2 de agosto","02/08","2/8","dos de agosto"]', NULL,
 '["Fue en invierno","Hubo un Bon o Bon de por medio"]',
 'Vale por un bombón', 'bombon', 'TODO: escribe aquí tu mensaje'),

(2, 'Parejas dulces', 'memoria',
 '{"enunciado":"Encuentra las 6 parejas","sprites":["chocolate","gomitas","crepe","jugo","corazon","girasol"]}',
 NULL, 6, '["Empieza por las esquinas"]',
 'Vale por una bolsa de gomitas', 'gomitas', 'TODO'),

(3, 'Mi ranking dulce', 'ordenar',
 '{"enunciado":"Ordena mis chocolates favoritos, del más rico al menos","items":["Sublime","Triángulo","Princesa","Vizio"]}',
 '["Princesa|Sublime|Vizio|Triángulo"]', NULL,
 '["El primero tiene nombre de realeza"]',
 'Vale por un chocolate', 'chocolate', 'TODO'),

(4, 'El acertijo del búho', 'acertijo',
 '{"personaje":"buho","acertijo":"Tengo cara redonda y amarilla, sigo al sol todo el día y en tu maceta crezco un poco cada vez que ganas. ¿Qué soy?","placeholder":"tu respuesta"}',
 '["girasol","un girasol","el girasol"]', NULL,
 '["Mira la maceta","Empieza con G"]',
 'Vale por un crepe', 'crepe', 'TODO'),

(5, 'Sopa de recuerdos', 'sopaletras',
 '{"enunciado":"Encuentra las 5 palabras","palabras":["GIRASOL","FRESA","LUNA","CREPE","ABRAZO"],"tamano":9}',
 NULL, 5, '["Algunas van en diagonal"]',
 'Vale por un jugo de fresa', 'jugo', 'TODO'),

(6, 'Adivina la palabra', 'ahorcado',
 '{"enunciado":"Algo que pedimos siempre","vidas":6}',
 '["hamburguesa"]', NULL,
 '["Lleva pan","Se come con las manos"]',
 'Vale por una hamburguesa', 'hamburguesa', 'TODO'),

(7, 'Lluvia de dulces', 'atrapadulces',
 '{"enunciado":"Atrapa 15 dulces en 30 segundos. Ojo con las gotas.","duracion":30,"meta":15}',
 NULL, 15, '["Quédate cerca del centro"]',
 'Vale por dulces sorpresa', 'gomitas', 'TODO'),

(8, 'Arma la foto', 'rompecabezas',
 '{"enunciado":"Toca dos piezas para cambiarlas de lugar","sprite":"girasol","imagen":null}',
 NULL, 1, '["Empieza por la flor"]',
 'Vale por un ramo de girasoles', 'girasol', 'TODO'),

(9, 'Raspa y gana', 'rascagana',
 '{"enunciado":"Raspa la tarjeta con el dedo","texto":"Pollo a la brasa para dos"}',
 NULL, 1, '[]',
 'Vale por un pollo a la brasa', 'pollo', 'TODO'),

(10, 'La ruleta', 'ruleta',
 '{"enunciado":"Gira y mira qué te toca","opciones":["Crepe","Abrazo","Peli","Helado","Paseo","Postre","Masaje","Sorpresa"],"gana":0}',
 NULL, 1, '[]',
 'Vale por un crepe', 'crepe', 'TODO'),

(11, 'Llega al corazón', 'laberinto',
 '{"enunciado":"Lleva la estrella hasta el corazón","ancho":9,"alto":9,"semilla":11}',
 NULL, 1, '["Sigue la pared de la derecha"]',
 'Vale por una cita sorpresa', 'corazon', 'TODO'),

(12, 'Encuentra las diferencias', 'diferencias',
 '{"enunciado":"Hay 4 diferencias. Tócalas en el dibujo de la derecha.","sprite":"girasol","cambios":[{"x":7,"y":2,"c":"R"},{"x":3,"y":12,"c":"B"},{"x":11,"y":9,"c":"Y"},{"x":8,"y":14,"c":"W"}]}',
 NULL, 4, '["Una está en la maceta"]',
 'Vale por una salida a ver flores', 'tulipan', 'TODO'),

(13, 'Mensaje en clave', 'cesar',
 '{"enunciado":"Gira la rueda hasta que el mensaje tenga sentido y escríbelo","cifrado":"WH TXLHUR"}',
 '["te quiero"]', NULL,
 '["Cada letra avanzó 3 lugares"]',
 'Vale por un chocolate', 'chocolate', 'TODO'),

(14, 'Peli en emojis', 'emojis',
 '{"enunciado":"¿Qué película es?","emojis":"🦁👑🌅"}',
 '["el rey leon","rey leon","the lion king"]', NULL,
 '["Es de animales","Hakuna matata"]',
 'Vale por una noche de peli', 'estrella', 'TODO'),

(15, 'Nuestra historia', 'cronologia',
 '{"enunciado":"Ordena lo que pasó, de lo primero a lo último","items":[{"texto":"TODO: segundo momento","sprite":"rosa"},{"texto":"TODO: primer momento","sprite":"corazon"},{"texto":"TODO: cuarto momento","sprite":"girasol"},{"texto":"TODO: tercer momento","sprite":"estrella"}]}',
 '["TODO: primer momento|TODO: segundo momento|TODO: tercer momento|TODO: cuarto momento"]', NULL,
 '["El primero tiene un corazón"]',
 'Vale por una rosa', 'rosa', 'TODO'),

(16, 'Nuestra canción', 'cancion',
 '{"enunciado":"¿Qué canción es?","audio":null,"opciones":["TODO canción A","TODO canción B","TODO canción C"]}',
 '["TODO canción B"]', NULL,
 '["La cantamos en el carro"]',
 'Vale por un karaoke', 'nota', 'TODO'),

(17, 'Pregunta rápida', 'pregunta',
 '{"enunciado":"¿Cuál es mi flor favorita?","opciones":["Rosa","Girasol","Tulipán","Margarita"]}',
 '["girasol"]', NULL,
 '["Sigue al sol"]',
 'Vale por un tulipán', 'tulipan', 'TODO'),

(18, 'Memoria de premios', 'memoria',
 '{"enunciado":"Encuentra las 8 parejas","sprites":["chocolate","gomitas","crepe","jugo","corazon","girasol","pollo","hamburguesa"]}',
 NULL, 8, '["Ve memorizando de a dos"]',
 'Vale por un bombón', 'bombon', 'TODO'),

(19, 'Otro acertijo', 'acertijo',
 '{"personaje":"buho","acertijo":"Soy roja por fuera, tengo semillitas afuera y me tomas en jugo. ¿Qué soy?","placeholder":"tu respuesta"}',
 '["fresa","la fresa","una fresa"]', NULL,
 '["Es una fruta","Hay una caja escondida en la escena"]',
 'Vale por un jugo de fresa', 'jugo', 'TODO'),

(20, 'Planes favoritos', 'ordenar',
 '{"enunciado":"Ordena mis planes favoritos, del que más al que menos","items":["Cine","Playa","Comer","Dormir"]}',
 '["Comer|Dormir|Cine|Playa"]', NULL,
 '["El primero tiene que ver con comida"]',
 'Vale por un plan a tu elección', 'estrella', 'TODO'),

(21, 'Lluvia de dulces 2', 'atrapadulces',
 '{"enunciado":"Ahora más rápido: atrapa 20","duracion":30,"meta":20,"velocidad":1.4}',
 NULL, 20, '["No persigas las gotas"]',
 'Vale por una hamburguesa', 'hamburguesa', 'TODO'),

(22, 'Sopa de nosotros', 'sopaletras',
 '{"enunciado":"Encuentra las 6 palabras","palabras":["BESO","MILI","AMOR","NOCHE","ESTRELLA","CASA"],"tamano":10}',
 NULL, 6, '["Una tiene 8 letras"]',
 'Vale por un pollo a la brasa', 'pollo', 'TODO'),

(23, 'Palabra secreta', 'ahorcado',
 '{"enunciado":"Lo que me das cuando te veo","vidas":6}',
 '["abrazo"]', NULL,
 '["Se da con los brazos"]',
 'Vale por un día de abrazos', 'corazon', 'TODO'),

(24, 'El último laberinto', 'laberinto',
 '{"enunciado":"Mañana es el gran día. Llega al regalo.","ancho":11,"alto":11,"semilla":24,"meta":"caja"}',
 NULL, 1, '["Sigue la pared de la izquierda"]',
 'Vale por un desayuno juntos', 'crepe', 'TODO'),

(25, 'Para ti', 'carta',
 '{"titulo":"Para Milagros","lineas":["TODO: primera línea de tu carta.","TODO: escribe aquí lo que sientes.","TODO: un recuerdo que te guste.","TODO: otro recuerdo.","TODO: lo que viene.","TODO: despedida."],"firma":"TODO: tu firma","regalo":"TODO: anuncia aquí el regalo principal"}',
 NULL, 1, '[]',
 'TODO: el regalo principal', 'regalo', 'TODO');
