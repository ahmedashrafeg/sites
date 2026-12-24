/* ====== حسناتي 2.0 — قسم الأطفال + الصدقة الجارية ====== */
(function () {
  'use strict';
  var A = window.APP, $ = A.$, S = A.S, H = A.H;
  var K = { kids: null, sadaqa: null, tab: 'stories', qi: 0, score: 0, answered: false };

  function getJSON(url) {
    return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  function kids() { if (K.kids) return Promise.resolve(K.kids); return getJSON('lib/kids.json').then(function (d) { K.kids = d; return d; }); }
  function sadaqa() { if (K.sadaqa) return Promise.resolve(K.sadaqa); return getJSON('lib/sadaqa.json').then(function (d) { K.sadaqa = d; return d; }); }

  /* ---------------- الأطفال ---------------- */
  function renderKids() {
    var el = $('#scr-kids');
    el.innerHTML =
      '<div class="qhead"><div class="qhead-t">قسم الأطفال</div>' +
      '<div class="qhead-s">حكايات • مسابقات • تعلّم الصلاة والوضوء</div></div>' +
      '<div class="card tight"><div class="qtabs">' +
        '<button data-ktab="stories" class="' + (K.tab === 'stories' ? 'on' : '') + '">حكايات</button>' +
        '<button data-ktab="quiz" class="' + (K.tab === 'quiz' ? 'on' : '') + '">مسابقة</button>' +
        '<button data-ktab="learn" class="' + (K.tab === 'learn' ? 'on' : '') + '">تعلّم</button>' +
      '</div></div><div id="kidsBody"><div class="qload">بيحمّل…</div></div>';
    Array.prototype.forEach.call(el.querySelectorAll('[data-ktab]'), function (b) {
      b.onclick = function () { K.tab = b.getAttribute('data-ktab'); K.qi = 0; K.score = 0; K.answered = false; renderKids(); };
    });
    if (K.tab === 'stories') paintStories();
    else if (K.tab === 'quiz') paintQuiz();
    else paintLearn();
  }

  function paintStories() {
    kids().then(function (d) {
      var html = '<div class="kgrid">';
      d.stories.forEach(function (s, i) {
        html += '<div class="kcard" data-kstory="' + i + '"><div class="kemoji">' + A.icon(s.i || 'star', 30) + '</div><div class="kname">' + s.n + '</div></div>';
      });
      html += '</div>';
      $('#kidsBody').innerHTML = html;
      Array.prototype.forEach.call(document.querySelectorAll('[data-kstory]'), function (n) {
        n.onclick = function () {
          var s = d.stories[Number(n.getAttribute('data-kstory'))];
          A.modal('<h3>' + s.n + '</h3><div class="hbody">' + s.s + '</div><div class="ibra">' + s.o + '</div>');
        };
      });
    });
  }

  function paintQuiz() {
    kids().then(function (d) {
      var q = d.quiz[K.qi];
      if (!q) {
        var best = (S.kidsBest || 0);
        if (K.score > best) { S.kidsBest = K.score; A.save(); }
        $('#kidsBody').innerHTML = '<div class="card center"><h2>خلصت المسابقة 🎉</h2>' +
          '<div class="qhead-t" style="margin:12px 0">' + H.ar(K.score) + ' من ' + H.ar(d.quiz.length) + '</div>' +
          '<button class="btn block" id="kAgain">العب تاني</button></div>';
        $('#kAgain').onclick = function () { K.qi = 0; K.score = 0; K.answered = false; paintQuiz(); };
        return;
      }
      var html = '<div class="card"><div class="note">سؤال ' + H.ar(K.qi + 1) + ' من ' + H.ar(d.quiz.length) + ' — نتيجة ' + H.ar(K.score) + '</div>' +
        '<h2 style="margin-top:8px">' + q.q + '</h2><div class="spacer-b"></div>';
      q.a.forEach(function (op, i) {
        html += '<button class="qopt" data-opt="' + i + '">' + op + '</button>';
      });
      html += '<div id="qFeed"></div></div>';
      $('#kidsBody').innerHTML = html;
      K.answered = false;
      Array.prototype.forEach.call(document.querySelectorAll('[data-opt]'), function (b) {
        b.onclick = function () {
          if (K.answered) return;
          K.answered = true;
          var i = Number(b.getAttribute('data-opt'));
          var right = i === q.c;
          if (right) { K.score++; b.classList.add('right'); } else { b.classList.add('wrong'); }
          var fb = document.getElementById('qFeed');
          fb.innerHTML = '<div class="' + (right ? 'ibra' : 'ibra bad') + '">' + (right ? 'صح 👏 ' : 'الإجابة الصح: ') + q.t + '</div>' +
            '<button class="btn block" id="qNext" style="margin-top:10px">' + (K.qi + 1 < d.quiz.length ? 'السؤال اللي بعده' : 'النتيجة') + '</button>';
          document.getElementById('qNext').onclick = function () { K.qi++; paintQuiz(); };
        };
      });
    });
  }

  function paintLearn() {
    kids().then(function (d) {
      var html = '';
      d.learn.forEach(function (l) {
        html += '<div class="card"><h2>' + A.icon(l.i || 'star', 18) + ' ' + l.n + '</h2><ol class="klist">';
        l.items.forEach(function (it) { html += '<li>' + it + '</li>'; });
        html += '</ol></div>';
      });
      $('#kidsBody').innerHTML = html;
    });
  }

  /* ---------------- الصدقة الجارية ---------------- */
  function renderSadaqa() {
    sadaqa().then(function (d) {
      var html = '<div class="qhead"><div class="qhead-t">الصدقة الجارية</div>' +
        '<div class="qhead-s">عملٌ يستمر أجره بعد الموت</div></div>' +
        '<div class="card"><div class="hbody" style="max-height:none">' + d.intro + '</div></div>';
      html += '<div class="card"><h2>أنواع الصدقة الجارية</h2>';
      d.types.forEach(function (t) {
        html += '<div class="list-item"><span class="em">' + A.icon(t.i || 'star', 20) + '</span>' +
          '<span class="lb"><b>' + t.t + '</b><small class="hint" style="font-size:.76rem">' + t.s + '</small></span></div>';
      });
      html += '</div>';
      html += '<div class="card"><h2>دعاء</h2><div class="hbody" style="max-height:none">' + d.dua + '</div>' +
        '<div class="frow" style="margin-top:10px">' +
        '<button class="btn ghost" id="sdCopy">نسخ الدعاء</button>' +
        '<button class="btn gold" id="sdShare">شارك التطبيق</button></div></div>';
      html += '<div class="card"><h2>صدقة اليوم</h2>' +
        '<div class="note">لو عملت حاجة من دول النهارده، علّم عليها — بتتسجل في وردك اليومي.</div>' +
        '<div class="spacer-b"></div>' +
        '<button class="btn block" id="sdDid">' + ((S.wird && S.wird.done && S.wird.done.sadaqa) ? 'تم النهارده ✓' : 'عملت صدقة النهارده') + '</button></div>';
      $('#scr-sadaqa').innerHTML = html;
      $('#sdCopy').onclick = function () { if (A.copyText) A.copyText(d.dua); };
      $('#sdShare').onclick = function () {
        var msg = 'حسناتي — رفيق المسلم: قرآن كامل وتلاوات وتفسير وأذكار ومواقيت الصلاة.\n' +
          'https://ahmedashrafeg.github.io/sites/hasanat/';
        if (A.shareText) A.shareText(msg);
      };
      $('#sdDid').onclick = function () {
        if (!S.wird) S.wird = { date: A.todayKey(), done: {}, streak: 0 };
        if (S.wird.date !== A.todayKey()) S.wird = { date: A.todayKey(), done: {}, streak: S.wird.streak || 0 };
        S.wird.done.sadaqa = true; A.save();
        A.toast('ربنا يتقبل 🤍'); renderSadaqa();
      };
    });
  }

  A.render = A.render || {};
  A.render.kids = renderKids;
  A.render.sadaqa = renderSadaqa;
})();
