// Lista de apps. Para sumar una nueva, agregá una línea acá y listo.
// repo: nombre del repo público en github.com/joel96inge
// docs: true si es solo documentación (sin descargas); va en "investigación"
// estado: una línea opcional sobre en qué punto está
var USUARIO = 'joel96inge';
var APPS = [
  { repo: 'nexolag',  nombre: 'Nexolag',  desc: 'Base de datos de investigación: personas, familia, domicilios, antecedentes y fotos. Funciona en red local.' },
  { repo: 'celdamap', nombre: 'CeldaMap', desc: 'Carga planillas de antenas, dibuja la cobertura por azimut y exporta a Google Earth.' },
  { repo: 'sadi-docs', nombre: 'SADI', docs: true,
    desc: 'Sistema Asistido de Denuncias Integral: investigación para traducir Lengua de Señas Argentina (LSA) en tiempo real, para que una persona sorda pueda hacer una denuncia sin intermediarios.',
    estado: 'En investigación. Todavía no sirve para denuncias reales y nada está validado por personas Sordas.' }
];

var API = 'https://api.github.com/repos/' + USUARIO + '/';
var CACHE_MIN = 30; // la API sin login permite 60 consultas por hora, así que guardamos un rato

function fecha(iso) {
  var d = new Date(iso);
  return String(d.getDate()).padStart(2, '0') + '/' + String(d.getMonth() + 1).padStart(2, '0') + '/' + d.getFullYear();
}

function plataforma(nombreArchivo) {
  var n = nombreArchivo.toLowerCase();
  if (/\.(exe|msi)$/.test(n) || (n.indexOf('windows') !== -1 && /\.zip$/.test(n))) return 'Windows';
  if (/\.(appimage|deb|rpm)$/.test(n) || n.indexOf('linux') !== -1) return 'GNU/Linux';
  if (/\.(apk|aab)$/.test(n)) return 'Android';
  return null;
}

function el(tag, texto, attrs) {
  var e = document.createElement(tag);
  if (texto) e.textContent = texto;
  for (var k in attrs || {}) e.setAttribute(k, attrs[k]);
  return e;
}

function urlRepo(app) { return 'https://github.com/' + USUARIO + '/' + app.repo; }

// Devuelve { ok, lista }. ok = false si GitHub no respondió (por ejemplo, límite de consultas):
// en ese caso no se guarda en caché y la página no afirma que no haya versiones.
function traerReleases(repo) {
  var clave = 'rel:' + repo;
  try {
    var guardado = JSON.parse(localStorage.getItem(clave));
    if (guardado && Date.now() - guardado.t < CACHE_MIN * 60000) return Promise.resolve({ ok: true, lista: guardado.d });
  } catch (e) {}
  return fetch(API + repo + '/releases?per_page=10')
    .then(function (r) {
      if (!r.ok) throw new Error(r.status);
      return r.json();
    })
    .then(function (lista) {
      var publicadas = lista.filter(function (x) { return !x.draft; });
      try { localStorage.setItem(clave, JSON.stringify({ t: Date.now(), d: publicadas })); } catch (e) {}
      return { ok: true, lista: publicadas };
    })
    .catch(function () { return { ok: false, lista: [] }; });
}

function tarjeta(app, res) {
  // id para enlazar directo desde las propias apps: joel96inge.github.io/#nexolag
  var art = el('article', null, { 'class': 'app', id: app.nombre.toLowerCase() });
  var h3 = el('h3');
  h3.appendChild(el('a', app.nombre, { href: urlRepo(app) }));
  var ultima = res.lista[0];
  if (!app.docs && ultima) h3.appendChild(el('span', 'v' + ultima.tag_name.replace(/^v/, ''), { 'class': 'version' }));
  art.appendChild(h3);
  art.appendChild(el('p', app.desc));
  if (app.estado) art.appendChild(el('p', app.estado, { 'class': 'estado' }));

  var enlaces = el('p', null, { 'class': 'enlaces' });
  if (app.docs) {
    enlaces.appendChild(el('a', 'leer la documentación', { href: urlRepo(app) }));
  } else if (ultima) {
    var vistas = {};
    ultima.assets.forEach(function (a) {
      var p = plataforma(a.name);
      if (p && !vistas[p]) {
        vistas[p] = true;
        enlaces.appendChild(el('a', 'bajar para ' + p, { href: a.browser_download_url }));
      }
    });
    enlaces.appendChild(el('a', 'notas de la versión', { href: ultima.html_url }));
  } else if (!res.ok) {
    enlaces.appendChild(el('a', 'ver versiones en GitHub', { href: urlRepo(app) + '/releases' }));
  } else {
    enlaces.appendChild(el('span', 'Todavía sin versión publicada.', { 'class': 'gris' }));
  }
  art.appendChild(enlaces);
  return art;
}

Promise.all(APPS.map(function (a) { return a.docs ? Promise.resolve({ ok: true, lista: [] }) : traerReleases(a.repo); })).then(function (todas) {
  var novedades = [];
  var fallo = false;

  APPS.forEach(function (app, i) {
    var destino = document.getElementById(app.docs ? 'lista-investigacion' : 'lista-apps');
    destino.appendChild(tarjeta(app, todas[i]));
    if (!todas[i].ok) fallo = true;
    todas[i].lista.forEach(function (r) { novedades.push({ app: app.nombre, r: r }); });
  });

  novedades.sort(function (a, b) { return new Date(b.r.published_at) - new Date(a.r.published_at); });
  var ul = document.getElementById('lista-novedades');
  ul.innerHTML = '';
  novedades.slice(0, 8).forEach(function (n) {
    var li = el('li');
    li.appendChild(document.createTextNode(fecha(n.r.published_at) + ' — '));
    li.appendChild(el('a', n.app + ' ' + n.r.tag_name.replace(/^v/, ''), { href: n.r.html_url }));
    if (n.r.name && n.r.name !== n.r.tag_name) li.appendChild(document.createTextNode(': ' + n.r.name));
    ul.appendChild(li);
  });
  if (fallo) {
    ul.appendChild(el('li', 'GitHub no respondió ahora (puede ser el límite de consultas); probá de nuevo en un rato.', { 'class': 'gris' }));
  } else if (!novedades.length) {
    ul.appendChild(el('li', 'Todavía no hay versiones publicadas.', { 'class': 'gris' }));
  }

  // Las tarjetas se arman después de cargar: si vino con #app, marcarla y bajar hasta ella.
  var marcada = location.hash && document.getElementById(location.hash.slice(1));
  if (marcada && marcada.classList.contains('app')) { marcada.classList.add('destacada'); marcada.scrollIntoView(); }

  var feeds = document.getElementById('feeds');
  APPS.filter(function (a) { return !a.docs; }).forEach(function (a, i) {
    if (i) feeds.appendChild(document.createTextNode(', '));
    feeds.appendChild(el('a', a.nombre, { href: urlRepo(a) + '/releases.atom' }));
  });
});
