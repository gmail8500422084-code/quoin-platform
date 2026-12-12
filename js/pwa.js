/* Registers the service worker so Quoin can be installed on a phone. */
(function () {
  if (!('serviceWorker' in navigator) || !/^(https:|http:\/\/localhost)/.test(location.href)) return;
  window.addEventListener('load', function () { navigator.serviceWorker.register('sw.js').catch(function () { /* optional */ }); });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.Q = window.Q || {}; window.Q.installPrompt = e; });
})();
