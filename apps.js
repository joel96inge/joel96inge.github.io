// Lista de apps. Para sumar una nueva, agregá una línea acá y listo.
// repo: nombre del repo público en github.com/joel96inge
// docs: true si la app es solo documentación (sin descargas)
var USUARIO = 'joel96inge';
var APPS = [
  { repo: 'nexolag',  nombre: 'Nexolag',  desc: 'Base de datos de investigación: personas, familia, domicilios, antecedentes y fotos. Funciona en red local.' },
  { repo: 'celdamap', nombre: 'CeldaMap', desc: 'Carga planillas de antenas, dibuja la cobertura por azimut y exporta a Google Earth.' },
  { repo: 'sadi-docs', nombre: 'SADI',     desc: 'Investigación sobre traducción de Lengua de Señas Argentina para denuncias.', docs: true }
];

var API = 'https://api.github.com/repos/' + USUARIO + '/';
var CACHE_MIN = 30; // la API sin login permite 60 consultas por hora, así que guardamos un rato

function fecha(iso) {
  var d = new Date(iso);
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

function plataforma(nombreArchivo) {
  var n = nombreArchivo.toLowerCase();
  if (/\.(exe|msi)$/.test(n) || (n.indexOf('windows') !== -1 && /\.zip$/.test(n))) return 'windows';
  if (/\.(appimage|deb|rpm)$/.test(n) || n.indexOf('linux') !== -1) return 'linux';
  if (/\.(apk|aab)$/.test(n)) return 'android';
  return null;
}

function el(tag, texto, attrs) {
  var e = document.createElement(tag);
  if (texto) e.textContent = texto;
  for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
  return e;
}

function traerReleases(repo) {
  var clave = 'rel:' + repo;
  try {
    var guardado = JSON.parse(localStorage.getItem(clave));
    if (guardado && Date.now() - guardado.t < CACHE_MIN * 60000) return Promise.resolve(guardado.d);
  } catch (e) {}

  return fetch(API + repo + '/releases?per_page=10')
    .then(function (r) { return r.ok ? r.json() : []; })
    .then(function (lista) {
      var publicadas = lista.filter(function (x) { return !x.draft; });
      try { localStorage.setItem(clave, JSON.stringify({ t: Date.now(), d: publicadas })); } catch (e) {}
      return publicadas;
    })
    .catch(function () { return []; });
}

function filaApp(app, releases) {
  // id para enlazar directo a la app desde las propias apps: joel96inge.github.io/#nexolag
  var tr = el('tr', null, { id: app.nombre.toLowerCase() });
  var url = 'https://github.com/' + USUARIO + '/' + app.repo;
  var tdNombre = el('td');
  tdNombre.appendChild(el('a', app.nombre, { href: url }));
  tr.appendChild(tdNombre);

  var ultima = releases[0];
  tr.appendChild(el('td', app.docs ? '—' : (ultima ? ultima.tag_name.replace(/^v/, '') : 'pronto')));
  tr.appendChild(el('td', app.desc));

  var tdBajar = el('td');
  if (app.docs) {
    tdBajar.appendChild(el('a', 'leer', { href: url }));
  } else if (ultima) {
    var vistas = {};
    ultima.assets.forEach(function (a) {
      var p = plataforma(a.name);
      if (p && !vistas[p]) {
        vistas[p] = true;
        if (tdBajar.childNodes.length) tdBajar.appendChild(document.createTextNode(' · '));
        tdBajar.appendChild(el('a', p, { href: a.browser_download_url }));
      }
    });
    if (!tdBajar.childNodes.length) tdBajar.appendChild(el('a', 'ver versión', { href: ultima.html_url }));
  } else {
    tdBajar.textContent = '—';
  }
  tr.appendChild(tdBajar);
  return tr;
}

Promise.all(APPS.map(function (a) { return traerReleases(a.repo); })).then(function (todas) {
  var tbody = document.querySelector('#apps tbody');
  var novedades = [];

  APPS.forEach(function (app, i) {
    tbody.appendChild(filaApp(app, todas[i]));
    todas[i].forEach(function (r) { novedades.push({ app: app.nombre, r: r }); });
  });

  novedades.sort(function (a, b) { return new Date(b.r.published_at) - new Date(a.r.published_at); });
  var ul = document.getElementById('novedades');
  ul.innerHTML = '';
  novedades.slice(0, 8).forEach(function (n) {
    var li = el('li');
    li.appendChild(document.createTextNode(fecha(n.r.published_at) + ' — '));
    li.appendChild(el('a', n.app + ' ' + n.r.tag_name.replace(/^v/, ''), { href: n.r.html_url }));
    if (n.r.name && n.r.name !== n.r.tag_name) li.appendChild(document.createTextNode(': ' + n.r.name));
    ul.appendChild(li);
  });
  if (!novedades.length) ul.appendChild(el('li', 'Todavía no hay versiones publicadas.', { 'class': 'gris' }));

  // Las filas se arman después de cargar: si vino con #app, marcarla y bajar hasta ella.
  var destino = location.hash && document.getElementById(location.hash.slice(1));
  if (destino) { destino.className = 'destacada'; destino.scrollIntoView(); }

  var feeds = document.getElementById('feeds');
  APPS.filter(function (a) { return !a.docs; }).forEach(function (a, i) {
    if (i) feeds.appendChild(document.createTextNode(', '));
    feeds.appendChild(el('a', a.nombre, { href: 'https://github.com/' + USUARIO + '/' + a.repo + '/releases.atom' }));
  });
});
