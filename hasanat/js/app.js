/* حسناتي – رفيق المسلم | النواة: الحالة، الإعدادات، المواقيت، الإشعارات */
(function () {
  'use strict';
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var D = window.DATA, H = window.Hijri, PT = window.PT;
  var Cap = window.Capacitor || null;
  var isNative = !!(Cap && Cap.isNativePlatform && Cap.isNativePlatform());

  var PRAYERS = [
    { k: 'fajr', n: 'الفجر', e: 'dawn' }, { k: 'sunrise', n: 'الشروق', e: 'sunrise' },
    { k: 'dhuhr', n: 'الظهر', e: 'sun' }, { k: 'asr', n: 'العصر', e: 'sunlow' },
    { k: 'maghrib', n: 'المغرب', e: 'sunset' }, { k: 'isha', n: 'العشاء', e: 'moon' }
  ];
  var MAIN5 = ['fajr', 'dhuhr', 'asr', 'maghrib', 'isha'];
  var ADHAN_SOUNDS = [
    { k: 'fakhry', n: 'أذان حلب — صباح فخري', ch: 'adhan_1', file: 'audio/adhan-fakhry.mp3', src: 'ملك عام (Public Domain) — ويكيميديا كومنز' },
    { k: 'aaqib', n: 'أذان مرتّل — عاقب عزيز', ch: 'adhan_2', file: 'audio/adhan-aaqib.mp3', src: 'CC0 — ويكيميديا كومنز' },
    { k: 'hassan', n: 'أذان مسجد الحسن الثاني — الدار البيضاء', ch: 'adhan_3', file: 'audio/adhan-hassan.mp3', src: 'CC BY-SA 4.0 — ويكيميديا كومنز' },
    { k: 'doha', n: 'أذان من الدوحة — قطر', ch: 'adhan_4', file: 'audio/adhan-doha.mp3', src: 'ملك عام (Public Domain Mark) — أرشيف الإنترنت' },
    { k: 'suraihi', n: 'أذان — الشيخ عبدالمجيد السريحي', ch: 'adhan_5', file: 'audio/adhan-suraihi.mp3', src: 'ملك عام (Public Domain Mark) — أرشيف الإنترنت' },
    { k: 'fouad', n: 'أذان الفجر — فؤاد', ch: 'adhan_6', file: 'audio/adhan-fouad.mp3', src: 'ملك عام (Public Domain Mark) — أرشيف الإنترنت' },
    { k: 'jumuah', n: 'أذان الجمعة — عاصم جاويد', ch: 'adhan_7', file: 'audio/adhan-jumuah.mp3', src: 'CC0 (ملكية عامة) — أرشيف الإنترنت' }
  ];
  function soundByKey(k) {
    for (var i = 0; i < ADHAN_SOUNDS.length; i++) {
      if (ADHAN_SOUNDS[i].k === k && !ADHAN_SOUNDS[i].pending) return ADHAN_SOUNDS[i];
    }
    return ADHAN_SOUNDS[0];
  }
  function availableSounds() {
    return ADHAN_SOUNDS.filter(function (s) { return !s.pending; });
  }

  var DEFAULTS = {
    method: 'egypt', asr: 'shafi',
    adjust: { fajr: 0, sunrise: 0, dhuhr: 0, asr: 0, maghrib: 0, isha: 0 },
    use24: false, theme: 'auto', fontScale: 1, hijriCal: 'egypt',
    location: { mode: 'manual', name: 'شبين الكوم — المنوفية', lat: 30.5556, lng: 31.009 },
    notify: { prayer: true, preMinutes: 10, adhkar: true, kahf: true, istighfar: false, adhanSound: true, volume: 80 },
    adhan: { fajr: 'fakhry', dhuhr: 'fakhry', asr: 'fakhry', maghrib: 'fakhry', isha: 'fakhry' },
    ads: { enabled: false, bannerId: '' }
  };


  /* ---------- أيقونات SVG مدمجة (بدون أي اعتماد على خط إيموجي) ---------- */
  var ICON_PATHS = {
    home: '<path d="M4 11.5 12 4l8 7.5"/><path d="M6 10.5V20h12v-9.5"/>',
    mosque: '<path d="M12 3.5c1.8 1.6 3.2 3 3.2 5.2H8.8c0-2.2 1.4-3.6 3.2-5.2Z"/><path d="M5 20.5v-7.5a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v7.5"/><path d="M3.5 20.5h17"/><path d="M12 12.5v8"/>',
    beads: '<circle cx="12" cy="4.6" r="1.7"/><circle cx="18.4" cy="9.2" r="1.7"/><circle cx="18.4" cy="16" r="1.7"/><circle cx="12" cy="19.4" r="1.7"/><circle cx="5.6" cy="16" r="1.7"/><circle cx="5.6" cy="9.2" r="1.7"/>',
    hands: '<path d="M8 13V7.2a1.6 1.6 0 0 1 3.2 0V12"/><path d="M11.2 12V6.4a1.6 1.6 0 0 1 3.2 0V12"/><path d="M14.4 12V8.4a1.6 1.6 0 0 1 3.2 0V14a6 6 0 0 1-6 6h-1a5 5 0 0 1-5-5v-1.6a1.6 1.6 0 0 1 3.2 0"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    compass: '<circle cx="12" cy="12" r="8.5"/><path d="M15.5 8.5 13.6 13.6 8.5 15.5 10.4 10.4Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2.6M12 18.9v2.6M2.5 12h2.6M18.9 12h2.6M5.2 5.2l1.9 1.9M16.9 16.9l1.9 1.9M18.8 5.2l-1.9 1.9M7.1 16.9l-1.9 1.9"/>',
    sunlow: '<circle cx="12" cy="14" r="3.6"/><path d="M12 5.5v2.4M4.6 14H2.2M21.8 14h-2.4M6.4 8.4 4.7 6.7M17.6 8.4l1.7-1.7"/><path d="M3 20h18"/>',
    sunrise: '<path d="M3 19.5h18"/><circle cx="12" cy="14.5" r="3.4"/><path d="M12 3.5v4M5.6 8.6 3.9 6.9M18.4 8.6l1.7-1.7"/>',
    sunset: '<path d="M12 3.5v5.2M9.6 6.4 12 8.8l2.4-2.4"/><path d="M3 19.5h18"/><circle cx="12" cy="14.5" r="3.4"/>',
    dawn: '<path d="M15.5 4.2a6.2 6.2 0 1 0 4.3 10.6 7 7 0 0 1-4.3-10.6Z"/><path d="M3 20h18"/>',
    moon: '<path d="M16.2 3.6A7.4 7.4 0 1 0 20.4 16 8.6 8.6 0 0 1 16.2 3.6Z"/>',
    calendar: '<rect x="3.5" y="5.5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3.5v4M16 3.5v4"/>',
    star: '<path d="M12 3.2 13.7 9 19.5 10.7 13.7 12.4 12 18.2 10.3 12.4 4.5 10.7 10.3 9Z"/>',
    kaaba: '<path d="M12 3.6 20 8v8l-8 4.4L4 16V8Z"/><path d="M4 8l8 4.4L20 8M12 12.4V20.4"/>',
    book: '<path d="M4 5.5h6a3 3 0 0 1 2 .8 3 3 0 0 1 2-.8h6v13h-6a3 3 0 0 0-2 .9 3 3 0 0 0-2-.9H4Z"/><path d="M12 6.3v13"/>',
    coin: '<circle cx="12" cy="12" r="8"/><path d="M12 7.5v9"/>',
    heart: '<path d="M12 20s-7-4.3-7-9a3.8 3.8 0 0 1 7-2 3.8 3.8 0 0 1 7 2c0 4.7-7 9-7 9Z"/>',
    plane: '<path d="M10 20l1.8-5.2L5 11l1.5-1.5 6 1.8L16.5 6l1.8 1.8-2.6 4.6 1.8 6-1.5 1.5-3.4-5.2L10 20Z"/>',
    play: '<path d="M8 5.5 18 12 8 18.5Z"/>',
    pause: '<path d="M9 5.5v13M15 5.5v13"/>',
    download: '<path d="M12 4v10.5"/><path d="M8 11l4 4 4-4"/><path d="M5 19.5h14"/>',
    check: '<path d="M5 12.5 10 17.5 19 6.5"/>',
    mic: '<rect x="9" y="3.5" width="6" height="10" rx="3"/><path d="M6 11.5a6 6 0 0 0 12 0"/><path d="M12 17.5v3"/>',
    type: '<path d="M4.5 6.5h15M12 6.5v13M8.5 19.5h7"/>',
    back: '<path d="M15 5 8 12l7 7"/>'
  };
  function icon(name, size) {
    var p = ICON_PATHS[name] || ICON_PATHS.star;
    var s = size || 22;
    return '<svg class="svg-ico" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" ' +
      'stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  }

  var CONTACT = { facebook: 'https://www.facebook.com/profile.php?id=61579108213672', facebookName: 'أحمد الشريف', whatsapp: '+201043533463' };
  var KEY = 'hasanat.v1';
  var S = load();

  function clone(o) { return JSON.parse(JSON.stringify(o)); }
  function merge(base, saved) {
    var out = clone(base);
    for (var k in saved || {}) {
      if (saved[k] && typeof saved[k] === 'object' && !Array.isArray(saved[k]) && out[k] && typeof out[k] === 'object') {
        out[k] = merge(out[k], saved[k]);
      } else if (saved[k] !== undefined) out[k] = saved[k];
    }
    return out;
  }
  function load() {
    var raw = null;
    try { raw = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { raw = null; }
    var st = merge(DEFAULTS, raw && raw.settings);
    return {
      settings: st,
      tasbih: (raw && raw.tasbih) || { count: 0, target: 33, dhikr: 'سبحان الله', total: 0 },
      adhkar: (raw && raw.adhkar) || { date: todayKey(), done: {} },
      favs: (raw && raw.favs) || [],
      lastScreen: (raw && raw.lastScreen) || 'home'
    };
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { } }

  function todayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
  }
  function fmtT(h) { return PT.fmt(h, S.settings.use24); }
  function ar(n) { return H.ar(n); }

  function toast(msg, ms) {
    var t = $('#toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { t.classList.remove('show'); }, ms || 2200);
  }

  function applyTheme() {
    var th = S.settings.theme;
    var dark = th === 'dark' || (th === 'auto' && window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-theme', dark ? 'dark' : 'light');
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', dark ? '#06231a' : '#0b3d2e');
    var btn = $('#btnTheme');
    if (btn) btn.innerHTML = icon(dark ? 'sun' : 'moon', 20);
    if (Cap && Cap.Plugins && Cap.Plugins.StatusBar) {
      try { Cap.Plugins.StatusBar.setBackgroundColor({ color: dark ? '#06231a' : '#0b3d2e' }); } catch (e) { }
    }
  }
  function applyFont() {
    document.documentElement.style.setProperty('--fs', String(S.settings.fontScale));
  }

  /* ---------- المواقيت ---------- */
  function loc() { return S.settings.location; }
  function timesFor(date) {
    var r = PT.compute(date, { lat: loc().lat, lng: loc().lng, method: S.settings.method, asr: S.settings.asr });
    var adj = S.settings.adjust || {};
    for (var k in adj) { if (r[k] !== null && r[k] !== undefined && adj[k]) r[k] = r[k] + adj[k] / 60; }
    return r;
  }
  function timeOf(date, key) {
    var t = timesFor(date)[key];
    return t === null || t === undefined ? null : PT.toDate(date, t);
  }
  function nextPrayer(from) {
    from = from || new Date();
    var today = new Date(from.getFullYear(), from.getMonth(), from.getDate());
    for (var i = 0; i < 8; i++) {
      var d = new Date(today.getTime() + i * 86400000);
      var t = timesFor(d);
      for (var j = 0; j < MAIN5.length; j++) {
        var k = MAIN5[j], at = PT.toDate(d, t[k]);
        if (at && at > from) return { key: k, at: at, name: nameOf(k), today: i === 0 };
      }
    }
    return null;
  }
  function nameOf(k) {
    for (var i = 0; i < PRAYERS.length; i++) if (PRAYERS[i].k === k) return PRAYERS[i].n;
    return k;
  }
  function emojiOf(k) {
    for (var i = 0; i < PRAYERS.length; i++) if (PRAYERS[i].k === k) return icon(PRAYERS[i].e, 20);
    return icon('mosque', 20);
  }
  /* تقويم أم القرى الحسابي = نفس تواريخ الإعلان المصري للسنوات ١٤٤٨–١٤٤٩ (اتأكدنا منها)، فمفيش إزاحة */
  function hijriOffset() { return 0; }
  function hijriOf(d) {
    var base = d ? new Date(d.getTime()) : new Date();
    if (hijriOffset()) base = new Date(base.getTime() - hijriOffset() * 86400000);
    return H.fromDate(base);
  }
  /* تاريخ ميلادي (بداية يوم) لمناسبة هجرية، بحسب التقويم المختار */
  function occDate(y, m, d) {
    var dt = H.toDate(y, m, d);
    if (!dt) return null;
    return hijriOffset() ? new Date(dt.getTime() + hijriOffset() * 86400000) : dt;
  }

  /* ---------- الإشعارات (أصلية) ---------- */
  var Notif = {
    plugin: function () {
      return isNative && Cap.Plugins && Cap.Plugins.LocalNotifications ? Cap.Plugins.LocalNotifications : null;
    },
    available: function () { return !!this.plugin(); },
    permission: async function (ask) {
      var p = this.plugin();
      if (!p) return 'web';
      var st = await p.checkPermissions();
      if (st.display !== 'granted' && ask) st = await p.requestPermissions();
      return st.display;
    },
    channelFor: function (key) {
      if (!S.settings.notify.adhanSound) return 'adhan_off';
      return soundByKey(S.settings.adhan[key]).ch;
    },
    ensureChannels: async function (p) {
      if (!p || !p.createChannel) return;
      var list = ADHAN_SOUNDS.map(function (s, i) {
        return { id: s.ch, name: s.n, description: 'صوت الأذان — ' + s.n,
                 importance: 4, visibility: 1, sound: 'adhan_' + (i + 1) + '.mp3', vibration: true, lights: true };
      });
      list.push({ id: 'adhkar', name: 'الأذكار والتنبيهات', description: 'تنبيهات الأذكار وسورة الكهف', importance: 3, visibility: 1, sound: 'short_alert.mp3', vibration: true });
      list.push({ id: 'pre_alert', name: 'تنبيه قبل الصلاة', description: 'تنبيه قبل الأذان بعشر دقايق', importance: 3, visibility: 1, sound: 'short_alert.mp3', vibration: true });
      list.push({ id: 'adhan_off', name: 'تنبيهات صامتة', description: 'تنبيه صامت بدون صوت أذان', importance: 3, visibility: 1, sound: null, vibration: true });
      for (var i = 0; i < list.length; i++) {
        try { await p.createChannel(list[i]); } catch (e) { }
      }
    },
    clearOurs: async function (p) {
      var pending = await p.getPending();
      var ids = (pending.notifications || []).filter(function (n) { return n.id >= 100000 && n.id < 400000; })
        .map(function (n) { return { id: n.id }; });
      if (ids.length) await p.cancel({ notifications: ids });
      return ids.length;
    },
    reschedule: async function () {
      var p = this.plugin();
      if (!p) return { ok: false, reason: 'web' };
      var perm = await this.permission(true);
      if (perm !== 'granted') return { ok: false, reason: 'perm', perm: perm };
      await this.ensureChannels(p);
      await this.clearOurs(p);
      var list = [];
      var now = Date.now();
      var base = new Date(); base.setHours(0, 0, 0, 0);
      for (var i = 0; i < 14; i++) {
        var d = new Date(base.getTime() + i * 86400000);
        var t = timesFor(d);
        for (var j = 0; j < MAIN5.length; j++) {
          var k = MAIN5[j], at = PT.toDate(d, t[k]);
          if (!at || at.getTime() <= now + 5000) continue;
          if (S.settings.notify.prayer) {
            list.push({
              id: 100000 + i * 10 + j, title: 'حان وقت صلاة ' + nameOf(k),
              body: fmtT(t[k]) + ' — ' + loc().name, schedule: { at: at, allowWhileIdle: true },
              channelId: this.channelFor(k), ongoing: false, autoCancel: true
            });
          }
          var pre = Number(S.settings.notify.preMinutes) || 0;
          if (S.settings.notify.prayer && pre > 0) {
            var preAt = new Date(at.getTime() - pre * 60000);
            if (preAt.getTime() > now + 5000) {
              list.push({
                id: 200000 + i * 10 + j, title: 'باقي ' + ar(pre) + ' دقائق على ' + nameOf(k),
                body: 'الموعد ' + fmtT(t[k]), schedule: { at: preAt, allowWhileIdle: true },
                sound: 'short_alert', channelId: 'pre_alert'
              });
            }
          }
        }
        if (S.settings.notify.adhkar) {
          var mk = new Date(d); mk.setHours(6, 30, 0, 0);
          if (mk.getTime() > now) list.push({ id: 300001 + i, title: 'أذكار الصباح', body: 'ابدأ يومك بذكر الله 🌅', schedule: { at: mk, allowWhileIdle: true }, sound: 'short_alert', channelId: 'adhkar' });
          var ev = new Date(d); ev.setHours(17, 30, 0, 0);
          if (ev.getTime() > now) list.push({ id: 300101 + i, title: 'أذكار المساء', body: 'لا تنس أذكار المساء 🌙', schedule: { at: ev, allowWhileIdle: true }, sound: 'short_alert', channelId: 'adhkar' });
        }
        if (S.settings.notify.kahf && d.getDay() === 5) {
          var kf = new Date(d); kf.setHours(10, 0, 0, 0);
          if (kf.getTime() > now) list.push({ id: 300201 + i, title: 'سورة الكهف', body: 'يوم الجمعة — لا تنس قراءة سورة الكهف 📖', schedule: { at: kf, allowWhileIdle: true }, sound: 'short_alert', channelId: 'adhkar' });
        }
        if (S.settings.notify.istighfar) {
          var ig = new Date(d); ig.setHours(13, 0, 0, 0);
          if (ig.getTime() > now) list.push({ id: 300301 + i, title: 'استغفر الله', body: 'دقيقة استغفار في وسط اليوم 🤍', schedule: { at: ig, allowWhileIdle: true }, sound: 'short_alert', channelId: 'adhkar' });
        }
      }
      if (!list.length) return { ok: true, count: 0 };
      await p.schedule({ notifications: list });
      return { ok: true, count: list.length };
    },
    test: async function () {
      var p = this.plugin();
      if (!p) { toast('الإشعارات الأصلية تشتغل داخل تطبيق أندرويد فقط'); return; }
      var perm = await this.permission(true);
      if (perm !== 'granted') { toast('لازم تسمح بالإشعارات من إعدادات التطبيق'); return; }
      await p.schedule({ notifications: [{
        id: 399999, title: 'حسناتي — تجربة', body: 'لو ظهرت الرسالة دي يبقى الإشعارات شغالة ✅',
        schedule: { at: new Date(Date.now() + 10000), allowWhileIdle: true }, sound: 'short_alert', channelId: 'adhkar'
      }] });
      toast('تمام — هيوصلك إشعار بعد ١٠ ثواني');
    }
  };

  /* ---------- الموقع ---------- */
  function currentLocation() {
    return new Promise(function (resolve) {
      var Geo = isNative && Cap.Plugins ? Cap.Plugins.Geolocation : null;
      var done = function (lat, lng) {
        S.settings.location.lat = Math.round(lat * 10000) / 10000;
        S.settings.location.lng = Math.round(lng * 10000) / 10000;
        S.settings.location.name = 'موقعي الحالي';
        S.settings.location.mode = 'gps';
        save();
        resolve(true);
      };
      if (Geo) {
        Geo.getCurrentPosition({ enableHighAccuracy: true, timeout: 15000 }).then(function (p) {
          done(p.coords.latitude, p.coords.longitude);
        }).catch(function () { resolve(false); });
      } else if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(function (p) { done(p.coords.latitude, p.coords.longitude); },
          function () { resolve(false); }, { enableHighAccuracy: true, timeout: 15000 });
      } else resolve(false);
    });
  }

  window.APP = {
    $: $, D: D, H: H, PT: PT, S: S, save: save, merge: merge, clone: clone,
    PRAYERS: PRAYERS, MAIN5: MAIN5, ADHAN_SOUNDS: ADHAN_SOUNDS, DEFAULTS: DEFAULTS, soundByKey: soundByKey, availableSounds: availableSounds,
    isNative: isNative, Cap: Cap, Notif: Notif, CONTACT: CONTACT, toast: toast, ar: ar, fmtT: fmtT,
    applyTheme: applyTheme, applyFont: applyFont, timesFor: timesFor, timeOf: timeOf,
    nextPrayer: nextPrayer, nameOf: nameOf, emojiOf: emojiOf, hijriOf: hijriOf, occDate: occDate, hijriOffset: hijriOffset, icon: icon,
    todayKey: todayKey, currentLocation: currentLocation, loc: loc
  };
})();

/* ================= الرئيسية ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H, PT = A.PT;

  function pad(n) { return n < 10 ? '0' + n : '' + n; }
  function cdText(ms) {
    if (ms < 0) ms = 0;
    var s = Math.floor(ms / 1000), hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
    return (hh > 0 ? hh + ':' + pad(mm) : mm + '') + ':' + pad(ss);
  }
  function heroHtml() {
    var now = new Date();
    var h = A.hijriOf(now);
    var np = A.nextPrayer(now);
    var when = np ? A.fmtT(A.timesFor(np.at)[np.key]) : '—';
    return '<div class="hero"><div class="row"><div>' +
      '<div class="hijri">' + (h ? H.format(h) : '') + '</div>' +
      '<div class="next-label">الصلاة القادمة</div>' +
      '<div class="next-name">' + (np ? np.name : '—') + '</div></div>' +
      '<div style="text-align:left"><div class="countdown" id="cd">' + (np ? cdText(np.at - now) : '') + '</div>' +
      '<div class="next-time">' + when + '</div></div></div></div>';
  }
  function prayerRowsHtml(date) {
    var t = A.timesFor(date);
    var np = A.nextPrayer(new Date());
    var out = '<div class="prayer-list">';
    A.PRAYERS.forEach(function (p) {
      var isNext = np && np.today && np.key === p.k;
      out += '<div class="prayer-row' + (isNext ? ' next' : '') + '">' +
        '<span class="ico">' + A.icon(p.e, 20) + '</span><span class="name">' + p.n + '</span>' +
        (isNext ? '<span class="badge">القادمة</span>' : '') +
        '<span class="time">' + A.fmtT(t[p.k]) + '</span></div>';
    });
    return out + '</div>';
  }
  function renderHome() {
    var el = $('#scr-home');
    var np = A.nextPrayer(new Date());
    var native = A.Notif.available();
    el.innerHTML = heroHtml() +
      (A.occasions ? A.occasions.homeCardHtml() : '') +
      '<div class="card"><h2>مواقيت اليوم</h2>' + prayerRowsHtml(new Date()) +
      '<div class="note" style="margin-top:10px">' + A.loc().name + ' — ' + (PT.METHODS[S.settings.method] || {}).name + '</div></div>' +
      (S.settings.ads && S.settings.ads.enabled ? '<div id="adBanner" class="card" style="text-align:center;font-size:.7rem;color:var(--text-dim)"></div>' : '') +
      '<div class="grid3">' +
      tile('quran', 'book', 'القرآن') + tile('qibla', 'compass', 'القبلة') + tile('adhkar:أذكار الصباح', 'sunrise', 'أذكار الصباح') +
      tile('adhkar:أذكار المساء', 'moon', 'أذكار المساء') +
      tile('tasbih', 'beads', 'السبحة') + tile('calendar', 'calendar', 'التقويم') + tile('names', 'star', 'أسماء الله') +
      tile('library', 'book', 'المكتبة') + tile('wird', 'heart', 'وردي') + tile('khatma', 'star', 'الختمة') +
      tile('kids', 'star', 'الأطفال') + tile('sadaqa', 'coin', 'الصدقة') +
      '</div>' +
      '<div class="card" style="margin-top:12px"><h2>التنبيهات</h2>' +
      '<div class="note">' + (native ? 'التنبيهات تعمل على أندرويد حتى لو التطبيق مقفول. فعّلها من الإعدادات واختبرها.' : 'التنبيهات الأصلية تعمل داخل نسخة الأندرويد المثبّتة.') + '</div>' +
      '<div class="spacer-b"></div>' +
      '<button class="btn block" id="btnGoNotif">' + (native ? 'ضبط التنبيهات واختبارها' : 'الإعدادات') + '</button></div>' +
      '<div class="note center" style="margin:14px 0">حسناتي.. ذكرٌ يطمئن قلبك، وقرآنٌ ينير دربك.</div>';
    $('#btnGoNotif').onclick = function () { go('more'); };
    wireTiles(el);
  }
  function tile(target, ic, lb) {
    return '<div class="tile" data-go="' + target + '"><span class="em">' + A.icon(ic, 26) + '</span><span class="lb">' + lb + '</span></div>';
  }
  function wireTiles(root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-go]'), function (n) {
      n.onclick = function () { var t = n.getAttribute('data-go'); routeTarget(t); };
    });
  }
  function routeTarget(t) {
    if (t.indexOf('adhkar:') === 0) { A.openAdhkarCat(t.slice(7)); return; }
    if (t === 'qibla') { go('prayer'); A.prayerTab('qibla'); return; }
    if (t === 'names') { A.openNames(); return; }
    go(t);
  }
  function go(screen) {
    Array.prototype.forEach.call(document.querySelectorAll('.screen'), function (s) { s.classList.remove('active'); });
    var el = $('#scr-' + screen);
    if (el) el.classList.add('active');
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.classList.toggle('on', b.getAttribute('data-screen') === screen);
    });
    S.lastScreen = screen; A.save();
    window.scrollTo(0, 0);
    if (A.render && A.render[screen]) A.render[screen]();
    A.setTitle(screen);
  }
  var TITLES = {
    home: ['حسناتي', 'رفيق المسلم'], prayer: ['الصلاة', 'مواقيت وقبلة'], adhkar: ['الأذكار', 'الصباح والمساء واليوم'],
    duas: ['الأدعية', 'من القرآن والسنة'], tasbih: ['السبحة', 'عدّ التسبيح'], calendar: ['التقويم', 'هجري وميلادي'],
    more: ['المزيد', 'إعدادات ومصادر'], muezzin: ['المؤذن', 'صوت الأذان'],
    quran: ['القرآن الكريم', 'مصحف وتلاوات وتفسير'], surah: ['القرآن الكريم', 'قراءة'],
    library: ['المكتبة الإسلامية', 'أحاديث وقصص وسيرة'], wird: ['وردي اليومي', 'قرآن وأذكار وذكر'], khatma: ['خطة الختمة', 'تقسيم الأجزاء'],
    kids: ['قسم الأطفال', 'حكايات ومسابقات وتعلّم'], sadaqa: ['الصدقة الجارية', 'عمل يستمر أجره']
  };
  A.setTitle = function (screen) {
    var t = TITLES[screen] || TITLES.home;
    $('#topTitle').textContent = t[0]; $('#topSub').textContent = t[1];
  };
  A.go = go; A.renderHome = renderHome; A.cdText = cdText; A.wireTiles = wireTiles; A.tile = tile;
  A.render = A.render || {}; A.render.home = renderHome;

  // عدّاد تنازلي
  setInterval(function () {
    var cd = $('#cd');
    if (!cd) return;
    var np = A.nextPrayer(new Date());
    if (np) cd.textContent = cdText(np.at - new Date());
  }, 1000);
})();

/* ================= الصلاة ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H, PT = A.PT;
  var tab = 'today';
  var sensors = { on: false, handler: null, heading: null };

  function pill(id, label) {
    return '<div class="pill' + (tab === id ? ' on' : '') + '" data-ptab="' + id + '">' + label + '</div>';
  }
  function render() {
    var el = $('#scr-prayer');
    el.innerHTML = '<div class="pill-row">' + pill('today', 'اليوم') + pill('week', 'الأسبوع') +
      pill('month', 'الشهر') + pill('qibla', 'القبلة') + pill('calc', 'الحساب') + '</div>' +
      '<div id="prayerBody"></div>';
    Array.prototype.forEach.call(el.querySelectorAll('[data-ptab]'), function (n) {
      n.onclick = function () { tab = n.getAttribute('data-ptab'); render(); };
    });
    var body = $('#prayerBody');
    if (tab === 'today') body.innerHTML = todayHtml();
    else if (tab === 'week') body.innerHTML = weekHtml();
    else if (tab === 'month') body.innerHTML = monthHtml();
    else if (tab === 'qibla') { body.innerHTML = qiblaHtml(); wireQibla(); }
    else body.innerHTML = calcHtml();
    if (tab === 'calc') wireCalc();
    var m2 = $('#btnMuezzin2'); if (m2) m2.onclick = function () { A.go('muezzin'); };
    var n2 = $('#btnNotif2'); if (n2) n2.onclick = function () { A.go('more'); };
  }

  function todayHtml() {
    var d = new Date();
    var h = A.hijriOf(d);
    var t = A.timesFor(d);
    var np = A.nextPrayer(d);
    var rows = '';
    A.PRAYERS.forEach(function (p) {
      rows += '<div class="prayer-row' + (np && np.today && np.key === p.k ? ' next' : '') + '">' +
        '<span class="ico">' + A.icon(p.e, 20) + '</span><span class="name">' + p.n + '</span>' +
        '<span class="time">' + A.fmtT(t[p.k]) + '</span></div>';
    });
    return '<div class="card"><h2>' + (h ? H.format(h) : '') + '</h2>' +
      '<div class="prayer-list">' + rows + '</div>' +
      '<div class="note" style="margin-top:10px">' + A.loc().name + ' · ' + (PT.METHODS[S.settings.method] || {}).name +
      (S.settings.asr === 'hanafi' ? ' · العصر: الحنفي' : '') + '</div></div>' +
      '<div class="card"><h2>تنبيه قبل الصلاة</h2><div class="note">' +
      (S.settings.notify.prayer ? 'التنبيهات مفعّلة — قبل الصلاة بـ ' + A.ar(S.settings.notify.preMinutes) + ' دقيقة وعند دخول الوقت.' : 'التنبيهات متوقفة.') +
      '</div><div class="spacer-b"></div>' +
      '<div class="grid2"><button class="btn block" id="btnNotif2">إعدادات التنبيهات</button>' +
      '<button class="btn gold block" id="btnMuezzin2">المؤذن والأذان</button></div></div>';
  }

  function weekHtml() {
    var base = new Date(); base.setHours(0, 0, 0, 0);
    var head = '<tr><th>اليوم</th>';
    A.MAIN5.forEach(function (k) { head += '<th>' + A.nameOf(k) + '</th>'; });
    head += '</tr>';
    var rows = '';
    for (var i = 0; i < 7; i++) {
      var d = new Date(base.getTime() + i * 86400000);
      var t = A.timesFor(d);
      var h = A.hijriOf(d);
      var dn = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'][d.getDay()];
      rows += '<tr><td class="dayc">' + dn + '<span class="g">' + H.ar(h.d) + ' ' + H.MONTHS[h.m - 1] + '</span></td>';
      A.MAIN5.forEach(function (k) { rows += '<td>' + A.fmtT(t[k]) + '</td>'; });
      rows += '</tr>';
    }
    return '<div class="card"><h2>مواقيت الأسبوع</h2><div class="tbl-wrap"><table class="tbl">' + head + rows + '</table></div></div>';
  }

  function monthHtml() {
    var base = new Date(); base.setHours(0, 0, 0, 0);
    var head = '<tr><th>التاريخ</th><th>هجري</th>';
    A.MAIN5.forEach(function (k) { head += '<th>' + A.nameOf(k) + '</th>'; });
    head += '</tr>';
    var rows = '';
    for (var i = 0; i < 30; i++) {
      var d = new Date(base.getTime() + i * 86400000);
      var t = A.timesFor(d);
      var h = A.hijriOf(d);
      rows += '<tr><td>' + H.ar(d.getDate()) + '/' + H.ar(d.getMonth() + 1) + '</td><td>' + (h ? H.ar(h.d) + ' ' + H.MONTHS[h.m - 1] : '') + '</td>';
      A.MAIN5.forEach(function (k) { rows += '<td>' + A.fmtT(t[k]) + '</td>'; });
      rows += '</tr>';
    }
    return '<div class="card"><h2>مواقيت ٣٠ يومًا</h2><div class="tbl-wrap"><table class="tbl">' + head + rows + '</table></div></div>';
  }

  function qiblaHtml() {
    var q = PT.qibla(A.loc().lat, A.loc().lng);
    var dist = PT.distanceToKaaba(A.loc().lat, A.loc().lng);
    return '<div class="card qibla-wrap"><h2>اتجاه القبلة</h2>' +
      '<div class="compass"><div class="north">ش</div><div class="needle" id="needle"><span class="arrow">' + A.icon('kaaba', 60) + '</span></div></div>' +
      '<div class="countdown" style="font-size:1.6rem" id="qDeg">' + H.ar(Math.round(q)) + '°</div>' +
      '<div class="note">من الشمال الحقيقي · المسافة إلى مكة ' + H.ar(dist) + ' كم</div>' +
      '<div class="spacer-b"></div>' +
      '<button class="btn block" id="btnCompass">تشغيل البوصلة</button>' +
      '<div class="note" style="margin-top:10px">البوصلة محتاجة حساس المغناطيسية في الموبايل. لو مش متاح، استخدم الرقم فوق ووجّه الموبايل ناحية الشمال.</div></div>';
  }
  function wireQibla() {
    var btn = $('#btnCompass');
    if (!btn) return;
    btn.onclick = function () {
      if (sensors.on) { stopSensors(); btn.textContent = 'تشغيل البوصلة'; return; }
      startSensors();
      btn.textContent = 'إيقاف البوصلة';
    };
  }
  function startSensors() {
    sensors.on = true;
    var q = PT.qibla(A.loc().lat, A.loc().lng);
    sensors.handler = function (ev) {
      var hd = null;
      if (typeof ev.webkitCompassHeading === 'number') hd = ev.webkitCompassHeading;
      else if (ev.absolute && typeof ev.alpha === 'number') hd = 360 - ev.alpha;
      if (hd === null) return;
      sensors.heading = hd;
      var needle = $('#needle'), deg = $('#qDeg');
      if (needle) needle.style.transform = 'rotate(' + (q - hd) + 'deg)';
      if (deg) deg.textContent = H.ar(Math.round(((q - hd) % 360 + 360) % 360)) + '°';
    };
    window.addEventListener('deviceorientationabsolute', sensors.handler, true);
    window.addEventListener('deviceorientation', sensors.handler, true);
    if (!window.DeviceOrientationEvent) A.toast('الموبايل ده مش بيدعم البوصلة');
  }
  function stopSensors() {
    sensors.on = false;
    if (sensors.handler) {
      window.removeEventListener('deviceorientationabsolute', sensors.handler, true);
      window.removeEventListener('deviceorientation', sensors.handler, true);
    }
  }

  function calcHtml() {
    var mOpts = '';
    for (var k in PT.METHODS) mOpts += '<option value="' + k + '"' + (S.settings.method === k ? ' selected' : '') + '>' + PT.METHODS[k].name + '</option>';
    var adj = '';
    A.PRAYERS.forEach(function (p) {
      adj += '<div class="switch-row"><span class="lb">' + p.n + '</span>' +
        '<input type="number" data-adj="' + p.k + '" value="' + (S.settings.adjust[p.k] || 0) + '" style="width:80px" min="-20" max="20">' +
        '<span class="muted">دقيقة</span></div>';
    });
    return '<div class="card"><h2>طريقة الحساب</h2>' +
      '<select id="selMethod">' + mOpts + '</select>' +
      '<div class="spacer-b"></div>' +
      '<div class="switch-row"><span class="lb">مذهب العصر<small class="hint">الشافعي/المالكي/الحنبلي أو الحنفي</small></span>' +
      '<select id="selAsr" style="width:130px"><option value="shafi"' + (S.settings.asr === 'shafi' ? ' selected' : '') + '>الشافعي</option>' +
      '<option value="hanafi"' + (S.settings.asr === 'hanafi' ? ' selected' : '') + '>الحنفي</option></select></div>' +
      '<div class="switch-row"><span class="lb">نظام ٢٤ ساعة</span><div class="switch' + (S.settings.use24 ? ' on' : '') + '" id="sw24"></div></div>' +
      '</div>' +
      '<div class="card"><h2>تعديل الدقائق</h2>' + adj + '<div class="note">لو مواقيت مسجدك مختلفة، زوّد أو قلّل الدقائق لكل صلاة.</div></div>' +
      '<div class="card"><h2>الموقع</h2><div class="note">' + A.loc().name + ' — ' + H.ar(A.loc().lat) + ' , ' + H.ar(A.loc().lng) + '</div>' +
      '<div class="spacer-b"></div><button class="btn block" id="btnGps">تحديد موقعي بالـ GPS</button></div>';
  }
  function wireCalc() {
    var sm = $('#selMethod');
    if (sm) sm.onchange = function () { S.settings.method = sm.value; A.save(); A.toast('تم تغيير طريقة الحساب'); render(); };
    var sa = $('#selAsr');
    if (sa) sa.onchange = function () { S.settings.asr = sa.value; A.save(); render(); };
    var sw = $('#sw24');
    if (sw) sw.onclick = function () { S.settings.use24 = !S.settings.use24; A.save(); render(); };
    Array.prototype.forEach.call(document.querySelectorAll('[data-adj]'), function (inp) {
      inp.onchange = function () {
        S.settings.adjust[inp.getAttribute('data-adj')] = Number(inp.value) || 0; A.save(); A.toast('تم الحفظ');
      };
    });
    var g = $('#btnGps');
    if (g) g.onclick = function () {
      g.textContent = 'جاري التحديد...';
      A.currentLocation().then(function (ok) {
        A.toast(ok ? 'تم تحديد الموقع' : 'مش قادر أوصل للموقع — اختار موقع يدوي');
        render();
      });
    };
  }
  A.prayerTab = function (t) { tab = t; A.render.prayer(); };
  A.render = A.render || {};
  A.render.prayer = render;
})();

/* ================= الأذكار ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H, D = A.D;
  var FEATURED = ['أذكار الصباح', 'أذكار المساء', 'الأذكار بعد السلام من الصلاة', 'أذكار النوم',
    'أذكار الاستيقاظ من النوم', 'الذكر عند الخروج من المنزل', 'الذكر عند دخول المنزل', 'دعاء السفر',
    'الاستغفار والتوبة', 'فضل الصلاة على النبي صلى الله عليه وسلم'];
  var view = { mode: 'list', cat: null };

  function ensureDay() {
    var k = A.todayKey();
    if (S.adhkar.date !== k) { S.adhkar = { date: k, done: {} }; A.save(); }
  }
  function catByName(n) {
    for (var i = 0; i < D.adhkar.length; i++) if (D.adhkar[i].cat === n) return D.adhkar[i];
    return null;
  }
  function catProgress(cat) {
    var st = S.adhkar.done[cat.cat] || {};
    var total = cat.items.length, done = 0;
    cat.items.forEach(function (it, i) { if ((st[i] || 0) >= it.c) done++; });
    return { done: done, total: total };
  }

  function render() {
    ensureDay();
    var el = $('#scr-adhkar');
    if (view.mode === 'cat') { renderCat(el); return; }
    var q = (view.query || '').trim();
    var list = D.adhkar;
    if (q) list = list.filter(function (c) { return c.cat.indexOf(q) >= 0; });
    var html = '<div class="searchbar"><input type="text" id="adhSearch" placeholder="ابحث في الأذكار..." value="' + (q || '') + '"></div>';
    var cards = q ? list : D.adhkar.filter(function (c) { return FEATURED.indexOf(c.cat) >= 0; });
    html += '<div class="card tight"><h2>' + (q ? 'نتيجة البحث' : 'أذكار اليوم') + '</h2>';
    cards.forEach(function (c) {
      var p = catProgress(c);
      html += '<div class="list-item" data-cat="' + c.cat + '"><span class="lb">' + c.cat + '</span>' +
        '<span class="meta">' + H.ar(p.done) + '/' + H.ar(p.total) + '</span><span class="chev">‹</span></div>';
    });
    html += '</div>';
    if (!q) {
      html += '<div class="card tight"><h2>كل الأبواب (' + H.ar(D.adhkar.length) + ')</h2><div id="allCats"></div></div>';
    }
    el.innerHTML = html;
    var inp = $('#adhSearch');
    if (inp) inp.oninput = function () { view.query = inp.value; var pos = inp.selectionStart; render(); var i2 = $('#adhSearch'); if (i2) { i2.focus(); try { i2.setSelectionRange(pos, pos); } catch (e) { } } };
    Array.prototype.forEach.call(el.querySelectorAll('[data-cat]'), function (n) {
      n.onclick = function () { openCat(n.getAttribute('data-cat')); };
    });
    var all = $('#allCats');
    if (all) {
      var html2 = '';
      D.adhkar.forEach(function (c) {
        if (FEATURED.indexOf(c.cat) >= 0) return;
        html2 += '<div class="list-item" data-cat2="' + c.cat + '"><span class="lb">' + c.cat + '</span><span class="chev">‹</span></div>';
      });
      all.innerHTML = html2;
      Array.prototype.forEach.call(all.querySelectorAll('[data-cat2]'), function (n) {
        n.onclick = function () { openCat(n.getAttribute('data-cat2')); };
      });
    }
  }

  function openCat(name) { view.mode = 'cat'; view.cat = name; A.go('adhkar'); }

  function renderCat(el) {
    var cat = catByName(view.cat);
    if (!cat) { view.mode = 'list'; render(); return; }
    var st = S.adhkar.done[cat.cat] || (S.adhkar.done[cat.cat] = {});
    var p = catProgress(cat);
    var html = '<div class="pill-row"><div class="pill on" id="backCat">‹ رجوع</div>' +
      '<div class="pill" id="resetCat">تصفير الباب</div></div>' +
      '<div class="card tight"><h2>' + cat.cat + '</h2><div class="note">تم ' + H.ar(p.done) + ' من ' + H.ar(p.total) + '</div>' +
      '<div class="progress"><i style="width:' + Math.round(p.done / p.total * 100) + '%"></i></div></div>';
    cat.items.forEach(function (it, i) {
      var c = st[i] || 0, done = c >= it.c;
      html += '<div class="adhkar-item"><div class="txt">' + it.t + '</div>' +
        '<div class="foot">' +
        '<button class="count-btn' + (done ? ' done' : '') + '" data-i="' + i + '">' +
        (done ? 'تم ✓' : 'اذكر (' + H.ar(Math.max(it.c - c, 0)) + ')') + '</button>' +
        '<span class="num">' + H.ar(c) + ' / ' + H.ar(it.c) + '</span>' +
        '<span style="flex:1"></span>' +
        '<button class="btn ghost" data-copy="' + i + '" style="padding:7px 12px">نسخ</button>' +
        '</div></div>';
    });
    el.innerHTML = html;
    $('#backCat').onclick = function () { view.mode = 'list'; render(); };
    $('#resetCat').onclick = function () { delete S.adhkar.done[cat.cat]; A.save(); render(); };
    Array.prototype.forEach.call(el.querySelectorAll('[data-i]'), function (b) {
      b.onclick = function () {
        var i = Number(b.getAttribute('data-i'));
        var it = cat.items[i];
        st[i] = Math.min((st[i] || 0) + 1, it.c);
        A.save();
        if (navigator.vibrate) { try { navigator.vibrate(12); } catch (e) { } }
        render();
        if (st[i] >= it.c) A.toast('تم ✓');
      };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-copy]'), function (b) {
      b.onclick = function () { A.copyText(cat.items[Number(b.getAttribute('data-copy'))].t); };
    });
  }

  A.render = A.render || {};
  A.render.adhkar = render;
  A.openAdhkarCat = openCat;
  A.catByName = catByName;
})();

/* ================= الأدعية ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, D = A.D, H = A.H;
  var THEMES = [
    { id: 'rizq', n: 'أدعية الرزق', e: 'coin', kw: ['رزق', 'الرزق', 'بارك', 'بركة', 'مال', 'غنى', 'الغنى'], cats: ['دعاء قضاء الدين', 'دعاء دخول السوق', 'الدعاء قبل الطعام', 'الدعاء عند الفراغ من الطعام', 'دعاء من استصعب عليه أمر'] },
    { id: 'faraj', n: 'أدعية الفرج والكرب', e: 'sunlow', kw: ['كرب', 'هم', 'غم', 'فرج', 'ضيق', 'حسبي', 'كفى'], cats: ['دعاء الهم والحزن', 'دعاء الكرب', 'دعاء الغضب', 'دعاء من أصيب بمصيبة', 'الدعاء حينما يقع ما لا يرضاه أو غلب على أمره'] },
    { id: 'shifa', n: 'أدعية الشفاء', e: 'heart', kw: ['شفاء', 'اشف', 'مرض', 'سقم', 'عافية', 'شفيع'], cats: ['الدعاء للمريض في عيادته', 'دعاء المريض الذي يئس من حياته', 'ما يقول من أحس وجعاً في جسده'] },
    { id: 'safar', n: 'أدعية السفر', e: 'plane', kw: ['سفر', 'ركوب', 'منزل', 'الظعن'], cats: ['دعاء السفر', 'دعاء الركوب', 'دعاء دخول القرية أو البلدة', 'الدعاء إذا نزل منزلاً في سفر أو غيره', 'دعاء المسافر للمقيم', 'دعاء المقيم للمسافر', 'ذكر الرجوع من السفر'] },
    { id: 'parents', n: 'أدعية الوالدين', e: 'hands', kw: ['والد', 'الوالدين'], cats: [] },
    { id: 'dead', n: 'أدعية للمتوفين', e: 'heart', kw: ['ميت', 'الميت', 'قبر', 'مغفرة', 'اغفر'], cats: ['الدعاء للميت في الصلاة عليه', 'الدعاء بعد دفن الميت', 'دعاء زيارة القبور', 'دعاء التعزية', 'الدعاء عند إغماض الميت'] },
    { id: 'morning', n: 'أدعية الصباح والمساء', e: 'sunrise', kw: [], cats: ['أذكار الصباح', 'أذكار المساء'] },
    { id: 'quran', n: 'أدعية من القرآن', e: 'book', kw: [], cats: [], all: 'quran' },
    { id: 'sunnah', n: 'أدعية من السنة', e: 'mosque', kw: [], cats: [], all: 'sunnah' }
  ];
  var view = { mode: 'list', theme: null, query: '' };

  function itemsFor(th) {
    var out = [];
    if (th.all === 'quran') return D.duasQuran.map(function (d) { return { t: d.t, s: d.s, from: 'القرآن الكريم' }; });
    if (th.all === 'sunnah') return D.duasSunnah.map(function (d) { return { t: d.t, s: d.s, from: 'السنة النبوية' }; });
    (th.cats || []).forEach(function (c) {
      var cat = A.catByName(c);
      if (cat) cat.items.forEach(function (it) { out.push({ t: it.t, s: c }); });
    });
    if (th.kw && th.kw.length) {
      D.duasQuran.concat(D.duasSunnah).forEach(function (d) {
        for (var i = 0; i < th.kw.length; i++) {
          if (d.t.indexOf(th.kw[i]) >= 0) { out.push({ t: d.t, s: d.s, from: 'القرآن والسنة' }); break; }
        }
      });
    }
    if (th.id === 'parents') {
      out = out.concat([
        { t: '﴿رَبِّ ارْحَمْهُمَا كَمَا رَبَّيَانِي صَغِيرًا﴾', s: 'الإسراء: ٢٤' },
        { t: '﴿رَبَّنَا اغْفِرْ لِي وَلِوَالِدَيَّ وَلِلْمُؤْمِنِينَ يَوْمَ يَقُومُ الْحِسَابُ﴾', s: 'إبراهيم: ٤١' },
        { t: 'اللهم اغفر لي ولوالدي وارحمهما كما ربياني صغيرًا', s: 'دعاء جامع' }
      ]);
    }
    if (th.id === 'dead') {
      out = out.concat([
        { t: '﴿رَبَّنَا اغْفِرْ لَنَا وَلِإِخْوَانِنَا الَّذِينَ سَبَقُونَا بِالْإِيمَانِ﴾', s: 'الحشر: ١٠' },
        { t: 'اللهم اغفر له وارحمه، وعافه واعف عنه، وأكرم نزله، ووسع مدخله، واغسله بالماء والثلج والبرد', s: 'رواه مسلم' }
      ]);
    }
    // إزالة التكرار
    var seen = {}, uniq = [];
    out.forEach(function (it) { var k = it.t.slice(0, 60); if (!seen[k]) { seen[k] = 1; uniq.push(it); } });
    return uniq;
  }

  function render() {
    var el = $('#scr-duas');
    if (view.mode === 'theme') return renderTheme(el);
    var html = '<div class="card tight"><h2>اختر باب الدعاء</h2>';
    THEMES.forEach(function (th) {
      var n = itemsFor(th).length;
      html += '<div class="list-item" data-th="' + th.id + '"><span class="em">' + A.icon(th.e, 22) + '</span>' +
        '<span class="lb">' + th.n + '</span><span class="meta">' + H.ar(n) + '</span><span class="chev">‹</span></div>';
    });
    html += '</div>';
    el.innerHTML = html;
    Array.prototype.forEach.call(el.querySelectorAll('[data-th]'), function (n) {
      n.onclick = function () { view.mode = 'theme'; view.theme = n.getAttribute('data-th'); render(); };
    });
  }
  function renderTheme(el) {
    var th = THEMES.filter(function (t) { return t.id === view.theme; })[0];
    var items = itemsFor(th);
    var q = (view.query || '').trim();
    if (q) items = items.filter(function (i) { return i.t.indexOf(q) >= 0; });
    var html = '<div class="pill-row"><div class="pill on" id="backDua">‹ رجوع</div></div>' +
      '<div class="searchbar"><input type="text" id="duaSearch" placeholder="ابحث في الأدعية..." value="' + (q || '') + '"></div>' +
      '<div class="card tight"><h2>' + th.n + ' (' + H.ar(items.length) + ')</h2></div>';
    items.forEach(function (it, i) {
      html += '<div class="adhkar-item"><div class="txt">' + it.t + '</div>' +
        (it.s ? '<div class="src">' + it.s + '</div>' : '') +
        '<div class="foot"><button class="btn ghost" data-dcopy="' + i + '" style="padding:7px 12px">نسخ</button>' +
        '<button class="btn ghost" data-dshare="' + i + '" style="padding:7px 12px">مشاركة</button></div></div>';
    });
    el.innerHTML = html;
    $('#backDua').onclick = function () { view.mode = 'list'; view.query = ''; render(); };
    var inp = $('#duaSearch');
    if (inp) inp.oninput = function () { view.query = inp.value; render(); var i2 = $('#duaSearch'); if (i2) i2.focus(); };
    Array.prototype.forEach.call(el.querySelectorAll('[data-dcopy]'), function (b) {
      b.onclick = function () { A.copyText(items[Number(b.getAttribute('data-dcopy'))].t); };
    });
    Array.prototype.forEach.call(el.querySelectorAll('[data-dshare]'), function (b) {
      b.onclick = function () { A.shareText(items[Number(b.getAttribute('data-dshare'))].t); };
    });
  }

  A.render = A.render || {};
  A.render.duas = render;
})();

/* ================= السبحة ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H;
  var DHIKR = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله', 'اللهم صل على محمد'];
  var TARGETS = [33, 99, 100, 1000];

  function render() {
    var t = S.tasbih;
    var pct = t.target ? Math.min(100, Math.round(t.count / t.target * 100)) : 0;
    var html = '<div class="card tasbih-wrap">' +
      '<div class="dhikr-name">' + t.dhikr + '</div>' +
      '<div class="tasbih-circle" id="tasbihCircle"><div><div class="n">' + H.ar(t.count) + '</div>' +
      '<div class="of">من ' + H.ar(t.target) + '</div></div></div>' +
      '<div class="note">اضغط الدائرة للتسبيح · إجمالي تسبيحاتك: ' + H.ar(t.total) + '</div>' +
      '<div class="progress" style="margin-top:10px"><i style="width:' + pct + '%"></i></div>' +
      '<div class="spacer-b"></div>' +
      '<div class="grid2"><button class="btn ghost" id="tsReset">تصفير العداد</button>' +
      '<button class="btn" id="tsNext">الذكر التالي</button></div></div>' +
      '<div class="card"><h2>اختر الذكر</h2><div class="pill-row">';
    DHIKR.forEach(function (d) {
      html += '<div class="pill' + (t.dhikr === d ? ' on' : '') + '" data-dh="' + d + '">' + d + '</div>';
    });
    html += '</div><h2>الهدف</h2><div class="pill-row">';
    TARGETS.forEach(function (n) {
      html += '<div class="pill' + (t.target === n ? ' on' : '') + '" data-tg="' + n + '">' + H.ar(n) + '</div>';
    });
    html += '</div></div>';
    $('#scr-tasbih').innerHTML = html;
    $('#tasbihCircle').onclick = function () {
      S.tasbih.count++; S.tasbih.total++; A.save();
      if (navigator.vibrate) { try { navigator.vibrate(10); } catch (e) { } }
      var n = $('#tasbihCircle .n'); if (n) n.textContent = H.ar(S.tasbih.count);
      var tot = document.querySelector('#scr-tasbih .note'); if (tot) tot.textContent = 'اضغط الدائرة للتسبيح · إجمالي تسبيحاتك: ' + H.ar(S.tasbih.total);
      var bar = document.querySelector('#scr-tasbih .progress i');
      if (bar) bar.style.width = Math.min(100, Math.round(S.tasbih.count / S.tasbih.target * 100)) + '%';
      if (S.tasbih.count === S.tasbih.target) {
        A.toast('تم الهدف ✓ — تقبل الله');
        if (navigator.vibrate) { try { navigator.vibrate([40, 60, 40]); } catch (e) { } }
      }
    };
    $('#tsReset').onclick = function () { S.tasbih.count = 0; A.save(); render(); };
    $('#tsNext').onclick = function () {
      var i = DHIKR.indexOf(S.tasbih.dhikr);
      S.tasbih.dhikr = DHIKR[(i + 1) % DHIKR.length]; A.save(); render();
    };
    Array.prototype.forEach.call(document.querySelectorAll('[data-dh]'), function (n) {
      n.onclick = function () { S.tasbih.dhikr = n.getAttribute('data-dh'); A.save(); render(); };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-tg]'), function (n) {
      n.onclick = function () { S.tasbih.target = Number(n.getAttribute('data-tg')); A.save(); render(); };
    });
  }
  A.render = A.render || {};
  A.render.tasbih = render;
})();

/* ================= التقويم ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H, D = A.D;
  var cur = null;

  function eventsOfMonth(y, m) {
    return (D.events || []).filter(function (e) { return e.m === m; });
  }
  function render() {
    var today = new Date();
    var th = H.fromDate(today);
    if (!cur) cur = { y: th.y, m: th.m };
    var len = H.monthLength(cur.y, cur.m);
    var first = A.occDate(cur.y, cur.m, 1);
    var startWd = first.getDay();
    var evs = eventsOfMonth(cur.y, cur.m);
    var evDays = {};
    evs.forEach(function (e) { evDays[e.d] = e.name; });

    var grid = '<div class="cal-grid">';
    ['أحد', 'اثنين', 'ثلاثاء', 'أربعاء', 'خميس', 'جمعة', 'سبت'].forEach(function (w) { grid += '<div class="wd">' + w + '</div>'; });
    for (var i = 0; i < startWd; i++) grid += '<div class="cal-cell empty"></div>';
    for (var d = 1; d <= len; d++) {
      var g = A.occDate(cur.y, cur.m, d);
      var isToday = th.y === cur.y && th.m === cur.m && th.d === d;
      var cls = 'cal-cell' + (isToday ? ' today' : '') + (evDays[d] ? ' event' : '');
      grid += '<div class="' + cls + '">' + H.ar(d) + '<span class="g">' + (g ? H.ar(g.getDate()) : '') + '</span></div>';
    }
    grid += '</div>';

    var upcoming = '';
    var base0 = new Date(today.getFullYear(), today.getMonth(), today.getDate());
    (D.events || []).forEach(function (e) {
      var dt = null;
      for (var yy = th.y; yy <= th.y + 2 && !dt; yy++) {
        var cand = A.occDate(yy, e.m, e.d);
        if (cand && cand >= base0) dt = cand;
      }
      if (!dt) return;
      var dd = Math.round((dt - base0) / 86400000);
      upcoming += '<div class="list-item"><span class="lb">' + e.name + '</span>' +
        '<span class="meta">' + (dd === 0 ? 'اليوم' : 'بعد ' + H.ar(dd) + ' يوم') + ' · ' +
        H.ar(dt.getDate()) + '/' + H.ar(dt.getMonth() + 1) + '/' + H.ar(dt.getFullYear()) + '</span></div>';
    });

    var fast = '';
    (D.fasting || []).forEach(function (f) {
      fast += '<div class="switch-row"><span class="lb">' + f.name + '<small class="hint">' + f.note + '</small></span></div>';
    });

    $('#scr-calendar').innerHTML =
      '<div class="card"><h2>' + H.MONTHS[cur.m - 1] + ' ' + H.ar(cur.y) + 'هـ</h2>' +
      '<div class="pill-row"><div class="pill" id="calPrev">‹ السابق</div><div class="pill" id="calToday">اليوم</div><div class="pill" id="calNext">التالي ›</div></div>' +
      grid +
      (evs.length ? '<div class="spacer-b"></div>' + evs.map(function (e) { return '<div class="note">• ' + H.ar(e.d) + ' ' + H.MONTHS[e.m - 1] + ': ' + e.name + ' — ' + e.note + '</div>'; }).join('') : '') +
      '</div>' +
      (A.occasions ? A.occasions.sectionHtml() : '') +
      '<div class="card"><h2>الأيام المستحبة للصيام</h2>' + fast + '</div>';

    $('#calPrev').onclick = function () { cur.m--; if (cur.m < 1) { cur.m = 12; cur.y--; } render(); };
    $('#calNext').onclick = function () { cur.m++; if (cur.m > 12) { cur.m = 1; cur.y++; } render(); };
    $('#calToday').onclick = function () { var t2 = H.fromDate(new Date()); cur = { y: t2.y, m: t2.m }; render(); };
  }
  A.render = A.render || {};
  A.render.calendar = render;
})();

/* ================= المزيد والإعدادات ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H, D = A.D, PT = A.PT;
  var CITIES = [
    { n: 'شبين الكوم — المنوفية', lat: 30.5556, lng: 31.009 },
    { n: 'القاهرة', lat: 30.0444, lng: 31.2357 },
    { n: 'الجيزة', lat: 30.0131, lng: 31.2089 },
    { n: 'طنطا — الغربية', lat: 30.7865, lng: 31.0004 },
    { n: 'المنصورة — الدقهلية', lat: 31.0409, lng: 31.3785 },
    { n: 'الإسكندرية', lat: 31.2001, lng: 29.9187 },
    { n: 'بنها — القليوبية', lat: 30.4667, lng: 31.1833 },
    { n: 'أسيوط', lat: 27.1809, lng: 31.1837 },
    { n: 'أسوان', lat: 24.0889, lng: 32.8998 }
  ];

  function sw(on, id) { return '<div class="switch' + (on ? ' on' : '') + '" id="' + id + '"></div>'; }

  function render() {
    var st = S.settings;
    var html =
      '<div class="card"><h2>المظهر</h2>' +
      '<div class="pill-row">' +
      ['auto', 'light', 'dark'].map(function (t) {
        var lb = { auto: 'تلقائي', light: 'نهاري', dark: 'ليلي' }[t];
        return '<div class="pill' + (st.theme === t ? ' on' : '') + '" data-theme="' + t + '">' + lb + '</div>';
      }).join('') + '</div>' +
      '<div class="switch-row"><span class="lb">حجم الخط<small class="hint">' + Math.round(st.fontScale * 100) + '%</small></span>' +
      '<button class="btn ghost" id="fsMinus" style="padding:6px 14px">أ−</button>' +
      '<button class="btn ghost" id="fsPlus" style="padding:6px 14px">أ+</button></div>' +
      '<div class="switch-row"><span class="lb">نظام ٢٤ ساعة</span>' + sw(st.use24, 'sw24b') + '</div>' +
      '</div>' +

      '<div class="card"><h2>التنبيهات</h2>' +
      '<div class="switch-row"><span class="lb">تنبيه مواقيت الصلاة<small class="hint">يعمل والتطبيق مقفول</small></span>' + sw(st.notify.prayer, 'swPrayer') + '</div>' +
      '<div class="switch-row"><span class="lb">تنبيه قبل الصلاة</span>' +
      '<select id="selPre" style="width:120px">' + [0, 5, 10, 15, 20, 30].map(function (n) {
        return '<option value="' + n + '"' + (Number(st.notify.preMinutes) === n ? ' selected' : '') + '>' + (n === 0 ? 'بدون' : H.ar(n) + ' دقيقة') + '</option>';
      }).join('') + '</select></div>' +
      '<div class="switch-row"><span class="lb">أذكار الصباح والمساء</span>' + sw(st.notify.adhkar, 'swAdhkar') + '</div>' +
      '<div class="switch-row"><span class="lb">سورة الكهف يوم الجمعة</span>' + sw(st.notify.kahf, 'swKahf') + '</div>' +
      '<div class="switch-row"><span class="lb">تنبيه الاستغفار</span>' + sw(st.notify.istighfar, 'swIst') + '</div>' +
      '</div>' +

      '<div class="card"><h2>المؤذن وصوت الأذان</h2>' +
      '<div class="note">' + (st.notify.adhanSound ? 'صوت الأذان شغال — ' + A.soundByKey(st.adhan.fajr).n : 'صوت الأذان متوقف (تنبيه صامت)') + '</div>' +
      '<div class="spacer-b"></div>' +
      '<button class="btn block" id="btnMuezzin">اختيار المؤذن والاستماع</button></div>' +

      '<div class="card"><h2>تفعيل</h2>' +
      '<button class="btn block" id="btnSaveNotif">حفظ وتفعيل التنبيهات</button><div class="spacer-b"></div>' +
      '<button class="btn ghost block" id="btnTestNotif">اختبار إشعار بعد ١٠ ثواني</button>' +
      '<div class="note" style="margin-top:8px" id="notifState"></div></div>' +

      '<div class="card"><h2>الموقع</h2><div class="note">' + A.loc().name + '</div><div class="spacer-b"></div>' +
      '<select id="selCity">' + CITIES.map(function (c) {
        return '<option' + (A.loc().name === c.n ? ' selected' : '') + '>' + c.n + '</option>';
      }).join('') + '</select><div class="spacer-b"></div>' +
      '<button class="btn block" id="btnGps2">تحديد موقعي بالـ GPS</button></div>' +

      '<div class="card"><h2>أسماء الله الحسنى</h2><button class="btn ghost block" id="btnNames">عرض ' + H.ar(D.names.length) + ' اسمًا بمعانيها</button></div>' +

      '<div class="card"><h2>الأقسام</h2>' +
      [['quran','القرآن الكريم','book'],['library','المكتبة الإسلامية','book'],['wird','وردي اليومي','heart'],
       ['khatma','خطة الختمة','star'],['kids','قسم الأطفال','star'],['sadaqa','الصدقة الجارية','coin'],
       ['muezzin','اختيار المؤذن','moon']].map(function (x) {
        return '<div class="list-item" data-more-go="' + x[0] + '"><span class="em">' + A.icon(x[2], 20) + '</span>' +
          '<span class="lb">' + x[1] + '</span><span class="chev">‹</span></div>';
      }).join('') + '</div>' +

      '<div class="card"><h2>تواصل معنا / الدعم</h2>' +
      '<a class="list-item" href="' + A.CONTACT.facebook + '" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">' +
      '<span class="em">' + A.icon('star', 20) + '</span><span class="lb">فيسبوك — ' + A.CONTACT.facebookName + '</span><span class="chev">↗</span></a>' +
      (A.CONTACT.whatsapp
        ? '<a class="list-item" href="https://wa.me/' + A.CONTACT.whatsapp.replace(/\D/g, '') + '" target="_blank" rel="noopener" style="text-decoration:none;color:inherit">' +
          '<span class="em">' + A.icon('hands', 20) + '</span><span class="lb">واتساب: <span dir="ltr" style="unicode-bidi:isolate;display:inline-block">' + A.CONTACT.whatsapp + '</span></span><span class="chev">↗</span></a>'
        : '<div class="list-item" style="opacity:.75"><span class="em">' + A.icon('hands', 20) + '</span>' +
          '<span class="lb">رقم واتساب للتواصل<small class="hint" style="display:block;font-size:.7rem;color:var(--text-dim)">هيُضاف قريبًا</small></span></div>') +
      '<div class="note" style="margin-top:8px">لأي اقتراح أو مشكلة في التطبيق، راسلنا على فيسبوك.</div></div>' +

      '<div class="card"><h2>عن التطبيق</h2><div class="note">حسناتي – رفيق المسلم · الإصدار ٢.٢.٠<br>' +
      'تطبيق مجاني بالكامل، بدون إعلانات وبدون اشتراكات، صدقة جارية.</div><div class="spacer-b"></div>' +
      '<div class="note">للتواصل والدعم: <a href="' + A.CONTACT.facebook + '" target="_blank" rel="noopener">فيسبوك — ' + A.CONTACT.facebookName + '</a></div>' +
      '<div class="note"><b>المصادر:</b><br>' +
      '• نصوص الأذكار والأدعية: مكتبة «حصن المسلم» مفتوحة المصدر (CC0) عبر مشروع open-azkar.<br>' +
      '• أسماء الله الحسنى وشروحها: نفس المصدر (CC0).<br>' +
      '• القرآن الكريم (عند إضافته): نص تنزيل القياسي.<br>' +
      '• التسجيلات الصوتية للأذان: ويكيميديا كومنز — ملفات ملك عام (Public domain) و CC0.<br>' +
      '• التقويم الهجري: بيانات أم القرى الحسابية، ومطابَقة لتواريخ الإعلان المصري الرسمي للسنوات ١٤٤٨–١٤٤٩هـ (المصدر تحت).<br>' +
      '• تواريخ المناسبات للعام ١٤٤٨هـ مطابقة لإعلان المعهد القومي للبحوث الفلكية والجيوفيزيقية (غرة رمضان الاثنين ٨ فبراير ٢٠٢٧، عيد الفطر الثلاثاء ٩ مارس ٢٠٢٧، عرفة السبت ١٥ مايو ٢٠٢٧، عيد الأضحى الأحد ١٦ مايو ٢٠٢٧)، ولعام ١٤٤٩هـ (المحرم الأحد ٦ يونيو ٢٠٢٧، عاشوراء الثلاثاء ١٥ يونيو ٢٠٢٧).<br>' +
      'ملاحظة: دار الإفتاء المصرية بتعلن الشهور بالرؤية الشرعية، وممكن يحصل فرق يوم في بعض الشهور عن الحساب الفلكي.<br>' +
      '• حساب المواقيت: معادلات فلكية محلية (بدون إنترنت) — الهيئة المصرية العامة للمساحة افتراضيًا.<br>' +
      '• القرآن الكريم: النص العثماني (تنزيل) والتفسير الميسر من مشروع tafsir_api المفتوح.<br>' +
      '• الأحاديث: قاعدة hadith-api المفتوحة (البخاري، مسلم، الترمذي، ابن ماجه) بأرقامها.<br>' +
      '• التلاوات: صوتيات quranicaudio.com للقراء المذكورين.<br>' +
      '• الخطوط: Amiri Quran و Cairo و Amiri بترخيص OFL.</div>' +
      '<div class="spacer-b"></div>' +
      '<a class="list-item" href="privacy.html" style="text-decoration:none;color:inherit"><span class="em">' + A.icon('book', 18) + '</span>' +
      '<span class="lb">سياسة الخصوصية</span><span class="chev">↗</span></a>' +
      '<div class="note">التطبيق مجاني وبدون إعلانات حاليًا. لو اتحطت إعلانات بعدين هتكون في مكان واضح ومن غير ما تزعج القراءة.</div>' +
      '<div class="spacer-b"></div><div class="note">التنبيهات تعمل محليًا على الجهاز، ولا يُرسل أي شيء لأي خادم.</div></div>';

    $('#scr-more').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('[data-more-go]'), function (n) {
      n.onclick = function () { A.go(n.getAttribute('data-more-go')); };
    });

    Array.prototype.forEach.call(document.querySelectorAll('[data-theme]'), function (n) {
      n.onclick = function () { S.settings.theme = n.getAttribute('data-theme'); A.save(); A.applyTheme(); render(); };
    });
    $('#fsMinus').onclick = function () { S.settings.fontScale = Math.max(0.85, Math.round((S.settings.fontScale - 0.05) * 100) / 100); A.save(); A.applyFont(); render(); };
    $('#fsPlus').onclick = function () { S.settings.fontScale = Math.min(1.3, Math.round((S.settings.fontScale + 0.05) * 100) / 100); A.save(); A.applyFont(); render(); };
    $('#sw24b').onclick = function () { S.settings.use24 = !S.settings.use24; A.save(); render(); };
    ['swPrayer:prayer', 'swAdhkar:adhkar', 'swKahf:kahf', 'swIst:istighfar'].forEach(function (pair) {
      var ids = pair.split(':');
      var el = $('#' + ids[0]);
      if (el) el.onclick = function () { S.settings.notify[ids[1]] = !S.settings.notify[ids[1]]; A.save(); render(); };
    });
    $('#selPre').onchange = function () { S.settings.notify.preMinutes = Number(this.value); A.save(); };
    var bm = $('#btnMuezzin');
    if (bm) bm.onclick = function () { A.go('muezzin'); };
    $('#btnSaveNotif').onclick = function () {
      A.Notif.reschedule().then(function (r) {
        var el = $('#notifState');
        if (r.ok) { el.textContent = 'تم تفعيل ' + H.ar(r.count) + ' تنبيهًا للـ ٧ أيام القادمة.'; A.toast('تم تفعيل التنبيهات'); }
        else if (r.reason === 'web') el.textContent = 'الإشعارات الأصلية تعمل في نسخة الأندرويد المثبتة.';
        else el.textContent = 'لازم تسمح بالإشعارات من إعدادات النظام.';
      });
    };
    $('#btnTestNotif').onclick = function () { A.Notif.test(); };
    $('#btnGps2').onclick = function () {
      A.currentLocation().then(function (ok) { A.toast(ok ? 'تم تحديد الموقع' : 'تعذّر التحديد'); render(); });
    };
    $('#selCity').onchange = function () {
      var c = CITIES.filter(function (x) { return x.n === this.value; }.bind(this))[0];
      if (c) { S.settings.location = { mode: 'manual', name: c.n, lat: c.lat, lng: c.lng }; A.save(); A.toast('تم تغيير المدينة'); render(); }
    };
    $('#btnNames').onclick = function () { A.openNames(); };
    A.Notif.permission(false).then(function (p) {
      var el = $('#notifState');
      if (!el) return;
      el.textContent = p === 'web' ? 'الإشعارات الأصلية تعمل في نسخة الأندرويد.' : (p === 'granted' ? 'إذن الإشعارات ممنوح ✅' : 'إذن الإشعارات غير ممنوح.');
    });
  }
  A.render = A.render || {};
  A.render.more = render;
})();

/* ================= أسماء الله + النسخ والمشاركة ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, D = A.D, H = A.H;
  A.openNames = function () {
    var html = '<h3>أسماء الله الحسنى</h3><div class="searchbar"><input type="text" id="nmSearch" placeholder="ابحث..."></div><div id="nmList"></div>';
    var back = $('#modalBack'), modal = $('#modal');
    modal.innerHTML = html; back.classList.add('show');
    function draw(q) {
      var list = D.names.filter(function (n) { return !q || n.n.indexOf(q) >= 0 || n.m.indexOf(q) >= 0; });
      $('#nmList').innerHTML = list.map(function (n) {
        return '<div class="adhkar-item"><div style="font-family:Amiri,serif;font-size:1.15rem;font-weight:700">' + n.n + '</div>' +
          '<div class="note" style="margin-top:6px">' + n.m + '</div></div>';
      }).join('');
    }
    draw('');
    $('#nmSearch').oninput = function () { draw(this.value); };
    back.onclick = function (e) { if (e.target === back) back.classList.remove('show'); };
  };

  A.copyText = function (t) {
    var done = function () { A.toast('تم النسخ ✓'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(t).then(done, function () { fallback(t, done); });
    } else fallback(t, done);
  };
  function fallback(t, done) {
    var ta = document.createElement('textarea');
    ta.value = t; ta.style.position = 'fixed'; ta.style.opacity = '0';
    document.body.appendChild(ta); ta.select();
    try { document.execCommand('copy'); done(); } catch (e) { A.toast('مش قادر أنسخ'); }
    document.body.removeChild(ta);
  }
  A.shareText = function (t) {
    var Sh = A.isNative && A.Cap.Plugins ? A.Cap.Plugins.Share : null;
    if (Sh) { Sh.share({ title: 'حسناتي', text: t }).catch(function () { A.copyText(t); }); return; }
    if (navigator.share) { navigator.share({ text: t }).catch(function () { }); return; }
    A.copyText(t);
  };
})();

/* ================= التشغيل ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S;
  function init() {
    A.applyTheme();
    A.applyFont();
    $('#btnTheme').onclick = function () {
      var dark = document.documentElement.getAttribute('data-theme') === 'dark';
      S.settings.theme = dark ? 'light' : 'dark'; A.save(); A.applyTheme();
    };
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar button'), function (b) {
      b.onclick = function () { A.go(b.getAttribute('data-screen')); };
    });
    A.go(S.lastScreen || 'home');
    // إعادة جدولة التنبيهات عند كل فتح
    if (A.Notif.available()) { A.Notif.reschedule().catch(function () { }); }
    // PWA
    if ('serviceWorker' in navigator && location.protocol.indexOf('http') === 0) {
      navigator.serviceWorker.register('sw.js').catch(function () { });
    }
    document.addEventListener('visibilitychange', function () {
      if (!document.hidden && A.Notif.available()) A.Notif.reschedule().catch(function () { });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();

/* ================= المؤذن وصوت الأذان ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H;

  /* مشغّل الصوت داخل التطبيق (للتجربة وللأذان والتطبيق مفتوح) */
  var audio = null;
  function stopAudio() {
    if (audio) { try { audio.pause(); audio.currentTime = 0; } catch (e) { } audio = null; }
    var bar = $('#playingBar');
    if (bar) bar.remove();
  }
  function playSound(key) {
    stopAudio();
    var s = A.soundByKey(key);
    if (!s || !s.file) { A.toast('الملف الصوتي ده لسه مش مرفق'); return; }
    audio = new Audio(s.file);
    audio.volume = Math.max(0, Math.min(1, (Number(S.settings.notify.volume) || 0) / 100));
    audio.play().catch(function () { A.toast('مش قادر يشغّل الصوت — دوس تاني'); });
    var bar = document.createElement('div');
    bar.id = 'playingBar';
    bar.style.cssText = 'position:fixed;bottom:calc(var(--nav-h) + 14px);left:14px;right:14px;z-index:60;background:var(--green-800);color:#fff;border-radius:16px;padding:12px 14px;display:flex;align-items:center;gap:10px;box-shadow:0 8px 22px rgba(0,0,0,.3)';
    bar.innerHTML = '<span style="flex:1;font-size:.85rem">بيشتغل: ' + s.n + '</span><button class="btn" id="stopAdhan" style="padding:8px 14px">إيقاف</button>';
    document.body.appendChild(bar);
    $('#stopAdhan').onclick = stopAudio;
    audio.onended = function () { stopAudio(); };
  }

  function render() {
    var st = S.settings;
    var cur = st.adhan.fajr || 'fakhry';
    var html = '<div class="card"><h2>اختر المؤذن (صوت الأذان)</h2>' +
      '<div class="note">ده الصوت اللي هيدن بيه في معاد كل صلاة، وبيشتغل والتطبيق مقفول كمان (إشعار أندرويد بصوت الأذان).</div>' +
      '<div class="note" style="margin-top:6px">كل الأصوات دي مسجّلة بترخيص حر (ملك عام أو CC)، عشان كده مسموح تنزل جوه التطبيق. أصوات تانية مشهورة (إسلام صبحي، ناصر القطامي، تسجيلات الحرمين) محفوظة الحقوق ومش ممكن نضيفها من غير ترخيص مكتوب.</div>' +
      '<div class="spacer-b"></div>';
    A.ADHAN_SOUNDS.forEach(function (s) {
      var on = s.k === cur;
      if (s.pending) {
        html += '<div class="list-item" style="opacity:.72;border-style:dashed">' +
          '<span class="em">' + A.icon('moon', 20) + '</span>' +
          '<span class="lb">' + s.n + '<small class="hint" style="display:block;font-size:.68rem;color:var(--text-dim)">' + s.src + '</small></span>' +
          '<span class="tag">قريبًا</span></div>';
        return;
      }
      html += '<div class="list-item" data-snd-pick="' + s.k + '" style="' + (on ? 'border-color:var(--gold);background:rgba(201,162,39,.1)' : '') + '">' +
        '<span class="em">' + A.icon(on ? 'star' : 'moon', 20) + '</span>' +
        '<span class="lb">' + s.n + '<small class="hint" style="display:block;font-size:.68rem;color:var(--text-dim)">' + s.src + '</small></span>' +
        '<button class="btn ghost" data-preview="' + s.k + '" style="padding:7px 12px;font-size:.78rem">اسمع الأذان</button></div>';
    });
    html += '</div>';

    html += '<div class="card"><h2>التشغيل</h2>' +
      '<div class="switch-row"><span class="lb">صوت الأذان<small class="hint">لو مقفول، هيوصلك تنبيه صامت في معاد الصلاة</small></span>' +
      '<div class="switch' + (st.notify.adhanSound ? ' on' : '') + '" id="swAdhanSound"></div></div>' +
      '<div class="switch-row"><span class="lb">مستوى الصوت<small class="hint">' + H.ar(st.notify.volume) + '%</small></span></div>' +
      '<input type="range" id="volRange" min="0" max="100" step="5" value="' + st.notify.volume + '" style="width:100%">' +
      '<div class="note">مستوى الصوت ده بيحكم الأذان جوه التطبيق والتجربة. ولما التطبيق مقفول، الإشعار بيستخدم صوت الوسائط/الإشعارات بتاع الموبايل — ولو الموبايل على صامت مش هيدن.</div>' +
      '<div class="spacer-b"></div>' +
      '<button class="btn block" id="btnSaveAdhan">حفظ وتفعيل الأذان</button></div>';

    html += '<div class="card"><h2>لكل صلاة صوتها (اختياري)</h2>';
    A.MAIN5.forEach(function (k) {
      html += '<div class="switch-row"><span class="lb">' + A.nameOf(k) + '</span>' +
        '<select data-snd="' + k + '" style="width:200px">' +
        A.availableSounds().map(function (s) {
          return '<option value="' + s.k + '"' + ((S.settings.adhan[k] || 'fakhry') === s.k ? ' selected' : '') + '>' + s.n + '</option>';
        }).join('') + '</select></div>';
    });
    html += '</div>';
    $('#scr-muezzin').innerHTML = html;

    Array.prototype.forEach.call(document.querySelectorAll('[data-preview]'), function (b) {
      b.onclick = function (e) {
        e.stopPropagation();
        playSound(b.getAttribute('data-preview'));
      };
    });
    Array.prototype.forEach.call(document.querySelectorAll('[data-snd-pick]'), function (n) {
      n.onclick = function () {
        var k = n.getAttribute('data-snd-pick');
        A.MAIN5.forEach(function (p) { S.settings.adhan[p] = k; });
        A.save(); render();
        A.Notif.reschedule().catch(function () { });
        A.toast('تم اختيار ' + A.soundByKey(k).n);
      };
    });
    $('#swAdhanSound').onclick = function () {
      S.settings.notify.adhanSound = !S.settings.notify.adhanSound; A.save(); render();
    };
    $('#volRange').oninput = function () {
      S.settings.notify.volume = Number(this.value);
      A.save();
      var hint = document.querySelector('#scr-muezzin .hint');
      if (audio) audio.volume = S.settings.notify.volume / 100;
    };
    $('#btnSaveAdhan').onclick = function () {
      A.Notif.reschedule().then(function (r) {
        A.toast(r.ok ? 'تم تفعيل الأذان لـ ' + H.ar(r.count) + ' تنبيهًا' : (r.reason === 'web' ? 'الأذان الأصلي يشتغل في نسخة الأندرويد' : 'لازم تسمح بالإشعارات'));
      });
    };
  }

  A.render = A.render || {};
  A.render.muezzin = render;
  A.playAdhan = playSound;
  A.stopAdhan = stopAudio;

  /* أذان فعلي والتطبيق مفتوح: كل ٢٠ ثانية يشوف إذا دخل وقت صلاة */
  function checkPrayerNow() {
    if (!S.settings.notify.adhanSound) return;
    var now = new Date();
    var t = A.timesFor(now);
    var key = A.todayKey() + ':';
    var played = {};
    try { played = JSON.parse(localStorage.getItem('hasanat.played') || '{}'); } catch (e) { played = {}; }
    for (var i = 0; i < A.MAIN5.length; i++) {
      var k = A.MAIN5[i], at = A.PT.toDate(now, t[k]);
      if (!at) continue;
      var diff = now - at;
      if (diff >= 0 && diff < 40000 && !played[key + k]) {
        played[key + k] = 1;
        try { localStorage.setItem('hasanat.played', JSON.stringify(played)); } catch (e) { }
        playSound(S.settings.adhan[k] || 'fakhry');
        return;
      }
    }
  }
  setInterval(function () { if (!document.hidden) checkPrayerNow(); }, 20000);
})();

