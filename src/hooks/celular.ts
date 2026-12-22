/**
 * Modo celular: en pantallas táctiles el paralaje no se calcula con JavaScript en cada cuadro (obliga a
 * recalcular los estilos de toda la página). En su lugar, el CSS anima las mismas capas con la clase
 * :root[data-celular]. En PC no cambia nada. Para probar: ?ligero=1 lo fuerza y ?ligero=0 lo apaga.
 */
export function marcarCelular() {
  const forzar = new URLSearchParams(window.location.search).get('ligero');
  const tactil = window.matchMedia('(pointer: coarse) and (hover: none)').matches;
  document.documentElement.toggleAttribute('data-celular', forzar === '1' || (forzar !== '0' && tactil));
}

export function esCelular() {
  return document.documentElement.hasAttribute('data-celular');
}
