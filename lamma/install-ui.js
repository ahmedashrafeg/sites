/* طبقة تثبيت موحّدة: شريط عائم + كارت جاهز لصفحة "المزيد" */
(function () {
  var ACCENT = window.INSTALL_ACCENT || '#0B4F9E';
  var DK = 'instui.dismissed';
  var prompt = null;
  var standalone = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;

  function dismissed() { try { return localStorage.getItem(DK) === '1'; } catch (e) { return false; } }
  function setDismissed() { try { localStorage.setItem(DK, '1'); } catch (e) { } }

  function css() {
    if (document.getElementById('instui-style')) return;
    var s = document.createElement('style');
    s.id = 'instui-style';
    s.textContent =
      '#instui-chip{position:fixed;left:12px;bottom:84px;z-index:2147483000;display:flex;flex-direction:column;align-items:flex-start;gap:8px;direction:rtl;max-width:56vw;font-family:inherit}'
      + '#instui-chip .b{display:flex;align-items:center;gap:7px;height:42px;padding:0 15px;border-radius:14px;border:1px solid rgba(255,255,255,.32);background:' + ACCENT + ';color:#fff;font-size:14px;font-weight:800;font-family:inherit;box-shadow:0 8px 22px rgba(10,30,60,.4);cursor:pointer}'
      + '#instui-chip .b:active{transform:scale(.97)}'
      + '#instui-chip .b svg{width:18px;height:18px;fill:none;stroke:#FFB300;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
      + '#instui-chip .t{max-width:250px;background:#fff;border:1px solid rgba(10,30,60,.12);border-radius:14px;padding:10px 12px;color:#243746;font-size:12.5px;line-height:1.8;box-shadow:0 12px 28px rgba(10,30,60,.22)}'
      + '#instui-chip .t b{display:block;font-size:13.5px;margin-bottom:4px;color:' + ACCENT + '}'
      + '#instui-chip .x{position:absolute;top:-9px;right:-9px;width:23px;height:23px;border-radius:50%;background:#fff;border:1px solid rgba(10,30,60,.16);color:#63798b;font-size:14px;line-height:1;display:grid;place-items:center;font-family:inherit;cursor:pointer}'
      + '.instui-card{background:#fff;border:1px solid rgba(10,30,60,.1);border-radius:16px;padding:14px;margin:10px 0;direction:rtl;font-family:inherit;box-shadow:0 1px 3px rgba(10,30,60,.06)}'
      + '.instui-card>b{display:block;font-size:15px;color:#16232e;margin-bottom:6px}'
      + '.instui-card>p{margin:0 0 10px;font-size:13px;line-height:1.7;color:#5c7183}'
      + '.instui-card .ib{display:block;width:100%;height:46px;border:0;border-radius:13px;background:' + ACCENT + ';color:#fff;font-size:15px;font-weight:800;font-family:inherit;cursor:pointer}'
      + '.instui-card .ih{display:none;margin-top:10px;font-size:12.5px;line-height:1.9;color:#5c7183;background:rgba(11,79,158,.06);border-radius:12px;padding:10px}'
      + '.instui-card .ih b{display:block;margin-bottom:4px;color:' + ACCENT + '}';
    document.head.appendChild(s);
  }

  var ICON = '<svg viewBox="0 0 24 24"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 18h14"/></svg>';
  var HELP = '<b>لو مفيش نافذة تثبيت ظهرت</b>كروم على أندرويد: من علامة ⋮ فوق يمين ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».<br>سفاري على الآيفون: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».';

  function cardHtml() {
    return '<div class="instui-card"><b>تثبيت التطبيق</b>'
      + '<p>ثبّت التطبيق على شاشة موبايلك، يفتح بضغطة واحدة زي أي تطبيق.</p>'
      + '<button class="ib" type="button" data-instui-install>ثبّت التطبيق</button>'
      + '<div class="ih">' + HELP + '</div></div>';
  }

  function doInstall(btn) {
    if (prompt) {
      prompt.prompt();
      prompt.userChoice && prompt.userChoice.then(function (c) { if (c && c.outcome === 'accepted') removeChip(); });
      prompt = null;
      return;
    }
    var card = btn && btn.closest ? btn.closest('.instui-card') : null;
    var help = card ? card.querySelector('.ih') : null;
    if (help) help.style.display = help.style.display === 'block' ? 'none' : 'block';
  }

  function removeChip() { var c = document.getElementById('instui-chip'); if (c) c.remove(); }

  function chip() {
    if (standalone || dismissed() || document.getElementById('instui-chip')) return;
    css();
    var w = document.createElement('div');
    w.id = 'instui-chip';
    w.innerHTML = '<button class="x" type="button" aria-label="إغلاق">×</button>'
      + '<button class="b" type="button">' + ICON + '<span>ثبّت التطبيق</span></button>'
      + '<div class="t" style="display:none"><b>تثبيت على الشاشة الرئيسية</b>كروم: من ⋮ فوق يمين ← «تثبيت التطبيق».<br>سفاري: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».</div>';
    var tip = w.querySelector('.t');
    w.querySelector('.x').addEventListener('click', function (e) { e.stopPropagation(); setDismissed(); w.remove(); });
    w.querySelector('.b').addEventListener('click', function () {
      if (prompt) { prompt.prompt(); prompt.userChoice && prompt.userChoice.then(function (c) { if (c && c.outcome === 'accepted') w.remove(); }); prompt = null; return; }
      tip.style.display = tip.style.display === 'none' ? 'block' : 'none';
    });
    document.body.appendChild(w);
  }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); prompt = e; });
  window.addEventListener('appinstalled', function () { setDismissed(); removeChip(); });

  document.addEventListener('click', function (e) {
    var b = e.target && e.target.closest ? e.target.closest('[data-instui-install]') : null;
    if (b) { e.preventDefault(); doInstall(b); }
  }, true);

  /* كارت جوه صفحة "المزيد" أو الإعدادات لو موجودة */
  function injectCards() {
    var zones = document.querySelectorAll('[data-instui-zone]');
    for (var i = 0; i < zones.length; i++) {
      if (zones[i].querySelector('.instui-card')) continue;
      zones[i].insertAdjacentHTML('beforeend', cardHtml());
    }
  }


  /* زرار تنزيل الـ APK في وش الصفحة */
  function apkBar() {
    var file = window.APK_FILE;
    if (!file) return;
    var main = document.querySelector('main, #view, .view, #app, .app, #start');
    if (!main) {
      if (document.querySelector('.apk-fixed')) return;
      var f = document.createElement('a');
      f.className = 'apk-bar apk-fixed';
      f.href = file; f.setAttribute('download', '');
      f.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 18h14"/></svg><span>نزّل التطبيق (APK)</span>';
      f.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;z-index:2147483001;margin:0;height:50px;display:flex;align-items:center;justify-content:center;gap:9px;border-radius:15px;background:' + ACCENT + ';color:#fff;font-family:inherit;font-size:16px;font-weight:800;text-decoration:none;box-shadow:0 8px 22px rgba(10,30,60,.35)';
      css();
      document.body.appendChild(f);
      return;
    }
    if (main.querySelector('.apk-bar')) return;
    var a = document.createElement('a');
    a.className = 'apk-bar';
    a.href = file;
    a.setAttribute('download', '');
    a.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 18h14"/></svg><span>نزّل التطبيق (APK)</span>';
    var st = document.getElementById('apkbar-style');
    if (!st) {
      st = document.createElement('style'); st.id = 'apkbar-style';
      st.textContent = '.apk-bar{display:flex;align-items:center;justify-content:center;gap:9px;width:100%;height:50px;margin:10px 0 12px;border-radius:15px;background:' + ACCENT + ';color:#fff;font-family:inherit;font-size:16px;font-weight:800;text-decoration:none;box-shadow:0 6px 18px rgba(10,30,60,.25)}'
        + '.apk-bar:active{transform:scale(.99)}'
        + '.apk-bar svg{width:20px;height:20px;fill:none;stroke:#FFB300;stroke-width:2.2;stroke-linecap:round;stroke-linejoin:round}';
      document.head.appendChild(st);
    }
    main.insertBefore(a, main.firstChild);
    if (!a.getBoundingClientRect().height) {
      a.remove();
      var f2 = document.createElement('a');
      f2.className = 'apk-bar apk-fixed';
      f2.href = file; f2.setAttribute('download', '');
      f2.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 18h14"/></svg><span>نزّل التطبيق (APK)</span>';
      f2.style.cssText = 'position:fixed;left:12px;right:12px;bottom:14px;z-index:2147483001;margin:0;height:50px;display:flex;align-items:center;justify-content:center;gap:9px;border-radius:15px;background:' + ACCENT + ';color:#fff;font-family:inherit;font-size:16px;font-weight:800;text-decoration:none;box-shadow:0 8px 22px rgba(10,30,60,.35)';
      document.body.appendChild(f2);
    }
  }

  window.InstallUI = { card: cardHtml, inject: injectCards, apk: apkBar, refresh: function () { css(); injectCards(); apkBar(); } };

  function boot() { css(); chip(); injectCards(); apkBar(); setTimeout(function(){ injectCards(); apkBar(); }, 1200); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  var mo = new MutationObserver(function () { injectCards(); apkBar(); });
  try { mo.observe(document.body, { childList: true, subtree: true }); } catch (e) { }
})();
