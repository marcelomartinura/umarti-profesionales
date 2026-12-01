// Búsqueda y filtros del directorio (todo en el navegador; las fichas ya están en el HTML).
(function () {
  var cards = Array.prototype.slice.call(document.querySelectorAll('.card'));
  var q = document.getElementById('q');
  var pais = document.getElementById('pais');
  var ciudad = document.getElementById('ciudad');
  var opcionesCiudad = Array.prototype.slice.call(ciudad.options).slice(1);
  var chips = Array.prototype.slice.call(document.querySelectorAll('.chip'));
  var contador = document.getElementById('contador');
  var vacio = document.getElementById('vacio');
  var cat = '';
  vacio.dataset.base = vacio.innerHTML;

  function norm(s) {
    return (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  }

  cards.forEach(function (c) { c._texto = norm(c.dataset.texto); });

  function aplicar() {
    var palabras = norm(q.value).split(/\s+/).filter(Boolean);
    var p = pais.value;
    var ci = ciudad.value;
    var n = 0;
    cards.forEach(function (c) {
      var ok = (!cat || c.dataset.cat === cat) &&
               (!p || c.dataset.pais === p) &&
               (!ci || c.dataset.ciudad === ci) &&
               palabras.every(function (w) { return c._texto.indexOf(w) !== -1; });
      c.hidden = !ok;
      if (ok) n++;
    });
    contador.textContent = n === 1 ? '1 profesional' : n + ' profesionales';
    vacio.hidden = n !== 0;
    if (n === 0) {
      vacio.innerHTML = ci && !palabras.length && !cat
        ? 'Estamos sumando a los primeros profesionales de ' + ci.replace(/[<>&]/g, '') + '. ¿Trabajas ahí? <a href="/sumate/">Suma tu ficha gratis</a>.'
        : vacio.dataset.base;
    }
  }

  function elegir(valor) {
    cat = valor;
    chips.forEach(function (b) {
      var activo = b.dataset.cat === valor;
      b.classList.toggle('is-active', activo);
      b.setAttribute('aria-pressed', activo ? 'true' : 'false');
    });
    aplicar();
  }

  chips.forEach(function (b) {
    b.addEventListener('click', function () { elegir(b.dataset.cat); });
  });
  q.addEventListener('input', aplicar);
  // Al elegir un país, la lista de ciudades muestra solo las de ese país.
  pais.addEventListener('change', function () {
    opcionesCiudad.forEach(function (o) { o.hidden = o.disabled = !!pais.value && o.dataset.pais !== pais.value; });
    if (ciudad.selectedOptions[0] && ciudad.selectedOptions[0].disabled) ciudad.value = '';
    aplicar();
  });
  // Al elegir una ciudad, el país se ajusta solo.
  ciudad.addEventListener('change', function () {
    var o = ciudad.selectedOptions[0];
    if (o && o.dataset.pais && pais.value !== o.dataset.pais) { pais.value = o.dataset.pais; pais.dispatchEvent(new Event('change')); ciudad.value = o.value; }
    aplicar();
  });

  // Permite llegar filtrado desde una ficha: /?cat=Derecho
  var params = new URLSearchParams(location.search);
  if (params.get('ciudad')) { var oc = opcionesCiudad.filter(function (o) { return o.value === params.get('ciudad'); })[0]; if (oc) { ciudad.value = oc.value; ciudad.dispatchEvent(new Event('change')); } }
  var inicial = params.get('cat') || '';
  if (inicial && chips.some(function (b) { return b.dataset.cat === inicial; })) elegir(inicial);
  else elegir('');
})();
