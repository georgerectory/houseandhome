// boot.js - runs before anything is drawn, so the page never flashes the
// wrong colour. Not a module, on purpose.
(function () {
  var root = document.documentElement; var want = null;
  try { want = localStorage.getItem('hh-theme'); } catch (e) { /* private browsing */ }
  if (want === 'light' || (!want && window.matchMedia && matchMedia('(prefers-color-scheme: light)').matches)) root.dataset.theme = 'light';
  var panel = null; try { panel = new URLSearchParams(location.search).get('panel') || localStorage.getItem('hh-panel'); } catch (e) { /* fine */ }
  if (panel) root.dataset.panel = panel;
}());
