// boot.js - runs before anything is drawn, so the page never flashes the
// wrong colour, and never sits blank. Not a module, on purpose.
(function () {
  var root = document.documentElement; var want = null;
  try { want = localStorage.getItem('hh-theme'); } catch (e) { /* private browsing */ }
  if (want === 'light' || (!want && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches)) root.dataset.theme = 'light';
  var panel = null; try { var asked = new URLSearchParams(location.search); panel = asked.get('panel') || (asked.get('as') === 'panel' ? '1' : null) || localStorage.getItem('hh-panel'); } catch (e) { /* fine */ }
  if (panel) root.dataset.panel = panel;

  // A new version can arrive while half of the last one is still in the
  // browser's cache, and the two halves will not run together. Fetch
  // every file again and start again: by itself once, then when asked.
  window.startAfresh = function () {
    var files = performance.getEntriesByType('resource').map(function (r) { return r.name; }).filter(function (u) { return u.indexOf(location.origin) === 0 && /\.(js|css)$/.test(u); });
    var clear = window.caches ? caches.keys().then(function (k) { return Promise.all(k.filter(function (n) { return n.indexOf('hh-app') === 0; }).map(function (n) { return caches.delete(n); })); }).catch(function () { /* none kept */ }) : Promise.resolve();
    return Promise.all(files.concat(location.pathname).map(function (u) { return fetch(u, { cache: 'reload' }).catch(function () { /* no connection */ }); })).then(function () { return clear; }).then(function () { location.reload(); });
  };
  window.addEventListener('error', function () {
    var app = document.getElementById('app'); if (!app || app.querySelector(':scope > :not(noscript)')) return;
    var last = 0; try { last = +sessionStorage.getItem('hh-afresh'); sessionStorage.setItem('hh-afresh', Date.now()); } catch (e) { last = Date.now(); }
    if (Date.now() - last > 60000) { window.startAfresh(); return; }
    var box = document.createElement('p'); box.className = 'stuck'; box.textContent = 'The app did not start. '; var again = document.createElement('button'); again.type = 'button'; again.className = 'btn'; again.textContent = 'Try again'; again.onclick = window.startAfresh; box.appendChild(again); app.appendChild(box);
  }, true);
}());