/* ================= عدّادات المناسبات ================= */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H;
  var G_MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
  var OCCASIONS = [
    { id: 'ramadan', m: 9, d: 1, name: 'رمضان', full: 'شهر رمضان المبارك', icon: 'moon' },
    { id: 'fitr', m: 10, d: 1, name: 'عيد الفطر', full: 'عيد الفطر المبارك', icon: 'star' },
    { id: 'arafah', m: 12, d: 9, name: 'يوم عرفة', full: 'يوم عرفة', icon: 'sunrise' },
    { id: 'adha', m: 12, d: 10, name: 'عيد الأضحى', full: 'عيد الأضحى المبارك', icon: 'star' },
    { id: 'ashura', m: 1, d: 10, name: 'عاشوراء', full: 'يوم عاشوراء', icon: 'moon' },
    { id: 'mawlid', m: 3, d: 12, name: 'المولد النبوي', full: 'المولد النبوي الشريف', icon: 'star' },
    { id: 'newyear', m: 1, d: 1, name: 'رأس السنة الهجرية', full: 'رأس السنة الهجرية', icon: 'calendar' }
  ];

  function startOfDay(d) { return new Date(d.getFullYear(), d.getMonth(), d.getDate()); }

  /* أقرب موعد قادم لمناسبة: بيحسب عبر السنوات الهجرية لحد ما يلاقي تاريخ >= النهارده */
  function nextFor(occ, from) {
    var today = startOfDay(from || new Date());
    var hy = A.hijriOf(today).y;
    for (var y = hy - 1; y <= hy + 3; y++) {
      var dt = A.occDate(y, occ.m, occ.d);
      if (!dt) continue;
      var dd = Math.round((startOfDay(dt) - today) / 86400000);
      if (dd >= 0) return { occ: occ, date: dt, hijriYear: y, days: dd };
    }
    return null;
  }

  function allNext(from) {
    return OCCASIONS.map(function (o) { return nextFor(o, from); })
      .filter(Boolean)
      .sort(function (a, b) { return a.days - b.days; });
  }

  function gregLabel(dt) {
    return H.ar(dt.getDate()) + ' ' + G_MONTHS[dt.getMonth()] + ' ' + H.ar(dt.getFullYear());
  }
  function hijriLabel(item) {
    var h = H.fromDate(new Date(item.date.getTime() - (A.hijriOffset() ? 86400000 : 0)));
    return H.ar(item.occ.d) + ' ' + H.MONTHS[item.occ.m - 1] + ' ' + H.ar(item.hijriYear) + 'هـ';
  }

  /* كارت الرئيسية */
  function homeCardHtml() {
    var list = allNext(new Date());
    if (!list.length) return '';
    var n = list[0];
    var when = n.days === 0 ? 'النهارده' : (n.days === 1 ? 'باقي يوم واحد' : 'باقي ' + H.ar(n.days) + ' يوم');
    return '<div class="card countdown-card" id="occCard" data-occ="' + n.occ.id + '">' +
      '<div class="cd-row">' +
      '<div class="cd-num">' + (n.days === 0 ? '🎉' : H.ar(n.days)) + '</div>' +
      '<div class="cd-body">' +
      '<div class="cd-label">' + when + ' على ' + n.occ.name + '</div>' +
      '<div class="cd-dates">' + hijriLabel(n) + ' — ' + gregLabel(n.date) + '</div>' +
      '</div>' +
      '<span class="em">' + A.icon(n.occ.icon, 26) + '</span>' +
      '</div></div>';
  }

  /* قسم المناسبات في شاشة التقويم */
  function sectionHtml() {
    var list = allNext(new Date());
    var html = '<div class="card"><h2>عدّاد المناسبات</h2>' +
      '<div class="note">العدّاد بيتحسب محليًا من غير إنترنت، وبيتنقل للمناسبة اللي بعدها لوحده.</div><div class="spacer-b"></div>';
    list.forEach(function (n, i) {
      html += '<div class="occ-row' + (i === 0 ? ' next' : '') + '">' +
        '<span class="em">' + A.icon(n.occ.icon, 20) + '</span>' +
        '<span class="lb">' + n.occ.full + '<small class="hint">' + hijriLabel(n) + ' — ' + gregLabel(n.date) + '</small></span>' +
        '<span class="days">' + (n.days === 0 ? 'النهارده' : H.ar(n.days) + ' يوم') + '</span></div>';
    });
    html += '</div>';
    return html;
  }

  A.occasions = { list: OCCASIONS, nextFor: nextFor, allNext: allNext, homeCardHtml: homeCardHtml, sectionHtml: sectionHtml, gregLabel: gregLabel, hijriLabel: hijriLabel };
})();
