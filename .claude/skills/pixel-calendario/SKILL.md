---
name: pixel-calendario
description: Reglas de arte pixel art del calendario. Úsala antes de crear o cambiar cualquier componente visual, sprite, animación o texto de interfaz.
---

# Dirección de arte: pixel moderno
Escena: noche por capas (cielo en bandas, colinas en escalones, luciérnagas), un estante
de madera con 25 cajitas de regalo y una maceta con un girasol que crece con cada día superado.
Sensación: cálida, íntima y viva. El píxel es nítido; el movimiento es suave, con rebote y luz.
Nada de "juego de 1990": piensa en indies modernos con sprites pixelados, iluminación y física.

## Paleta
Sprites: solo estos 12 colores (src/estilos/tokens.css y src/sprites/paleta.ts).
--noche #14121a  --azul-noche #1f2a4d  --azul #3b5ba5  --azul-claro #7fa3d9
--madera #6b4226 --caramelo #a8703a    --crema #f2e6c9 --hueso #fff8ea
--girasol #f4c430 --girasol-oscuro #c98f1c --fresa #d94a5a --hoja #4f7a3a

Letras de sprite: N noche, A azul-noche, B azul, C azul-claro, M madera, K caramelo,
E crema, W hueso, Y girasol, O girasol-oscuro, R fresa, H hoja, '.' transparente.

Interfaz y ambiente pueden usar además: --cielo-alto, --cielo-medio, --violeta, --violeta-claro,
las luces (--luz-girasol, --luz-hueso, --luz-fresa) y los velos (--velo, --velo-fuerte).
Transparencias siempre con color-mix sobre colores de la paleta.

## Reglas de píxel
- Sprites de 16x16 o 32x32, escalados solo por enteros (x2, x3, x4). image-rendering: pixelated.
- Sin border-radius: esquinas "mordidas" con box-shadow escalonado (bordes de 2 o 4 px).
- Degradados solo en bandas con cortes duros (cielo, halos radiales), nunca lisos sobre piezas.
- Luz permitida: halos y drop-shadow con desenfoque solo para cosas que emiten luz
  (girasol, cajitas disponibles, luna, luciérnagas, botones). Sombras de profundidad tintadas.
- Velo con backdrop-filter: blur solo en paneles de noche y diálogos.

## 3D estilo portátil (sprites planos en un mundo con profundidad)
- El mundo es 3D con CSS (perspective, preserve-3d, rotateX/Y, translateZ); los sprites siguen planos
  y nítidos, como cartas paradas dentro: pueden girar en Y (moneda, columpio) y tener grosor con drop-shadow duro.
- El estante se arma desde src/componentes/Estante/diseno.ts (compartimentos, formas, tonos, adornos,
  guirnaldas, profundidad, inclinación). Para cambiar su forma edita ese archivo, no el CSS.
- No pongas opacity < 1, filter, overflow, clip-path ni backdrop-filter en .estante o en un .compartimento:
  aplanan el 3D. Úsalos solo en las caras (elementos sin hijos 3D).
- Regalos: diseños en DISENOS_REGALO (src/sprites/dibujos/caja.ts), cada uno 16x16 apoyado en la fila 15
  con su fila de "corte" (tapa/cuerpo). La tapa y la caja abierta se generan solas; el premio va detrás del cuerpo.
- Revisa el estante en /muestrario (tiene 25 días de prueba) en ancho de celular y de computadora.
- Animaciones de entrada pueden voltear en perspectiva: transform: perspective(...) rotateX/rotateY.

## Movimiento
- Curvas de tokens.css: --suave (entradas), --rebote (hover, clics), --elastico (íconos), --ola (bucles).
- Nada de steps() salvo un parpadeo que lo pida. Hover = subir 3-6 px con rebote, a veces rotar.
- Entradas escalonadas (animation-delay con --i), squash & stretch al abrir, partículas al celebrar.
- Fondo con paralaje por capas (--prof) que sigue al puntero o deriva sola en celular.
- Fuentes: Pixelify Sans para títulos y textos (dígitos de VT323). Autoalojadas en public/fuentes.
- Sin emojis en la interfaz: todo icono es un sprite (el juego "emojis" es contenido, no interfaz).
- Sin logos ni marcas reales: chocolates, pollo y flores dibujados de forma genérica.
- Respeta prefers-reduced-motion: sin animaciones ni paralaje, texto aparece de golpe.

## Textos
- Los textos personales los escribe él. Deja TODO visibles donde falten.
- Tono: cariñoso y casual, en español de Perú. Nada de "¡Felicidades! 🎉".
- Botones con verbos cortos: "Abrir", "Probar", "Canjear".

## Sprites
- Se definen como matrices de texto en src/sprites/dibujos/*.ts:
  cada letra es un color de paleta.ts y '.' es transparente.
- Sprite.tsx los pinta en <canvas> a tamaño nativo; el CSS los escala por enteros.
- Regístralos en src/sprites/dibujos/index.ts para poder usarlos por nombre (premio_sprite).

## Vales y cajitas que giran
- Cada día tiene su propio vale: DISENOS_VALE en TarjetaVale.tsx (modelo de papel, paleta, textura, adorno y
  rótulo; ningún día repite la combinación, lo comprueba vales.test.ts). Modelos: boleto, postal, sobre, cupón,
  pergamino y polaroid, definidos en TarjetaVale.module.css. El mensaje lo dice el caballero G (componente
  Caballero, poses en dibujos/caballero.ts) en una notita rayada; al ganarlo se escribe sola.
- En CajaRegalo, `.dibujo` es plano a propósito: cada pieza gira con su propio `perspective()`.
  Si vuelve a ser preserve-3d, el premio y el halo atraviesan la caja al girar.
- Nada de fundir sprites o chispas con opacidad intermedia (se ven grises): encogerlas o apagarlas de golpe.
