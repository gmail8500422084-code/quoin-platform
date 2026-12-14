/* Fills the contact details on the Privacy, Terms and Support pages from js/config.js. */
(function () {
  var c = window.QUOIN_CONFIG || {};
  document.querySelectorAll('[data-fill]').forEach(function (el) {
    var v = c[el.getAttribute('data-fill')] || '';
    if (el.tagName === 'A' && el.getAttribute('data-fill') === 'supportEmail') el.href = 'mailto:' + v;
    el.textContent = v;
  });
})();
