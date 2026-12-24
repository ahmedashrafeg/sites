/* ====== حسناتي 2.0 — المكتبة الإسلامية + الورد اليومي + خطة الختمة ====== */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H;

  var LIB = { hadiths: null, stories: null, juz: null, tab: 'hadiths', group: 'picks' };

  function getJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function hadiths() { if (LIB.hadiths) return Promise.resolve(LIB.hadiths); return getJSON('lib/hadiths.json').then(function (d) { LIB.hadiths = d; return d; }); }
  function stories() { if (LIB.stories) return Promise.resolve(LIB.stories); return getJSON('lib/stories.json').then(function (d) { LIB.stories = d; return d; }); }
  function juzs() { if (LIB.juz) return Promise.resolve(LIB.juz); return getJSON('lib/juz.json').then(function (d) { LIB.juz = d; return d; }); }

  /* ياخد متن الحديث ويشيل السند للعرض المختصر */
  var DIAC = /[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g;
  function bare(w) {
    return w.replace(DIAC, '').replace(/[\u066B\u066C\u060C\u061B:،؛.\"\u00AB\u00BB]/g, '');
  }
  function matn(t) {
    var words = t.split(/\s+/);
    var skip = { 'الله': 1, 'صلى': 1, 'عليه': 1, 'وسلم': 1, 'ﷺ': 1, 'يقول': 1, 'قال': 1, 'انه': 1, 'أنه': 1, 'ان': 1, 'أن': 1 };
    var at = -1;
    for (var i = 0; i < words.length; i++) {
      var b = bare(words[i]);
      if (b === 'رسول' || b === 'النبي' || b === 'النبي') at = i;
    }
    if (at < 0) return t;
    var j = at + 1;
    while (j < words.length && (skip[bare(words[j])] || skip[words[j]])) j++;
    var tail = words.slice(j).join(' ');
    tail = tail.replace(/^[\s:،؛\-]+/, '');
    return tail.length > 30 ? tail : t;
  }
  function modal(html) { A.modal(html); }
  function close() { A.closeModal(); }

  /* ---------------- المكتبة ---------------- */
  function renderLibrary() {
    var el = $('#scr-library');
    el.innerHTML =
      '<div class="qhead"><div class="qhead-t">المكتبة الإسلامية</div>' +
      '<div class="qhead-s">أحاديث صحيحة • قصص الأنبياء • السيرة النبوية</div></div>' +
      '<div class="card tight"><div class="qtabs">' +
        '<button data-ltab="hadiths" class="' + (LIB.tab === 'hadiths' ? 'on' : '') + '">الأحاديث</button>' +
        '<button data-ltab="stories" class="' + (LIB.tab === 'stories' ? 'on' : '') + '">قصص الأنبياء</button>' +
        '<button data-ltab="seerah" class="' + (LIB.tab === 'seerah' ? 'on' : '') + '">السيرة</button>' +
      '</div></div>' +
      '<div id="libBody"><div class="qload">بيحمّل…</div></div>';
    Array.prototype.forEach.call(el.querySelectorAll('[data-ltab]'), function (b) {
      b.onclick = function () { LIB.tab = b.getAttribute('data-ltab'); renderLibrary(); };
    });
    if (LIB.tab === 'hadiths') paintHadiths();
    else if (LIB.tab === 'stories') paintStories();
    else paintSeerah();
  }

  function paintHadiths() {
    hadiths().then(function (d) {
      var html = '<div class="card tight"><div class="pill-row">';
      d.groups.forEach(function (g) {
        html += '<button class="pill' + (LIB.group === g.id ? ' on' : '') + '" data-lgroup="' + g.id + '">' + g.name + '</button>';
      });
      html += '</div></div>';
      var g = d.groups.filter(function (x) { return x.id === LIB.group; })[0] || d.groups[0];
      html += '<div class="card tight">';
      g.items.forEach(function (it, i) {
        var txt = it.text || it.t || '';
        html += '<div class="list-item" data-hadith="' + g.id + ':' + i + '">' +
          '<span class="em">' + A.icon('book', 18) + '</span>' +
          '<span class="lb">' + (it.topic ? '<b>' + it.topic + '</b><br>' : '') +
          '<small class="hint" style="font-size:.78rem">' + matn(txt).slice(0, 120) + '…</small></span>' +
          '<span class="chev">' + (it.num ? '#' + H.ar(it.num) : '') + '</span></div>';
      });
      html += '</div>';
      $('#libBody').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('[data-lgroup]'), function (b) {
        b.onclick = function () { LIB.group = b.getAttribute('data-lgroup'); paintHadiths(); };
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-hadith]'), function (n) {
        n.onclick = function () {
          var p = n.getAttribute('data-hadith').split(':');
          var grp = d.groups.filter(function (x) { return x.id === p[0]; })[0];
          showHadith(grp, grp.items[Number(p[1])]);
        };
      });
    });
  }

  function showHadith(group, it) {
    var src = '';
    if (group.id === 'nawawi') src = 'الأربعون النووية — الحديث ' + H.ar(it.num);
    else if (group.id === 'qudsi') src = 'الأحاديث القدسية — الحديث ' + H.ar(it.num);
    else src = it.src + ' — حديث رقم ' + H.ar(it.num) + (it.sec && !/[A-Za-z]/.test(it.sec) ? ' • ' + it.sec : '');
    var fullText = (it.text || it.t);
    var body = matn(fullText);
    modal('<h3>' + (it.topic || group.name) + '</h3>' +
      '<div class="hbody">' + body.replace(/\n/g, '<br>') + '</div>' +
      '<details class="qintro" style="margin-bottom:8px"><summary>السند كامل</summary><div>' + fullText.replace(/\n/g, '<br>') + '</div></details>' +
      '<div class="note">' + src + '</div>' +
      '<div class="frow" style="margin-top:12px">' +
      '<button class="btn ghost" id="hCopy">نسخ</button><button class="btn ghost" id="hShare">مشاركة</button></div>');
    var full = body + '\n— ' + src;
    $('#hCopy').onclick = function () { if (A.copyText) A.copyText(full); close(); };
    $('#hShare').onclick = function () { if (A.shareText) A.shareText(full); close(); };
  }

  function paintStories() {
    stories().then(function (d) {
      var html = '<div class="card tight">';
      d.stories.forEach(function (s, i) {
        html += '<div class="srow" data-story="' + i + '"><span class="snum">' + A.icon('star', 16) + '</span>' +
          '<span class="slb"><b>' + s.n + '</b><small>' + s.t + '</small></span></div>';
      });
      html += '</div>';
      $('#libBody').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('[data-story]'), function (n) {
        n.onclick = function () {
          var s = d.stories[Number(n.getAttribute('data-story'))];
          modal('<h3>' + s.n + ' — ' + s.t + '</h3><div class="hbody">' + s.s + '</div>' +
            '<div class="ibra">العبرة: ' + s.o + '</div>');
        };
      });
    });
  }

  function paintSeerah() {
    stories().then(function (d) {
      var html = '<div class="card tight"><div class="timeline">';
      d.seerah.forEach(function (s, i) {
        html += '<div class="tl-item" data-seerah="' + i + '"><span class="tl-dot"></span>' +
          '<div class="tl-body"><b>' + s.t + '</b><small>' + s.d + '</small></div></div>';
      });
      html += '</div></div>';
      $('#libBody').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('[data-seerah]'), function (n) {
        n.onclick = function () {
          var s = d.seerah[Number(n.getAttribute('data-seerah'))];
          modal('<h3>' + s.t + '</h3><div class="note">' + s.d + '</div><div class="hbody">' + s.s + '</div>');
        };
      });
    });
  }

  /* ---------------- الورد اليومي ---------------- */
  var WIRD = [
    { k: 'quran', t: 'ورد القرآن', s: 'الجزء المحدد لليوم من خطة الختمة' },
    { k: 'sabah', t: 'أذكار الصباح', s: 'بعد الفجر أو في أول اليوم' },
    { k: 'masa', t: 'أذكار المساء', s: 'بعد العصر أو قبل النوم' },
    { k: 'istighfar', t: 'استغفار ١٠٠ مرة', s: 'دقيقة واحدة' },
    { k: 'salah', t: 'الصلاة على النبي ١٠ مرات', s: 'اللهم صلِّ وسلِّم على نبينا محمد' },
    { k: 'sadaqa', t: 'صدقة أو عمل خير', s: 'ولو قليل — السرّ أفضل' }
  ];
  function wird() {
    var today = A.todayKey();
    if (!S.wird || S.wird.date !== today) {
      var prev = S.wird || {};
      var streak = prev.streak || 0;
      if (prev.date && prev.done) {
        var all = WIRD.every(function (w) { return prev.done[w.k]; });
        var y = new Date(Date.now() - 86400000);
        var yk = A.todayKey(y);
        streak = (prev.date === yk && all) ? streak + 1 : (prev.date === yk ? streak : 0);
        if (prev.date === yk && all && prev.streak === streak) streak = prev.streak + 1;
      }
      S.wird = { date: today, done: {}, streak: streak, best: (prev.best || 0) };
      A.save();
    }
    return S.wird;
  }

  function renderWird() {
    var w = wird();
    var done = WIRD.filter(function (x) { return w.done[x.k]; }).length;
    var pct = Math.round(done / WIRD.length * 100);
    var html = '<div class="qhead"><div class="qhead-t">وردك اليومي</div>' +
      '<div class="qhead-s">' + H.ar(done) + ' من ' + H.ar(WIRD.length) + ' مكتمل — ' +
      (w.streak ? 'سلسلة ' + H.ar(w.streak) + ' يوم متتابع' : 'ابدأ سلسلتك النهارده') + '</div></div>' +
      '<div class="card"><div class="kbar"><div class="kbar-in" style="width:' + pct + '%"></div></div>' +
      '<div class="note">' + H.ar(pct) + '% من ورد النهارده</div></div>' +
      '<div class="card tight">';
    WIRD.forEach(function (x) {
      var on = !!w.done[x.k];
      html += '<div class="wird-row' + (on ? ' on' : '') + '" data-wird="' + x.k + '">' +
        '<span class="wcheck">' + (on ? A.icon('check', 16) : '') + '</span>' +
        '<span class="slb"><b>' + x.t + '</b><small>' + x.s + '</small></span></div>';
    });
    html += '</div><div class="card"><button class="btn block" id="wirdKhatma">خطة الختمة</button></div>';
    $('#scr-wird').innerHTML = html;
    Array.prototype.forEach.call(document.querySelectorAll('[data-wird]'), function (n) {
      n.onclick = function () {
        var k = n.getAttribute('data-wird');
        if (k === 'sabah') { A.go('adhkar'); if (A.openAdhkarCat) A.openAdhkarCat('أذكار الصباح'); return; }
        if (k === 'masa') { A.go('adhkar'); if (A.openAdhkarCat) A.openAdhkarCat('أذكار المساء'); return; }
        if (k === 'quran') { A.go('khatma'); return; }
        var ww = wird();
        ww.done[k] = !ww.done[k];
        if (ww.done[k] && WIRD.every(function (x) { return ww.done[x.k]; })) A.toast('ما شاء الله — ورد النهارده كامل 🤍');
        A.save(); renderWird();
      };
    });
    if ($('#wirdKhatma')) $('#wirdKhatma').onclick = function () { A.go('khatma'); };
  }

  /* ---------------- خطة الختمة ---------------- */
  function khatma() {
    if (!S.khatma) S.khatma = { plan: 30, start: A.todayKey(), done: {} };
    return S.khatma;
  }
  function dayIndex(k) {
    var d0 = new Date(k.start + 'T00:00:00');
    var now = new Date(A.todayKey() + 'T00:00:00');
    return Math.floor((now - d0) / 86400000);
  }
  function juzPerDay(k) { return 30 / Number(k.plan); }

  function renderKhatma() {
    var k = khatma();
    juzs().then(function (list) {
      var idx = dayIndex(k);
      var per = juzPerDay(k);
      var from = Math.floor(idx * per), to = Math.min(29, Math.ceil((idx + 1) * per) - 1);
      var doneCount = Object.keys(k.done).length;
      var pct = Math.round(doneCount / 30 * 100);
      var html = '<div class="qhead"><div class="qhead-t">خطة الختمة</div>' +
        '<div class="qhead-s">' + H.ar(30) + ' جزء على ' + H.ar(k.plan) + ' يوم</div></div>';
      html += '<div class="card"><div class="kbar"><div class="kbar-in" style="width:' + pct + '%"></div></div>' +
        '<div class="note">خلصت ' + H.ar(doneCount) + ' من ' + H.ar(30) + ' جزء — ' + H.ar(pct) + '٪</div>';
      if (idx >= 0 && from <= 29) {
        var j = list[from];
        html += '<div class="spacer-b"></div><div class="kday">' +
          '<div class="kday-t">ورد اليوم' + (to > from ? ' (الأجزاء ' + H.ar(from + 1) + '–' + H.ar(to + 1) + ')' : ' — الجزء ' + H.ar(from + 1)) + '</div>' +
          '<button class="btn gold block" id="kJuzNow">افتح في المصحف</button></div>';
      } else {
        html += '<div class="note" style="margin-top:8px">الخطة خلصت — ابدأ ختمة جديدة.</div>';
      }
      html += '</div>';
      html += '<div class="card tight"><h2>تقسيم الخطة</h2><div class="pill-row">';
      [30, 60, 90].forEach(function (p) {
        html += '<button class="pill' + (Number(k.plan) === p ? ' on' : '') + '" data-plan="' + p + '">' + H.ar(p) + ' يوم</button>';
      });
      html += '</div></div>';
      html += '<div class="card tight"><h2>الأجزاء</h2><div class="jgrid">';
      list.forEach(function (jz, i) {
        var on = !!k.done[i + 1];
        html += '<button class="jcell' + (on ? ' on' : '') + '" data-juz="' + (i + 1) + '">' + H.ar(i + 1) + '</button>';
      });
      html += '</div><div class="note">دوس على الجزء بعد ما تخلصه، أو دوس مطوّل عشان تفتحه في المصحف.</div></div>';
      $('#scr-khatma').innerHTML = html;

      Array.prototype.forEach.call(document.querySelectorAll('[data-plan]'), function (b) {
        b.onclick = function () {
          S.khatma = { plan: Number(b.getAttribute('data-plan')), start: A.todayKey(), done: {} };
          A.save(); renderKhatma();
        };
      });
      Array.prototype.forEach.call(document.querySelectorAll('[data-juz]'), function (b) {
        var n = Number(b.getAttribute('data-juz'));
        var timer = null;
        b.onclick = function () {
          timer = setTimeout(function () {
            var kk = khatma();
            kk.done[n] = !kk.done[n]; A.save(); renderKhatma();
          }, 260);
        };
        b.onlong = null;
        b.addEventListener('touchstart', function () {
          if (timer) clearTimeout(timer);
          timer = setTimeout(function () {
            var jz = list[n - 1];
            if (A.quran) A.quran.openSurah(jz.surah, jz.ayah);
          }, 700);
        }, { passive: true });
        b.addEventListener('contextmenu', function (e) {
          e.preventDefault();
          var jz = list[n - 1];
          if (A.quran) A.quran.openSurah(jz.surah, jz.ayah);
        });
      });
      if ($('#kJuzNow')) $('#kJuzNow').onclick = function () {
        var jz = list[from];
        if (A.quran) A.quran.openSurah(jz.surah, jz.ayah);
      };
    });
  }

  /* ---------------- التنصيب ---------------- */
  A.render = A.render || {};
  A.render.library = renderLibrary;
  A.render.wird = renderWird;
  A.render.khatma = renderKhatma;
  A.library = { open: function (tab) { if (tab) LIB.tab = tab; A.go('library'); } };
})();
