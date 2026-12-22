/**
 * Modo celular: en pantallas táctiles el paralaje no se calcula con JavaScript en cada cuadro (obliga a
 * recalcular los estilos de toda la página). En su lugar, el CSS anima las mismas capas con la clase
 * :root[data-celular]. En PC no cambia nada. Para probar: ?ligero=1 lo fuerza y ?ligero=0 lo apaga.
 */
export function marcarCelular() {
  const forzar = new URLSearchParams(window.location.search).get('ligero');
  const tactil = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
  const celular = forzar === '1' || (forzar !== '0' && tactil);
  document.documentElement.toggleAttribute('data-celular', celular);
  if (celular) sinAvisoDeVueltas();
}

/**
 * React escucha `animationiteration` en la raíz aunque nadie lo use. Con cientos de animaciones en bucle el
 * navegador dispara más de cien eventos por segundo, y cada uno obliga a recalcular todas las animaciones.
 * Sin esa escucha las mueve la tarjeta gráfica sola. Hay que hacerlo antes de createRoot: una vez registrada,
 * el navegador sigue avisando aunque se quite. Por eso aquí no se puede usar onAnimationIteration.
 */
function sinAvisoDeVueltas() {
  const original = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (this: EventTarget, tipo, ...resto) {
    if (/animationiteration/i.test(tipo)) return;
    original.call(this, tipo, ...resto);
  } as typeof original;
}

export function esCelular() {
  return document.documentElement.hasAttribute('data-celular');
}
