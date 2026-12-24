/* ====== حسناتي 2.0 — القرآن الكريم: المصحف، البحث، التفسير، التلاوات، التحميل ====== */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H;
  var Cap = A.Cap, isNative = A.isNative;
  var FS = (Cap && Cap.Plugins && Cap.Plugins.Filesystem) || null;

  var Q = { meta: null, text: {}, taf: {}, audio: null, index: null, listTab: 'surahs', q: '' };
  var PAD = function (n) { return ('00' + n).slice(-3); };

  /* ---------- مودال ---------- */
  function openModal(html) {
    var back = $('#modalBack'), modal = $('#modal');
    modal.innerHTML = html;
    back.classList.add('show');
    back.onclick = function (e) { if (e.target === back) closeModal(); };
  }
  function closeModal() { var b = $('#modalBack'); if (b) b.classList.remove('show'); }
  A.modal = openModal; A.closeModal = closeModal;

  /* ---------- الحالة ---------- */
  function st() {
    if (!S.quran) S.quran = { bookmark: null, font: 1, reciter: 7, tafsir: false, done: {}, dl: {} };
    if (!S.quran.dl) S.quran.dl = {};
    if (!S.quran.done) S.quran.done = {};
    if (!S.quran.font) S.quran.font = 1;
    return S.quran;
  }

  /* ---------- تحميل البيانات ---------- */
  function getJSON(url) {
    return fetch(url).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function meta() {
    if (Q.meta) return Promise.resolve(Q.meta);
    return getJSON('quran/surahs.json').then(function (m) { Q.meta = m; return m; });
  }
  function textOf(n) {
    if (Q.text[n]) return Promise.resolve(Q.text[n]);
    return getJSON('quran/text/' + PAD(n) + '.json').then(function (d) { Q.text[n] = d; return d; });
  }
  function tafOf(n) {
    if (Q.taf[n]) return Promise.resolve(Q.taf[n]);
    return getJSON('quran/tafsir/' + PAD(n) + '.json').then(function (d) { Q.taf[n] = d; return d; });
  }
  function audioOf() {
    if (Q.audio) return Promise.resolve(Q.audio);
    return getJSON('quran/audio.json').then(function (d) { Q.audio = d; return d; });
  }
  function reciters() {
    return audioOf().then(function (d) { return d.reciters; });
  }
  function reciterById(id) {
    var r = (Q.audio && Q.audio.reciters) || [];
    for (var i = 0; i < r.length; i++) if (r[i].id === Number(id)) return r[i];
    return r[0] || null;
  }

  /* ---------- أدوات نصية ---------- */
  function norm(s) {
    return String(s)
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g, '')
      .replace(/[ٱأإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه')
      .replace(/ؤ/g, 'و').replace(/ئ/g, 'ي').replace(/ء/g, '')
      .replace(/[^\u0621-\u064A\u0660-\u0669 ]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function surahName(n) {
    var m = Q.meta || [];
    for (var i = 0; i < m.length; i++) if (m[i].n === Number(n)) return m[i].name;
    return 'سورة ' + n;
  }
  function surahMeta(n) {
    var m = Q.meta || [];
    for (var i = 0; i < m.length; i++) if (m[i].n === Number(n)) return m[i];
    return null;
  }
  function mb(bytes) { return (Math.round(bytes / 104857.6) / 10).toFixed(1) + ' م.ب'; }

  /* ---------- صوت: تحميل وتشغيل ---------- */
  var audioEl = null, cur = null; // {n, rid, url}
  function dlKey(rid, n) { return rid + ':' + n; }
  function dlPath(rid, n) { return 'quran/' + rid + '-' + PAD(n) + '.mp3'; }

  function remoteUrl(rid, n) {
    var r = reciterById(rid);
    if (!r) return '';
    var e = r.u[n - 1];
    return e ? e[0] : '';
  }
  function isDownloaded(rid, n) { return !!st().dl[dlKey(rid, n)]; }

  function localUri(rid, n) {
    var p = dlPath(rid, n);
    if (!FS) return Promise.resolve('');
    return FS.getUri({ path: p, directory: 'DATA' }).then(function (r) {
      return Cap.convertFileSrc(r.uri);
    }).catch(function () { return ''; });
  }

  function playUrlFor(rid, n) {
    if (isDownloaded(rid, n)) {
      return localUri(rid, n).then(function (u) {
        if (u) return u;
        return remoteUrl(rid, n);
      });
    }
    return Promise.resolve(remoteUrl(rid, n));
  }

  function ensureAudioEl() {
    if (!audioEl) {
      audioEl = new Audio();
      audioEl.preload = 'none';
      audioEl.addEventListener('timeupdate', paintPlayer);
      audioEl.addEventListener('loadedmetadata', paintPlayer);
      audioEl.addEventListener('ended', function () { paintPlayer(); });
      audioEl.addEventListener('error', function () {
        A.toast('مش قادر يشغّل التلاوة — اتأكد من النت');
      });
    }
    return audioEl;
  }

  function playSurah(n, fromAyah) {
    var rid = Number(st().reciter);
    return playUrlFor(rid, n).then(function (url) {
      if (!url) { A.toast('التلاوة دي مش متاحة'); return; }
      var el = ensureAudioEl();
      if (cur && cur.n === n && cur.rid === rid && !el.paused) { el.pause(); paintPlayer(); return; }
      if (!cur || cur.url !== url) {
        cur = { n: n, rid: rid, url: url };
        el.src = url;
      }
      el.play().then(function () { paintPlayer(); }).catch(function () { A.toast('دوس تشغيل تاني'); });
    });
  }
  function togglePlay() {
    if (!cur) return;
    var el = ensureAudioEl();
    if (el.paused) el.play().catch(function () { }); else el.pause();
    paintPlayer();
  }
  function stopPlay() {
    if (audioEl) { try { audioEl.pause(); } catch (e) { } }
    cur = null;
    paintPlayer();
  }
  function fmtSec(s) {
    if (!isFinite(s) || s < 0) s = 0;
    var m = Math.floor(s / 60), x = Math.floor(s % 60);
    return H.ar(m) + ':' + (x < 10 ? '٠' + H.ar(x) : H.ar(x));
  }

  function paintPlayer() {
    var bar = $('#qplayer');
    if (!bar) return;
    if (!cur) { bar.classList.remove('on'); return; }
    bar.classList.add('on');
    var el = ensureAudioEl();
    var playing = !el.paused;
    $('#qpName').textContent = surahName(cur.n);
    $('#qpRec').textContent = (reciterById(cur.rid) || {}).name || '';
    $('#qpBtn').innerHTML = playing ? A.icon('pause', 20) : A.icon('play', 20);
    var dur = el.duration || 0, pos = el.currentTime || 0;
    var rng = $('#qpRange');
    if (rng) { rng.max = Math.round(dur) || 0; rng.value = Math.round(pos) || 0; }
    var t = $('#qpTime');
    if (t) t.textContent = fmtSec(pos) + ' / ' + fmtSec(dur);
    var dl = $('#qpDl');
    if (dl) {
      var on = isDownloaded(cur.rid, cur.n);
      dl.innerHTML = on ? A.icon('check', 18) : A.icon('download', 18);
      dl.setAttribute('title', on ? 'متاحة أوفلاين' : 'حمّل السورة');
    }
  }

  /* ---------- تحميل ---------- */
  var dlListener = null;
  function progressBus() {
    if (!FS || !FS.addListener) return;
    if (!dlListener) {
      dlListener = FS.addListener('progress', function (p) {
        if (!p || !p.url) return;
        var cb = progressBus.handlers[p.url];
        if (cb) cb(p);
      });
      progressBus.handlers = {};
    }
  }
  function downloadSurah(rid, n) {
    var url = remoteUrl(rid, n);
    if (!url) { A.toast('مفيش رابط لهذه التلاوة'); return Promise.resolve(false); }
    if (!FS) { A.toast('التحميل متاح في نسخة الأندرويد'); return Promise.resolve(false); }
    var path = dlPath(rid, n);
    A.toast('بدأ تحميل ' + surahName(n) + '…');
    progressBus();
    return FS.downloadFile({ url: url, path: path, directory: 'DATA', progress: true })
      .then(function (res) {
        return FS.stat({ path: path, directory: 'DATA' }).then(function (info) {
          return (info && info.size) || 0;
        }).catch(function () { return 0; });
      })
      .then(function (size) {
        st().dl[dlKey(rid, n)] = { sz: size, ts: Date.now() };
        A.save();
        A.toast('تم تحميل ' + surahName(n) + ' — تشتغل من غير نت');
        paintPlayer(); paintDl();
        return true;
      })
      .catch(function (e) {
        A.toast('التحميل فشل — جرّب تاني');
        return false;
      });
  }
  function deleteDownload(key) {
    var parts = key.split(':'), rid = Number(parts[0]), n = Number(parts[1]);
    var done = function () {
      delete st().dl[key]; A.save(); paintDl();
      A.toast('تم حذف التلاوة');
    };
    if (!FS) return done();
    FS.deleteFile({ path: dlPath(rid, n), directory: 'DATA' }).then(done).catch(done);
  }

  /* ---------- شاشة القرآن: قائمة السور + بحث + تحميلات ---------- */
  function renderList() {
    var el = $('#scr-quran');
    var q = st();
    el.innerHTML =
      '<div class="qhead">' +
        '<div class="qhead-t">القرآن الكريم</div>' +
        '<div class="qhead-s">١١٤ سورة — نص عثماني وتفسير الميسر — يشتغل أوفلاين</div>' +
      '</div>' +
      (q.bookmark ? '<div class="card qcont" id="qCont">' +
        '<div class="qcont-l"><small>متابعة القراءة</small><b>' + surahName(q.bookmark.s) + ' — آية ' + H.ar(q.bookmark.a) + '</b></div>' +
        '<button class="btn gold" id="qContBtn">افتح</button></div>' : '') +
      '<div class="card tight">' +
        '<div class="qsearch"><input id="qSearch" type="search" placeholder="ابحث في القرآن…" value="' + (Q.q || '') + '">' +
        '<button class="btn ghost" id="qSearchBtn">بحث</button></div>' +
        '<div class="qtabs">' +
          '<button data-qtab="surahs" class="' + (Q.listTab === 'surahs' ? 'on' : '') + '">السور</button>' +
          '<button data-qtab="khatma" class="' + (Q.listTab === 'khatma' ? 'on' : '') + '">الختمة</button>' +
          '<button data-qtab="dl" class="' + (Q.listTab === 'dl' ? 'on' : '') + '">التحميلات</button>' +
        '</div>' +
      '</div>' +
      '<div id="qBody"></div>';

    Array.prototype.forEach.call(el.querySelectorAll('[data-qtab]'), function (b) {
      b.onclick = function () { Q.listTab = b.getAttribute('data-qtab'); renderList(); };
    });
    var sb = $('#qSearchBtn');
    if (sb) sb.onclick = function () { doSearch($('#qSearch').value); };
    var si = $('#qSearch');
    if (si) {
      si.onkeydown = function (e) { if (e.key === 'Enter') doSearch(this.value); };
    }
    if ($('#qContBtn')) $('#qContBtn').onclick = function () { openSurah(q.bookmark.s, q.bookmark.a); };
    if (Q.listTab === 'surahs') paintSurahs();
    else if (Q.listTab === 'khatma') paintKhatma();
    else paintDl();
  }

  function paintSurahs() {
    meta().then(function (m) {
      var q = norm(Q.q || '');
      var html = '<div class="card tight">';
      m.forEach(function (s) {
        if (q && norm(s.name).indexOf(q) < 0 && String(s.n) !== Q.q.trim()) return;
        var done = st().dl[dlKey(Number(st().reciter), s.n)];
        html += '<div class="srow" data-surah="' + s.n + '">' +
          '<span class="snum">' + H.ar(s.n) + '</span>' +
          '<span class="slb"><b>' + s.name + '</b><small>' + s.type + ' • ' + H.ar(s.ayahs) + ' آية</small></span>' +
          (done ? '<span class="sdl">' + A.icon('check', 16) + '</span>' : '') +
          '</div>';
      });
      html += '</div>';
      $('#qBody').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('[data-surah]'), function (n) {
        n.onclick = function () { openSurah(Number(n.getAttribute('data-surah'))); };
      });
    });
  }

  function doSearch(term) {
    Q.q = term || '';
    if (!Q.q.trim()) { renderList(); return; }
    $('#qBody').innerHTML = '<div class="card"><div class="note">بيدوّر…</div></div>';
    loadIndex().then(function (idx) {
      var q = norm(Q.q);
      var words = q.split(' ').filter(Boolean);
      var out = [];
      for (var i = 0; i < idx.length && out.length < 300; i++) {
        var t = idx[i][2], ok = true;
        for (var w = 0; w < words.length; w++) { if (t.indexOf(words[w]) < 0) { ok = false; break; } }
        if (ok) out.push(idx[i]);
      }
      var html = '<div class="card tight"><div class="qres">' + H.ar(out.length) + ' نتيجة' +
        (out.length >= 300 ? ' (أول ٣٠٠)' : '') + '</div>';
      if (!out.length) html += '<div class="note">مفيش نتيجة. جرّب كلمة أقصر أو بدون تشكيل.</div>';
      html += '</div>';
      if (out.length) {
        html += '<div class="card tight">';
        out.forEach(function (r) {
          html += '<div class="qres-row" data-res="' + r[0] + ':' + r[1] + '">' +
            '<div class="qres-h">' + surahName(r[0]) + ' • آية ' + H.ar(r[1]) + '</div>' +
            '<div class="qres-t" id="rt-' + r[0] + '-' + r[1] + '"></div></div>';
        });
        html += '</div>';
      }
      $('#qBody').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('[data-res]'), function (n) {
        n.onclick = function () {
          var p = n.getAttribute('data-res').split(':');
          openSurah(Number(p[0]), Number(p[1]));
        };
      });
      // امتلاء نص النتائج
      var shown = {};
      out.forEach(function (r) {
        if (shown[r[0]]) return;
        shown[r[0]] = 1;
        textOf(r[0]).then(function (d) {
          out.filter(function (x) { return x[0] === r[0]; }).forEach(function (x) {
            var e = document.getElementById('rt-' + x[0] + '-' + x[1]);
            if (e) e.textContent = d.a[x[1] - 1] || '';
          });
        });
      });
    }).catch(function () {
      $('#qBody').innerHTML = '<div class="card"><div class="note">مش قادر يفتح الفهرس — جرّب تاني.</div></div>';
    });
  }

  function loadIndex() {
    if (Q.index) return Promise.resolve(Q.index);
    if (window.QSEARCH) { Q.index = window.QSEARCH; return Promise.resolve(Q.index); }
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = 'quran/search.js';
      s.onload = function () { Q.index = window.QSEARCH || []; res(Q.index); };
      s.onerror = rej;
      document.body.appendChild(s);
    });
  }

  function paintKhatma() {
    meta().then(function (m) {
      var done = st().done || {}, total = 0, read = 0;
      m.forEach(function (s) {
        total += s.ayahs;
        read += Math.min(done[s.n] || 0, s.ayahs);
      });
      var pct = Math.round(read / total * 1000) / 10;
      var html = '<div class="card"><h2>ختمة القرآن</h2>' +
        '<button class="btn gold block" id="kPlan" style="margin-bottom:10px">خطة الختمة وتقسيم الأجزاء</button>' +
        '<div class="kbar"><div class="kbar-in" style="width:' + pct + '%"></div></div>' +
        '<div class="note">خلصت ' + H.ar(read) + ' آية من ' + H.ar(total) + ' — ' + H.ar(pct) + '%</div>' +
        '<div class="spacer-b"></div>' +
        '<button class="btn block" id="kReset">ابدأ ختمة جديدة</button>' +
        '<div class="note" style="margin-top:8px">الختمة بتتحسب لوحدها من آخر آية وصلت لها في كل سورة.</div></div>';
      html += '<div class="card tight"><h2>السور اللي بدأتها</h2>';
      var any = false;
      m.forEach(function (s) {
        var d = done[s.n] || 0;
        if (!d) return;
        any = true;
        html += '<div class="srow" data-surah="' + s.n + '"><span class="snum">' + H.ar(s.n) + '</span>' +
          '<span class="slb"><b>' + s.name + '</b><small>وصلت للآية ' + H.ar(d) + ' من ' + H.ar(s.ayahs) + '</small></span></div>';
      });
      if (!any) html += '<div class="note">لسه مبدأتش. افتح أي سورة وهيتسجل موضعك.</div>';
      html += '</div>';
      $('#qBody').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('[data-surah]'), function (n) {
        n.onclick = function () { openSurah(Number(n.getAttribute('data-surah'))); };
      });
      var kp = $('#kPlan');
      if (kp) kp.onclick = function () { A.go('khatma'); };
      var r = $('#kReset');
      if (r) r.onclick = function () {
        st().done = {}; A.save(); A.toast('بدأت ختمة جديدة'); paintKhatma();
      };
    });
  }

  function paintDl() {
    var q = st(), keys = Object.keys(q.dl);
    var total = 0;
    keys.forEach(function (k) { total += (q.dl[k].sz || 0); });
    var html = '<div class="card"><h2>التلاوات المحمّلة</h2>' +
      '<div class="note">' + (keys.length ? H.ar(keys.length) + ' سورة — ' + mb(total) : 'مفيش تلاوات محمّلة') + '</div>' +
      '<div class="note" style="margin-top:6px">القارئ الحالي: ' + ((reciterById(q.reciter) || {}).name || '') + '</div>' +
      '<div class="spacer-b"></div><button class="btn ghost block" id="dlRec">تغيير القارئ</button></div>';
    if (keys.length) {
      html += '<div class="card tight">';
      keys.sort().forEach(function (k) {
        var p = k.split(':');
        html += '<div class="srow"><span class="snum">' + A.icon('download', 16) + '</span>' +
          '<span class="slb"><b>' + surahName(Number(p[1])) + '</b><small>' + mb(q.dl[k].sz || 0) + '</small></span>' +
          '<button class="btn ghost" data-del="' + k + '" style="padding:6px 12px;font-size:.75rem">حذف</button></div>';
      });
      html += '</div>';
      html += '<div class="card"><button class="btn ghost block" id="dlClear">حذف كل التحميلات</button></div>';
    }
    $('#qBody').innerHTML = html;
    if ($('#dlRec')) $('#dlRec').onclick = openReciters;
    Array.prototype.forEach.call(document.querySelectorAll('[data-del]'), function (b) {
      b.onclick = function () { deleteDownload(b.getAttribute('data-del')); };
    });
    var cl = $('#dlClear');
    if (cl) cl.onclick = function () {
      Object.keys(st().dl).forEach(function (k) { deleteDownload(k); });
    };
  }

  /* ---------- اختيار القارئ ---------- */
  function openReciters() {
    reciters().then(function (list) {
      var html = '<h3>اختر القارئ</h3><div class="rlist">';
      list.forEach(function (r) {
        var on = Number(st().reciter) === r.id;
        html += '<div class="srow' + (on ? ' on' : '') + '" data-rid="' + r.id + '">' +
          '<span class="snum">' + (on ? A.icon('check', 16) : A.icon('mic', 16)) + '</span>' +
          '<span class="slb"><b>' + r.name + '</b><small>المصحف كامل — ' + H.ar(114) + ' سورة</small></span></div>';
      });
      html += '</div>';
      A.modal(html);
      Array.prototype.forEach.call(document.querySelectorAll('[data-rid]'), function (n) {
        n.onclick = function () {
          st().reciter = Number(n.getAttribute('data-rid')); A.save();
          A.closeModal(); A.toast('اتغيّر القارئ');
          if (cur) stopPlay();
          renderList();
        };
      });
    });
  }

  /* ---------- شاشة السورة ---------- */
  var reader = { n: 0, target: 0 };
  function openSurah(n, ayah) {
    reader.n = Number(n); reader.target = Number(ayah || 0);
    A.go('surah');
  }

  function renderSurah() {
    var n = reader.n;
    var el = $('#scr-surah');
    var q = st();
    el.innerHTML = '<div class="qload">بيفتح السورة…</div>';
    Promise.all([meta(), textOf(n), q.tafsir ? tafOf(n) : Promise.resolve(null)]).then(function (res) {
      var m = surahMeta(n), d = res[1], taf = res[2];
      var html = '';
      html += '<div class="qnav"><button class="icon-btn" id="qBack">' + A.icon('back', 20) + '</button>' +
        '<div class="qnav-t"><b>' + (m ? m.name : '') + '</b><small>' + (m ? m.type + ' • ' + H.ar(m.ayahs) + ' آية' : '') + '</small></div>' +
        '<button class="icon-btn" id="qFont">' + A.icon('type', 20) + '</button></div>';

      html += '<div class="qtafbar">' +
        '<button class="btn ghost' + (q.tafsir ? ' on' : '') + '" id="qTafBtn">' + (q.tafsir ? 'إخفاء التفسير' : 'التفسير الميسر') + '</button>' +
        '<button class="btn ghost" id="qPlayBtn">' + A.icon('play', 16) + ' تلاوة</button>' +
        '<button class="btn ghost" id="qDlBtn">' + A.icon('download', 16) + ' تحميل</button>' +
        '</div>';

      if (d.b) html += '<div class="basmala">' + d.b + '</div>';
      if (taf && taf.intro) {
        html += '<details class="qintro"><summary>تعريف السورة</summary><div>' + taf.intro.replace(/\n/g, '<br>') + '</div></details>';
      }
      html += '<div class="ayat" id="ayat" style="font-size:' + (1.28 * q.font).toFixed(2) + 'rem">';
      for (var i = 0; i < d.a.length; i++) {
        html += '<div class="ayah" id="ay-' + (i + 1) + '" data-ay="' + (i + 1) + '">' +
          '<span class="atext">' + d.a[i] + '</span>' +
          '<span class="anum">' + H.ar(i + 1) + '</span>' +
          (taf && taf.a[i] ? '<div class="ataf">' + taf.a[i].replace(/\n/g, '<br>') + '</div>' : '') +
          '</div>';
      }
      html += '</div>';
      html += '<div class="card tight qend">' +
        '<button class="btn block" id="qNext">' + (n < 114 ? 'السورة التالية: ' + surahName(n + 1) : 'خلص القرآن') + '</button>' +
        '<div class="spacer-b"></div>' +
        '<button class="btn ghost block" id="qPrev">' + (n > 1 ? 'السابقة: ' + surahName(n - 1) : '') + '</button></div>';
      el.innerHTML = html;

      $('#qBack').onclick = function () { A.go('quran'); };
      $('#qFont').onclick = openFont;
      $('#qTafBtn').onclick = function () { st().tafsir = !st().tafsir; A.save(); renderSurah(); };
      $('#qPlayBtn').onclick = function () { playSurah(n); };
      $('#qDlBtn').onclick = function () {
        var rid = Number(st().reciter);
        if (isDownloaded(rid, n)) { A.toast('السورة محمّلة بالفعل — تشتغل من غير نت'); return; }
        downloadSurah(rid, n).then(function () { renderSurah(); });
      };
      $('#qNext').onclick = function () { if (n < 114) openSurah(n + 1); };
      if ($('#qPrev')) $('#qPrev').onclick = function () { if (n > 1) openSurah(n - 1); };

      Array.prototype.forEach.call(el.querySelectorAll('.ayah'), function (a) {
        a.onclick = function () { ayahSheet(Number(a.getAttribute('data-ay')), d.a[Number(a.getAttribute('data-ay')) - 1]); };
      });

      // استكمال من موضع محفوظ
      if (reader.target) {
        var t = document.getElementById('ay-' + reader.target);
        if (t) {
          setTimeout(function () {
            t.scrollIntoView({ block: 'center' });
            t.classList.add('flash');
            setTimeout(function () { t.classList.remove('flash'); }, 2400);
          }, 80);
        }
        reader.target = 0;
      }
      // تسجيل الموضع
      trackScroll(n);
    }).catch(function () {
      el.innerHTML = '<div class="card"><div class="note">مش قادر يفتح السورة — اقفل التطبيق وافتحه تاني.</div></div>';
    });
  }

  function trackScroll(n) {
    var ticking = false;
    var onScroll = function () {
      if (ticking) return;
      ticking = true;
      setTimeout(function () {
        ticking = false;
        var nodes = document.querySelectorAll('#ayat .ayah');
        var best = 1;
        for (var i = 0; i < nodes.length; i++) {
          var r = nodes[i].getBoundingClientRect();
          if (r.top < 160) best = Number(nodes[i].getAttribute('data-ay'));
          else break;
        }
        var q = st();
        q.bookmark = { s: n, a: best, ts: Date.now() };
        if (best > (q.done[n] || 0)) q.done[n] = best;
        A.save();
      }, 400);
    };
    window.onscroll = onScroll;
  }

  function openFont() {
    var q = st();
    var html = '<h3>حجم الخط</h3><div class="note">حجم نص القرآن: ' + H.ar(Math.round(q.font * 100)) + '%</div>' +
      '<div class="frow"><button class="btn ghost" id="fMinus">أصغر</button>' +
      '<button class="btn ghost" id="fPlus">أكبر</button></div>';
    A.modal(html);
    $('#fMinus').onclick = function () {
      q.font = Math.max(0.8, Math.round((q.font - 0.1) * 10) / 10); A.save(); A.closeModal(); renderSurah();
    };
    $('#fPlus').onclick = function () {
      q.font = Math.min(2, Math.round((q.font + 0.1) * 10) / 10); A.save(); A.closeModal(); renderSurah();
    };
  }

  function ayahSheet(ay, txt) {
    var n = reader.n;
    var html = '<h3>' + surahName(n) + ' — آية ' + H.ar(ay) + '</h3>' +
      '<div class="asheet">' + txt + '</div>' +
      '<div class="frow">' +
      '<button class="btn ghost" id="ayCopy">نسخ</button>' +
      '<button class="btn ghost" id="ayShare">مشاركة</button>' +
      '<button class="btn ghost" id="ayBook">حفظ الموضع</button>' +
      '</div>';
    A.modal(html);
    var full = txt + ' — [' + surahName(n) + ': ' + ay + ']';
    $('#ayCopy').onclick = function () {
      if (A.copyText) A.copyText(full); else { try { navigator.clipboard.writeText(full); } catch (e) { } }
      closeModal();
    };
    $('#ayShare').onclick = function () {
      if (A.shareText) A.shareText(full);
      closeModal();
    };
    $('#ayBook').onclick = function () {
      st().bookmark = { s: n, a: ay, ts: Date.now() };
      if (ay > (st().done[n] || 0)) st().done[n] = ay;
      A.save(); A.closeModal(); A.toast('اتحفظ الموضع');
    };
  }

  /* ---------- شريط المشغّل ---------- */
  function playerHtml() {
    return '<div id="qplayer" class="qplayer">' +
      '<button class="qp-btn" id="qpBtn">' + A.icon('play', 20) + '</button>' +
      '<div class="qp-mid"><b id="qpName"></b><small id="qpRec"></small>' +
      '<input type="range" id="qpRange" min="0" max="0" value="0"></div>' +
      '<button class="qp-btn" id="qpDl">' + A.icon('download', 18) + '</button>' +
      '<span class="qp-time" id="qpTime">٠:٠٠</span>' +
      '</div>';
  }

  /* ---------- التنصيب ---------- */
  A.render = A.render || {};
  A.render.quran = function () {
    renderList();
    if (!$('#qplayer')) document.body.insertAdjacentHTML('beforeend', playerHtml());
    var b = $('#qpBtn'); if (b) b.onclick = togglePlay;
    var d = $('#qpDl'); if (d) d.onclick = function () {
      if (!cur) return;
      if (isDownloaded(cur.rid, cur.n)) { A.toast('محملة بالفعل'); return; }
      downloadSurah(cur.rid, cur.n);
    };
    var r = $('#qpRange'); if (r) r.oninput = function () {
      if (audioEl) audioEl.currentTime = Number(this.value);
    };
    paintPlayer();
  };
  A.render.surah = function () {
    renderSurah();
    if (!$('#qplayer')) document.body.insertAdjacentHTML('beforeend', playerHtml());
    var b = $('#qpBtn'); if (b) b.onclick = togglePlay;
    var d = $('#qpDl'); if (d) d.onclick = function () {
      if (!cur) return;
      if (isDownloaded(cur.rid, cur.n)) { A.toast('محملة بالفعل'); return; }
      downloadSurah(cur.rid, cur.n);
    };
    var r = $('#qpRange'); if (r) r.oninput = function () {
      if (audioEl) audioEl.currentTime = Number(this.value);
    };
    paintPlayer();
  };
  A.quran = { openSurah: openSurah, reciters: reciters, playSurah: playSurah, stop: stopPlay };

  /* زر الرجوع في أندرويد */
  if (isNative && Cap.Plugins && Cap.Plugins.App) {
    Cap.Plugins.App.addListener('backButton', function () {
      var act = document.querySelector('.screen.active');
      var id = act ? act.id.replace('scr-', '') : 'home';
      var back = $('#modalBack');
      if (back && back.classList.contains('show')) { closeModal(); return; }
      if (id === 'surah') { A.go('quran'); return; }
      if (id !== 'home') { A.go('home'); return; }
      Cap.Plugins.App.exitApp();
    });
  }
})();
