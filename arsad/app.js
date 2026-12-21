/* أرصاد مصر — تطبيق متابعة الطقس (بيانات Open-Meteo) */
(function () {
  'use strict';
  var D = window.DATA, $ = function (s, r) { return (r || document).querySelector(s); };
  var API = 'https://api.open-meteo.com/v1/forecast';
  var CACHE = 'arsad.weather.v1', PREF = 'arsad.pref.v1', TTL = 20 * 60 * 1000;
  var ST = { data: null, at: 0, sel: 'cai', online: navigator.onLine !== false, loading: false, err: '', detail: {}, alerts: null };

  /* ---------- helpers ---------- */
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function ls(k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } }
  function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } }
  function num(n) { return new Intl.NumberFormat('ar-EG-u-nu-latn').format(Math.round(n)); }
  function t1(n) { return (Math.round(n * 10) / 10).toFixed(1).replace('.0', ''); }
  function ago(ts) {
    var m = Math.floor((Date.now() - ts) / 60000);
    if (m < 1) return 'الآن'; if (m < 60) return 'منذ ' + num(m) + ' دقيقة';
    var h = Math.floor(m / 60); if (h < 24) return 'منذ ' + num(h) + ' ساعة';
    return 'منذ ' + num(Math.floor(h / 24)) + ' يوم';
  }
  function dayName(iso, short) {
    try { var d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('ar-EG-u-nu-latn', { weekday: short ? 'short' : 'long' }); } catch (e) { return iso; }
  }
  function hourLabel(iso) {
    try { var d = new Date(iso); return d.toLocaleTimeString('ar-EG-u-nu-latn', { hour: 'numeric', hour12: true }); } catch (e) { return iso.slice(11, 16); }
  }

  /* ---------- weather icons ---------- */
  var IC = {
    sun: '<circle cx="32" cy="32" r="13" fill="url(#sunG)"/><g stroke="#FFC245" stroke-width="3.4" stroke-linecap="round"><path d="M32 8v7M32 49v7M8 32h7M49 32h7M15 15l5 5M44 44l5 5M49 15l-5 5M20 44l-5 5"/></g>',
    'sun-cloud': '<circle cx="24" cy="24" r="11" fill="url(#sunG)"/><g stroke="#FFC245" stroke-width="3" stroke-linecap="round"><path d="M24 5v6M5 24h6M10 10l4 4M38 10l-4 4"/></g><path d="M26 48h22a9 9 0 0 0 1-17.9A13 13 0 0 0 24 32a8.5 8.5 0 0 0 2 16z" fill="url(#cloudG)"/>',
    cloud: '<path d="M16 46h30a11 11 0 0 0 1.2-21.9A16 16 0 0 0 17 26a10 10 0 0 0-1 20z" fill="url(#cloudG)"/>',
    'cloud-sun': '<circle cx="22" cy="22" r="10" fill="url(#sunG)"/><path d="M20 46h28a10 10 0 0 0 1-19.8A14 14 0 0 0 21 28a9 9 0 0 0-1 18z" fill="url(#cloudG)"/>',
    fog: '<path d="M16 30h30a10 10 0 0 0 1-19.8A15 15 0 0 0 18 12a9 9 0 0 0-2 18z" fill="url(#cloudG)"/><g stroke="#B9CBDD" stroke-width="3.6" stroke-linecap="round"><path d="M14 40h36M18 49h28"/></g>',
    drizzle: '<path d="M16 38h30a10 10 0 0 0 1-19.8A15 15 0 0 0 18 20a9 9 0 0 0-2 18z" fill="url(#cloudG)"/><g stroke="#4FC3F7" stroke-width="3.2" stroke-linecap="round"><path d="M24 45l-2 7M34 45l-2 7M44 45l-2 7"/></g>',
    rain: '<path d="M16 36h30a10 10 0 0 0 1-19.8A15 15 0 0 0 18 18a9 9 0 0 0-2 18z" fill="url(#cloudG)"/><g stroke="#39A9E0" stroke-width="3.6" stroke-linecap="round"><path d="M23 43l-3 10M33 43l-3 10M43 43l-3 10"/></g>',
    snow: '<path d="M16 36h30a10 10 0 0 0 1-19.8A15 15 0 0 0 18 18a9 9 0 0 0-2 18z" fill="url(#cloudG)"/><g fill="#9FD8F5"><circle cx="24" cy="47" r="3"/><circle cx="34" cy="52" r="3"/><circle cx="44" cy="46" r="3"/></g>',
    storm: '<path d="M16 34h30a10 10 0 0 0 1-19.8A15 15 0 0 0 18 16a9 9 0 0 0-2 18z" fill="url(#cloudG)"/><path d="M33 38l-8 13h7l-3 10 11-15h-7l3-8z" fill="#FFC245"/><g stroke="#39A9E0" stroke-width="3" stroke-linecap="round"><path d="M20 42l-2 7M46 42l-2 7"/></g>'
  };
  function wIcon(name, cls) {
    return '<svg class="' + (cls || '') + '" viewBox="0 0 64 64" aria-hidden="true"><defs>' +
      '<linearGradient id="sunG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#FFD75E"/><stop offset="1" stop-color="#FFA726"/></linearGradient>' +
      '<linearGradient id="cloudG" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#F4F8FC"/><stop offset="1" stop-color="#C9D8E6"/></linearGradient></defs>' + (IC[name] || IC.cloud) + '</svg>';
  }
  var UI = {
    home: '<path d="M4 11l8-7 8 7"/><path d="M6 10v10h12V10"/>',
    grid: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>',
    map: '<path d="M9 4l6 3 6-3v13l-6 3-6-3V4z"/><path d="M9 4v13M15 7v13"/>',
    bell: '<path d="M18 15V10a6 6 0 1 0-12 0v5l-2 3h16l-2-3z"/><path d="M10 21h4"/>',
    more: '<circle cx="12" cy="5" r="1.6"/><circle cx="12" cy="12" r="1.6"/><circle cx="12" cy="19" r="1.6"/>',
    back: '<path d="M9 6l6 6-6 6"/>',
    pin: '<path d="M12 21s7-6.3 7-11a7 7 0 1 0-14 0c0 4.7 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    search: '<circle cx="11" cy="11" r="6"/><path d="M16 16l4 4"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 5v6h-6"/>',
    warn: '<path d="M12 3l9 16H3L12 3z"/><path d="M12 10v4M12 17h.01"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 8h.01"/>',
    wind: '<path d="M3 8h11a3 3 0 1 0-3-3"/><path d="M3 13h15a3 3 0 1 1-3 3"/><path d="M3 18h8"/>',
    drop: '<path d="M12 3s6 6.5 6 10.5A6 6 0 0 1 6 13.5C6 9.5 12 3 12 3z"/>',
    thermo: '<path d="M10 14V6a2 2 0 1 1 4 0v8a4 4 0 1 1-4 0z"/>',
    gauge: '<circle cx="12" cy="12" r="9"/><path d="M12 12l4-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    moon: '<path d="M20 14a8 8 0 1 1-9-11 7 7 0 0 0 9 11z"/>',
    install: '<rect x="6" y="3" width="12" height="18" rx="2"/><path d="M12 8v5"/><path d="M9.5 11l2.5 2.5L14.5 11"/>',
    offline: '<path d="M7 18h10a3.5 3.5 0 0 0 .4-7A5 5 0 0 0 7.6 9.5 3.5 3.5 0 0 0 7 18z"/><path d="M4 4l16 16"/>'
  };
  function ui(n, c) { return '<svg viewBox="0 0 24 24" class="' + (c || '') + '" aria-hidden="true">' + (UI[n] || '') + '</svg>'; }

  /* ---------- data ---------- */
  function q(lat, lon, extra) {
    return API + '?latitude=' + lat + '&longitude=' + lon + '&current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,weather_code,wind_speed_10m,wind_direction_10m,pressure_msl&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max,sunrise,sunset&timezone=Africa%2FCairo&forecast_days=7&wind_speed_unit=kmh' + (extra || '');
  }
  function fetchAll() {
    if (ST.loading) return;
    ST.loading = true; ST.err = '';
    var lat = D.govs.map(function (g) { return g.lat; }).join(',');
    var lon = D.govs.map(function (g) { return g.lon; }).join(',');
    var ctl = new AbortController(); var to = setTimeout(function () { ctl.abort(); }, 15000);
    fetch(q(lat, lon), { signal: ctl.signal }).then(function (r) {
      clearTimeout(to);
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (res) {
      var arr = Array.isArray(res) ? res : [res];
      var map = {};
      D.govs.forEach(function (g, i) { map[g.id] = arr[i] || null; });
      ST.data = map; ST.at = Date.now(); ST.online = true; ST.loading = false;
      lsSet(CACHE, { at: ST.at, data: map });
      render();
    }).catch(function (e) {
      clearTimeout(to); ST.loading = false;
      ST.err = String(e && e.name === 'AbortError' ? 'timeout' : e.message || e);
      if (navigator.onLine === false) ST.online = false;
      render();
    });
  }
  function fetchDetail(id) {
    var g = D.gov(id); if (!g) return;
    if (ST.detail[id] && Date.now() - ST.detail[id].at < TTL) return;
    fetch(q(g.lat, g.lon, '&hourly=temperature_2m,weather_code,precipitation_probability')).then(function (r) { return r.json(); }).then(function (res) {
      var o = Array.isArray(res) ? res[0] : res;
      ST.detail[id] = { at: Date.now(), hourly: o.hourly };
      lsSet(CACHE + '.d.' + id, ST.detail[id]);
      if (R.p[1] === id || R.name === 'home') render();
    }).catch(function () { });
  }
  function govData(id) { return ST.data ? ST.data[id] : null; }
  function selGov() { return D.gov(ST.sel) || D.govs[0]; }

  /* ---------- alerts ---------- */
  function alertsFor(id) {
    var d = govData(id); if (!d || !d.daily) return [];
    var out = [], dl = d.daily;
    for (var i = 0; i < dl.time.length; i++) {
      var tmax = dl.temperature_2m_max[i], tmin = dl.temperature_2m_min[i];
      var p = dl.precipitation_probability_max[i] || 0, w = dl.wind_speed_10m_max[i] || 0;
      var when = i === 0 ? 'النهاردة' : i === 1 ? 'بكرة' : dayName(dl.time[i]);
      if (tmax >= 38) out.push({ k: 'hot', t: 'حرارة شديدة', p: 'العظمى ' + num(tmax) + '° — اشرب مياه كفاية وابعد عن الشمس من ١٢ لـ ٤ العصر.', when: when, day: dl.time[i] });
      if (tmin <= 6) out.push({ k: 'cold', t: 'برودة شديدة', p: 'الصغرى ' + num(tmin) + '° — خد بالك من البرد في الصبح بدري والليل.', when: when, day: dl.time[i] });
      if (p >= 50) out.push({ k: 'rain', t: 'احتمال أمطار ' + num(p) + '%', p: 'خد معاك شمسية، وابعد عن الأماكن المنخفضة لو المطر غزير.', when: when, day: dl.time[i] });
      if (w >= 40) out.push({ k: 'wind', t: 'رياح نشطة', p: 'سرعة الرياح توصل ' + num(w) + ' كم/س — خد بالك وأنت سايق وثبت أي حاجة خفيفة.', when: when, day: dl.time[i] });
    }
    return out;
  }
  function countrySummary() {
    if (!ST.data) return null;
    var hottest = null, coldest = null, wettest = null, windiest = null;
    D.govs.forEach(function (g) {
      var d = govData(g.id); if (!d || !d.daily) return;
      var tmax = d.daily.temperature_2m_max[0], tmin = d.daily.temperature_2m_min[0];
      var p = d.daily.precipitation_probability_max[0] || 0, w = d.daily.wind_speed_10m_max[0] || 0;
      if (!hottest || tmax > hottest.v) hottest = { g: g, v: tmax };
      if (!coldest || tmin < coldest.v) coldest = { g: g, v: tmin };
      if (!wettest || p > wettest.v) wettest = { g: g, v: p };
      if (!windiest || w > windiest.v) windiest = { g: g, v: w };
    });
    return { hottest: hottest, coldest: coldest, wettest: wettest, windiest: windiest };
  }

  /* ---------- views ---------- */
  var VIEWS = {}, R = { name: 'home', p: [] };

  function heroHTML(g, d) {
    if (!d || !d.current) {
      return '<div class="hero"><div class="skel" style="height:20px;width:40%;background:rgba(255,255,255,.2);margin-bottom:14px"></div>' +
        '<div class="skel" style="height:58px;width:55%;background:rgba(255,255,255,.2);margin-bottom:10px"></div>' +
        '<div class="skel" style="height:14px;width:70%;background:rgba(255,255,255,.2)"></div></div>';
    }
    var c = d.current, code = D.code(c.weather_code);
    var night = c.is_day === 0;
    return '<div class="hero ' + (night ? 'night' : 'day') + '">' +
      '<div class="hero-top"><div><div class="hero-loc">' + ui('pin') + esc(g.n) + '</div>' +
      '<div class="hero-upd">' + (ST.at ? 'آخر تحديث ' + ago(ST.at) : 'بيتم التحديث…') + (ST.online ? '' : ' · بيانات محفوظة') + '</div></div></div>' +
      '<div class="hero-main"><div><div class="hero-temp">' + num(c.temperature_2m) + '<span>°</span></div>' +
      '<div class="hero-cond">' + esc(code.t) + '</div>' +
      '<div class="hero-feels">بتحس بـ ' + num(c.apparent_temperature) + '° · ' + esc(D.windDir(c.wind_direction_10m)) + ' ' + num(c.wind_speed_10m) + ' كم/س</div></div>' +
      '<div class="hero-ico">' + wIcon(code.i) + '</div></div>' +
      '<div class="hero-stats">' +
      '<div class="hero-stat"><b>' + num(c.relative_humidity_2m) + '%</b><span>رطوبة</span></div>' +
      '<div class="hero-stat"><b>' + num(c.wind_speed_10m) + '</b><span>كم/س</span></div>' +
      '<div class="hero-stat"><b>' + num(d.daily.temperature_2m_max[0]) + '°</b><span>العظمى</span></div>' +
      '<div class="hero-stat"><b>' + num(d.daily.temperature_2m_min[0]) + '°</b><span>الصغرى</span></div>' +
      '</div></div>';
  }
  function hoursHTML(id) {
    var det = ST.detail[id];
    if (!det || !det.hourly) return '';
    var h = det.hourly, now = Date.now(), out = [], n = 0;
    for (var i = 0; i < h.time.length && n < 12; i++) {
      var t = new Date(h.time[i]).getTime();
      if (t < now - 3600e3) continue;
      var code = D.code(h.weather_code[i]), pr = h.precipitation_probability ? h.precipitation_probability[i] : 0;
      out.push('<div class="hour ' + (n === 0 ? 'now' : '') + '"><div class="t">' + (n === 0 ? 'دلوقتي' : hourLabel(h.time[i])) + '</div>' +
        wIcon(code.i) + '<div class="d">' + num(h.temperature_2m[i]) + '°</div>' +
        (pr >= 20 ? '<div class="p">' + num(pr) + '%</div>' : '') + '</div>');
      n++;
    }
    return out.length ? '<div class="sechead"><h3>الساعات الجاية</h3></div><div class="hours">' + out.join('') + '</div>' : '';
  }
  function daysHTML(id) {
    var d = govData(id); if (!d || !d.daily) return '';
    var dl = d.daily, lo = Math.min.apply(null, dl.temperature_2m_min), hi = Math.max.apply(null, dl.temperature_2m_max);
    var span = Math.max(1, hi - lo);
    var rows = dl.time.map(function (day, i) {
      var code = D.code(dl.weather_code[i]);
      var left = Math.round(((dl.temperature_2m_min[i] - lo) / span) * 100);
      var width = Math.round(((dl.temperature_2m_max[i] - dl.temperature_2m_min[i]) / span) * 100);
      return '<div class="day"><span class="n">' + (i === 0 ? 'النهاردة' : i === 1 ? 'بكرة' : dayName(day, true)) + '</span>' +
        wIcon(code.i) + '<span class="bar"><i style="right:' + left + '%;width:' + Math.max(8, width) + '%"></i></span>' +
        '<span class="mm">' + num(dl.temperature_2m_max[i]) + '° <span>/ ' + num(dl.temperature_2m_min[i]) + '°</span></span></div>';
    }).join('');
    return '<div class="sechead"><h3>توقعات ٧ أيام</h3><span class="count">' + esc(D.gov(id).n) + '</span></div><div class="card">' + rows + '</div>';
  }
  function govStrip() {
    if (!ST.data) return '';
    var order = D.govs.slice(0, 8);
    var items = order.map(function (g) {
      var d = govData(g.id); var c = d && d.current;
      return '<a class="chip" href="#/g/' + g.id + '" style="height:auto;padding:7px 11px;flex-direction:column;align-items:flex-start;gap:0">' +
        '<span style="font-size:11.5px;color:var(--muted);font-weight:700">' + esc(g.n) + '</span>' +
        '<span style="font-size:16px;font-weight:800;color:var(--b700)">' + (c ? num(c.temperature_2m) + '°' : '—') + '</span></a>';
    }).join('');
    return '<div class="sechead"><h3>المحافظات</h3><a class="small" href="#/govs" style="font-weight:700">الكل</a></div><div class="chips">' + items + '</div>';
  }
  function bulletinHTML() {
    var s = countrySummary(); if (!s) return '';
    var txt = 'النهاردة أعلى حرارة في ' + esc(s.hottest.g.n) + ' (' + num(s.hottest.v) + '°)، وأقل حرارة في ' + esc(s.coldest.g.n) + ' (' + num(s.coldest.v) + '°). ' +
      (s.wettest.v > 0 ? 'أعلى احتمال أمطار في ' + esc(s.wettest.g.n) + ' (' + num(s.wettest.v) + '%). ' : 'مفيش احتمالات أمطار واضحة على المحافظات. ') +
      'أقوى رياح في ' + esc(s.windiest.g.n) + ' (' + num(s.windiest.v) + ' كم/س).';
    return '<div class="sechead"><h3>نشرة اليوم</h3></div><div class="card"><p style="margin:0;font-size:14.5px;line-height:1.85;color:var(--ink2)">' + txt + '</p>' +
      '<div class="banner info" style="margin:10px 0 0">' + ui('info') + '<span>ده ملخص تلقائي محسوب من بيانات الطقس. البيانات والتحذيرات الرسمية بتنشرها الهيئة العامة للأرصاد الجوية.</span></div></div>';
  }

  VIEWS.home = function () {
    var g = selGov(), d = govData(g.id);
    if (d) fetchDetail(g.id);
    var al = alertsFor(g.id);
    var off = ST.online ? '' : '<div class="banner off">' + ui('offline') + '<span>مفيش اتصال. بتشوف آخر بيانات محفوظة' + (ST.at ? ' من ' + ago(ST.at) : '') + '.</span></div>';
    var err = (ST.err && !ST.data) ? '<div class="banner off">' + ui('warn') + '<span>مش قادرين نجيب بيانات الطقس دلوقتي. جرّب تحديث الصفحة أو اتأكد من النت.</span></div>' : '';
    var alertCard = al.length
      ? '<div class="sechead"><h3>تنبيهات</h3><a class="small" href="#/alerts" style="font-weight:700">الكل</a></div>' +
        al.slice(0, 2).map(alertHTML).join('')
      : '<div class="sechead"><h3>تنبيهات</h3></div><div class="card" style="display:flex;gap:10px;align-items:center"><div class="ico" style="width:36px;height:36px;border-radius:11px;background:#E8F5E9;color:#2E7D32;display:grid;place-items:center">' + ui('info') + '</div><div><b style="font-size:14.5px">مفيش تنبيهات قوية</b><div class="small muted">الجو مستقر في ' + esc(g.n) + ' خلال الأيام الجاية.</div></div></div>';
    return {
      bar: {},
      html: off + err + heroHTML(g, d) + hoursHTML(g.id) + alertCard + daysHTML(g.id) + govStrip() + bulletinHTML()
    };
  };
  function alertHTML(a) {
    return '<div class="alert ' + a.k + '"><div class="ico">' + ui(a.k === 'rain' ? 'drop' : a.k === 'wind' ? 'wind' : a.k === 'cold' ? 'moon' : 'thermo') + '</div>' +
      '<div><b>' + esc(a.t) + '</b><p>' + esc(a.p) + '</p><div class="when">' + esc(a.when) + '</div></div></div>';
  }

  VIEWS.govs = function () {
    var q = (R.p[1] || '').trim();
    var list = D.govs.filter(function (g) { return !q || g.n.indexOf(q) > -1; });
    var regions = {};
    list.forEach(function (g) { (regions[g.r] = regions[g.r] || []).push(g); });
    var body = Object.keys(regions).map(function (r) {
      return '<div class="sechead"><h3>' + esc(r) + '</h3><span class="count">' + regions[r].length + '</span></div>' +
        regions[r].map(function (g) {
          var d = govData(g.id), c = d && d.current, code = c ? D.code(c.weather_code) : null;
          return '<a class="govrow" href="#/g/' + g.id + '">' + (code ? wIcon(code.i) : '<span style="width:26px"></span>') +
            '<div class="g"><b>' + esc(g.n) + '</b><small>' + (code ? esc(code.t) : 'لسه بنجيب البيانات') + '</small></div>' +
            '<span class="t">' + (c ? num(c.temperature_2m) + '°' : '—') + '</span></a>';
        }).join('');
    }).join('');
    return {
      bar: { title: 'المحافظات', sub: '٢٧ محافظة' },
      html: '<div class="searchbox">' + ui('search') + '<input id="gq" type="search" placeholder="ابحث عن محافظة…" value="' + esc(q) + '"></div>' +
        (list.length ? body : '<div class="empty"><div class="ico">' + ui('search') + '</div><b>مفيش محافظة بالاسم ده</b><p>جرّب اسم تاني.</p></div>'),
      after: function () {
        var i = $('#gq'); if (!i) return; var t;
        i.addEventListener('input', function () { clearTimeout(t); var v = i.value.trim(); t = setTimeout(function () { location.replace('#/govs' + (v ? '/' + encodeURIComponent(v) : '')); }, 250); });
      }
    };
  };

  VIEWS.g = function () {
    var g = D.gov(R.p[1]); if (!g) return VIEWS.govs();
    var d = govData(g.id);
    fetchDetail(g.id);
    var det = ST.detail[g.id];
    var dl = d && d.daily;
    var facts = dl ? '<div class="card"><div class="kv"><span>الشروق</span><b>' + (dl.sunrise ? hourLabel(dl.sunrise[0]) : '—') + '</b></div>' +
      '<div class="kv"><span>الغروب</span><b>' + (dl.sunset ? hourLabel(dl.sunset[0]) : '—') + '</b></div>' +
      '<div class="kv"><span>الضغط الجوي</span><b>' + (d.current && d.current.pressure_msl ? num(d.current.pressure_msl) + ' hPa' : '—') + '</b></div>' +
      '<div class="kv"><span>أعلى رياح</span><b>' + num(dl.wind_speed_10m_max[0]) + ' كم/س</b></div>' +
      '<div class="kv"><span>احتمال الأمطار</span><b>' + num(dl.precipitation_probability_max[0] || 0) + '%</b></div></div>' : '';
    var al = alertsFor(g.id);
    return {
      bar: { title: g.n, sub: g.r, back: true },
      html: heroHTML(g, d) + hoursHTML(g.id) + (al.length ? '<div class="sechead"><h3>تنبيهات</h3></div>' + al.slice(0, 3).map(alertHTML).join('') : '') +
        daysHTML(g.id) + facts +
        '<div class="banner info">' + ui('info') + '<span>البيانات من Open-Meteo وتتحدث كل ٢٠ دقيقة. التحذيرات الرسمية من الهيئة العامة للأرصاد الجوية.</span></div>',
      after: function () { if (!det) fetchDetail(g.id); }
    };
  };

  VIEWS.alerts = function () {
    var g = selGov();
    var al = alertsFor(g.id);
    var s = countrySummary();
    var body = al.length ? al.map(alertHTML).join('')
      : '<div class="empty"><div class="ico">' + ui('info') + '</div><b>مفيش تنبيهات في ' + esc(g.n) + '</b><p>مفيش حرارة شديدة أو أمطار أو رياح قوية في توقعات الأيام الجاية.</p></div>';
    var hottest = s ? '<div class="sechead"><h3>أعلى المحافظات حرارة النهاردة</h3></div><div class="card">' +
      D.govs.map(function (x) { var dd = govData(x.id); return { g: x, v: dd ? dd.daily.temperature_2m_max[0] : -99 }; })
        .sort(function (a, b) { return b.v - a.v; }).slice(0, 5).map(function (x) {
          return '<div class="lrow"><div class="g"><b>' + esc(x.g.n) + '</b><small>' + esc(x.g.r) + '</small></div><b style="color:var(--danger)">' + num(x.v) + '°</b></div>';
        }).join('') + '</div>' : '';
    return {
      bar: { title: 'التنبيهات', sub: esc(g.n) },
      html: body + hottest + '<div class="banner">' + ui('warn') + '<span>التنبيهات دي محسوبة تلقائي من التوقعات (حرارة، أمطار، رياح، برودة). التحذيرات الرسمية بتنشرها الهيئة العامة للأرصاد الجوية على صفحتها.</span></div>'
    };
  };

  /* ---------- map ---------- */
  var mapObj = null, radarLayer = null, radarTime = 0;
  function loadLeaflet(cb) {
    if (window.L) return cb();
    var css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'vendor/leaflet.css'; document.head.appendChild(css);
    var s = document.createElement('script'); s.src = 'vendor/leaflet.js'; s.onload = function () { cb(); }; s.onerror = function () { cb(new Error('leaflet')); };
    document.head.appendChild(s);
  }
  VIEWS.maps = function () {
    var g = selGov();
    return {
      bar: { title: 'خرائط الطقس', sub: 'رادار الأمطار والسحب' },
      html: '<div class="chips" style="margin-bottom:10px">' + D.govs.slice(0, 10).map(function (x) {
        return '<a class="chip ' + (x.id === g.id ? 'on' : '') + '" href="#/maps/' + x.id + '">' + esc(x.n) + '</a>';
      }).join('') + '</div>' +
        '<div class="mapwrap"><div id="map"></div><div class="mapnote" id="mapnote">بنحمّل الخريطة…</div></div>' +
        '<div class="legend"><span><i style="background:#4FC3F7"></i>أمطار خفيفة</span><span><i style="background:#29B6F6"></i>متوسطة</span><span><i style="background:#FFB300"></i>غزيرة</span><span><i style="background:#C62828"></i>شديدة</span></div>' +
        '<div class="banner info" style="margin-top:12px">' + ui('info') + '<span>الخريطة من OpenStreetMap، وطبقة الرادار من RainViewer (آخر تحديث للرادار كل ١٠ دقايق تقريباً).</span></div>',
      after: function () {
        loadLeaflet(function (err) {
          var note = $('#mapnote');
          if (err || !window.L) { if (note) note.textContent = 'الخريطة مش متاحة دلوقتي'; return; }
          if (mapObj) { mapObj.remove(); mapObj = null; }
          mapObj = L.map('map', { zoomControl: true, attributionControl: false }).setView([g.lat, g.lon], 7);
          L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 12, attribution: 'OpenStreetMap' }).addTo(mapObj);
          L.circleMarker([g.lat, g.lon], { radius: 7, color: '#0B4F9E', weight: 3, fillColor: '#fff', fillOpacity: 1 }).addTo(mapObj);
          fetch('https://api.rainviewer.com/public/weather-maps.json').then(function (r) { return r.json(); }).then(function (j) {
            var past = (j.radar && j.radar.past) || [];
            var last = past[past.length - 1];
            if (!last) throw new Error('no radar');
            radarTime = last.time;
            radarLayer = L.tileLayer(j.host + last.path + '/256/{z}/{x}/{y}/4/1_1.png', { opacity: 0.65, maxZoom: 12 }).addTo(mapObj);
            if (note) note.textContent = 'رادار الأمطار · ' + hourLabel(new Date(radarTime * 1000).toISOString());
          }).catch(function () { if (note) note.textContent = 'طبقة الرادار مش متاحة دلوقتي'; });
        });
      }
    };
  };

  VIEWS.more = function () {
    var install = '<div class="card"><b style="display:block;margin-bottom:6px">تثبيت التطبيق</b>'
      + '<p class="small muted" style="margin:0 0 10px">ثبّت التطبيق على شاشة موبايلك، يفتح بضغطة واحدة زي أي تطبيق.</p>'
      + '<button class="btn btn-primary btn-block" data-act="install">' + ui('install') + 'ثبّت التطبيق</button>'
      + '<div id="install-help" class="small muted" style="margin-top:10px;line-height:1.9">'
      + '<b style="display:block;margin-bottom:4px;color:var(--b700)">لو مفيش نافذة تثبيت ظهرت</b>'
      + 'كروم على أندرويد: من علامة ⋮ فوق يمين ← «تثبيت التطبيق» أو «إضافة إلى الشاشة الرئيسية».<br>'
      + 'سفاري على الآيفون: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».</div></div>';
    var g = selGov();
    return {
      bar: { title: 'المزيد' },
      html: install +
        '<div class="card"><div class="lrow"><div class="g"><b>المحافظة الافتراضية</b><small>' + esc(g.n) + '</small></div><a class="small" href="#/govs" style="font-weight:700">تغيير</a></div>' +
        '<div class="lrow"><div class="g"><b>آخر تحديث للبيانات</b><small>' + (ST.at ? ago(ST.at) : 'لسه') + '</small></div><button class="btn btn-outline" style="height:36px;padding:0 12px;font-size:13px" data-act="refresh">تحديث</button></div>' +
        '<div class="lrow"><div class="g"><b>حالة الاتصال</b><small>' + (ST.online ? 'متصل' : 'بدون إنترنت') + '</small></div></div></div>' +
        '<div class="card"><b style="display:block;margin-bottom:6px">عن التطبيق</b>' +
        '<p class="small muted" style="margin:0 0 8px">تطبيق لمتابعة الطقس في محافظات مصر، معمول لمتابعي مجموعة الهيئة العامة للأرصاد الجوية المصرية. التطبيق تابع لمجموعة فيسبوك غير رسمية، ومش تابع للهيئة.</p>' +
        '<p class="small muted" style="margin:0">بيانات الطقس: Open-Meteo · الخريطة: OpenStreetMap · الرادار: RainViewer. البيانات والتحذيرات الرسمية دائماً من الهيئة العامة للأرصاد الجوية.</p></div>' +
        '<div class="card soon"><b style="display:block;margin-bottom:6px">قريباً</b><div class="small muted">حسابات الأعضاء · المسابقات · صور السحب والأمطار · عضو الأسبوع · نشرات الإدارة</div></div>' +
        '<div class="card"><b style="display:block;margin-bottom:6px">تواصل</b><div class="small muted" style="margin-bottom:6px">إدارة التطبيق والمجموعة</div><div class="small" dir="ltr" style="text-align:left;font-weight:700;color:var(--b700)">ahmedgooma696@gmail.com</div></div>'
    };
  };

  /* ---------- shell ---------- */
  var TABS = [
    { h: '#/', n: 'home', t: 'الرئيسية', i: 'home' },
    { h: '#/govs', n: 'govs', t: 'المحافظات', i: 'grid' },
    { h: '#/maps', n: 'maps', t: 'الخرائط', i: 'map' },
    { h: '#/alerts', n: 'alerts', t: 'التنبيهات', i: 'bell' },
    { h: '#/more', n: 'more', t: 'المزيد', i: 'more' }
  ];
  function parse() { var h = location.hash.replace(/^#\/?/, ''); R.p = h.split('/').filter(Boolean); R.name = R.p[0] || 'home'; }
  function tabHTML() {
    var on = { home: 'home', govs: 'govs', g: 'govs', maps: 'maps', alerts: 'alerts', more: 'more' }[R.name] || '';
    return '<div class="tabbar-in">' + TABS.map(function (t) {
      return '<a class="tab ' + (on === t.n ? 'on' : '') + '" href="' + t.h + '">' + ui(t.i) + '<span>' + t.t + '</span></a>';
    }).join('') + '</div>';
  }
  function barHTML(b) {
    b = b || {};
    var left = b.back ? '<button class="iconbtn" data-act="back" aria-label="رجوع">' + ui('back') + '</button>' : '';
    if (b.title) left += '<div style="flex:1;min-width:0"><h1>' + esc(b.title) + '</h1>' + (b.sub ? '<span class="sub">' + esc(b.sub) + '</span>' : '') + '</div>';
    else left += '<div class="brand"><div class="brand-mark" style="background:#fff;box-shadow:0 1px 4px rgba(10,62,120,.25);overflow:hidden"><img src="icons/emblem-256.png" alt="" style="width:100%;height:100%;object-fit:contain;padding:1px;border-radius:10px"></div><div style="min-width:0"><h1 class="long">الهيئة العامة للأرصاد الجوية المصرية</h1><span class="sub">طقس المحافظات لحظة بلحظة</span></div></div>';
    var right = '<button class="iconbtn" data-act="refresh" aria-label="تحديث">' + ui('refresh') + '</button>';
    return '<div class="appbar-in">' + left + right + '</div>';
  }
  var toastT;
  function toast(m) { var t = $('#toast'); t.textContent = m; t.className = 'toast show'; clearTimeout(toastT); toastT = setTimeout(function () { t.className = 'toast'; }, 2200); }
  function render() {
    parse();
    var v = (VIEWS[R.name] || VIEWS.home)();
    $('#appbar').innerHTML = barHTML(v.bar);
    $('#view').innerHTML = v.html || '';
    $('#tabbar').innerHTML = tabHTML();
    if (v.after) setTimeout(v.after, 0);
    window.scrollTo(0, 0);
  }
  var ACT = {
    back: function () { if (history.length > 1) history.back(); else location.hash = '#/'; },
    refresh: function () { fetchAll(); toast('بنحدّث البيانات…'); },
    install: function () { if (ST.installPrompt) { ST.installPrompt.prompt(); ST.installPrompt = null; }
      else { var h = document.getElementById('install-help'); if (h) { h.style.background = 'rgba(11,79,158,.06)'; h.style.borderRadius = '12px'; h.style.padding = '10px'; } } }
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest ? e.target.closest('[data-act]') : null;
    if (a && ACT[a.getAttribute('data-act')]) { e.preventDefault(); ACT[a.getAttribute('data-act')](a); }
  });
  window.addEventListener('hashchange', function () { if (R.name === 'maps' && mapObj) { mapObj.remove(); mapObj = null; } render(); });
  window.addEventListener('online', function () { ST.online = true; fetchAll(); });
  window.addEventListener('offline', function () { ST.online = false; render(); });
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); ST.installPrompt = e; });

  function boot() {
    var pref = ls(PREF, null);
    if (pref && pref.sel && D.gov(pref.sel)) ST.sel = pref.sel;
    var c = ls(CACHE, null);
    if (c && c.data) { ST.data = c.data; ST.at = c.at || 0; }
    D.govs.forEach(function (g) { var d = ls(CACHE + '.d.' + g.id, null); if (d) ST.detail[g.id] = d; });
    render();
    if (!ST.at || Date.now() - ST.at > TTL || !ST.data) fetchAll();
    /* ---------- شريط تثبيت عائم ---------- */
  (function () {
    var DK = 'arsad.install.dismissed';
    function standalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
    function dismissed() { try { return localStorage.getItem(DK) === '1'; } catch (e) { return false; } }
    function setDismissed() { try { localStorage.setItem(DK, '1'); } catch (e) { } }
    function showChip() {
      if (standalone() || dismissed() || document.getElementById('pwa-install')) return;
      var st = document.getElementById('pwa-style');
      if (!st) {
        st = document.createElement('style'); st.id = 'pwa-style';
        st.textContent = '#pwa-install{position:fixed;left:12px;bottom:78px;z-index:60;display:flex;flex-direction:column;align-items:flex-start;gap:8px;direction:rtl;max-width:56vw}'
          + '#pwa-install .btn{display:flex;align-items:center;gap:7px;height:42px;padding:0 15px;border-radius:14px;border:1px solid rgba(255,255,255,.3);background:#0B4F9E;color:#fff;font-size:14px;font-weight:800;font-family:inherit;box-shadow:0 8px 22px rgba(11,79,158,.45)}'
          + '#pwa-install .btn:active{transform:scale(.97)}'
          + '#pwa-install .btn svg{width:18px;height:18px;fill:none;stroke:#FFB300;stroke-width:2;stroke-linecap:round;stroke-linejoin:round}'
          + '#pwa-install .tip{max-width:250px;background:var(--surface);border:1px solid var(--line);border-radius:14px;padding:10px 12px;color:var(--ink2);font-size:12.5px;line-height:1.8;box-shadow:0 12px 28px rgba(10,18,28,.35)}'
          + '#pwa-install .tip b{display:block;font-size:13.5px;margin-bottom:4px;color:var(--b700)}'
          + '#pwa-install .x{position:absolute;top:-9px;right:-9px;width:23px;height:23px;border-radius:50%;background:var(--surface);border:1px solid var(--line);color:var(--muted);font-size:14px;line-height:1;display:grid;place-items:center;font-family:inherit}';
        document.head.appendChild(st);
      }
      var w = document.createElement('div'); w.id = 'pwa-install';
      var btn = document.createElement('button'); btn.className = 'btn'; btn.type = 'button';
      btn.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 4v10"/><path d="M8 10l4 4 4-4"/><path d="M5 18h14"/></svg><span>ثبّت التطبيق</span>';
      var tip = document.createElement('div'); tip.className = 'tip'; tip.style.display = 'none';
      tip.innerHTML = '<b>تثبيت على الشاشة الرئيسية</b>كروم: من ⋮ فوق يمين ← «تثبيت التطبيق».<br>سفاري: زر المشاركة ← «إضافة إلى الشاشة الرئيسية».';
      var x = document.createElement('button'); x.className = 'x'; x.type = 'button'; x.setAttribute('aria-label', 'إغلاق'); x.textContent = '×';
      x.onclick = function (ev) { ev.stopPropagation(); setDismissed(); w.remove(); };
      btn.onclick = function () {
        if (ST.installPrompt) { ST.installPrompt.prompt(); ST.installPrompt.userChoice && ST.installPrompt.userChoice.then(function (c) { if (c && c.outcome === 'accepted') w.remove(); }); ST.installPrompt = null; return; }
        tip.style.display = tip.style.display === 'none' ? 'block' : 'none';
      };
      w.appendChild(x); w.appendChild(btn); w.appendChild(tip);
      document.body.appendChild(w);
    }
    window.addEventListener('appinstalled', function () { setDismissed(); var w = document.getElementById('pwa-install'); if (w) w.remove(); });
    setTimeout(showChip, 2600);
  })();

  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(function () { });
    var sp = document.getElementById('splash');
    if (sp) { sp.classList.add('hide'); setTimeout(function () { if (sp.parentNode) sp.parentNode.removeChild(sp); }, 500); }
  }
  document.addEventListener('click', function (e) {
    var row = e.target.closest ? e.target.closest('a[href^="#/g/"]') : null;
    if (row) { var id = row.getAttribute('href').split('/')[2]; if (id && D.gov(id)) { ST.sel = id; lsSet(PREF, { sel: id }); } }
  }, true);
  boot();
})();
