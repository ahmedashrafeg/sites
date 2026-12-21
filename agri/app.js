/* عالم الزراعة المصرية — تطبيق ويب مثبّت (RTL) */
(function () {
  'use strict';
  var SEED = window.SEED, CLOUD = window.CLOUD, APP = SEED.app;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var KEY = { cache: 'agri.cache.v1', sess: 'agri.session.v1', fav: 'agri.favs.v1', seen: 'agri.seen.v1', quiz: 'agri.quiz.v1', inst: 'agri.install.v1' };

  var ST = {
    v: 0, meta: null, articles: {}, quizzes: SEED.quizzes,
    user: null, favs: [], seen: 0, online: navigator.onLine !== false,
    sync: 'idle', lastSync: 0, boot: false, installPrompt: null, stats: null, statsLoading: false
  };

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0670\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا').replace(/ى/g, 'ي').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ة/g, 'ه')
      .replace(/[^\w\u0600-\u06FF\s]/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function uid(p) { return (p || 'x') + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6); }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function num(n) { return new Intl.NumberFormat('ar-EG-u-nu-latn').format(n); }
  function arDate(iso) {
    try { var d = new Date(iso); return d.toLocaleDateString('ar-EG-u-nu-latn', { day: 'numeric', month: 'long', year: 'numeric' }); }
    catch (e) { return ''; }
  }
  function ago(iso) {
    var t = new Date(iso).getTime(); if (!t) return '';
    var m = Math.floor((Date.now() - t) / 60000);
    if (m < 1) return 'الآن'; if (m < 60) return 'منذ ' + num(m) + ' دقيقة';
    var h = Math.floor(m / 60); if (h < 24) return 'منذ ' + num(h) + ' ساعة';
    var d = Math.floor(h / 24); if (d < 30) return 'منذ ' + num(d) + ' يوم';
    return arDate(iso);
  }
  function readTime(txt) { var w = String(txt || '').split(/\s+/).length; return Math.max(1, Math.round(w / 180)); }

  /* ---------- icons ---------- */
  var I = {
    sprout: '<path d="M12 21v-7.5"/><path d="M12 14C12 10 9.3 7.5 4.5 7.5 4.5 12 7.5 14 12 14z"/><path d="M12 14c0-3.6 2.6-6 7-6 0 4-2.7 6-7 6z"/>',
    tree: '<path d="M12 3.2l4.2 5.4H7.8L12 3.2z"/><path d="M12 8.4l5.6 6.4H6.4L12 8.4z"/><path d="M12 14.5V21"/><path d="M8.6 21h6.8"/>',
    wheat: '<path d="M12 21V9"/><path d="M12 9c0-2 1.5-3.5 3.5-3.5C15.5 7.5 14 9 12 9z"/><path d="M12 9c0-2-1.5-3.5-3.5-3.5C8.5 7.5 10 9 12 9z"/><path d="M12 14c0-2 1.5-3.5 3.5-3.5C15.5 12.5 14 14 12 14z"/><path d="M12 14c0-2-1.5-3.5-3.5-3.5C8.5 12.5 10 14 12 14z"/>',
    bag: '<path d="M6 8h12l-1 12H7L6 8z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    shield: '<path d="M12 3l7 3v6c0 4-3 7-7 9-4-2-7-5-7-9V6l7-3z"/><path d="M9 12l2 2 4-4"/>',
    spray: '<path d="M9 8h5a3 3 0 0 1 3 3v9H9V8z"/><path d="M11 8V5h4"/><path d="M17 5l3-2M18 8l3 0M17 11l3 2"/>',
    drop: '<path d="M12 3s6 6.5 6 10.5A6 6 0 0 1 6 13.5C6 9.5 12 3 12 3z"/>',
    pot: '<path d="M6 11h12l-1.6 9h-8.8L6 11z"/><path d="M12 11V6.5"/><path d="M12 6.5c0-2 1.7-3.2 4-3.2 0 2.2-1.7 3.2-4 3.2z"/>',
    hen: '<path d="M14 5a2 2 0 1 1 3.4 1.4"/><path d="M6 20c0-4 2-7 6-7s6 2 6 6"/><path d="M12 13V9"/><path d="M9 20h6"/>',
    tools: '<path d="M14 6l4 4-7 7-4-4 7-7z"/><path d="M5 19l3-3"/><path d="M16 4l4 4"/>',
    news: '<rect x="4" y="5" width="16" height="14" rx="2"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    quiz: '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.6 2.3c-.7.4-1.1 1-1.1 1.7"/><path d="M12 17h.01"/>',
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
    bell: '<path d="M18 15V10a6 6 0 1 0-12 0v5l-2 3h16l-2-3z"/><path d="M10 21h4"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 4-6 8-6s8 2 8 6"/>',
    heart: '<path d="M12 20s-7-4.6-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.4-7 9-7 9z"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4l10-10-4-4L4 16v4z"/><path d="M13 6l4 4"/>',
    trash: '<path d="M4 7h16"/><path d="M9 7V5h6v2"/><path d="M6 7l1 13h10l1-13"/>',
    check: '<path d="M5 13l4 4L19 7"/>',
    share: '<path d="M12 4v10"/><path d="M8 8l4-4 4 4"/><path d="M5 14v5a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-5"/>',
    install: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 8v5"/><path d="M9.5 11l2.5 2.5L14.5 11"/>',
    cloud: '<path d="M7 18h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.6 9.5 3.5 3.5 0 0 0 7 18z"/>',
    offline: '<path d="M7 18h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.6 9.5 3.5 3.5 0 0 0 7 18z"/><path d="M4 4l16 16"/>',
    book: '<path d="M5 5a2 2 0 0 1 2-2h11v18H7a2 2 0 0 1-2-2V5z"/><path d="M9 7h6"/>',
    star: '<path d="M12 4l2.4 5 5.6.8-4 3.9 1 5.5-5-2.6-5 2.6 1-5.5-4-3.9 5.6-.8L12 4z"/>',
    logout: '<path d="M14 8V5H5v14h9v-3"/><path d="M18 12H9"/><path d="M15 9l3 3-3 3"/>',
    users: '<circle cx="9" cy="9" r="3.5"/><path d="M3 20c0-3 3-4.5 6-4.5s6 1.5 6 4.5"/><path d="M17 11a3 3 0 1 0 0-6"/><path d="M18 20c0-2-1-3.4-2.5-4"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2 2M16.4 16.4l2 2M18.4 5.6l-2 2M7.6 16.4l-2 2"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/>',
    video: '<rect x="3" y="6" width="12" height="12" rx="2"/><path d="M15 10l5-3v10l-5-3"/>',
    image: '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 16l-5-5-6 6"/>',
    filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>'
  };
  function ic(name, cls) { return '<svg viewBox="0 0 24 24" class="' + (cls || '') + '" aria-hidden="true">' + (I[name] || I.sprout) + '</svg>'; }

  /* ---------- toast + sheet ---------- */
  var toastT;
  function toast(msg, err) {
    var t = $('#toast'); t.textContent = msg; t.className = 'toast show' + (err ? ' err' : '');
    clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast'; }, 2600);
  }
  function sheet(html) {
    var w = $('#sheetwrap'); $('#sheet').innerHTML = html; w.hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() { $('#sheetwrap').hidden = true; $('#sheet').innerHTML = ''; document.body.style.overflow = ''; }

  /* ---------- data ---------- */
  function loadCache() {
    var c = ls(KEY.cache, null);
    if (c && c.articles && c.articles.length) {
      ST.articles = {};
      c.articles.forEach(function (a) { ST.articles[a.id] = a; });
      ST.v = c.v || 1;
    } else {
      SEED.articles.forEach(function (a) { ST.articles[a.id] = a; });
      ST.v = 1;
    }
    ST.favs = ls(KEY.fav, []);
    ST.seen = ls(KEY.seen, 0);
    ST.user = ls(KEY.sess, null);
  }
  function saveCache() {
    var arr = Object.keys(ST.articles).map(function (k) { return ST.articles[k]; });
    lsSet(KEY.cache, { v: ST.v, articles: arr, at: Date.now() });
  }
  function art(id) { return ST.articles[id]; }
  function listOf(sid) {
    return Object.keys(ST.articles).map(function (k) { return ST.articles[k]; })
      .filter(function (a) { return !sid || a.s === sid; })
      .sort(function (a, b) { return String(b.at || '').localeCompare(String(a.at || '')); });
  }
  function secOf(id) { for (var i = 0; i < SEED.sections.length; i++) if (SEED.sections[i].id === id) return SEED.sections[i]; return null; }
  function isFav(id) { return ST.favs.indexOf(id) >= 0; }

  /* ---------- sync ---------- */
  function syncMeta(cb) {
    CLOUD.get('meta').then(function (r) {
      if (r.ok && r.data) {
        ST.meta = r.data; ST.online = true; ST.sync = 'ok'; ST.lastSync = Date.now();
        if (ST.user) {
          var u = (ST.meta.users || []).filter(function (x) { return x.id === ST.user.id; })[0];
          if (u) { ST.user.role = u.role; lsSet(KEY.sess, ST.user); }
        }
        if ((r.data.v || 1) > ST.v) return pullContent();
      } else if (r.missing) {
        ST.meta = { v: ST.v, users: [], notifs: [] }; ST.online = true; ST.sync = 'ok';
      } else { ST.online = false; ST.sync = 'off'; }
      if (cb) cb();
    });
  }
  function pullContent() {
    return CLOUD.get('content').then(function (r) {
      if (r.ok && r.data && r.data.articles) {
        ST.articles = {};
        r.data.articles.forEach(function (a) { ST.articles[a.id] = a; });
        ST.v = r.data.v || ST.v;
        saveCache();
        if (currentView === 'home' || currentView === 'section') render();
      }
    });
  }
  function pushMeta() {
    if (!ST.meta) ST.meta = { v: ST.v, users: [], notifs: [] };
    return CLOUD.put('meta', ST.meta);
  }
  function pushContent() {
    ST.v = (ST.v || 1) + 1;
    var arr = Object.keys(ST.articles).map(function (k) { return ST.articles[k]; });
    saveCache();
    if (!ST.meta) ST.meta = { users: [], notifs: [] };
    ST.meta.v = ST.v; ST.meta.at = new Date().toISOString();
    return CLOUD.put('content', { v: ST.v, articles: arr }).then(pushMeta);
  }

  /* ---------- router ---------- */
  var R = { name: 'home', p: [] }, currentView = 'home';
  function parse() {
    var h = location.hash.replace(/^#\/?/, '');
    R.p = h.split('/').filter(Boolean);
    R.name = R.p[0] || 'home';
  }
  function go(h) { location.hash = h; }

  var TABS = [
    { h: '#/', n: 'home', t: 'الرئيسية', i: 'home' },
    { h: '#/sections', n: 'sections', t: 'الأقسام', i: 'grid' },
    { h: '#/search', n: 'search', t: 'بحث', i: 'search' },
    { h: '#/fav', n: 'fav', t: 'المفضلة', i: 'heart' },
    { h: '#/me', n: 'me', t: 'حسابي', i: 'user' }
  ];
  function tabHTML() {
    var on = { home: 'home', sections: 'sections', s: 'sections', search: 'search', fav: 'fav', me: 'me', login: 'me', signup: 'me', admin: 'me', notifs: 'me' }[R.name] || '';
    var unread = unseen();
    return '<div class="tabbar-in">' + TABS.map(function (t) {
      var badge = (t.n === 'me' && unread) ? '<span class="badge">' + (unread > 9 ? '9+' : unread) + '</span>' : '';
      return '<a class="tab ' + (on === t.n ? 'on' : '') + '" href="' + t.h + '">' + ic(t.i) + '<span>' + t.t + '</span>' + badge + '</a>';
    }).join('') + '</div>';
  }
  function unseen() {
    var n = (ST.meta && ST.meta.notifs) || [];
    return n.filter(function (x) { return new Date(x.at).getTime() > ST.seen; }).length;
  }
  function barHTML(b) {
    b = b || {};
    var left = '';
    if (b.back) left += '<button class="iconbtn" data-act="back" aria-label="رجوع">' + ic('back') + '</button>';
    if (b.title) {
      left += '<div style="flex:1;min-width:0"><h1>' + esc(b.title) + '</h1>' + (b.sub ? '<span class="sub">' + esc(b.sub) + '</span>' : '') + '</div>';
    } else {
      left += '<div class="brand"><div class="brand-mark">' + ic('sprout') + '</div><div style="min-width:0"><h1>عالم الزراعة المصرية</h1><span class="sub">' + esc(APP.slogan) + '</span></div></div>';
    }
    var right = '';
    if (!b.noSearch) right += '<a class="iconbtn" href="#/search" aria-label="بحث">' + ic('search') + '</a>';
    var un = unseen();
    right += '<a class="iconbtn" href="#/notifs" aria-label="الإشعارات">' + ic('bell') + (un ? '<span class="dot">' + (un > 9 ? '9+' : un) + '</span>' : '') + '</a>';
    right += ST.user
      ? '<a class="avatar" href="#/me" aria-label="حسابي">' + esc((ST.user.name || '؟').trim().charAt(0)) + '</a>'
      : '<a class="btn btn-sm btn-outline" href="#/login" style="height:34px;padding:0 12px;font-size:13px">دخول</a>';
    return '<div class="appbar-in">' + left + right + '</div>';
  }
  function render() {
    parse(); currentView = R.name;
    var v = VIEWS[R.name] ? VIEWS[R.name]() : VIEWS.home();
    if (!v) v = { bar: {}, html: '' };
    $('#appbar').innerHTML = barHTML(v.bar);
    $('#view').innerHTML = v.html;
    $('#tabbar').innerHTML = tabHTML();
    $('#view').scrollTop = 0;
    window.scrollTo(0, 0);
    if (v.after) setTimeout(v.after, 0);
  }

  /* ---------- markdown (مبسّط) ---------- */
  function inline(s) {
    return esc(s).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
  }
  function md(src) {
    var L = String(src || '').split('\n'), out = [], i = 0;
    function isBlock(s) { return /^(##|###|>|!|\||[-*]\s|\d+\.\s)/.test(s); }
    while (i < L.length) {
      var s = L[i];
      if (!s.trim()) { i++; continue; }
      if (/^###\s+/.test(s)) { out.push('<h4>' + inline(s.replace(/^###\s+/, '')) + '</h4>'); i++; continue; }
      if (/^##\s+/.test(s)) { out.push('<h3>' + inline(s.replace(/^##\s+/, '')) + '</h3>'); i++; continue; }
      if (/^>\s?/.test(s)) {
        var q = [];
        while (i < L.length && /^>\s?/.test(L[i])) { q.push(inline(L[i].replace(/^>\s?/, ''))); i++; }
        out.push('<div class="note">' + q.join('<br>') + '</div>'); continue;
      }
      if (/^!\s?/.test(s)) {
        var t = [];
        while (i < L.length && /^!\s?/.test(L[i])) { t.push(inline(L[i].replace(/^!\s?/, ''))); i++; }
        out.push('<div class="tip">' + t.join('<br>') + '</div>'); continue;
      }
      if (/^\|/.test(s)) {
        var rows = [];
        while (i < L.length && /^\|/.test(L[i])) { rows.push(L[i]); i++; }
        var body = rows.filter(function (r) { return !/^\|[\s:|-]+\|?$/.test(r); }).map(function (r, idx) {
          var cells = r.replace(/^\||\|$/g, '').split('|').map(function (c) { return c.trim(); });
          var tag = idx === 0 ? 'th' : 'td';
          return '<tr>' + cells.map(function (c) { return '<' + tag + '>' + inline(c) + '</' + tag + '>'; }).join('') + '</tr>';
        }).join('');
        out.push('<table>' + body + '</table>'); continue;
      }
      if (/^[-*]\s+/.test(s)) {
        var li = [];
        while (i < L.length && /^[-*]\s+/.test(L[i])) { li.push('<li>' + inline(L[i].replace(/^[-*]\s+/, '')) + '</li>'); i++; }
        out.push('<ul>' + li.join('') + '</ul>'); continue;
      }
      if (/^\d+\.\s+/.test(s)) {
        var oli = [];
        while (i < L.length && /^\d+\.\s+/.test(L[i])) { oli.push('<li>' + inline(L[i].replace(/^\d+\.\s+/, '')) + '</li>'); i++; }
        out.push('<ol>' + oli.join('') + '</ol>'); continue;
      }
      var p = [];
      while (i < L.length && L[i].trim() && !isBlock(L[i])) { p.push(inline(L[i])); i++; }
      out.push('<p>' + p.join('<br>') + '</p>');
    }
    return out.join('');
  }

  /* ---------- shared blocks ---------- */
  function itemCard(a, showSec) {
    var s = secOf(a.s);
    return '<a class="item" href="#/a/' + esc(a.id) + '">' +
      '<div class="ico">' + ic(s ? s.ic : 'sprout') + '</div>' +
      '<div class="body"><b>' + esc(a.t) + '</b><p>' + esc(a.w || '') + '</p>' +
      '<div class="meta">' + (showSec && s ? '<span>' + esc(s.t) + '</span>' : '<span>' + readTime(a.b) + ' دقيقة قراءة</span>') +
      (a.vip ? '<span class="tag vip">VIP</span>' : '') + '</div></div></a>';
  }
  function tiles() {
    return '<div class="tiles">' + SEED.sections.map(function (s) {
      var n = listOf(s.id).length;
      return '<a class="tile" href="#/s/' + s.id + '"><div class="ico">' + ic(s.ic) + '</div>' +
        '<b>' + esc(s.t) + '</b><span>' + (s.id === 'quiz' ? SEED.quizzes.length + ' مسابقة' : num(n) + ' موضوع') + '</span></a>';
    }).join('') + '</div>';
  }
  function emptyBox(icon, title, text, action) {
    return '<div class="empty"><div class="ico">' + ic(icon) + '</div><b>' + esc(title) + '</b><p>' + esc(text) + '</p>' + (action || '') + '</div>';
  }

  /* ---------- views ---------- */
  var VIEWS = {};

  VIEWS.home = function () {
    var latest = listOf().slice(0, 4);
    var install = '';
    if (ST.installPrompt && !ls(KEY.inst, false)) {
      install = '<div class="install"><div class="t"><b>ثبّت التطبيق على موبايلك</b>يفتح من الشاشة الرئيسية ويشتغل بدون إنترنت</div><button data-act="install">تثبيت</button></div>';
    }
    var off = ST.online ? '' : '<div class="banner">' + ic('offline') + 'أنت غير متصل. بتشوف النسخة المحفوظة على جهازك.</div>';
    var first = (!ST.user && (!ST.meta || !((ST.meta.users || []).length)))
      ? '<div class="card" style="border-color:var(--g400);background:var(--ok-bg)"><b style="display:block;font-size:15.5px;margin-bottom:4px">أهلاً بيك</b>' +
        '<p class="small muted" style="margin:0 0 10px">اعمل حسابك عشان تحفظ مفضلتك وتستخدم التطبيق من أي موبايل.</p>' +
        '<a class="btn btn-primary btn-sm" href="#/signup">إنشاء حساب</a></div>'
      : '';
    return {
      bar: { noSearch: true },
      html: off + first + install +
        '<div class="hero"><span class="slogan">' + ic('sprout') + ' ' + esc(APP.slogan) + '</span>' +
        '<h2>كل اللي تحتاجه في الزراعة<br>في مكان واحد</h2>' +
        '<p>مواعيد الزراعة، المحاصيل، الأسمدة، الأمراض، الري، وتربية الدواجن والنحل. بلغة بسيطة وتجربة مصرية.</p>' +
        '<div class="hero-actions"><a class="btn btn-light" href="#/sections">تصفح الأقسام</a><a class="btn btn-light" href="#/quiz">مسابقات</a></div></div>' +
        '<a class="searchbox" href="#/search" style="text-decoration:none">' + ic('search') + '<span class="muted">ابحث عن محصول، مرض، أو نصيحة…</span></a>' +
        '<div class="sechead"><h3>أقسام التطبيق</h3><span class="count">12 قسم</span></div>' + tiles() +
        '<div class="sechead"><h3>أحدث ما نُشر</h3><a class="linkbtn" href="#/sections">الكل</a></div>' +
        '<div class="rowlist">' + latest.map(function (a) { return itemCard(a, true); }).join('') + '</div>',
      after: null
    };
  };

  VIEWS.sections = function () {
    return { bar: { title: 'الأقسام', sub: '12 قسم زراعي' }, html: tiles() };
  };

  VIEWS.s = function () {
    var s = secOf(R.p[1]);
    if (!s) return VIEWS.sections();
    if (s.id === 'quiz') return VIEWS.quiz();
    var arr = listOf(s.id);
    var body = arr.length
      ? '<div class="rowlist">' + arr.map(function (a) { return itemCard(a); }).join('') + '</div>'
      : emptyBox('book', 'القسم لسه فاضي', 'المحتوى هنا هيتضاف قريب من المشرف.', ST.user && ST.user.role === 'admin' ? '<a class="btn btn-primary" href="#/admin/edit">أضف موضوع</a>' : '');
    return {
      bar: { title: s.t, sub: num(arr.length) + ' موضوع', back: true, noSearch: true },
      html: '<div class="card" style="background:linear-gradient(155deg,var(--ok-bg),var(--surface));border-color:transparent">' +
        '<div style="display:flex;gap:10px;align-items:flex-start"><div class="ico" style="width:42px;height:42px;border-radius:12px;background:var(--g700);color:#fff;display:grid;place-items:center;flex:none">' + ic(s.ic) + '</div>' +
        '<div><b style="display:block;font-size:15.5px;margin-bottom:3px">' + esc(s.t) + '</b><span class="small muted">' + esc(s.d) + '</span></div></div></div>' + body
    };
  };

  VIEWS.a = function () {
    var a = art(R.p[1]);
    if (!a) return { bar: { title: 'غير موجود', back: true }, html: emptyBox('book', 'الموضوع مش موجود', 'يمكن اتحذف أو الرابط قديم.', '<a class="btn btn-primary" href="#/sections">رجوع للأقسام</a>') };
    var s = secOf(a.s);
    var media = '';
    if (a.img) media += '<img src="' + esc(a.img) + '" alt="' + esc(a.t) + '" style="border-radius:14px;margin-bottom:14px" loading="lazy">';
    if (a.vid) media += vidBox(a.vid);
    var fav = isFav(a.id);
    var related = listOf(a.s).filter(function (x) { return x.id !== a.id; }).slice(0, 3);
    return {
      bar: { title: s ? s.t : '', back: true, noSearch: true },
      html: '<article><div class="article-head"><div class="article-meta">' + (s ? '<span class="tag">' + esc(s.t) + '</span>' : '') +
        '<span>' + readTime(a.b) + ' دقيقة قراءة</span>' + (a.at ? '<span>' + arDate(a.at) + '</span>' : '') + (a.vip ? '<span class="tag vip">VIP</span>' : '') + '</div>' +
        '<h2>' + esc(a.t) + '</h2><p class="muted" style="font-size:15px">' + esc(a.w || '') + '</p></div>' +
        media + '<div class="article-body">' + md(a.b) + '</div>' +
        '<div class="favbar"><button class="btn ' + (fav ? 'btn-primary' : 'btn-outline') + '" data-act="fav" data-id="' + esc(a.id) + '">' + ic('heart') + (fav ? 'محفوظ في المفضلة' : 'حفظ في المفضلة') + '</button>' +
        '<button class="btn btn-outline" data-act="share" data-id="' + esc(a.id) + '">' + ic('share') + 'مشاركة</button></div></article>' +
        (related.length ? '<div class="sechead"><h3>مواضيع قريبة</h3></div><div class="rowlist">' + related.map(function (x) { return itemCard(x); }).join('') + '</div>' : ''),
      after: null
    };
  };
  function vidBox(url) {
    var yt = String(url).match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/))([\w-]{6,})/);
    if (yt) return '<div style="position:relative;padding-top:56%;border-radius:14px;overflow:hidden;margin-bottom:14px;background:#000"><iframe src="https://www.youtube.com/embed/' + esc(yt[1]) + '" style="position:absolute;inset:0;width:100%;height:100%;border:0" allowfullscreen loading="lazy"></iframe></div>';
    return '<video src="' + esc(url) + '" controls playsinline style="width:100%;border-radius:14px;margin-bottom:14px;background:#000"></video>';
  }

  /* ---------- search ---------- */
  var SQ = '';
  function searchResults(q) {
    var nq = norm(q); if (!nq) return [];
    var words = nq.split(' ');
    return listOf().map(function (a) {
      var T = norm(a.t), W = norm(a.w), G = norm((a.g || []).join(' ')), B = norm(a.b);
      var score = 0, hits = 0;
      words.forEach(function (w) {
        if (T.indexOf(w) === 0) score += 12;
        else if (T.indexOf(w) > -1) score += 8;
        if (G.indexOf(w) > -1) score += 5;
        if (W.indexOf(w) > -1) score += 3;
        if (B.indexOf(w) > -1) { score += 1; hits++; }
      });
      return { a: a, score: score + Math.min(hits, 3) };
    }).filter(function (x) { return x.score > 0; }).sort(function (x, y) { return y.score - x.score; });
  }
  VIEWS.search = function () {
    var q = R.p[1] ? decodeURIComponent(R.p[1]) : SQ;
    var res = q ? searchResults(q) : [];
    var body;
    if (!q) {
      body = '<div class="card"><b style="display:block;margin-bottom:6px">اقتراحات سريعة</b>' +
        '<div style="display:flex;flex-wrap:wrap;gap:7px">' +
        ['طماطم', 'كمبوست', 'البياض الدقيقي', 'الري بالتنقيط', 'النحل', 'البصل'].map(function (t) {
          return '<button class="chip" data-act="q" data-q="' + t + '">' + t + '</button>';
        }).join('') + '</div></div>' + emptyBox('search', 'ابحث في كل المحتوى', 'اكتب اسم محصول، مرض، أو كلمة من نصيحة ونجيب لك كل حاجة ليها علاقة.');
    } else if (!res.length) {
      body = emptyBox('search', 'مفيش نتائج لـ «' + q + '»', 'جرّب كلمة أبسط، أو اسم المحصول بس بدون تفاصيل.');
    } else {
      body = '<div class="sechead"><h3>نتائج البحث</h3><span class="count">' + num(res.length) + ' نتيجة</span></div>' +
        '<div class="rowlist">' + res.map(function (r) { return itemCard(r.a, true); }).join('') + '</div>';
    }
    return {
      bar: { title: 'البحث', noSearch: true },
      html: '<div class="searchbox" style="margin-bottom:14px">' + ic('search') +
        '<input id="q" type="search" inputmode="search" placeholder="ابحث…" value="' + esc(q) + '" autocomplete="off">' +
        (q ? '<button class="clear" data-act="qclear" aria-label="مسح">×</button>' : '') + '</div>' + body,
      after: function () {
        var i = $('#q'); if (!i) return;
        if (q) { i.focus(); i.setSelectionRange(i.value.length, i.value.length); }
        var t;
        i.addEventListener('input', function () {
          clearTimeout(t);
          var val = i.value.trim();
          t = setTimeout(function () {
            SQ = val;
            if (val) location.replace('#/search/' + encodeURIComponent(val));
            else { location.replace('#/search'); }
          }, 260);
        });
      }
    };
  };

  VIEWS.fav = function () {
    var arr = ST.favs.map(art).filter(Boolean);
    var body = arr.length
      ? '<div class="rowlist">' + arr.map(function (a) { return itemCard(a, true); }).join('') + '</div>'
      : emptyBox('heart', 'مفيش حاجة محفوظة', 'اضغط على «حفظ في المفضلة» في أي موضوع، وهتلاقيه هنا على طول.', '<a class="btn btn-primary" href="#/sections">تصفح الأقسام</a>');
    return { bar: { title: 'المفضلة', sub: num(arr.length) + ' موضوع محفوظ' }, html: body };
  };

  VIEWS.notifs = function () {
    var n = ((ST.meta && ST.meta.notifs) || []).slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    ST.seen = Date.now(); lsSet(KEY.seen, ST.seen);
    var body = n.length ? '<div class="rowlist">' + n.map(function (x) {
      return '<div class="item" style="cursor:default"><div class="ico">' + ic('bell') + '</div><div class="body"><b>' + esc(x.t) + '</b><p>' + esc(x.b || '') + '</p><div class="meta"><span>' + ago(x.at) + '</span></div></div></div>';
    }).join('') + '</div>' : emptyBox('bell', 'مفيش إشعارات', 'لما ينزل محتوى جديد، هتلاقي إشعار هنا.');
    return { bar: { title: 'الإشعارات', back: true, noSearch: true }, html: body };
  };

  restoreAdmin();
  VIEWS.me = function () {
    if (!ST.user) {
      return {
        bar: { title: 'حسابي', noSearch: true },
        html: '<div class="card center" style="padding:26px 18px">' +
          '<div class="brand-big" style="margin:0 auto 14px;width:62px;height:62px;border-radius:19px;background:linear-gradient(150deg,var(--g600),var(--g800));display:grid;place-items:center">' + ic('user') + '</div>' +
          '<b style="font-size:17px;display:block;margin-bottom:6px">سجّل حسابك</b>' +
          '<p class="muted small" style="max-width:32ch;margin:0 auto 16px">الحساب بيحفظ مفضلتك وبيخليك تقدر تستخدم التطبيق من أي موبايل تاني.</p>' +
          '<a class="btn btn-primary btn-block" href="#/login">تسجيل الدخول</a>' +
          '<div style="height:8px"></div><a class="btn btn-outline btn-block" href="#/signup">إنشاء حساب جديد</a></div>' +
          linksCard(false) + (window.InstallUI ? InstallUI.card() : '')
      };
    }
    var best = ls(KEY.quiz, {});
    var scores = Object.keys(best).map(function (k) { return best[k]; });
    var total = scores.reduce(function (s, x) { return s + (x.best || 0); }, 0);
    var head = '<div class="card" style="display:flex;gap:12px;align-items:center">' +
      '<div class="avatar" style="width:52px;height:52px;font-size:20px">' + esc((ST.user.name || '؟').charAt(0)) + '</div>' +
      '<div style="flex:1;min-width:0"><b style="display:block;font-size:17px">' + esc(ST.user.name) + '</b>' +
      '<span class="small muted">' + esc(ST.user.email) + '</span>' +
      '<div style="margin-top:5px"><span class="tag">' + (ST.user.role === 'admin' ? 'مشرف التطبيق' : 'عضو') + '</span></div></div></div>';
    var stats = '<div class="stats"><div class="stat"><b>' + num(ST.favs.length) + '</b><span>موضوع محفوظ</span></div>' +
      '<div class="stat"><b>' + num(total) + '</b><span>نقاط المسابقات</span></div>' +
      '<div class="stat"><b>' + num(listOf().length) + '</b><span>موضوع متاح</span></div>' +
      '<div class="stat"><b>' + (ST.online ? 'متصل' : 'بدون نت') + '</b><span>حالة التطبيق</span></div></div>';
    return { bar: { title: 'حسابي', noSearch: true }, html: head + stats + linksCard(true) + (window.InstallUI ? InstallUI.card() : '') };
  };
  function linksCard(logged) {
    var rows = [];
    if (logged && ST.user.role === 'admin') rows.push(['#/admin', 'settings', 'لوحة المشرف', 'إدارة المحتوى والمستخدمين والإشعارات']);
    rows.push(['#/notifs', 'bell', 'الإشعارات', unseen() ? unseen() + ' جديد' : 'مفيش جديد']);
    rows.push(['#/fav', 'heart', 'المفضلة', num(ST.favs.length) + ' موضوع']);
    rows.push(['#/quiz', 'quiz', 'المسابقات', 'اختبر معرفتك']);
    rows.push(['#/about', 'book', 'عن التطبيق', 'المصادر وحدود المحتوى']);
    if (logged) rows.push(['#/me', 'logout', 'تسجيل الخروج', '']);
    return '<div class="card" style="padding:4px 14px">' + rows.map(function (r) {
      return '<a class="lrow" href="' + r[0] + '" ' + (r[2] === 'تسجيل الخروج' ? 'data-act="logout"' : '') + '>' +
        '<div class="ico" style="width:32px;height:32px;border-radius:9px;background:var(--surface3);color:var(--g600);display:grid;place-items:center;flex:none">' + ic(r[1]) + '</div>' +
        '<div class="g"><b>' + r[2] + '</b>' + (r[3] ? '<small>' + esc(r[3]) + '</small>' : '') + '</div></a>';
    }).join('') + '</div>';
  }

  /* ---------- auth ---------- */
  function b64(buf) { var b = new Uint8Array(buf), s = ''; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function unb64(s) { var bin = atob(s), b = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i); return b; }
  function hasSub() { return !!(window.crypto && window.crypto.subtle); }
  function hashPass(pw, saltB64) {
    var enc = new TextEncoder();
    if (!hasSub()) {
      var h = 0, s = saltB64 + '|' + pw;
      for (var i = 0; i < s.length; i++) { h = ((h << 5) - h + s.charCodeAt(i)) | 0; }
      return Promise.resolve('w' + Math.abs(h).toString(36));
    }
    return crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveBits'])
      .then(function (k) { return crypto.subtle.deriveBits({ name: 'PBKDF2', salt: unb64(saltB64), iterations: 120000, hash: 'SHA-256' }, k, 256); })
      .then(function (bits) { return b64(bits); });
  }
  function emailKey(email) { return 'u:' + norm(email).replace(/\s/g, ''); }
  function saltNew() { var b = new Uint8Array(16); (window.crypto || {}).getRandomValues ? crypto.getRandomValues(b) : b.forEach(function (_, i) { b[i] = Math.floor(Math.random() * 256); }); return b64(b); }

  function seatFree() { return false; /* مفيش مقعد مشرف: التسجيل بيعمل عضو عادي بس */ }
  function adminKey() {
    return CLOUD.get('adminkey').then(function (k) {
      if (k.ok && k.data && k.data.hash) return k.data;
      return (ST.meta && ST.meta.adminCode) || null;
    });
  }
  function doSignup(name, email, pw, code) {
    var key = emailKey(email);
    return CLOUD.get(key).then(function (r) {
      if (r.ok && r.data) throw new Error('الإيميل ده مستخدم بالفعل. جرّب تسجيل الدخول.');
      if (!r.ok && !r.missing) throw new Error('مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.');
      return CLOUD.get('meta');
    }).then(function (mr) {
      var fresh = mr.ok && mr.data ? mr.data : null;
      var claim = false; /* التسجيل ما بيدّيش صلاحية مشرف لحد ما يبقى فيه تحقق على السيرفر */
      if (!claim) return createUser(name, email, pw, key, 'user');
      if (!code) throw new Error('اكتب كود المشرف.');
      return adminKey().then(function (ac) {
        if (!ac || !ac.hash || !ac.salt) throw new Error('مش قادرين نقرا كود المشرف دلوقتي. اتأكد من النت وجرب تاني.');
        return hashPass(code, ac.salt).then(function (ch) {
          if (ch !== ac.hash) throw new Error('كود المشرف غلط. اتأكد منه وجرب تاني.');
          return createUser(name, email, pw, key, 'admin');
        });
      });
    });
  }
  function createUser(name, email, pw, key, role) {
    var salt = saltNew();
    return hashPass(pw, salt).then(function (h) {
      var u = { id: uid('usr'), name: name, email: email.trim(), salt: salt, hash: h, role: role, at: new Date().toISOString() };
      return CLOUD.put(key, u).then(function (w) {
        if (!w.ok) throw new Error('مش قادرين نحفظ الحساب. جرّب تاني.');
        if (!ST.meta) ST.meta = { v: ST.v, users: [], notifs: [] };
        ST.meta.users = (ST.meta.users || []).concat([{ id: u.id, name: u.name, email: u.email, role: u.role, at: u.at }]);
        return pushMeta();
      }).then(function () { setSession(u); });
    });
  }
  function doLogin(email, pw) {
    var key = emailKey(email);
    return CLOUD.get(key).then(function (r) {
      if (r.missing) throw new Error('مفيش حساب بالإيميل ده. جرّب تنشئ حساب جديد.');
      if (!r.ok) throw new Error('مش قادرين نوصل للسيرفر. اتأكد من النت وجرّب تاني.');
      var u = r.data;
      return hashPass(pw, u.salt).then(function (h) {
        if (h !== u.hash) throw new Error('كلمة السر غلط. جرّب تاني.');
        setSession(u);
      });
    });
  }
  function setSession(u) {
    ST.user = { id: u.id, name: u.name, email: u.email, role: u.role };
    lsSet(KEY.sess, ST.user);
    pullFavs();
    toast('أهلاً ' + (u.name || '').split(' ')[0]);
    go('#/me');
  }
  function pullFavs() {
    if (!ST.user) return;
    CLOUD.get('fav:' + ST.user.id).then(function (r) {
      if (r.ok && r.data && r.data.length) {
        var merged = r.data.slice();
        ST.favs.forEach(function (id) { if (merged.indexOf(id) < 0) merged.push(id); });
        ST.favs = merged; lsSet(KEY.fav, ST.favs);
        if (R.name === 'fav' || R.name === 'a') render();
      }
    });
  }
  function toggleFav(id) {
    var i = ST.favs.indexOf(id);
    if (i >= 0) ST.favs.splice(i, 1); else ST.favs.push(id);
    lsSet(KEY.fav, ST.favs);
    if (ST.user) CLOUD.put('fav:' + ST.user.id, ST.favs);
    toast(i >= 0 ? 'اتشال من المفضلة' : 'اتحفظ في المفضلة');
    render();
  }

  VIEWS.login = function () {
    return {
      bar: { title: 'دخول المشرف', back: true, noSearch: true },
      html: '<div class="auth"><div class="brand-big">' + ic('shield') + '</div><h2>دخول المشرف</h2><p class="lead">إدارة المحتوى متاحة لحساب المشرف بس، والتحقق بيحصل على السيرفر.</p>' +
        '<form id="f" novalidate><div class="field"><label for="em">الإيميل</label><input class="input" id="em" type="email" inputmode="email" autocomplete="email" required></div>' +
        '<div class="field"><label for="pw">كلمة السر</label><input class="input" id="pw" type="password" autocomplete="current-password" required><div class="hint">8 حروف على الأقل.</div></div>' +
        '<div class="err" id="err" hidden></div><button class="btn btn-primary btn-block" type="submit" id="sub">دخول</button></form>' +
        '</div>',
      after: function () {
        var f = $('#f'); if (!f) return;
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var em = $('#em').value.trim(), pw = $('#pw').value;
          var err = $('#err'), sub = $('#sub');
          if (!/^\S+@\S+\.\S+$/.test(em)) return showErr(err, 'اكتب إيميل صحيح.');
          if (pw.length < 8) return showErr(err, 'كلمة السر 8 حروف على الأقل.');
          err.hidden = true; sub.disabled = true; sub.innerHTML = '<span class="spin"></span>';
          CLOUD.signIn(em, pw).then(function (r) {
            sub.disabled = false; sub.textContent = 'دخول';
            if (!r.ok) return showErr(err, r.msg || 'مش قادرين ندخّلك. جرّب تاني.');
            ST.user = { id: 'admin', name: 'أحمد', email: CLOUD.adminEmail, role: 'admin' };
            toast('أهلاً بيك');
            go('#/admin');
          }).catch(function () { sub.disabled = false; sub.textContent = 'دخول'; showErr(err, 'مش قادرين ندخّلك. اتأكد من النت.'); });
        });
      }
    };
  };
  VIEWS.signup = function () {
    return {
      bar: { title: 'حساب جديد', back: true, noSearch: true },
      html: '<div class="auth"><div class="brand-big">' + ic('user') + '</div><h2>مفيش حسابات للأعضاء</h2>' +
        '<p class="lead">مفضلتك بتتحفظ على جهازك لوحده، ومش محتاج حساب. حساب المشرف بس هو اللي بيتعمل من إعدادات الموقع.</p>' +
        '<a class="btn btn-primary btn-block" href="#/">الرئيسية</a></div>'
    };
  };
  function showErr(el, msg) { if (el) { el.textContent = msg; el.hidden = false; } }

  /* ---------- quizzes ---------- */
  var QZ = null;
  function bestOf(id) { var b = ls(KEY.quiz, {}); return b[id] || null; }
  function saveBest(id, score, total) {
    var b = ls(KEY.quiz, {}); var cur = b[id] || { best: 0, total: total, tries: 0 };
    b[id] = { best: Math.max(cur.best || 0, score), total: total, tries: (cur.tries || 0) + 1, at: Date.now() };
    lsSet(KEY.quiz, b);
  }
  VIEWS.quiz = function () {
    var cards = SEED.quizzes.map(function (q) {
      var b = bestOf(q.id);
      var s = secOf(q.s);
      return '<a class="quiz-card" href="#/q/' + q.id + '" style="display:block">' +
        '<div style="display:flex;gap:10px;align-items:center;margin-bottom:6px"><div class="ico" style="width:34px;height:34px;border-radius:10px;background:var(--ok-bg);color:var(--g600);display:grid;place-items:center">' + ic(s ? s.ic : 'quiz') + '</div>' +
        '<div style="flex:1"><b style="font-size:15.5px">' + esc(q.t) + '</b><div class="small muted">' + q.qs.length + ' أسئلة</div></div>' +
        (b ? '<span class="tag">أفضل نتيجة ' + b.best + '/' + b.total + '</span>' : '<span class="tag new">جديد</span>') + '</div>' +
        '<p class="small muted" style="margin:0">' + esc(q.d) + '</p></a>';
    }).join('');
    return { bar: { title: 'المسابقات', sub: 'اختبر معرفتك الزراعية' }, html: '<div class="rowlist">' + cards + '</div>' };
  };
  VIEWS.q = function () {
    var q = SEED.quizzes.filter(function (x) { return x.id === R.p[1]; })[0];
    if (!q) return VIEWS.quiz();
    if (!QZ || QZ.id !== q.id) QZ = { id: q.id, i: 0, score: 0, pick: -1, done: false };
    if (QZ.done) {
      var pct = Math.round((QZ.score / q.qs.length) * 100);
      var msg = pct >= 80 ? 'ممتاز! عندك خبرة حقيقية.' : pct >= 50 ? 'كويس، محتاج مراجعة بسيطة.' : 'يلا نراجع المواضيع ونحاول تاني.';
      return {
        bar: { title: q.t, back: true, noSearch: true },
        html: '<div class="card score"><div class="big">' + QZ.score + '/' + q.qs.length + '</div><div class="of">' + esc(msg) + '</div>' +
          '<div class="qbar" style="margin:18px 0"><i style="width:' + pct + '%"></i></div>' +
          '<button class="btn btn-primary btn-block" data-act="qretry">حاول تاني</button><div style="height:8px"></div>' +
          '<a class="btn btn-outline btn-block" href="#/quiz">مسابقات تانية</a></div>',
        after: function () { saveBest(q.id, QZ.score, q.qs.length); }
      };
    }
    var cur = q.qs[QZ.i];
    var opts = cur.o.map(function (o, idx) {
      var cls = '';
      if (QZ.pick > -1) { if (idx === cur.a) cls = 'right'; else if (idx === QZ.pick) cls = 'wrong'; }
      return '<button class="opt ' + cls + '" data-act="qpick" data-i="' + idx + '" ' + (QZ.pick > -1 ? 'disabled' : '') + '><span class="k">' + 'أبجد'[idx] + '</span><span>' + esc(o) + '</span></button>';
    }).join('');
    var explain = QZ.pick > -1 ? '<div class="explain">' + (QZ.pick === cur.a ? '<b style="color:#2E9E5B">إجابة صحيحة. </b>' : '<b style="color:var(--danger)">الإجابة الصح: </b>') + esc(cur.w) + '</div>' +
      '<button class="btn btn-primary btn-block" data-act="qnext">' + (QZ.i + 1 === q.qs.length ? 'شوف النتيجة' : 'السؤال التالي') + '</button>' : '';
    return {
      bar: { title: q.t, sub: 'سؤال ' + num(QZ.i + 1) + ' من ' + num(q.qs.length), back: true, noSearch: true },
      html: '<div class="qbar"><i style="width:' + Math.round((QZ.i / q.qs.length) * 100) + '%"></i></div>' +
        '<h2 style="font-size:19px;margin-bottom:16px;line-height:1.5">' + esc(cur.q) + '</h2>' + opts + explain
    };
  };

  VIEWS.about = function () {
    return {
      bar: { title: 'عن التطبيق', back: true, noSearch: true },
      html: '<div class="card"><div class="brand-mark" style="width:52px;height:52px;border-radius:16px;margin-bottom:12px">' + ic('sprout') + '</div>' +
        '<b style="font-size:19px;display:block">' + esc(APP.name) + '</b><span class="tag" style="margin-top:6px">' + esc(APP.slogan) + '</span>' +
        '<p class="muted" style="margin-top:12px;font-size:14.5px;line-height:1.8">' + esc(APP.about) + '</p></div>' +
        '<div class="card"><b style="display:block;margin-bottom:8px">المصادر</b><p class="small muted" style="margin:0">المحتوى مبني على إرشادات زراعية عامة متعارف عليها في مصر (توصيات مديريات الزراعة ومراكز البحوث الزراعية) بصياغة مبسطة. المواعيد بتختلف حسب المنطقة والصنف، فاعتبرها دليل عام.</p></div>' +
        '<div class="card"><b style="display:block;margin-bottom:8px">حدود مهمة</b><p class="small muted" style="margin:0">التطبيق مش بديل عن المرشد الزراعي أو الطبيب البيطري. أي قرار في أرضك أو مواشيك يحتاج رأي متخصص، والمبيدات بتستخدم حسب الملصق وتوصية الوزارة.</p></div>' +
        '<div class="card"><div class="kv"><span>الإصدار</span><b>1.0.0</b></div><div class="kv"><span>حالة المزامنة</span><b>' + (ST.online ? 'متصل' : 'بدون إنترنت') + '</b></div><div class="kv"><span>عدد المواضيع</span><b>' + num(listOf().length) + '</b></div></div>'
    };
  };

  /* ---------- admin ---------- */
  /* لوحة الإدارة متوقفة مؤقتاً: التحقق من الصلاحيات كان بيحصل في المتصفح بس،
     وقاعدة البيانات بتقبل كتابة من أي حد. لازم تحقق على السيرفر الأول. */
  function isAdmin() { return !!(window.CLOUD && CLOUD.isAdmin && CLOUD.isAdmin()); }
  function restoreAdmin() {
    if (isAdmin()) { ST.user = { id: 'admin', name: 'أحمد', email: CLOUD.adminEmail, role: 'admin' }; }
    else if (ST.user) { ST.user = null; try { localStorage.removeItem(KEY.sess); } catch (e) { } }
  }
  function adminDenied() {
    return {
      bar: { title: 'لوحة المشرف', back: true, noSearch: true },
      html: emptyBox('shield', 'لوحة الإدارة متوقفة مؤقتاً',
        'إدارة المحتوى محتاجة تحقق آمن على السيرفر، وده لسه ما اتعملش. لحد ما يتظبط، التطبيق للقراءة بس.',
        '<a class="btn btn-primary" href="#/">الرئيسية</a>')
    };
  }
  function adminTabs(active) {
    var t = [['content', 'المحتوى'], ['users', 'المستخدمون'], ['notifs', 'الإشعارات'], ['stats', 'الإحصائيات']];
    return '<div class="admintabs">' + t.map(function (x) {
      return '<a class="chip ' + (active === x[0] ? 'on' : '') + '" href="#/admin' + (x[0] === 'content' ? '' : '/' + x[0]) + '">' + x[1] + '</a>';
    }).join('') + '</div>';
  }
  function statusLine() {
    var cls = ST.online ? 'ok' : 'bad';
    return '<div class="status ' + cls + '"><i></i>' + (ST.online ? 'متصل بالسيرفر' : 'غير متصل، التعديلات محفوظة على الجهاز') +
      (ST.lastSync ? ' · آخر مزامنة ' + ago(new Date(ST.lastSync).toISOString()) : '') + '</div>';
  }
  VIEWS.admin = function () {
    if (!isAdmin()) return adminDenied();
    var sub = R.p[1] || 'content';
    if (sub === 'edit') return adminEditor(R.p[2]);
    if (sub === 'users') return adminUsers();
    if (sub === 'notifs') return adminNotifs();
    if (sub === 'stats') return adminStats();
    return adminContent();
  };
  function adminContent() {
    var q = (R.p[2] || '').trim();
    var arr = listOf();
    if (q) { var nq = norm(q); arr = arr.filter(function (a) { return norm(a.t + ' ' + (a.g || []).join(' ') + ' ' + a.w).indexOf(nq) > -1; }); }
    var stats = '<div class="stats">' +
      '<div class="stat"><b>' + num(listOf().length) + '</b><span>موضوع</span></div>' +
      '<div class="stat"><b>' + num(SEED.sections.length) + '</b><span>قسم</span></div>' +
      '<div class="stat"><b>' + num(((ST.meta && ST.meta.users) || []).length) + '</b><span>مستخدم</span></div>' +
      '<div class="stat"><b>' + num(((ST.meta && ST.meta.notifs) || []).length) + '</b><span>إشعار</span></div></div>';
    var rows = arr.map(function (a) {
      var s = secOf(a.s);
      return '<div class="lrow"><div class="g"><b>' + esc(a.t) + '</b><small>' + esc(s ? s.t : '') + ' · ' + (a.at ? arDate(a.at) : '') + (a.vip ? ' · VIP' : '') + '</small></div>' +
        '<a class="iconbtn" href="#/admin/edit/' + esc(a.id) + '" aria-label="تعديل">' + ic('edit') + '</a>' +
        '<button class="iconbtn" data-act="del" data-id="' + esc(a.id) + '" aria-label="حذف">' + ic('trash') + '</button></div>';
    }).join('');
    return {
      bar: { title: 'لوحة المشرف', sub: 'إدارة التطبيق', back: true, noSearch: true },
      html: stats + statusLine() + '<div style="height:12px"></div>' + adminTabs('content') +
        '<div style="display:flex;gap:8px;margin-bottom:12px"><a class="btn btn-primary" href="#/admin/edit" style="flex:1">' + ic('plus') + 'موضوع جديد</a>' +
        '<button class="btn btn-outline" data-act="republish">' + ic('refresh') + 'نشر</button></div>' +
        '<div class="searchbox" style="margin-bottom:12px">' + ic('search') + '<input id="aq" type="search" placeholder="ابحث في المحتوى…" value="' + esc(q) + '"></div>' +
        '<div class="card" style="padding:4px 14px">' + (rows || '<div class="lrow"><div class="g"><small>مفيش نتائج</small></div></div>') + '</div>',
      after: function () {
        var i = $('#aq'); if (!i) return;
        var t; i.addEventListener('input', function () {
          clearTimeout(t); var v = i.value.trim();
          t = setTimeout(function () { location.replace('#/admin' + (v ? '/' + encodeURIComponent(v) : '')); }, 300);
        });
      }
    };
  }
  function adminEditor(id) {
    var a = id ? art(id) : null;
    var isNew = !a;
    a = a || { id: '', s: 'veg', t: '', w: '', g: [], b: '', img: '', vid: '', vip: false };
    var opts = SEED.sections.filter(function (s) { return s.id !== 'quiz'; }).map(function (s) {
      return '<option value="' + s.id + '"' + (a.s === s.id ? ' selected' : '') + '>' + esc(s.t) + '</option>';
    }).join('');
    return {
      bar: { title: isNew ? 'موضوع جديد' : 'تعديل موضوع', back: true, noSearch: true },
      html: '<form id="ef" novalidate>' +
        '<div class="field"><label for="t">العنوان</label><input class="input" id="t" value="' + esc(a.t) + '" required></div>' +
        '<div class="field"><label for="s">القسم</label><select class="input" id="s">' + opts + '</select></div>' +
        '<div class="field"><label for="w">الوصف المختصر</label><input class="input" id="w" value="' + esc(a.w) + '" placeholder="سطر واحد يوضح الموضوع"></div>' +
        '<div class="field"><label for="g">كلمات مفتاحية</label><input class="input" id="g" value="' + esc((a.g || []).join(', ')) + '" placeholder="طماطم, ري, شتل"><div class="hint">بينهم فاصلة، وبتساعد في البحث.</div></div>' +
        '<div class="field"><label for="b">نص الموضوع</label><textarea class="input" id="b" rows="14" style="min-height:260px;font-size:15px;line-height:1.8">' + esc(a.b) + '</textarea>' +
        '<div class="hint">## عنوان فرعي · - نقطة · 1. قائمة مرقمة · &gt; ملاحظة · ! تنبيه · | جدول |</div></div>' +
        '<div class="field"><label for="img">رابط صورة (اختياري)</label><input class="input" id="img" value="' + esc(a.img || '') + '" inputmode="url" placeholder="https://..."></div>' +
        '<div class="field"><label for="vid">رابط فيديو (اختياري)</label><input class="input" id="vid" value="' + esc(a.vid || '') + '" inputmode="url" placeholder="يوتيوب أو رابط mp4"></div>' +
        '<label class="lrow" style="border:0;padding:6px 2px"><input type="checkbox" id="vip" ' + (a.vip ? 'checked' : '') + ' style="width:20px;height:20px;accent-color:var(--g600)"><div class="g"><b>محتوى VIP</b><small>بيتعلم كـ VIP، والاشتراكات هتتفعل بعد كده.</small></div></label>' +
        '<div class="err" id="err" hidden></div>' +
        '<button class="btn btn-primary btn-block" type="submit" id="sub" style="margin-top:12px">' + (isNew ? 'نشر الموضوع' : 'حفظ التعديلات') + '</button>' +
        (isNew ? '' : '<div style="height:8px"></div><button type="button" class="btn btn-danger btn-block" data-act="del" data-id="' + esc(a.id) + '">حذف الموضوع</button>') +
        '</form>',
      after: function () {
        var f = $('#ef'); if (!f) return;
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var t = $('#t').value.trim(), b = $('#b').value.trim();
          var err = $('#err'), sub = $('#sub');
          if (t.length < 4) return showErr(err, 'العنوان قصير.');
          if (b.length < 40) return showErr(err, 'النص قصير، اكتب محتوى مفيد.');
          var obj = {
            id: a.id || (($('#s').value) + '-' + Date.now().toString(36)),
            s: $('#s').value, t: t, w: $('#w').value.trim(), b: b,
            g: $('#g').value.split(',').map(function (x) { return x.trim(); }).filter(Boolean),
            img: $('#img').value.trim(), vid: $('#vid').value.trim(), vip: $('#vip').checked,
            at: a.at || new Date().toISOString().slice(0, 10), up: new Date().toISOString()
          };
          err.hidden = true; sub.disabled = true; sub.innerHTML = '<span class="spin"></span>';
          ST.articles[obj.id] = obj;
          if (isNew) {
            if (!ST.meta) ST.meta = { v: ST.v, users: [], notifs: [] };
            ST.meta.notifs = [{ id: uid('nt'), t: 'موضوع جديد: ' + obj.t, b: obj.w || '', at: new Date().toISOString() }].concat(ST.meta.notifs || []).slice(0, 60);
          }
          pushContent().then(function (r) {
            sub.disabled = false; sub.textContent = 'حفظ';
            toast(r.ok ? 'تم النشر' : 'اتحفظ على جهازك، هيتزامن لما النت يرجع');
            go('#/admin');
          });
        });
      }
    };
  }

  /* ---------- إحصائيات الاستخدام ---------- */
  var APPS = [
    { id: 'agri', t: 'عالم الزراعة المصرية', u: 'agrimasr.netlify.app' },
    { id: 'mashhad', t: 'مشهد', u: 'mashhad-app.netlify.app' },
    { id: 'microbus', t: 'ميكروباص المنوفية', u: 'menoufia-microbus.netlify.app' },
    { id: 'arsad', t: 'الأرصاد الجوية المصرية', u: 'arsad-masr.netlify.app' }
  ];
  function dayKey(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function fetchStats(force) {
    if (ST.statsLoading) return;
    if (ST.stats && !force) return;
    ST.statsLoading = true;
    Promise.all(APPS.map(function (a) {
      return CLOUD.get('stats:' + a.id).then(function (r) {
        return (r.ok && r.data) ? r.data : { v: 0, i: 0, days: {} };
      }).catch(function () { return { v: 0, i: 0, days: {} }; });
    })).then(function (list) {
      ST.stats = {};
      APPS.forEach(function (a, i) { ST.stats[a.id] = list[i]; });
      ST.statsLoading = false;
      if (R.name === 'admin' && R.p[1] === 'stats') render();
    });
  }
  function adminStats() {
    if (!ST.stats) { fetchStats(); }
    var head = '<div class="card" style="display:flex;gap:10px;align-items:center;background:var(--surface2)">' +
      '<div class="ico" style="width:36px;height:36px;border-radius:11px;background:var(--ok-bg);color:var(--g600);display:grid;place-items:center">' + ic('eye') + '</div>' +
      '<div style="flex:1"><b style="display:block;font-size:15px">حركة التطبيقات</b>' +
      '<span class="small muted">زيارة واحدة لكل جلسة، والتثبيت بيتسجل لما المتصفح يقولنا</span></div>' +
      '<button class="iconbtn" data-act="statsrefresh" aria-label="تحديث">' + ic('refresh') + '</button></div>';
    if (!ST.stats) {
      return { bar: { title: 'الإحصائيات', back: true, noSearch: true }, html: adminTabs('stats') + head +
        '<div class="card"><div class="skel" style="height:16px;width:40%;margin-bottom:12px"></div><div class="skel" style="height:52px;margin-bottom:8px"></div><div class="skel" style="height:52px"></div></div>' };
    }
    var today = dayKey(new Date());
    var body = APPS.map(function (a) {
      var s = ST.stats[a.id] || { v: 0, i: 0, days: {} };
      var days = s.days || {};
      var todayV = (days[today] && days[today].v) || 0;
      var todayI = (days[today] && days[today].i) || 0;
      var dev = s.dev || {}, devIds = Object.keys(dev), now = Date.now();
      var active = devIds.filter(function (k) { return now - (dev[k].s || 0) < 14 * 864e5; }).length;
      var removed = devIds.filter(function (k) { return now - (dev[k].s || 0) > 30 * 864e5; }).length;
      var rows = [];
      for (var k = 6; k >= 0; k--) {
        var d = new Date(); d.setDate(d.getDate() - k);
        var kk = dayKey(d), e = days[kk] || { v: 0, i: 0 };
        var max = 1;
        for (var j = 0; j < 7; j++) { var dd = new Date(); dd.setDate(dd.getDate() - j); var ee = days[dayKey(dd)] || {}; if ((ee.v || 0) > max) max = ee.v; }
        rows.push({ k: kk, label: d.toLocaleDateString('ar-EG-u-nu-latn', { weekday: 'short', day: 'numeric' }), v: e.v || 0, i: e.i || 0, pct: Math.round(((e.v || 0) / max) * 100) });
      }
      var bars = rows.map(function (r) {
        return '<div style="display:flex;align-items:center;gap:8px;padding:5px 0">' +
          '<span class="small muted" style="width:74px;flex:none">' + esc(r.label) + '</span>' +
          '<span style="flex:1;height:8px;border-radius:5px;background:var(--surface3);overflow:hidden;display:block">' + (r.v ? '<i style="display:block;height:100%;width:' + Math.max(6, r.pct) + '%;background:linear-gradient(90deg,var(--g500),var(--lime));border-radius:5px"></i>' : '') + '</span>' +
          '<span class="small" style="width:30px;text-align:left;font-weight:700">' + num(r.v) + '</span>' +
          (r.i ? '<span class="tag" style="font-size:10.5px">+' + num(r.i) + ' تثبيت</span>' : '') + '</div>';
      }).join('');
      return '<div class="card"><div style="display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin-bottom:10px">' +
        '<b style="font-size:15.5px">' + esc(a.t) + '</b><span class="small muted" dir="ltr">' + esc(a.u) + '</span></div>' +
        '<div class="stats" style="grid-template-columns:repeat(2,1fr);margin-bottom:12px">' +
        '<div class="stat"><b>' + num(todayV) + '</b><span>زيارات اليوم</span></div>' +
        '<div class="stat"><b>' + num(s.v || 0) + '</b><span>إجمالي الزيارات</span></div>' +
        '<div class="stat"><b>' + num(s.i || 0) + '</b><span>تثبيتات</span></div>' +
        '<div class="stat"><b style="color:var(--warn)">' + num(removed) + '</b><span>شالوه (تقديري)</span></div></div>' +
        '<div class="small muted" style="margin:-4px 0 10px">منهم ' + num(active) + ' جهاز مثبت فتح التطبيق في آخر ١٤ يوم.</div>' +
        '<div style="border-top:1px solid var(--line2);padding-top:8px">' + bars + '</div>' +
        (todayI ? '<p class="small muted" style="margin:8px 0 0">' + num(todayI) + ' تثبيت جديد النهاردة</p>' : '') + '</div>';
    }).join('');
    return {
      bar: { title: 'الإحصائيات', sub: 'آخر 7 أيام', back: true, noSearch: true },
      html: adminTabs('stats') + head + body +
        '<p class="small muted" style="margin-top:12px">الأرقام دي من عدّاد بسيط جوه التطبيقات نفسها، مش من خدمة تحليلات خارجية. الزيارة بتتسجل مرة واحدة في الجلسة، والتثبيت بيتسجل لما المتصفح يعلن التثبيت أو لما التطبيق يفتح مثبت على الشاشة.</p>' +
        '<p class="small muted">«شالوه» تقدير مش رقم مؤكد: مفيش تطبيق ويب بيقدر يعرف إن حد شال التطبيق. بنحسبه من الأجهزة المثبتة اللي بقالها أكتر من ٣٠ يوم مش بتفتح التطبيق. يعني ممكن يكون جهاز مسافر أو ناسي التطبيق، مش بالضرورة اتشال.</p>' +
        '<p class="small muted" dir="ltr" style="text-align:left">ahmedgooma696@gmail.com</p>'
    };
  }

  function adminUsers() {
    var users = ((ST.meta && ST.meta.users) || []).slice().sort(function (a, b) { return String(a.at || '').localeCompare(String(b.at || '')); });
    var rows = users.map(function (u) {
      return '<div class="lrow"><div class="g"><b>' + esc(u.name) + (u.id === ST.user.id ? ' (أنت)' : '') + '</b><small>' + esc(u.email) + ' · ' + (u.role === 'admin' ? 'مشرف' : 'عضو') + '</small></div>' +
        '<button class="btn btn-sm btn-outline" data-act="role" data-id="' + esc(u.id) + '">' + (u.role === 'admin' ? 'إلغاء الإشراف' : 'ترقية') + '</button>' +
        (u.id === ST.user.id ? '' : '<button class="iconbtn" data-act="deluser" data-id="' + esc(u.id) + '" aria-label="حذف">' + ic('trash') + '</button>') + '</div>';
    }).join('');
    return {
      bar: { title: 'المستخدمون', sub: num(users.length) + ' حساب', back: true, noSearch: true },
      html: statusLine() + '<div style="height:12px"></div>' + adminTabs('users') +
        '<div class="card" style="padding:4px 14px">' + (rows || '<div class="lrow"><div class="g"><small>مفيش مستخدمين غيرك.</small></div></div>') + '</div>' +
        '<p class="small muted" style="margin-top:12px">أول حساب اتعمل في التطبيق بيبقى مشرف تلقائياً. حذف مستخدم بيشيل حسابه من القائمة، لكن جلسته على جهازه بتفضل لحد ما يسجّل خروج.</p>'
    };
  }
  function adminNotifs() {
    var n = ((ST.meta && ST.meta.notifs) || []).slice().sort(function (a, b) { return new Date(b.at) - new Date(a.at); });
    var rows = n.map(function (x) {
      return '<div class="lrow"><div class="g"><b>' + esc(x.t) + '</b><small>' + esc(x.b || '') + ' · ' + ago(x.at) + '</small></div>' +
        '<button class="iconbtn" data-act="delnotif" data-id="' + esc(x.id) + '" aria-label="حذف">' + ic('trash') + '</button></div>';
    }).join('');
    return {
      bar: { title: 'الإشعارات', sub: 'إرسال لكل المستخدمين', back: true, noSearch: true },
      html: adminTabs('notifs') +
        '<form id="nf" class="card"><b style="display:block;margin-bottom:10px">إشعار جديد</b>' +
        '<div class="field"><label for="nt">العنوان</label><input class="input" id="nt" placeholder="مثال: مواعيد زراعة البصل الشتوي" required></div>' +
        '<div class="field"><label for="nb">النص</label><textarea class="input" id="nb" rows="3" placeholder="سطر أو سطرين…"></textarea></div>' +
        '<button class="btn btn-primary btn-block" type="submit" id="nsub">إرسال الإشعار</button></form>' +
        '<div class="sechead"><h3>الإشعارات المرسلة</h3><span class="count">' + num(n.length) + '</span></div>' +
        '<div class="card" style="padding:4px 14px">' + (rows || '<div class="lrow"><div class="g"><small>مفيش إشعارات لسه.</small></div></div>') + '</div>',
      after: function () {
        var f = $('#nf'); if (!f) return;
        f.addEventListener('submit', function (e) {
          e.preventDefault();
          var t = $('#nt').value.trim(), b = $('#nb').value.trim();
          if (t.length < 3) return toast('اكتب عنوان للإشعار', true);
          if (!ST.meta) ST.meta = { v: ST.v, users: [], notifs: [] };
          ST.meta.notifs = [{ id: uid('nt'), t: t, b: b, at: new Date().toISOString() }].concat(ST.meta.notifs || []);
          if (ST.meta.notifs.length > 60) ST.meta.notifs = ST.meta.notifs.slice(0, 60);
          $('#nsub').disabled = true;
          pushMeta().then(function (r) {
            toast(r.ok ? 'الإشعار اتبعت لكل المستخدمين' : 'مش قادر يبعت، جرّب لما النت يرجع', !r.ok);
            render();
          });
        });
      }
    };
  }

  /* ---------- actions ---------- */
  var ACT = {
    back: function () { if (history.length > 1) history.back(); else go('#/'); },
    install: function () {
      if (!ST.installPrompt) return toast('من قائمة المتصفح اختار «إضافة إلى الشاشة الرئيسية»');
      ST.installPrompt.prompt();
      ST.installPrompt.userChoice.then(function () { ST.installPrompt = null; lsSet(KEY.inst, true); render(); });
    },
    fav: function (el) { toggleFav(el.getAttribute('data-id')); },
    share: function (el) {
      var a = art(el.getAttribute('data-id')); if (!a) return;
      var url = location.origin + location.pathname + '#/a/' + a.id;
      if (navigator.share) navigator.share({ title: a.t, text: a.w, url: url }).catch(function () { });
      else if (navigator.clipboard) navigator.clipboard.writeText(url).then(function () { toast('الرابط اتنسخ'); }).catch(function () { toast(url); });
      else toast(url);
    },
    q: function (el) { location.replace('#/search/' + encodeURIComponent(el.getAttribute('data-q'))); },
    qclear: function () { SQ = ''; location.replace('#/search'); },
    qpick: function (el) {
      if (!QZ) return;
      var q = SEED.quizzes.filter(function (x) { return x.id === QZ.id; })[0];
      if (QZ.pick > -1) return;
      QZ.pick = parseInt(el.getAttribute('data-i'), 10);
      if (QZ.pick === q.qs[QZ.i].a) QZ.score++;
      render();
    },
    qnext: function () {
      var q = SEED.quizzes.filter(function (x) { return x.id === QZ.id; })[0];
      if (QZ.i + 1 >= q.qs.length) { QZ.done = true; }
      else { QZ.i++; QZ.pick = -1; }
      render();
    },
    qretry: function () { QZ = { id: QZ.id, i: 0, score: 0, pick: -1, done: false }; render(); },
    logout: function () {
      ST.user = null; try { localStorage.removeItem(KEY.sess); } catch (e) { }
      toast('تم تسجيل الخروج'); go('#/');
    },
    del: function (el) {
      var id = el.getAttribute('data-id'), a = art(id);
      sheet('<b style="font-size:17px;display:block;margin-bottom:6px">حذف الموضوع</b><p class="muted small">هيتشال من التطبيق لكل المستخدمين. مش ممكن نرجّعه بعد كده.</p>' +
        '<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-outline" style="flex:1" data-act="closesheet">إلغاء</button>' +
        '<button class="btn btn-danger" style="flex:1" data-act="delok" data-id="' + esc(id) + '">حذف نهائي</button></div>');
    },
    delok: function (el) {
      var id = el.getAttribute('data-id');
      delete ST.articles[id];
      pushContent().then(function (r) { closeSheet(); toast(r.ok ? 'اتحذف' : 'اتحذف من جهازك، والمزامنة لما النت يرجع', !r.ok); go('#/admin'); });
    },
    closesheet: function () { closeSheet(); },
    statsrefresh: function () { ST.stats = null; fetchStats(true); render(); },
    republish: function () { pushContent().then(function (r) { toast(r.ok ? 'تم النشر لكل المستخدمين' : 'مش قادر ينشر، جرّب تاني', !r.ok); render(); }); },
    role: function (el) {
      var id = el.getAttribute('data-id');
      ST.meta.users = (ST.meta.users || []).map(function (u) { return u.id === id ? { id: u.id, name: u.name, email: u.email, role: u.role === 'admin' ? 'user' : 'admin', at: u.at } : u; });
      pushMeta().then(function () { toast('تم التحديث'); render(); });
    },
    deluser: function (el) {
      var id = el.getAttribute('data-id');
      var u = (ST.meta.users || []).filter(function (x) { return x.id === id; })[0];
      sheet('<b style="font-size:17px;display:block;margin-bottom:6px">حذف الحساب</b><p class="muted small">هيتشال حساب ' + esc(u ? u.name : '') + ' من القائمة.</p>' +
        '<div style="display:flex;gap:8px;margin-top:16px"><button class="btn btn-outline" style="flex:1" data-act="closesheet">إلغاء</button>' +
        '<button class="btn btn-danger" style="flex:1" data-act="deluserok" data-id="' + esc(id) + '">حذف</button></div>');
    },
    deluserok: function (el) {
      var id = el.getAttribute('data-id');
      var u = (ST.meta.users || []).filter(function (x) { return x.id === id; })[0];
      ST.meta.users = (ST.meta.users || []).filter(function (x) { return x.id !== id; });
      var jobs = [pushMeta()];
      if (u && u.email) jobs.push(CLOUD.del(emailKey(u.email)));
      Promise.all(jobs).then(function () { closeSheet(); toast('اتحذف'); render(); });
    },
    delnotif: function (el) {
      var id = el.getAttribute('data-id');
      ST.meta.notifs = (ST.meta.notifs || []).filter(function (x) { return x.id !== id; });
      pushMeta().then(function () { toast('اتحذف'); render(); });
    }
  };

  /* ---------- events ---------- */
  document.addEventListener('click', function (e) {
    var act = e.target.closest ? e.target.closest('[data-act]') : null;
    if (act) {
      var name = act.getAttribute('data-act');
      if (ACT[name]) { e.preventDefault(); ACT[name](act, e); return; }
    }
    if (e.target.closest && e.target.closest('[data-close]')) closeSheet();
  });
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') closeSheet(); });
  window.addEventListener('hashchange', function () { closeSheet(); render(); });
  window.addEventListener('online', function () { ST.online = true; syncMeta(function () { render(); }); });
  window.addEventListener('offline', function () { ST.online = false; ST.sync = 'off'; render(); });
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault(); ST.installPrompt = e;
    if (R.name === 'home') render();
  });

  /* ---------- boot ---------- */
  function boot() {
    loadCache();
    render();
    syncMeta(function () {
      render();
      notifyNew();
    });
    if ('serviceWorker' in navigator && location.protocol !== 'file:') {
      navigator.serviceWorker.register('sw.js').catch(function () { });
    }
    // إبقاء النسخة السحابية حيّة: تحديث كل 10 أيام لو المستخدم مشرف
    var c = ls(KEY.cache, {});
    if (isAdmin() && (!c.at || Date.now() - c.at > 10 * 864e5)) pushContent();
  }
  function notifyNew() {
    var n = ((ST.meta && ST.meta.notifs) || []);
    if (!n.length) return;
    var last = n[0];
    if (new Date(last.at).getTime() <= ST.seen) return;
    if (window.Notification && Notification.permission === 'granted') {
      try { new Notification(last.t, { body: last.b || '', icon: 'icons/icon-192.png', lang: 'ar', dir: 'rtl' }); } catch (e) { }
    }
  }
  function hideSplash() {
    var s = document.getElementById('splash');
    if (!s) return;
    s.classList.add('hide');
    setTimeout(function () { if (s.parentNode) s.parentNode.removeChild(s); }, 500);
  }
  boot();
  setTimeout(hideSplash, 700);
})();
