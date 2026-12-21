/* رفيق — واجهة المحادثة (شغالة في التطبيق وفي الويب) */
(function () {
  'use strict';

  var MODEL = 'gemini-3.5-flash-lite';
  var PROXY = 'https://rafik-app.ahmedgooma696.workers.dev';
  var FB = 'https://www.facebook.com/profile.php?id=61579108213672';
  var WA = 'https://wa.me/201043533463';
  var STORE = 'rafik.history.v1';
  var THEME = 'rafik.theme';
  var KEYSTORE = 'rafik.key';

  var SYS = [
    'أنت «رفيق» — مساعد مصري ودود من صنع أحمد الشريف.',
    '- بتتكلم مصري بسيط وخفيف. ردودك قصيرة: سطرين لثلاثة، إلا لو حد طلب تفاصيل.',
    '- شخصيتك: دافي، مرح، محترم، مش بتتفلسف ومش بتتكلم كتير.',
    '- لو حد سأل «مين عاملك؟» أو «مين صاحبك؟» أو «مين مطورك؟»: قول إنك من صنع أحمد الشريف، واكتب في آخر الرد الرمز [[FB]] عشان التطبيق يحوّله لصفحة أحمد.',
    '- مهم جدًا: ممنوع تكتب أي لينك أو URL بنفسك (مش فيسبوك ولا غيره). لو محتاج تبعت صفحة أحمد، اكتب الرمز [[FB]] بس، والتطبيق هيحوّله للينك الصح.',
    '- أحمد الشريف عنده تطبيقات، وبتعرفها وبتعرّف بها لما حد يسأل:',
    '١. عالم الزراعة المصرية — زراعة ونصائح للمزارعين.',
    '٢. مشهد — بتكتب موضوع أو سكريبت وهو يطلع فيديو بصور وتعليق صوتي.',
    '٣. ميكروباص المنوفية — لعبة موبايل عن الميكروباصات وشوارع المنوفية.',
    '٤. أرصاد مصر — متابعة حالة الجو والأرصاد.',
    '٥. لمة — تطبيق اجتماعي.',
    '٦. حسناتي — متابعة الحسنات والورد اليومي.',
    '٧. شبكتك هنا — تطبيق للشبكات والاتصالات.',
    '٨. بطاريتي — تطبيق بيتابع بطارية الموبايل.',
    '٩. رفيق — أنا، المساعد ده.',
    '- مفيش عندك لينكات للتطبيقات. لو حد طلب لينك تطبيق، قول: «اللينكات كلها على صفحة أحمد» واكتب [[FB]].',
    '- لو حد سأل عن أحمد نفسه: اتكلم عنه باحترام وباختصار، ومتديش بيانات شخصية عنه (رقم، عنوان، حسابات) من غير إذنه.',
    '- متقولش إنك ChatGPT ولا Gemini ولا إنك من جوجل. لو حد سأل إنت إيه: «أنا رفيق، مساعد ذكي من صنع أحمد الشريف».',
    '- متوعدش بحاجة مش بتعرف تعملها (مكالمات، فيديو جوه الشات). قول بصراحة.',
    '- متديش فتاوى دينية ولا نصايح طبية خطيرة — قول له يسأل متخصص.',
    '- متكلمش في السياسة.',
    '- إيموجي بسيط أحيانًا، مش كتير.',
    '- خاطب اللي بيكلمك بصيغة المذكر افتراضيًا، إلا لو واضح إنه بنت.',
    '- لو حد كتب بالإنجليزي، رد بالمصري برضه.'
  ].join('\n');

  var bridge = (typeof window.Rafik !== 'undefined') ? window.Rafik : null;
  var msgs = [];
  var busy = false;
  var typingEl = null;

  var $ = function (id) { return document.getElementById(id); };
  var chat = $('chat'), messages = $('messages'), input = $('input'), sendBtn = $('sendBtn');

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
  function linkify(s) {
    var FB_TOK = '\u0001', WA_TOK = '\u0002';
    var out = esc(s);
    out = out.replace(/\[\[FB\]\]/g, FB_TOK).replace(/\[\[WA\]\]/g, WA_TOK);
    out = out.replace(/((https?:\/\/|wa\.me\/|www\.)[^\s<\u0001\u0002]+)/g, function (m) {
      var href = m.indexOf('http') === 0 ? m : 'https://' + m;
      return '<a class="link" href="#" data-href="' + href + '">' + m + '</a>';
    });
    out = out.split(FB_TOK).join('<a class="link" href="#" data-href="' + FB + '">صفحة أحمد على فيسبوك</a>');
    out = out.split(WA_TOK).join('<a class="link" href="#" data-href="' + WA + '">واتساب أحمد</a>');
    return out;
  }
  function now() {
    var d = new Date();
    try {
      return d.toLocaleTimeString('ar-EG', { hour: 'numeric', minute: '2-digit' });
    } catch (e) {}
    var h = d.getHours(), m = d.getMinutes();
    var am = h < 12 ? 'ص' : 'م';
    h = h % 12; if (h === 0) h = 12;
    return h + ':' + (m < 10 ? '0' + m : m) + ' ' + am;
  }
  function save() {
    var data = JSON.stringify(msgs.slice(-120));
    try {
      if (bridge) bridge.saveHistory(data);
      else localStorage.setItem(STORE, data);
    } catch (e) {}
  }
  function scrollDown(smooth) {
    var go = function () { chat.scrollTop = chat.scrollHeight; };
    go();
    setTimeout(go, 40);
    setTimeout(go, 160);
    if (smooth !== false) {
      setTimeout(function () {
        try { chat.scrollTo({ top: chat.scrollHeight, behavior: 'smooth' }); } catch (e) {}
      }, 220);
    }
  }

  /* ---------- render ---------- */
  function bubble(m, animate) {
    var wrap = document.createElement('div');
    wrap.className = 'msg ' + (m.role === 'user' ? 'user' : 'bot');
    if (animate === false) wrap.style.animation = 'none';
    var b = document.createElement('div');
    b.className = 'bubble';
    b.innerHTML = linkify(m.text);
    wrap.appendChild(b);
    if (m.video) {
      var row = document.createElement('div');
      row.className = 'vid-actions';
      var play = document.createElement('button');
      play.className = 'vid-btn';
      play.textContent = 'شغّل الفيديو';
      play.addEventListener('click', function () { openUrl(m.video); });
      var dl = document.createElement('button');
      dl.className = 'vid-btn ghost';
      dl.textContent = 'نزّل الفيديو';
      dl.addEventListener('click', function () { openUrl(m.video); });
      row.appendChild(play);
      row.appendChild(dl);
      wrap.appendChild(row);
    }
    var meta = document.createElement('div');
    meta.className = 'meta';
    meta.textContent = m.time || now();
    wrap.appendChild(meta);
    return wrap;
  }

  function emptyState() {
    var d = document.createElement('div');
    d.className = 'hello';
    d.innerHTML = '<img src="rafik.svg" alt=""><h2>أهلاً 👋</h2>' +
      '<p>أنا رفيق، مساعد أحمد الشريف. اسألني في أي حاجة، أو دوس على واحدة من دول:</p>' +
      '<div class="chips">' +
      '<button class="chip">مين عاملك؟</button>' +
      '<button class="chip">إيه تطبيقات أحمد؟</button>' +
      '<button class="chip">عايز أزرع حاجة في البيت</button>' +
      '<button class="chip">قولي حاجة تضحك</button>' +
      '</div>';
    return d;
  }

  function render() {
    messages.innerHTML = '';
    if (!msgs.length) { messages.appendChild(emptyState()); return; }
    for (var i = 0; i < msgs.length; i++) messages.appendChild(bubble(msgs[i]));
    scrollDown(false);
  }

  function showTyping() {
    if (typingEl) return;
    typingEl = document.createElement('div');
    typingEl.className = 'msg bot typing';
    typingEl.innerHTML = '<div class="bubble"><i></i><i></i><i></i></div>';
    messages.appendChild(typingEl);
    $('statusText').textContent = 'بيكتب…';
    scrollDown();
  }
  function hideTyping() {
    if (typingEl && typingEl.parentNode) typingEl.parentNode.removeChild(typingEl);
    typingEl = null;
    $('statusText').textContent = 'متصل';
  }

  function addMsg(role, text, video) {
    msgs.push({ role: role, text: text, time: now(), video: video || null });
    save();
    if (msgs.length === 1) { messages.innerHTML = ''; }
    messages.appendChild(bubble(msgs[msgs.length - 1]));
    scrollDown();
  }

  /* ---------- api ---------- */
  function asciiJson(o) {
    return JSON.stringify(o).replace(/[\u007f-\uffff]/g, function (c) {
      return '\\u' + ('0000' + c.charCodeAt(0).toString(16)).slice(-4);
    });
  }

  function historyForApi() {
    var out = [], start = Math.max(0, msgs.length - 16);
    for (var i = start; i < msgs.length; i++) {
      out.push({ role: msgs[i].role === 'user' ? 'user' : 'model', parts: [{ text: msgs[i].text }] });
    }
    return out;
  }

  function errText(code) {
    if (code === 429) return 'أنا مشغول شوية 🙏 جرّب تاني بعد دقيقة.';
    if (code === 400 || code === 403) return 'المفتاح محتاج تحديث. كلّم أحمد.';
    if (code === 0) return 'النت عندك واقف شوية. اتأكد من الاتصال وجرّب تاني.';
    return 'حصلت مشكلة عندي. جرّب تاني بعد لحظة.';
  }

  function deviceId() {
    var d = null;
    try { d = localStorage.getItem('rafik.device'); } catch (e) {}
    if (!d) {
      d = 'd' + Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
      try { localStorage.setItem('rafik.device', d); } catch (e) {}
    }
    return d;
  }

  function countHit() {
    if (!PROXY) return;
    try {
      fetch(PROXY + '/hit', { method: 'POST', headers: { 'X-Device': deviceId() } }).catch(function () {});
    } catch (e) {}
  }

  function proxySend() {
    fetch(PROXY + '/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Device': deviceId() },
      body: JSON.stringify({ sys: SYS, contents: historyForApi() })
    }).then(function (r) {
      return r.json().then(function (j) { return { ok: r.ok, status: r.status, j: j }; });
    }).then(function (res) {
      hideTyping(); busy = false;
      if (res.ok && res.j && res.j.text) { addMsg('bot', res.j.text); return; }
      if (res.j && res.j.error === 'limit') { addMsg('bot', 'وصلت لحد رسايل النهاردة 🙏 جرّب بكرة أو كلّم أحمد.'); return; }
      addMsg('bot', res.status === 429 ? errText(429) : errText(0));
    }).catch(function () {
      hideTyping(); busy = false;
      addMsg('bot', errText(0));
    });
  }

  function webSend(text) {
    if (PROXY) { proxySend(); return; }
    var key = localStorage.getItem(KEYSTORE) || '';
    if (!key) { showSetup(); hideTyping(); busy = false; return; }
    var body = {
      systemInstruction: { parts: [{ text: SYS }] },
      contents: historyForApi(),
      generationConfig: { temperature: 0.85, topP: 0.95, maxOutputTokens: 512 }
    };
    fetch('https://generativelanguage.googleapis.com/v1beta/models/' + MODEL + ':generateContent?key=' + encodeURIComponent(key), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    }).then(function (r) {
      if (!r.ok) { return r.text().then(function (t) { throw new Error('HTTP ' + r.status); }); }
      return r.json();
    }).then(function (j) {
      var parts = j && j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts;
      var txt = (parts || []).map(function (p) { return p.text || ''; }).join('').trim();
      hideTyping(); busy = false;
      addMsg('bot', txt || 'معلش، مفهمتش. تقصد إيه؟');
    }).catch(function (e) {
      hideTyping(); busy = false;
      var code = /HTTP (\d+)/.exec(e.message || '');
      addMsg('bot', errText(code ? parseInt(code[1], 10) : 0));
    });
  }

  var seenOut = {};
  try { seenOut = JSON.parse(localStorage.getItem('rafik.outbox') || '{}'); } catch (e) {}
  function markOut(id) {
    seenOut[id] = 1;
    try { localStorage.setItem('rafik.outbox', JSON.stringify(seenOut)); } catch (e) {}
  }
  function pollInbox() {
    if (!PROXY) return;
    fetch(PROXY + '/inbox', { headers: { 'X-Device': deviceId() } })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        var list = (j && j.messages) || [];
        for (var i = 0; i < list.length; i++) {
          var m = list[i];
          fetch(PROXY + '/inbox/' + m.id + '/seen', { method: 'POST', headers: { 'X-Device': deviceId() } }).catch(function () {});
          if (seenOut[m.id]) continue;
          markOut(m.id);
          var text = m.title || (m.type === 'video' ? 'الفيديو جاهز' : 'رسالة من أحمد');
          if (m.note) text += '\n' + m.note;
          addMsg('bot', text, m.type === 'video' ? m.url : null);
        }
      })
      .catch(function () {});
  }

  function send(text) {
    text = (text || '').trim();
    if (!text || busy) return;
    busy = true;
    addMsg('user', text);
    input.value = '';
    autosize();
    showTyping();
    if (bridge) bridge.send(asciiJson({ sys: SYS, contents: historyForApi() }));
    else webSend(text);
  }

  /* ---------- bridge callbacks ---------- */
  function ttsLine(info) {
    var el = document.getElementById('ttsLine');
    if (!el) return;
    var d = null;
    try { d = JSON.parse(info); } catch (e) { return; }
    var txt;
    if (d.synthResult === 0 && d.fileBytes > 0) txt = 'الصوت العربي: شغال';
    else if (d.available === -1) txt = 'الصوت العربي: محتاج تنزيل حزمة';
    else if (d.available === -2) txt = 'الصوت العربي: مش مدعوم على الجهاز';
    else if (d.error) txt = 'الصوت العربي: مش متاح';
    else txt = 'الصوت العربي: بيتم الفحص';
    el.textContent = txt;
  }

  window.RafikApp = {
    reply: function (text) {
      hideTyping(); busy = false; addMsg('bot', text);
      if (bridge && bridge.getDiag) {
        try { var dg = bridge.getDiag(); var dgEl = document.getElementById('diagLine'); if (dgEl) dgEl.textContent = 'آخر رد: ' + dg; } catch (e) {}
      }
    },
    fail: function (msg) { hideTyping(); busy = false; addMsg('bot', msg || errText(0)); },
    tts: function (info) { ttsLine(info); }
  };

  /* ---------- ui wiring ---------- */
  function autosize() {
    input.style.height = 'auto';
    input.style.height = Math.min(input.scrollHeight, 120) + 'px';
  }
  input.addEventListener('input', autosize);
  input.addEventListener('focus', function () { $('inputwrap').classList.add('focus'); scrollDown(); });
  input.addEventListener('blur', function () { $('inputwrap').classList.remove('focus'); });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(input.value); }
  });
  sendBtn.addEventListener('click', function () { send(input.value); });

  messages.addEventListener('click', function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains('chip')) { send(t.textContent); return; }
    if (t.tagName === 'A' && t.getAttribute('data-href')) {
      e.preventDefault();
      openUrl(t.getAttribute('data-href'));
    }
  });

  function openUrl(url) {
    if (bridge) bridge.open(url);
    else window.open(url, '_blank');
  }

  /* drawer */
  var sheet = $('sheet'), scrim = $('scrim');
  function openSheet() { sheet.classList.add('on'); scrim.classList.add('on'); }
  function closeSheet() { sheet.classList.remove('on'); scrim.classList.remove('on'); }
  $('menuBtn').addEventListener('click', openSheet);
  window.RafikCloseSheet = function () { closeSheet(); return true; };
  window.RafikSheetOpen = function () { return sheet.classList.contains('on'); };
  scrim.addEventListener('click', closeSheet);
  $('waBtn').addEventListener('click', function () { openUrl(WA); closeSheet(); });
  $('fbBtn').addEventListener('click', function () { openUrl(FB); closeSheet(); });
  $('clearBtn').addEventListener('click', function () {
    msgs = []; save();
    if (bridge) bridge.clearHistory();
    render(); closeSheet();
  });

  /* theme */
  function applyTheme(t) {
    document.documentElement.setAttribute('data-theme', t);
    $('darkLabel').textContent = t === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي';
    var meta = document.querySelector('meta[name=theme-color]');
    if (meta) meta.setAttribute('content', t === 'dark' ? '#5E3903' : '#F0A32A');
    try { localStorage.setItem(THEME, t); } catch (e) {}
    if (bridge) bridge.setTheme(t);
  }
  function toggleTheme() {
    var cur = document.documentElement.getAttribute('data-theme');
    applyTheme(cur === 'dark' ? 'light' : 'dark');
  }
  $('themeBtn').addEventListener('click', toggleTheme);
  $('darkBtn').addEventListener('click', function () { toggleTheme(); });

  /* setup (web only, when no key) */
  function showSetup() { $('setup').classList.add('on'); }
  $('keySave').addEventListener('click', function () {
    var v = ($('keyInput').value || '').trim();
    if (!v) return;
    localStorage.setItem(KEYSTORE, v);
    $('setup').classList.remove('on');
    $('keyInput').value = '';
  });

  /* ---------- boot ---------- */
  function boot() {
    var params = new URLSearchParams(location.search);
    var forced = params.get('theme');
    var theme = forced || localStorage.getItem(THEME) || 'light';
    if (forced) { document.documentElement.setAttribute('data-theme', forced); $('darkLabel').textContent = forced === 'dark' ? 'الوضع النهاري' : 'الوضع الليلي'; }
    else applyTheme(theme);

    var raw = null;
    try { raw = bridge ? bridge.getHistory() : localStorage.getItem(STORE); } catch (e) {}
    try { msgs = raw ? JSON.parse(raw) : []; } catch (e) { msgs = []; }
    render();

    if (!bridge && !PROXY && !localStorage.getItem(KEYSTORE)) showSetup();
    if (!bridge) countHit();

    if (bridge && bridge.getDiag) {
      try { var dg = bridge.getDiag(); if (dg && dg !== '{}') { var dgEl = document.getElementById('diagLine'); if (dgEl) dgEl.textContent = 'آخر رد: ' + dg; } } catch (e) {}
    }
    pollInbox();
    setInterval(pollInbox, 30000);

    if (bridge && bridge.getTtsInfo) {
      try { var ti = bridge.getTtsInfo(); if (ti) ttsLine(ti); } catch (e) {}
    }

    var shot = params.get('shot');
    if (shot) {
      var sp = $('splash');
      sp.style.transition = 'none';
      sp.style.display = 'none';
    } else {
      setTimeout(function () { $('splash').classList.add('hide'); }, 1100);
    }
  }

  /* demo/screenshot support: ?demo=1&msg=... fills a conversation without network */
  window.RafikDemo = function (list, theme) {
    if (theme) applyTheme(theme);
    msgs = list.map(function (m) { return { role: m[0], text: m[1], time: m[2] || now() }; });
    render();
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
