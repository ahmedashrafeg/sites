/* عدّاد: زيارة/تثبيت عبر دالة على السيرفر (تزويد بس، مش تعديل قيم) */
(function () {
  var SITE = 'microbus';
  var URL = 'https://fltticqdofsaztyugznt.supabase.co';
  var KEY = 'sb_publishable_F_dzlzhG4pirSZM5eNNHEQ_BcfZqOj-';
  function skipTest() {
    try {
      var h = location.hostname;
      if (h === 'localhost' || h === '127.0.0.1' || h === '') return true;
    } catch (e) { }
    var ua = navigator.userAgent || '';
    return /HeadlessChrome|Puppeteer|Playwright|Electron|Lighthouse/i.test(ua) || navigator.webdriver === true;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function did() {
    try {
      var id = localStorage.getItem('m.did');
      if (!id) { id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4); localStorage.setItem('m.did', id); }
      return id;
    } catch (e) { return null; }
  }
  function bump(kind) {
    try {
      fetch(URL + '/rest/v1/rpc/bump_stat', {
        method: 'POST',
        headers: { 'apikey': KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ p_site: SITE, p_kind: kind, p_device: kind === 'i' ? did() : null }),
        keepalive: true
      }).catch(function () { });
    } catch (e) { }
  }
  function sGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function sSet(k) { try { sessionStorage.setItem(k, '1'); } catch (e) { } }
  function lGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { } }
  function visit() { if (skipTest()) return; if (sGet('m.visit')) return; sSet('m.visit'); bump('v'); }
  function install() { if (skipTest()) return; if (sGet('m.inst')) return; sSet('m.inst'); lSet('m.installed', '1'); bump('i'); }
  window.addEventListener('appinstalled', install);
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  if (standalone && !lGet('m.installed')) install();
  setTimeout(visit, 1400);
})();
