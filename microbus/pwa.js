/* تسجيل الـ service worker فقط — شريط التثبيت بقى في install-ui.js */
(function () {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('sw.js').catch(function () { });
  }
})();
