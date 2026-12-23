/* «العزاء» — Arabic horror game. Part 1: core, save, audio, UI plumbing. */
(function () {
  'use strict';

  var Q = {};
  (location.search || '').replace(/[?&]([^=&]+)=([^&]*)/g, function (_, k, v) {
    Q[decodeURIComponent(k)] = decodeURIComponent(v);
  });

  var TAU = Math.PI * 2;
  var clamp = function (v, a, b) { return v < a ? a : (v > b ? b : v); };
  var lerp = function (a, b, t) { return a + (b - a) * t; };
  var rnd = function (a, b) { return a + Math.random() * (b - a); };
  var AR = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
  function arNum(n) {
    return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; });
  }

  var $ = function (id) { return document.getElementById(id); };
  var cv = $('cv'), ctx = cv.getContext('2d', { alpha: false });

  // ---------------------------------------------------------------- state
  var G = {
    screen: 'title',
    level: 0,
    sound: true,
    unlocked: 0,
    deaths: 0,
    map: null, W: 0, H: 0,
    player: { x: 0, y: 0, vx: 0, vy: 0, r: 0.21 },
    ents: [], items: [], exit: null,
    collected: 0, total: 0,
    cam: { x: 0, y: 0 },
    t: 0, levelTime: 0, danger: 0,
    light: 4, flick: 1,
    over: false, frozen: false, paused: false,
    lastFoot: 0, footSide: 0, heartT: 0,
    whisperT: 6, creakT: 4, glimpseT: 14,
    hintT: 0, noPickT: 0,
    shake: 0, fade: 0,
    VW: 0, VH: 0, SCALE: 48,
    voQueue: [], voPlaying: false
  };
  window.__G = G;

  // ---------------------------------------------------------------- save
  var SAVE_KEY = 'aza.save.v1';
  function loadSave() {
    try {
      var s = JSON.parse(localStorage.getItem(SAVE_KEY) || '{}');
      if (typeof s.unlocked === 'number') G.unlocked = clamp(s.unlocked, 0, LEVELS.length - 1);
      if (typeof s.sound === 'boolean') G.sound = s.sound;
      if (typeof s.deaths === 'number') G.deaths = s.deaths;
    } catch (e) { }
  }
  function writeSave() {
    try {
      localStorage.setItem(SAVE_KEY, JSON.stringify({
        unlocked: G.unlocked, sound: G.sound, deaths: G.deaths
      }));
    } catch (e) { }
  }

  // ---------------------------------------------------------------- screens
  var SCREENS = ['s-title', 's-story', 's-cut', 's-drive', 's-pause', 's-dead', 's-clear', 's-end'];
  function show(id) {
    for (var i = 0; i < SCREENS.length; i++) {
      var el = $(SCREENS[i]);
      if (el) el.className = (SCREENS[i] === 's-cut' ? 'screen cut' : SCREENS[i] === 's-drive' ? 'screen drive' : 'screen') + (SCREENS[i] === id ? ' on' : '');
    }
    $('hud').className = (id === null ? '' : 'hide');
  }
  function hudOn() {
    for (var i = 0; i < SCREENS.length; i++) $(SCREENS[i]).className = (SCREENS[i] === 's-cut' ? 'screen cut' : SCREENS[i] === 's-drive' ? 'screen drive' : 'screen');
    $('hud').className = '';
  }
  function toast(msg) {
    var el = $('toast');
    el.textContent = msg;
    el.className = 'on';
    clearTimeout(toast._t);
    toast._t = setTimeout(function () { el.className = ''; }, 1900);
  }

  // ---------------------------------------------------------------- audio
  // Everything is synthesised at runtime: no third-party audio assets.
  var A = {
    ctx: null, master: null, sfx: null, amb: null, noise: null, ready: false,
    init: function () {
      if (this.ready) return;
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try {
        this.ctx = new AC();
        this.master = this.ctx.createGain();
        this.master.gain.value = G.sound ? 0.9 : 0;
        this.master.connect(this.ctx.destination);
        this.sfx = this.ctx.createGain();
        this.sfx.gain.value = 0.85;
        this.sfx.connect(this.master);
        this.amb = this.ctx.createGain();
        this.amb.gain.value = 0.5;
        this.amb.connect(this.master);
        // 2 s of white noise, reused by every noise-based sound
        var sr = this.ctx.sampleRate, len = sr * 2;
        var buf = this.ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
        for (var i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
        this.noise = buf;
        this.ready = true;
        this.startAmbient();
      } catch (e) { this.ready = false; }
    },
    resume: function () {
      if (this.ctx && this.ctx.state === 'suspended') { try { this.ctx.resume(); } catch (e) { } }
    },
    setMuted: function (m) {
      if (!this.ready) return;
      var g = this.master.gain;
      g.cancelScheduledValues(this.ctx.currentTime);
      g.setTargetAtTime(m ? 0 : 0.9, this.ctx.currentTime, 0.05);
    },
    startAmbient: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      // low room tone
      var o1 = c.createOscillator(), g1 = c.createGain(), lp = c.createBiquadFilter();
      o1.type = 'sine'; o1.frequency.value = 46;
      lp.type = 'lowpass'; lp.frequency.value = 180;
      g1.gain.value = 0.055;
      o1.connect(lp); lp.connect(g1); g1.connect(this.amb); o1.start(t);
      // slow wobble on the room tone
      var lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 0.07; lg.gain.value = 0.02;
      lfo.connect(lg); lg.connect(g1.gain); lfo.start(t);
      // air / distant hiss
      var n = c.createBufferSource(), bp = c.createBiquadFilter(), g2 = c.createGain();
      n.buffer = this.noise; n.loop = true;
      bp.type = 'bandpass'; bp.frequency.value = 520; bp.Q.value = 0.6;
      g2.gain.value = 0.022;
      n.connect(bp); bp.connect(g2); g2.connect(this.amb); n.start(t);
    },
    noiseSrc: function () {
      var s = this.ctx.createBufferSource();
      s.buffer = this.noise; s.loop = true;
      s.playbackRate.value = rnd(0.9, 1.1);
      return s;
    },
    env: function (node, peak, attack, decay, t0) {
      var g = node.gain;
      g.setValueAtTime(0.0001, t0);
      g.exponentialRampToValueAtTime(peak, t0 + attack);
      g.exponentialRampToValueAtTime(0.0001, t0 + attack + decay);
    },
    foot: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var s = this.noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
      bp.type = 'bandpass'; bp.frequency.value = this.footSide ? 240 : 300; bp.Q.value = 1.4;
      this.footSide = !this.footSide;
      this.env(g, 0.16, 0.006, 0.16, t);
      s.connect(bp); bp.connect(g); g.connect(this.sfx);
      s.start(t); s.stop(t + 0.22);
    },
    whisper: function (pan) {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime, dur = rnd(0.7, 1.4);
      var s = this.noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
      var p = c.createStereoPanner ? c.createStereoPanner() : null;
      bp.type = 'bandpass'; bp.frequency.value = rnd(900, 1700); bp.Q.value = 7;
      this.env(g, 0.20, 0.12, dur, t);
      s.connect(bp); bp.connect(g);
      if (p) { p.pan.value = clamp(pan || 0, -1, 1); g.connect(p); p.connect(this.sfx); }
      else g.connect(this.sfx);
      // formant wobble so it reads as breath, not hiss
      var lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = rnd(4, 8); lg.gain.value = 260;
      lfo.connect(lg); lg.connect(bp.frequency);
      s.start(t); lfo.start(t);
      s.stop(t + dur + 0.3); lfo.stop(t + dur + 0.3);
    },
    creak: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator(), g = c.createGain(), lp = c.createBiquadFilter();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(rnd(150, 220), t);
      o.frequency.exponentialRampToValueAtTime(rnd(60, 90), t + 1.1);
      lp.type = 'lowpass'; lp.frequency.value = 700;
      this.env(g, 0.09, 0.25, 0.9, t);
      o.connect(lp); lp.connect(g); g.connect(this.sfx);
      o.start(t); o.stop(t + 1.4);
    },
    heart: function (strong) {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(58, t);
      o.frequency.exponentialRampToValueAtTime(34, t + 0.16);
      this.env(g, strong ? 0.30 : 0.17, 0.008, 0.17, t);
      o.connect(g); g.connect(this.sfx);
      o.start(t); o.stop(t + 0.3);
      var o2 = c.createOscillator(), g2 = c.createGain();
      o2.type = 'sine'; o2.frequency.setValueAtTime(50, t + 0.2);
      o2.frequency.exponentialRampToValueAtTime(30, t + 0.36);
      this.env(g2, strong ? 0.20 : 0.11, 0.008, 0.16, t + 0.2);
      o2.connect(g2); g2.connect(this.sfx);
      o2.start(t + 0.2); o2.stop(t + 0.5);
    },
    pickup: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      [660, 990].forEach(function (f, i) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = f;
        this.env(g, 0.11, 0.01, 0.32, t + i * 0.07);
        o.connect(g); g.connect(this.sfx);
        o.start(t + i * 0.07); o.stop(t + i * 0.07 + 0.45);
      }, this);
    },
    door: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var s = this.noiseSrc(), lp = c.createBiquadFilter(), g = c.createGain();
      lp.type = 'lowpass'; lp.frequency.value = 400;
      this.env(g, 0.28, 0.01, 0.35, t);
      s.connect(lp); lp.connect(g); g.connect(this.sfx);
      s.start(t); s.stop(t + 0.5);
      this.creak();
    },
    caught: function () {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var s = this.noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 1400; bp.Q.value = 0.8;
      this.env(g, 0.42, 0.004, 0.9, t);
      s.connect(bp); bp.connect(g); g.connect(this.sfx);
      s.start(t); s.stop(t + 1.0);
      var o = c.createOscillator(), g2 = c.createGain();
      o.type = 'sawtooth';
      o.frequency.setValueAtTime(320, t);
      o.frequency.exponentialRampToValueAtTime(52, t + 1.3);
      this.env(g2, 0.24, 0.01, 1.2, t);
      o.connect(g2); g2.connect(this.sfx);
      o.start(t); o.stop(t + 1.4);
    },
    murmurNode: null,
    murmurStart: function () {
      if (!this.ready || this.murmurNode) return;
      var c = this.ctx, t = c.currentTime;
      var s = this.noiseSrc(), bp = c.createBiquadFilter(), g = c.createGain();
      bp.type = 'bandpass'; bp.frequency.value = 380; bp.Q.value = 0.8;
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.05, t + 1.5);
      s.connect(bp); bp.connect(g); g.connect(this.sfx); s.start(t);
      var lfo = c.createOscillator(), lg = c.createGain();
      lfo.frequency.value = 0.5; lg.gain.value = 0.02;
      lfo.connect(lg); lg.connect(g.gain); lfo.start(t);
      this.murmurNode = { s: s, g: g, lfo: lfo };
    },
    murmurStop: function () {
      if (!this.murmurNode) return;
      var c = this.ctx, t = c.currentTime, n = this.murmurNode;
      try {
        n.g.gain.cancelScheduledValues(t);
        n.g.gain.setTargetAtTime(0.0001, t, 0.3);
        n.s.stop(t + 1.6); n.lfo.stop(t + 1.6);
      } catch (e) { }
      this.murmurNode = null;
    },
    sirenNode: null,
    sirenStart: function () {
      if (!this.ready || this.sirenNode) return;
      var c = this.ctx, t = c.currentTime;
      var o = c.createOscillator(), lfo = c.createOscillator(), lg = c.createGain();
      var g = c.createGain(), lp = c.createBiquadFilter();
      var p = c.createStereoPanner ? c.createStereoPanner() : null;
      o.type = 'sine'; o.frequency.value = 780;
      lfo.type = 'sine'; lfo.frequency.value = 0.6; lg.gain.value = 250;
      lfo.connect(lg); lg.connect(o.frequency);
      lp.type = 'lowpass'; lp.frequency.value = 1500;
      g.gain.value = 0.0001;
      g.gain.exponentialRampToValueAtTime(0.085, t + 1.4);
      o.connect(lp); lp.connect(g);
      if (p) { p.pan.value = -0.35; g.connect(p); p.connect(this.sfx); }
      else g.connect(this.sfx);
      o.start(t); lfo.start(t);
      // engine rumble under the siren
      var e = c.createOscillator(), eg = c.createGain();
      e.type = 'sawtooth'; e.frequency.value = 62;
      eg.gain.value = 0.0001;
      eg.gain.exponentialRampToValueAtTime(0.03, t + 1.4);
      var elp = c.createBiquadFilter(); elp.type = 'lowpass'; elp.frequency.value = 160;
      e.connect(elp); elp.connect(eg); eg.connect(this.sfx); e.start(t);
      this.sirenNode = { o: o, lfo: lfo, g: g, e: e, eg: eg };
    },
    sirenLevel: function (v) {
      if (!this.sirenNode) return;
      var c = this.ctx, t = c.currentTime, s = this.sirenNode;
      try {
        s.g.gain.setTargetAtTime(0.012 + 0.075 * v, t, 0.18);
        s.lfo.frequency.setTargetAtTime(0.4 + 0.7 * v, t, 0.18);
        if (s.eg) s.eg.gain.setTargetAtTime(0.015 + 0.03 * v, t, 0.18);
      } catch (e) { }
    },
    sirenStop: function () {
      if (!this.sirenNode) return;
      var c = this.ctx, t = c.currentTime, s = this.sirenNode;
      try {
        s.g.gain.cancelScheduledValues(t);
        s.g.gain.setTargetAtTime(0.0001, t, 0.2);
        s.eg.gain.cancelScheduledValues(t);
        s.eg.gain.setTargetAtTime(0.0001, t, 0.2);
        s.o.stop(t + 1.2); s.lfo.stop(t + 1.2); s.e.stop(t + 1.2);
      } catch (err) { }
      this.sirenNode = null;
    },
    chime: function (down) {
      if (!this.ready) return;
      var c = this.ctx, t = c.currentTime;
      var fs = down ? [440, 330, 220] : [392, 523, 659];
      fs.forEach(function (f, i) {
        var o = c.createOscillator(), g = c.createGain();
        o.type = 'sine'; o.frequency.value = f;
        this.env(g, 0.10, 0.02, 0.9, t + i * 0.18);
        o.connect(g); g.connect(this.sfx);
        o.start(t + i * 0.18); o.stop(t + i * 0.18 + 1.2);
      }, this);
    }
  };
  window.__A = A;
  // ---------------------------------------------------------------- levels
  var input = { x: 0, y: 0, active: false };

  function tileAt(x, y) {
    var tx = Math.floor(x), ty = Math.floor(y);
    if (tx < 0 || ty < 0 || tx >= G.W || ty >= G.H) return 1;
    return G.map[ty][tx];
  }
  function blocked(x, y, r) {
    return tileAt(x - r, y - r) || tileAt(x + r, y - r) ||
           tileAt(x - r, y + r) || tileAt(x + r, y + r);
  }
  function moveEnt(e, dx, dy) {
    if (dx && !blocked(e.x + dx, e.y, e.r)) e.x += dx;
    if (dy && !blocked(e.x, e.y + dy, e.r)) e.y += dy;
  }
  function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

  function los(x0, y0, x1, y1) {
    var dx = x1 - x0, dy = y1 - y0;
    var steps = Math.ceil(Math.hypot(dx, dy) * 3);
    if (!steps) return true;
    for (var i = 1; i < steps; i++) {
      var t = i / steps;
      if (tileAt(x0 + dx * t, y0 + dy * t)) return false;
    }
    return true;
  }

  function bfsPath(sx, sy, tx, ty) {
    var s = [Math.floor(sx), Math.floor(sy)], t = [Math.floor(tx), Math.floor(ty)];
    if (t[0] === s[0] && t[1] === s[1]) return [];
    var W = G.W, H = G.H;
    var prev = new Int32Array(W * H).fill(-1);
    var seen = new Uint8Array(W * H);
    var q = [s[0] + s[1] * W];
    seen[q[0]] = 1;
    var head = 0, goal = t[0] + t[1] * W, found = false;
    while (head < q.length) {
      var cur = q[head++];
      if (cur === goal) { found = true; break; }
      var cx = cur % W, cy = (cur - cx) / W;
      for (var k = 0; k < 4; k++) {
        var nx = cx + (k === 0 ? 1 : k === 1 ? -1 : 0);
        var ny = cy + (k === 2 ? 1 : k === 3 ? -1 : 0);
        if (nx < 0 || ny < 0 || nx >= W || ny >= H) continue;
        var id = nx + ny * W;
        if (seen[id] || G.map[ny][nx]) continue;
        seen[id] = 1; prev[id] = cur; q.push(id);
      }
    }
    if (!found) return [];
    var path = [], c = goal;
    while (c !== -1 && c !== s[0] + s[1] * W) {
      path.push({ x: (c % W) + 0.5, y: Math.floor(c / W) + 0.5 });
      c = prev[c];
    }
    path.reverse();
    return path;
  }

  function randFloorFar(x, y, minD) {
    for (var tries = 0; tries < 60; tries++) {
      var tx = 1 + Math.floor(Math.random() * (G.W - 2));
      var ty = 1 + Math.floor(Math.random() * (G.H - 2));
      if (G.map[ty][tx]) continue;
      if (Math.hypot(tx + 0.5 - x, ty + 0.5 - y) < minD) continue;
      return { x: tx + 0.5, y: ty + 0.5 };
    }
    return { x: G.W / 2, y: G.H / 2 };
  }

  function startLevel(idx) {
    var L = LEVELS[idx];
    G.level = idx;
    G.map = L.map.map(function (row) {
      return row.split('').map(function (c) { return c === '#' ? 1 : 0; });
    });
    G.H = G.map.length; G.W = G.map[0].length;
    G.player.x = L.start[0] + 0.5; G.player.y = L.start[1] + 0.5;
    G.player.vx = G.player.vy = 0;
    G.items = L.itemPos.map(function (p, i) {
      return { x: p[0] + 0.5, y: p[1] + 0.5, name: L.items[i], taken: false, kind: i, ph: Math.random() * 6 };
    });
    G.total = G.items.length; G.collected = 0;
    G.exit = { x: L.exit[0] + 0.5, y: L.exit[1] + 0.5 };
    G.ents = L.entPos.map(function (p) {
      return {
        x: p[0] + 0.5, y: p[1] + 0.5, r: 0.22,
        speed: L.entSpeed, chase: L.chase, detect: L.detect,
        path: [], pathT: 0, alert: 0, chasing: false, frozen: false,
        ph: Math.random() * 6, seed: Math.random() * 1000
      };
    });
    G.light = L.light;
    G.cam.x = G.player.x; G.cam.y = G.player.y;
    G.t = 0; G.levelTime = 0; G.danger = 0; G.over = false; G.paused = false;
    G.whisperT = 5; G.creakT = 3.5; G.voiceT = rnd(10, 18); G.glimpseT = 16; G.hintT = 0; G.noPickT = 0;
    G.shake = 0; G.glimpses = [];
    input.x = input.y = 0;
    $('lvlName').textContent = L.name;
    $('objective').textContent = L.goal;
    updateCounter();
    if (typeof buildMap === 'function') buildMap();
    if (typeof refreshParticles === 'function') refreshParticles();
    hudOn();
  }

  function updateCounter() {
    $('counter').textContent = 'الحاجات ' + arNum(G.collected) + '/' + arNum(G.total);
  }

  // ---------------------------------------------------------------- actions
  function nearestItem() {
    var best = null, bd = 1.15;
    for (var i = 0; i < G.items.length; i++) {
      var it = G.items[i];
      if (it.taken) continue;
      var d = dist(G.player, it);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  function tryAct() {
    if (G.over || G.paused || G.screen !== 'play') return;
    var it = nearestItem();
    if (it) {
      it.taken = true;
      G.collected++;
      G.noPickT = 0;
      A.pickup();
      updateCounter();
      toast('خدت ' + it.name);
      say('خدت ' + it.name);
      if (G.collected === G.total) {
        toast('كل الحاجات معاك. اطلع من ' + (G.level === 2 ? 'القبر' : 'الباب'));
        VO.play('all', { vol: 0.9 });
      }
      return;
    }
    if (G.exit && dist(G.player, G.exit) < 1.15) {
      if (G.collected >= G.total) completeLevel();
      else toast('لسه فاضل ' + arNum(G.total - G.collected) + ' حاجات');
      return;
    }
    toast('مفيش حاجة هنا');
  }

  function completeLevel() {
    G.over = true;
    A.door(); A.chime(false);
    var last = (G.level === LEVELS.length - 1);
    setTimeout(function () {
      if (last) { endGame(); return; }
      G.unlocked = Math.max(G.unlocked, G.level + 1);
      writeSave();
      G.screen = 'clear';
      $('clearTitle').textContent = 'خلصت ' + LEVELS[G.level].name;
      $('clearLine').textContent = CLEAR_LINES[G.level];
      $('btnNext').textContent = 'المرحلة اللي بعدها';
      show('s-clear');
    }, 900);
  }

  function die(reason) {
    if (G.over) return;
    G.over = true;
    A.caught();
    VO.play('caught', { interrupt: true, vol: 0.95 });
    if (navigator.vibrate) { try { navigator.vibrate([90, 60, 220]); } catch (e) { } }
    G.shake = 1;
    G.deaths++;
    writeSave();
    setTimeout(function () {
      G.screen = 'dead';
      $('deadLine').textContent = reason || 'متخفش. حاول تاني.';
      show('s-dead');
    }, 1100);
  }

  // ---------------------------------------------------------------- update
  function update(dt) {
    if (G.paused || G.over || G.screen !== 'play') return;
    G.t += dt; G.levelTime += dt;
    var p = G.player;

    // --- player movement
    var mag = Math.hypot(input.x, input.y);
    if (mag > 1) { input.x /= mag; input.y /= mag; mag = 1; }
    var sp = LEVELS[G.level].speed;
    var vx = input.x * sp, vy = input.y * sp;
    var before = { x: p.x, y: p.y };
    moveEnt(p, vx * dt, vy * dt);
    var moved = Math.hypot(p.x - before.x, p.y - before.y);
    if (moved > 0.0004) {
      G.lastFoot += moved;
      if (G.lastFoot > 0.62) { G.lastFoot = 0; A.foot(); }
      G.noPickT = 0;
    }

    // --- camera
    var k = 1 - Math.pow(0.0009, dt);
    G.cam.x = lerp(G.cam.x, p.x, k);
    G.cam.y = lerp(G.cam.y, p.y, k);
    var halfW = (G.VW / G.SCALE) / 2, halfH = (G.VH / G.SCALE) / 2;
    var mx = 2.2;
    if (G.W > halfW * 2 - mx) G.cam.x = clamp(G.cam.x, halfW - mx, G.W - halfW + mx); else G.cam.x = G.W / 2;
    if (G.H > halfH * 2 - mx) G.cam.y = clamp(G.cam.y, halfH - mx, G.H - halfH + mx); else G.cam.y = G.H / 2;

    // --- entities
    var danger = 0;
    for (var i = 0; i < G.ents.length; i++) {
      var e = G.ents[i];
      e.ph += dt;
      if (e.frozen) {
        var dv = dist(e, p);
        danger = Math.max(danger, clamp(1 - dv / e.detect, 0, 1));
        continue;
      }
      var d = dist(e, p);
      var canSee = d < e.detect + 1.5 && los(e.x, e.y, p.x, p.y);
      if (canSee && d < e.detect) {
        e.alert = 1.4;
        if (!e.chasing) { e.chasing = true; A.whisper(clamp((e.x - p.x) / 6, -1, 1)); }
      } else {
        e.alert -= dt;
        if (e.alert <= 0) e.chasing = false;
      }
      e.pathT -= dt;
      if (e.pathT <= 0 || !e.path.length) {
        var tgt = e.chasing ? p : randFloorFar(e.x, e.y, 4);
        e.path = bfsPath(e.x, e.y, tgt.x, tgt.y);
        e.pathT = e.chasing ? 0.35 : 1.6;
      }
      var step = (e.chasing ? e.chase : e.speed) * dt;
      while (step > 0 && e.path.length) {
        var node = e.path[0];
        var dx = node.x - e.x, dy = node.y - e.y;
        var dd = Math.hypot(dx, dy);
        if (dd < 0.06) { e.path.shift(); continue; }
        var use = Math.min(step, dd);
        moveEnt(e, dx / dd * use, dy / dd * use);
        step -= use;
      }
      var dv2 = dist(e, p);
      var seen = los(e.x, e.y, p.x, p.y);
      danger = Math.max(danger, clamp(1 - dv2 / e.detect, 0, 1) * (seen ? 1 : 0.72));
      if (dv2 < 0.62 && !G.frozen && !G.debugBot) {
        die(e.chasing ? 'لحقك.' : 'كان واقف مستني في الضلمة.');
        return;
      }
    }
    G.danger = lerp(G.danger, danger, clamp(dt * 3.2, 0, 1));

    // --- candle flicker
    G.flick = 0.92 + Math.sin(G.t * 7.3) * 0.04 + Math.sin(G.t * 2.1) * 0.05 + Math.random() * 0.02;

    // --- heartbeat
    G.heartT -= dt;
    if (G.heartT <= 0) {
      var rate = lerp(1.15, 0.42, G.danger);
      A.heart(G.danger > 0.62);
      G.heartT = rate;
    }

    // --- ambience
    G.whisperT -= dt;
    if (G.whisperT <= 0) {
      A.whisper(rnd(-0.8, 0.8));
      if (Math.random() < 0.75) VO.whisper();
      if (G.danger > 0.35 && Math.random() < 0.5) ghostWord();
      G.whisperT = rnd(4.5, 9) - G.danger * 2.5;
    }
    G.creakT -= dt;
    if (G.creakT <= 0) { A.creak(); G.creakT = rnd(7, 15); }

    // mourners' voices drifting through the azaa rooms
    G.voiceT -= dt;
    if (G.voiceT <= 0) {
      G.voiceT = rnd(32, 56);
      if (G.level <= 1) {
        var vids = ['istirja_f', 'condol1', 'condol2', 'istirja_m'];
        VO.play(vids[Math.floor(Math.random() * vids.length)], { vol: 0.45 });
      }
    }

    G.glimpseT -= dt;
    if (G.glimpseT <= 0) {
      G.glimpseT = rnd(18, 34) - G.danger * 8;
      var ang = rnd(0, TAU), rr = G.light * 0.85;
      G.glimpses.push({
        x: p.x + Math.cos(ang) * rr, y: p.y + Math.sin(ang) * rr,
        ttl: 0.55, max: 0.55
      });
      A.whisper(rnd(-1, 1));
    }
    for (var gi = G.glimpses.length - 1; gi >= 0; gi--) {
      G.glimpses[gi].ttl -= dt;
      if (G.glimpses[gi].ttl <= 0) G.glimpses.splice(gi, 1);
    }

    // --- hint toward the nearest thing after a while without progress
    G.noPickT += dt;
    G.hintT = (G.noPickT > 26 && G.items.some(function (x) { return !x.taken; })) ? 1 : 0;

    // --- act button state
    var near = !!nearestItem() || (G.exit && dist(p, G.exit) < 1.15);
    var btn = $('actBtn');
    var cls = near ? 'on' : '';
    if (btn.className !== cls) btn.className = cls;
    btn.textContent = nearestItem() ? 'التقط' : (near ? 'افتح' : 'تفاعل');

    if (G.shake > 0) G.shake = Math.max(0, G.shake - dt * 1.6);
  }

  var GHOST_WORDS = ['اطلع', 'متفضلش', 'هو وراك', 'سيبها وامشي', 'بتعمل إيه هنا', 'مش لوحدك', 'بلاش تبص'];
  function ghostWord() {
    var el = $('whisper');
    el.textContent = GHOST_WORDS[Math.floor(Math.random() * GHOST_WORDS.length)];
    el.className = 'on';
    clearTimeout(ghostWord._t);
    ghostWord._t = setTimeout(function () { el.className = ''; }, 1500);
  }
  // ---------------------------------------------------------------- quality
  // Three tiers. High by default; the game measures its own frame time and
  // drops a tier (or two) on weak phones like the itel A56.
  var QSET = [
    { name: 'خفيف', dprMax: 1.0, maxPx: 175000, particles: 0, wisps: 0, lightDiv: 4, grain: false, shadows: false, tex: 40 },
    { name: 'متوسط', dprMax: 1.35, maxPx: 290000, particles: 14, wisps: 2, lightDiv: 3, grain: false, shadows: true, tex: 48 },
    { name: 'عالي', dprMax: 2.0, maxPx: 470000, particles: 36, wisps: 4, lightDiv: 2, grain: true, shadows: true, tex: 72 }
  ];
  var QUAL = { tier: 2, auto: true, probe: 0, probeSum: 0, done: false };
  function qs() { return QSET[QUAL.tier]; }
  function applyTier(t) {
    QUAL.tier = clamp(t, 0, 2);
    QUAL.done = true;
    QUAL.probe = 0; QUAL.probeSum = 0;
    try { localStorage.setItem('aza.quality', String(QUAL.tier)); } catch (e) { }
    resize();
    if (G.map) buildMap();
    if (typeof refreshParticles === 'function') refreshParticles();
  }

  // ---------------------------------------------------------------- render
  var vignette = null, grain = null, mapTex = null, lightCv = null, lightCtx = null;

  function resize() {
    var w = window.innerWidth, h = window.innerHeight;
    var Q = qs();
    var dpr = Math.min(window.devicePixelRatio || 1, Q.dprMax);
    var px = w * h * dpr * dpr;
    if (px > Q.maxPx) dpr = Math.max(1, dpr * Math.sqrt(Q.maxPx / px));
    cv.width = Math.max(1, Math.round(w * dpr));
    cv.height = Math.max(1, Math.round(h * dpr));
    cv.style.width = w + 'px';
    cv.style.height = h + 'px';
    G.VW = cv.width; G.VH = cv.height;
    G.SCALE = G.VW / 8.2;
    buildVignette();
    buildLightLayer();
  }

  function buildVignette() {
    var c = document.createElement('canvas');
    c.width = G.VW; c.height = G.VH;
    var x = c.getContext('2d');
    var r = Math.hypot(G.VW, G.VH) * 0.62;
    var g = x.createRadialGradient(G.VW / 2, G.VH / 2, r * 0.30, G.VW / 2, G.VH / 2, r);
    g.addColorStop(0, 'rgba(0,0,0,0)');
    g.addColorStop(0.55, 'rgba(0,0,0,0.30)');
    g.addColorStop(1, 'rgba(0,0,0,0.92)');
    x.fillStyle = g; x.fillRect(0, 0, G.VW, G.VH);
    vignette = c;
  }

  function buildLightLayer() {
    var d = qs().lightDiv;
    lightCv = document.createElement('canvas');
    lightCv.width = Math.max(2, Math.round(G.VW / d));
    lightCv.height = Math.max(2, Math.round(G.VH / d));
    lightCtx = lightCv.getContext('2d');
  }

  function buildGrain() {
    var c = document.createElement('canvas');
    c.width = 96; c.height = 96;
    var x = c.getContext('2d');
    var img = x.createImageData(96, 96), d = img.data;
    for (var i = 0; i < d.length; i += 4) {
      var v = 110 + Math.random() * 140;
      d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255;
    }
    x.putImageData(img, 0, 0);
    grain = ctx.createPattern(c, 'repeat');
  }

  // deterministic pseudo random per tile
  function hash2(x, y, s) {
    var h = (x * 374761393 + y * 668265263 + (s || 0) * 1274126177) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
  }

  // ---------------------------------------------------------------- map art
  // The whole level is painted once into an offscreen canvas: plaster, dirt,
  // stains, cracks, plastic chairs, lanterns, tarpaulin, headstones.
  function buildMap() {
    var P = qs().tex;
    var W = G.W, H = G.H, lvl = G.level;
    var c = document.createElement('canvas');
    c.width = W * P; c.height = H * P;
    var x = c.getContext('2d');
    x.fillStyle = '#08070a';
    x.fillRect(0, 0, c.width, c.height);

    var floorBase = lvl === 2 ? '#221c16' : (lvl === 1 ? '#241f19' : '#292327');
    var wallBase = lvl === 2 ? '#2a221b' : '#3a3138';

    for (var ty = 0; ty < H; ty++) {
      for (var tx = 0; tx < W; tx++) {
        if (G.map[ty][tx]) continue;
        var px0 = tx * P, py0 = ty * P;
        x.fillStyle = floorBase;
        x.fillRect(px0, py0, P, P);
        // grain
        var n = Math.floor(P * P / 26);
        for (var i = 0; i < n; i++) {
          var r1 = hash2(tx, ty, i * 3 + 1), r2 = hash2(tx, ty, i * 3 + 2), r3 = hash2(tx, ty, i * 3 + 3);
          var v = r3 > 0.5 ? 255 : 0;
          x.fillStyle = 'rgba(' + v + ',' + v + ',' + v + ',' + (0.02 + r3 * 0.05) + ')';
          x.fillRect(px0 + r1 * P, py0 + r2 * P, 1 + r3 * 2, 1 + r3 * 2);
        }
        // stains
        if (hash2(tx, ty, 9) > 0.72) {
          var sr = (0.18 + hash2(tx, ty, 11) * 0.3) * P;
          var sg = x.createRadialGradient(px0 + P * 0.5, py0 + P * 0.5, 0, px0 + P * 0.5, py0 + P * 0.5, sr);
          sg.addColorStop(0, 'rgba(10,8,10,0.35)');
          sg.addColorStop(1, 'rgba(10,8,10,0)');
          x.fillStyle = sg;
          x.fillRect(px0, py0, P, P);
        }
        // cement seams in the house
        if (lvl === 0) {
          x.strokeStyle = 'rgba(0,0,0,0.22)';
          x.lineWidth = 1;
          x.beginPath();
          x.moveTo(px0, py0 + 0.5); x.lineTo(px0 + P, py0 + 0.5);
          x.moveTo(px0 + 0.5, py0); x.lineTo(px0 + 0.5, py0 + P);
          x.stroke();
        }
        // straw / dry grass in the tent and the cemetery
        if (lvl > 0) {
          x.strokeStyle = 'rgba(120,100,70,0.14)';
          x.lineWidth = 1;
          for (var s = 0; s < 3; s++) {
            var gx = px0 + hash2(tx, ty, 30 + s) * P, gy = py0 + hash2(tx, ty, 40 + s) * P;
            x.beginPath();
            x.moveTo(gx, gy);
            x.lineTo(gx + (hash2(tx, ty, 50 + s) - 0.5) * 7, gy - 4 - hash2(tx, ty, 60 + s) * 5);
            x.stroke();
          }
        }
      }
    }

    // walls
    for (var wy = 0; wy < H; wy++) {
      for (var wx = 0; wx < W; wx++) {
        if (!G.map[wy][wx]) continue;
        var px1 = wx * P, py1 = wy * P;
        if (lvl === 2) {
          // grave mound
          var mg = x.createRadialGradient(px1 + P * 0.5, py1 + P * 0.45, P * 0.05, px1 + P * 0.5, py1 + P * 0.5, P * 0.62);
          mg.addColorStop(0, '#3d3228');
          mg.addColorStop(0.7, '#2a221b');
          mg.addColorStop(1, '#161210');
          x.fillStyle = mg;
          x.beginPath();
          x.ellipse(px1 + P * 0.5, py1 + P * 0.52, P * 0.46, P * 0.42, 0, 0, TAU);
          x.fill();
          if (hash2(wx, wy, 77) > 0.55) {
            // headstone
            x.fillStyle = 'rgba(0,0,0,0.45)';
            x.fillRect(px1 + P * 0.36, py1 + P * 0.24, P * 0.3, P * 0.36);
            x.fillStyle = '#57504a';
            x.fillRect(px1 + P * 0.33, py1 + P * 0.2, P * 0.3, P * 0.34);
            x.fillStyle = '#6a625b';
            x.fillRect(px1 + P * 0.33, py1 + P * 0.2, P * 0.3, P * 0.07);
          }
        } else {
          var wg = x.createLinearGradient(0, py1, 0, py1 + P);
          wg.addColorStop(0, '#4a4048');
          wg.addColorStop(0.25, wallBase);
          wg.addColorStop(1, '#241d23');
          x.fillStyle = wg;
          x.fillRect(px1, py1, P, P);
          // plaster grain
          for (var k = 0; k < 12; k++) {
            var r4 = hash2(wx, wy, k + 5), r5 = hash2(wx, wy, k + 21);
            x.fillStyle = 'rgba(255,255,255,' + (0.015 + r5 * 0.03) + ')';
            x.fillRect(px1 + r4 * P, py1 + r5 * P, 2, 1);
          }
          // damp base
          x.fillStyle = 'rgba(0,0,0,0.35)';
          x.fillRect(px1, py1 + P * 0.82, P, P * 0.18);
          // cracks
          if (hash2(wx, wy, 61) > 0.55) {
            x.strokeStyle = 'rgba(0,0,0,0.35)';
            x.lineWidth = Math.max(1, P * 0.012);
            x.beginPath();
            var cxp = px1 + hash2(wx, wy, 62) * P, cyp = py1 + P * 0.15;
            x.moveTo(cxp, cyp);
            for (var st = 0; st < 4; st++) {
              cxp += (hash2(wx, wy, 63 + st) - 0.5) * P * 0.28;
              cyp += P * 0.16;
              x.lineTo(cxp, cyp);
            }
            x.stroke();
          }
          // tarpaulin panel in the tent
          if (lvl === 1 && hash2(wx, wy, 44) > 0.62) {
            x.fillStyle = 'rgba(48,58,54,0.55)';
            x.fillRect(px1 + P * 0.05, py1 + P * 0.06, P * 0.9, P * 0.7);
            x.strokeStyle = 'rgba(120,130,120,0.16)';
            x.lineWidth = 1;
            for (var t = 0; t < 4; t++) {
              x.beginPath();
              x.moveTo(px1 + P * 0.05, py1 + P * (0.12 + t * 0.16));
              x.lineTo(px1 + P * 0.95, py1 + P * (0.12 + t * 0.16));
              x.stroke();
            }
          }
        }
      }
    }

    // wall shadow onto the floor (baked depth)
    x.save();
    x.globalCompositeOperation = 'multiply';
    for (var sy = 0; sy < H; sy++) {
      for (var sx = 0; sx < W; sx++) {
        if (!G.map[sy][sx]) continue;
        var g2 = x.createLinearGradient(sx * P, (sy + 1) * P, sx * P, (sy + 1) * P + P * 0.55);
        g2.addColorStop(0, 'rgba(0,0,0,0.55)');
        g2.addColorStop(1, 'rgba(0,0,0,0)');
        x.fillStyle = g2;
        x.fillRect(sx * P, (sy + 1) * P, P, P * 0.55);
      }
    }
    x.restore();

    // props
    for (var py = 0; py < H; py++) {
      for (var px = 0; px < W; px++) {
        if (G.map[py][px]) continue;
        var hv = hash2(px, py, 101);
        var cx0 = px * P, cy0 = py * P;
        var nearWall = G.map[py - 1] && G.map[py - 1][px];
        // rug in the azaa rooms
        if (lvl === 0 && hv > 0.90) {
          x.fillStyle = 'rgba(74,36,34,0.55)';
          x.fillRect(cx0 + P * 0.1, cy0 + P * 0.1, P * 0.8, P * 0.8);
          x.strokeStyle = 'rgba(150,120,80,0.35)';
          x.lineWidth = 1;
          x.strokeRect(cx0 + P * 0.16, cy0 + P * 0.16, P * 0.68, P * 0.68);
          x.strokeStyle = 'rgba(150,120,80,0.2)';
          x.beginPath();
          x.moveTo(cx0 + P * 0.5, cy0 + P * 0.2); x.lineTo(cx0 + P * 0.5, cy0 + P * 0.8);
          x.stroke();
        } else if ((lvl === 0 || lvl === 1) && nearWall && hv > 0.45) {
          drawChair(x, cx0 + P * (0.3 + hash2(px, py, 7) * 0.4), cy0 + P * 0.62, P * 0.46, hash2(px, py, 8));
        } else if (lvl === 1 && hv > 0.84) {
          drawLantern(x, cx0 + P * 0.5, cy0 + P * 0.5, P * 0.3);
        } else if (lvl === 2 && hv > 0.86) {
          x.fillStyle = 'rgba(90,80,70,0.5)';
          x.beginPath();
          x.ellipse(cx0 + P * 0.5, cy0 + P * 0.55, P * 0.12, P * 0.08, 0, 0, TAU);
          x.fill();
        } else if (lvl === 0 && hv > 0.93) {
          // rolled tarp in the corner
          x.fillStyle = 'rgba(60,70,66,0.6)';
          x.fillRect(cx0 + P * 0.15, cy0 + P * 0.35, P * 0.7, P * 0.22);
          x.fillStyle = 'rgba(30,36,34,0.7)';
          x.fillRect(cx0 + P * 0.15, cy0 + P * 0.5, P * 0.7, P * 0.07);
        }
      }
    }

    mapTex = c;
  }

  function drawChair(x, cx, cy, s, rot) {
    x.save();
    x.translate(cx, cy);
    x.rotate((rot - 0.5) * 0.6);
    x.fillStyle = 'rgba(0,0,0,0.45)';
    x.beginPath(); x.ellipse(0, s * 0.28, s * 0.5, s * 0.22, 0, 0, TAU); x.fill();
    x.fillStyle = '#6a5c4c';
    x.fillRect(-s * 0.42, -s * 0.1, s * 0.84, s * 0.42);      // seat
    x.fillStyle = '#7d6d5a';
    x.fillRect(-s * 0.42, -s * 0.1, s * 0.84, s * 0.1);
    x.fillStyle = '#5a4d3f';
    x.fillRect(-s * 0.42, -s * 0.52, s * 0.1, s * 0.46);      // back legs
    x.fillRect(s * 0.32, -s * 0.52, s * 0.1, s * 0.46);
    x.fillStyle = '#6a5c4c';
    x.fillRect(-s * 0.42, -s * 0.6, s * 0.84, s * 0.12);      // back rest
    x.restore();
  }

  function drawLantern(x, cx, cy, s) {
    var g = x.createRadialGradient(cx, cy, 0, cx, cy, s * 2.2);
    g.addColorStop(0, 'rgba(255,190,110,0.20)');
    g.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = g;
    x.beginPath(); x.arc(cx, cy, s * 2.2, 0, TAU); x.fill();
    x.fillStyle = '#8a6a3a';
    x.fillRect(cx - s * 0.4, cy - s * 0.5, s * 0.8, s);
    x.fillStyle = 'rgba(255,214,150,0.85)';
    x.fillRect(cx - s * 0.25, cy - s * 0.32, s * 0.5, s * 0.6);
  }
  // ---------------------------------------------------------------- props/draw
  function worldToScreen(x, y) {
    return {
      x: G.VW / 2 + (x - G.cam.x) * G.SCALE,
      y: G.VH / 2 + (y - G.cam.y) * G.SCALE
    };
  }

  function drawItem(it) {
    var bob = Math.sin(G.t * 1.6 + it.ph) * 0.03;
    ctx.save();
    ctx.translate(it.x, it.y + bob);
    if (qs().shadows) {
      ctx.fillStyle = 'rgba(0,0,0,0.45)';
      ctx.beginPath(); ctx.ellipse(0, 0.14, 0.17, 0.07, 0, 0, TAU); ctx.fill();
    }
    ctx.strokeStyle = 'rgba(226,190,124,0.85)';
    ctx.fillStyle = 'rgba(226,190,124,0.9)';
    ctx.lineWidth = 0.042;
    var k = it.kind % 5;
    if (k === 0) {
      ctx.fillStyle = '#d8c9a8';
      ctx.fillRect(-0.045, -0.02, 0.09, 0.24);
      ctx.fillStyle = 'rgba(255,200,110,0.95)';
      ctx.beginPath(); ctx.arc(0, -0.09, 0.04 + Math.random() * 0.008, 0, TAU); ctx.fill();
    } else if (k === 1) {
      ctx.beginPath(); ctx.arc(-0.07, 0, 0.065, 0, TAU); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0.18, 0);
      ctx.moveTo(0.13, 0); ctx.lineTo(0.13, 0.06); ctx.stroke();
    } else if (k === 2) {
      ctx.fillStyle = 'rgba(60,50,44,0.9)';
      ctx.fillRect(-0.12, -0.1, 0.24, 0.2);
      ctx.strokeRect(-0.12, -0.1, 0.24, 0.2);
      ctx.fillStyle = 'rgba(190,180,165,0.55)';
      ctx.fillRect(-0.06, -0.03, 0.12, 0.08);
    } else if (k === 3) {
      ctx.beginPath(); ctx.arc(0, 0, 0.075, 0, TAU); ctx.stroke();
    } else {
      ctx.fillStyle = 'rgba(210,200,180,0.75)';
      ctx.fillRect(-0.1, -0.12, 0.2, 0.24);
      ctx.strokeStyle = 'rgba(90,80,70,0.7)';
      ctx.beginPath(); ctx.moveTo(-0.05, -0.03); ctx.lineTo(0.05, -0.03);
      ctx.moveTo(-0.05, 0.03); ctx.lineTo(0.05, 0.03); ctx.stroke();
    }
    ctx.restore();
  }

  function drawExit() {
    var e = G.exit;
    var pulse = 0.5 + Math.sin(G.t * 1.7) * 0.12;
    ctx.save();
    ctx.translate(e.x, e.y);
    ctx.fillStyle = 'rgba(24,16,12,0.95)';
    ctx.fillRect(-0.34, -0.42, 0.68, 0.84);
    ctx.fillStyle = 'rgba(150,104,58,' + pulse * 0.55 + ')';
    ctx.fillRect(-0.26, -0.34, 0.52, 0.68);
    ctx.strokeStyle = 'rgba(226,188,120,0.55)';
    ctx.lineWidth = 0.045;
    ctx.strokeRect(-0.34, -0.42, 0.68, 0.84);
    ctx.restore();
  }

  function drawPlayer() {
    var p = G.player;
    ctx.save();
    ctx.translate(p.x, p.y);
    if (qs().shadows) {
      ctx.fillStyle = 'rgba(0,0,0,0.55)';
      ctx.beginPath(); ctx.ellipse(0, 0.2, 0.24, 0.1, 0, 0, TAU); ctx.fill();
    }
    var body = ctx.createLinearGradient(0, -0.25, 0, 0.25);
    body.addColorStop(0, '#4a4048');
    body.addColorStop(1, '#221c22');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0.02, 0.19, 0.235, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = '#6b5f57';
    ctx.beginPath(); ctx.arc(0, -0.11, 0.082, 0, TAU); ctx.fill();
    var f = 0.75 + Math.random() * 0.45;
    ctx.fillStyle = 'rgba(255,196,104,' + (0.75 * f) + ')';
    ctx.beginPath(); ctx.arc(0.15, -0.15, 0.05 * f, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function drawEnt(e) {
    var d = dist(e, G.player);
    var vis = d < G.light * 1.05 || (e.chasing && d < G.light * 1.6);
    if (!vis) return;
    var a = clamp(1 - d / (G.light * 1.6), 0.3, 1);
    ctx.save();
    ctx.translate(e.x, e.y);
    var wob = Math.sin(e.ph * 2.4) * 0.03;
    if (qs().shadows) {
      ctx.fillStyle = 'rgba(0,0,0,' + (0.5 * a) + ')';
      ctx.beginPath(); ctx.ellipse(0, 0.3, 0.3, 0.12, 0, 0, TAU); ctx.fill();
    }
    var body = ctx.createLinearGradient(0, -0.4, 0, 0.4);
    body.addColorStop(0, 'rgba(10,8,12,' + a + ')');
    body.addColorStop(1, 'rgba(3,2,5,' + a + ')');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.ellipse(0, 0.1, 0.28, 0.44 + wob, 0, 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(198,188,168,' + (0.12 * a) + ')';
    ctx.beginPath();
    ctx.ellipse(0, -0.3, 0.12, 0.15, 0, 0, TAU);
    ctx.fill();
    ctx.restore();
  }

  function drawGlimpse(g) {
    var a = clamp(g.ttl / g.max, 0, 1) * 0.7;
    ctx.save();
    ctx.translate(g.x, g.y);
    ctx.fillStyle = 'rgba(5,4,7,' + a + ')';
    ctx.beginPath(); ctx.ellipse(0, 0.1, 0.27, 0.42, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }

  // ---------------------------------------------------------------- particles
  var parts = [], wisps = [];

  function refreshParticles() {
    parts = []; wisps = [];
    var n = qs().particles;
    for (var i = 0; i < n; i++) {
      parts.push({ x: Math.random(), y: Math.random(), vx: rnd(-0.01, 0.01), vy: rnd(-0.02, -0.004), r: rnd(0.6, 1.8), a: rnd(0.08, 0.28) });
    }
    for (var w = 0; w < qs().wisps; w++) {
      wisps.push({ x: Math.random(), y: Math.random(), r: rnd(0.16, 0.3), vx: rnd(-0.006, 0.006), vy: rnd(-0.004, 0.004), a: rnd(0.25, 0.45) });
    }
  }

  function updateParticles(dt) {
    for (var i = 0; i < parts.length; i++) {
      var p = parts[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.y < -0.05) { p.y = 1.05; p.x = Math.random(); }
      if (p.x < -0.05) p.x = 1.05;
      if (p.x > 1.05) p.x = -0.05;
    }
    for (var w = 0; w < wisps.length; w++) {
      var s = wisps[w];
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.x < -0.4) s.x = 1.4;
      if (s.x > 1.4) s.x = -0.4;
      if (s.y < -0.4) s.y = 1.4;
      if (s.y > 1.4) s.y = -0.4;
    }
  }

  // ---------------------------------------------------------------- world
  function drawWorld() {
    if (mapTex) ctx.drawImage(mapTex, 0, 0, mapTex.width, mapTex.height, 0, 0, G.W, G.H);
    if (G.exit) drawExit();
    for (var i = 0; i < G.items.length; i++) if (!G.items[i].taken) drawItem(G.items[i]);
    for (var gi = 0; gi < G.glimpses.length; gi++) drawGlimpse(G.glimpses[gi]);
    for (var ei = 0; ei < G.ents.length; ei++) drawEnt(G.ents[ei]);
    drawPlayer();
  }

  // ---------------------------------------------------------------- lighting
  function drawLighting() {
    var d = qs().lightDiv;
    var lc = lightCtx, lw = lightCv.width, lh = lightCv.height;
    lc.setTransform(1, 0, 0, 1, 0, 0);
    lc.globalCompositeOperation = 'source-over';
    lc.fillStyle = G.level === 2 ? 'rgba(7,9,15,0.90)' : 'rgba(9,8,13,0.86)';
    lc.fillRect(0, 0, lw, lh);

    var p = worldToScreen(G.player.x, G.player.y);
    var R = G.light * G.SCALE * G.flick;
    var px = p.x / d, py = p.y / d, r = R / d;

    // candle light
    lc.globalCompositeOperation = 'destination-out';
    var g = lc.createRadialGradient(px, py, r * 0.05, px, py, r);
    g.addColorStop(0, 'rgba(0,0,0,1)');
    g.addColorStop(0.36, 'rgba(0,0,0,0.97)');
    g.addColorStop(0.70, 'rgba(0,0,0,0.78)');
    g.addColorStop(0.90, 'rgba(0,0,0,0.32)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    lc.fillStyle = g;
    lc.beginPath(); lc.arc(px, py, r, 0, TAU); lc.fill();

    // fog banks drifting through the light
    lc.globalCompositeOperation = 'source-over';
    for (var i = 0; i < wisps.length; i++) {
      var s = wisps[i];
      var wx = s.x * lw, wy = s.y * lh, wr = s.r * lw;
      var fg = lc.createRadialGradient(wx, wy, 0, wx, wy, wr);
      fg.addColorStop(0, 'rgba(12,13,18,' + s.a + ')');
      fg.addColorStop(1, 'rgba(12,13,18,0)');
      lc.fillStyle = fg;
      lc.fillRect(wx - wr, wy - wr, wr * 2, wr * 2);
    }

    ctx.drawImage(lightCv, 0, 0, G.VW, G.VH);

    // warm candle colour + cool ambient
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var wg = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, R * 0.78);
    wg.addColorStop(0, 'rgba(255,172,92,0.22)');
    wg.addColorStop(0.6, 'rgba(255,152,72,0.08)');
    wg.addColorStop(1, 'rgba(255,150,70,0)');
    ctx.fillStyle = wg;
    ctx.fillRect(p.x - R, p.y - R, R * 2, R * 2);

    // dust motes floating in the light
    for (var k = 0; k < parts.length; k++) {
      var q = parts[k];
      var dx = q.x * G.VW, dy = q.y * G.VH;
      var dd = Math.hypot(dx - p.x, dy - p.y);
      if (dd > R) continue;
      var al = q.a * (1 - dd / R);
      ctx.fillStyle = 'rgba(255,226,180,' + al + ')';
      ctx.fillRect(dx, dy, q.r, q.r);
    }
    ctx.restore();
  }

  function drawGlows() {
    var S = G.SCALE;
    for (var i = 0; i < G.items.length; i++) {
      var it = G.items[i];
      if (it.taken) continue;
      var d = dist(it, G.player);
      var a = clamp(1 - d / 9, 0, 1) * 0.55;
      if (a <= 0.01) continue;
      var s = worldToScreen(it.x, it.y);
      var r = 1.15 * S;
      var g = ctx.createRadialGradient(s.x, s.y, 0, s.x, s.y, r);
      g.addColorStop(0, 'rgba(232,186,108,' + a + ')');
      g.addColorStop(1, 'rgba(232,186,108,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(s.x, s.y, r, 0, TAU); ctx.fill();
    }
    if (G.exit) {
      var de = dist(G.exit, G.player);
      var ae = clamp(1 - de / 6, 0, 1) * 0.24;
      if (ae > 0.01) {
        var se = worldToScreen(G.exit.x, G.exit.y);
        var re = 1.1 * S;
        var ge = ctx.createRadialGradient(se.x, se.y, 0, se.x, se.y, re);
        ge.addColorStop(0, 'rgba(200,92,66,' + ae + ')');
        ge.addColorStop(1, 'rgba(200,92,66,0)');
        ctx.fillStyle = ge;
        ctx.beginPath(); ctx.arc(se.x, se.y, re, 0, TAU); ctx.fill();
      }
    }
  }

  function drawHint() {
    var best = null, bd = 1e9;
    for (var i = 0; i < G.items.length; i++) {
      var it = G.items[i];
      if (it.taken) continue;
      var d = dist(it, G.player);
      if (d < bd) { bd = d; best = it; }
    }
    if (!best) return;
    var s = worldToScreen(best.x, best.y);
    var cx = G.VW / 2, cy = G.VH / 2;
    var ang = Math.atan2(s.y - cy, s.x - cx);
    var rad = Math.min(G.VW, G.VH) * 0.34;
    var ax = cx + Math.cos(ang) * rad, ay = cy + Math.sin(ang) * rad;
    var a = 0.22 + Math.sin(G.t * 3) * 0.13;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.rotate(ang);
    ctx.fillStyle = 'rgba(226,188,120,' + a + ')';
    ctx.beginPath();
    ctx.moveTo(14, 0); ctx.lineTo(-8, 8); ctx.lineTo(-8, -8);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }

  function render() {
    var S = G.SCALE;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = '#050406';
    ctx.fillRect(0, 0, G.VW, G.VH);
    if (!G.map) return;

    ctx.save();
    var sh = G.shake * 9;
    ctx.translate(G.VW / 2 + (sh ? rnd(-sh, sh) : 0), G.VH / 2 + (sh ? rnd(-sh, sh) : 0));
    ctx.scale(S, S);
    ctx.translate(-G.cam.x, -G.cam.y);
    drawWorld();
    ctx.restore();

    drawLighting();
    drawGlows();
    if (G.hintT) drawHint();
    if (vignette) ctx.drawImage(vignette, 0, 0);
    if (grain && qs().grain) {
      ctx.save();
      ctx.globalAlpha = 0.032;
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(-Math.random() * 96, -Math.random() * 96);
      ctx.fillStyle = grain;
      ctx.fillRect(0, 0, G.VW + 96, G.VH + 96);
      ctx.restore();
    }
    if (G.danger > 0.45) {
      ctx.fillStyle = 'rgba(46,6,8,' + ((G.danger - 0.45) * 0.45) + ')';
      ctx.fillRect(0, 0, G.VW, G.VH);
    }
  }
  // ---------------------------------------------------------------- cut-scene
  // The ambulance, then the coffin carried to the cemetery, then the burial.
  // Drawn on the canvas; the caption lives in the DOM so Arabic stays crisp.
  var cut = { t: 0, phase: -1, crowd: null };

  function cutText(phase) {
    var el = $('cutText');
    if (!el) return;
    el.textContent = phase === 0
      ? 'العربية جاية تنقل الميت. السارينة بعيدة، بس سامعها. النور الأحمر والأزرق بيروح وييجي على الحيطة، والناس واقفة على باب البيت لحد ما العربية تعدّي.'
      : phase === 1
      ? 'الناس شالوا النعش على كتافهم ومشوا وراه في هدوء لحد المقابر. مفيش كلام كتير، بس خطوات كتير.\n\nالطريق طويل، والتراب مستني.'
      : 'أهل البيت والجيران وقفوا حوالين القبر. الدعا ماشي من واحد للتاني، والتراب بيتدلق حتة حتة.\n\n«إنا لله وإنا إليه راجعون».';
  }

  function startCut(startT) {
    G.screen = 'cut';
    G.paused = false;
    cut.t = startT || 0;
    cut.phase = -1;
    cut.crowd = null;
    show('s-cut');
    A.init(); A.resume();
    if (cut.t < 11) A.sirenStart();
    cutText(cut.t < 11 ? 0 : (cut.t < 23 ? 1 : 2));
    $('btnCutGo').className = 'b hide';
    setTimeout(function () {
      if (G.screen === 'cut') $('btnCutGo').className = 'b';
    }, 2600);
  }

  function stopCut() {
    A.sirenStop();
    A.murmurStop();
  }

  function renderCut(dt) {
    cut.t += dt;
    var ph = cut.t < 11 ? 0 : (cut.t < 23 ? 1 : 2);
    if (ph !== cut.phase) {
      cut.phase = ph;
      cutText(ph);
      if (ph === 1) { A.sirenStop(); A.murmurStart(); }
      if (ph === 2) {
        VO.play('istirja_m', { vol: 0.8 });
        setTimeout(function () { if (G.screen === 'cut' && cut.phase === 2) VO.play('istirja_f', { vol: 0.72 }); }, 4600);
        setTimeout(function () { if (G.screen === 'cut' && cut.phase === 2) VO.play('condol1', { vol: 0.6 }); }, 9000);
        setTimeout(function () { if (G.screen === 'cut' && cut.phase === 2) VO.play('condol2', { vol: 0.55 }); }, 16000);
        setTimeout(function () { if (G.screen === 'cut' && cut.phase === 2) VO.play('istirja_m', { vol: 0.5 }); }, 24000);
      }
    }
    if (ph === 1) { renderProcession(cut.t - 11); return; }
    if (ph === 2) { renderBurial(cut.t - 23); return; }
    renderAmbulance(cut.t);
  }

  function renderAmbulance(t) {
    var W = G.VW, H = G.VH;
    var horizon = H * 0.56;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#080a10');
    sky.addColorStop(0.65, '#1b1a22');
    sky.addColorStop(1, '#2a2429');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // city blocks
    var bx = [0.01, 0.12, 0.23, 0.34, 0.47, 0.58, 0.70, 0.81, 0.92];
    var bh = [0.30, 0.44, 0.24, 0.52, 0.34, 0.40, 0.26, 0.47, 0.32];
    var bw = [0.11, 0.10, 0.13, 0.11, 0.14, 0.10, 0.13, 0.11, 0.12];
    for (var i = 0; i < bx.length; i++) {
      var x = bx[i] * W, w = bw[i] * W, h = bh[i] * horizon;
      var bg = ctx.createLinearGradient(x, horizon - h, x, horizon);
      bg.addColorStop(0, '#15141b');
      bg.addColorStop(1, '#0c0b10');
      ctx.fillStyle = bg;
      ctx.fillRect(x, horizon - h, w, h);
      for (var wy = horizon - h + 14; wy < horizon - 12; wy += 30) {
        for (var wx = x + 9; wx < x + w - 12; wx += 24) {
          if (((wx * 7 + wy * 13) | 0) % 5 === 0) {
            ctx.fillStyle = 'rgba(190,155,90,0.16)';
            ctx.fillRect(wx, wy, 8, 12);
          }
        }
      }
    }

    // road
    var road = ctx.createLinearGradient(0, horizon, 0, H);
    road.addColorStop(0, '#1a1a20');
    road.addColorStop(1, '#0a0a0d');
    ctx.fillStyle = road;
    ctx.fillRect(0, horizon, W, H - horizon);
    ctx.fillStyle = 'rgba(200,190,170,0.10)';
    for (var lx = -((t * 60) % 110); lx < W; lx += 110) ctx.fillRect(lx, horizon + (H - horizon) * 0.5, 52, 4);

    // ambulance
    var travel = Math.min(1, t / 9.5);
    var aw = Math.min(W * 0.78, 560), ah = aw * 0.42;
    var ax = W * 1.2 - travel * (W * 1.0);
    var ay = horizon - ah * 0.92;
    ctx.save();
    ctx.translate(ax, ay);
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.beginPath(); ctx.ellipse(aw * 0.5, ah * 1.02, aw * 0.52, ah * 0.1, 0, 0, TAU); ctx.fill();
    var bodyG = ctx.createLinearGradient(0, ah * 0.3, 0, ah * 0.85);
    bodyG.addColorStop(0, '#e4e1da');
    bodyG.addColorStop(1, '#a9a6a0');
    ctx.fillStyle = bodyG;
    ctx.fillRect(0, ah * 0.3, aw, ah * 0.55);
    ctx.fillRect(aw * 0.55, 0, aw * 0.45, ah * 0.36);
    ctx.fillStyle = '#8d2a2a';
    ctx.fillRect(0, ah * 0.52, aw, ah * 0.11);
    ctx.fillStyle = '#252a33';
    ctx.fillRect(aw * 0.59, ah * 0.07, aw * 0.15, ah * 0.22);
    ctx.fillRect(aw * 0.78, ah * 0.07, aw * 0.17, ah * 0.22);
    ctx.fillStyle = 'rgba(255,240,200,0.25)';
    ctx.fillRect(aw * 0.59, ah * 0.07, aw * 0.15, ah * 0.06);
    ctx.fillStyle = '#0c0c0e';
    ctx.beginPath(); ctx.arc(aw * 0.19, ah * 0.87, ah * 0.14, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(aw * 0.83, ah * 0.87, ah * 0.14, 0, TAU); ctx.fill();
    ctx.fillStyle = '#2a2a2e';
    ctx.beginPath(); ctx.arc(aw * 0.19, ah * 0.87, ah * 0.06, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.arc(aw * 0.83, ah * 0.87, ah * 0.06, 0, TAU); ctx.fill();
    // light bar
    var ph = (Math.sin(t * 6.2) + 1) / 2;
    ctx.fillStyle = 'rgba(232,70,70,' + (0.35 + ph * 0.6) + ')';
    ctx.fillRect(aw * 0.58, -ah * 0.04, aw * 0.13, ah * 0.06);
    ctx.fillStyle = 'rgba(96,160,240,' + (0.35 + (1 - ph) * 0.6) + ')';
    ctx.fillRect(aw * 0.74, -ah * 0.04, aw * 0.13, ah * 0.06);
    // headlight
    ctx.fillStyle = 'rgba(255,244,214,0.9)';
    ctx.fillRect(-aw * 0.01, ah * 0.62, aw * 0.035, ah * 0.1);
    ctx.restore();

    // flashing light spill on the street and the walls
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var gx = ax + aw * 0.7, gy = ay;
    var col = ph > 0.5 ? '226,64,64' : '86,150,240';
    var flash = ctx.createRadialGradient(gx, gy, 0, gx, gy, aw * 1.1);
    flash.addColorStop(0, 'rgba(' + col + ',' + (0.22 + ph * 0.14) + ')');
    flash.addColorStop(1, 'rgba(' + col + ',0)');
    ctx.fillStyle = flash;
    ctx.fillRect(0, 0, W, H);
    var beam = ctx.createRadialGradient(ax, ay + ah, 0, ax, ay + ah, aw * 0.9);
    beam.addColorStop(0, 'rgba(255,246,214,0.14)');
    beam.addColorStop(1, 'rgba(255,246,214,0)');
    ctx.fillStyle = beam;
    ctx.fillRect(0, horizon, W, H - horizon);
    ctx.restore();

    // rain
    ctx.strokeStyle = 'rgba(160,170,190,0.13)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var r = 0; r < 90; r++) {
      var rx = ((r * 97 + t * 130) % (W + 40)) - 20;
      var ry = ((r * 53 + t * 560) % (H + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 6, ry + 20);
    }
    ctx.stroke();

    if (vignette) ctx.drawImage(vignette, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.20)';
    ctx.fillRect(0, 0, W, H);
  }

  // mourners carrying the coffin to the cemetery
  function renderProcession(t2) {
    var W = G.VW, H = G.VH;
    var ground = H * 0.58;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var sky = ctx.createLinearGradient(0, 0, 0, ground);
    sky.addColorStop(0, '#07080d');
    sky.addColorStop(0.6, '#191820');
    sky.addColorStop(1, '#2b262c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, ground);

    ctx.fillStyle = '#100f14';
    for (var i = 0; i < 24; i++) {
      var gx = (i * 137) % W;
      var gw = 22 + (i % 4) * 10;
      var gh = 12 + (i % 5) * 8;
      ctx.fillRect(gx, ground - gh, gw, gh);
      if (i % 4 === 0) {
        ctx.fillStyle = 'rgba(74,68,60,0.5)';
        ctx.fillRect(gx + gw * 0.4, ground - gh - 14, 8, 14);
        ctx.fillStyle = '#100f14';
      }
    }

    var road = ctx.createLinearGradient(0, ground, 0, H);
    road.addColorStop(0, '#241d18');
    road.addColorStop(1, '#0d0a09');
    ctx.fillStyle = road;
    ctx.fillRect(0, ground, W, H - ground);
    ctx.fillStyle = 'rgba(160,140,110,0.07)';
    ctx.fillRect(0, ground, W, 5);

    var fh = Math.min(W, H) * 0.20;
    var baseY = ground + fh * 0.16;
    var walk = t2 * 2.1;
    var shift = t2 * W * 0.012;

    // lantern carried by the last man
    var lampX = W * 0.30 + fh * 3.3 - shift * 0.6;
    var lampY = baseY - fh * 1.05;

    for (var k = 0; k < 6; k++) {
      var x = W * 0.24 + k * fh * 0.58 - shift * 0.6;
      var ph = walk + k * 0.7;
      drawMourner(x, baseY + Math.sin(ph * 2) * fh * 0.02, fh, ph);
    }

    // coffin on their shoulders
    var cw = fh * 2.5, ch = fh * 0.34;
    var cx = W * 0.24 + fh * 0.29 - shift * 0.6;
    var cy = baseY - fh * 0.80;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(Math.sin(walk * 2) * 0.014);
    var cg = ctx.createLinearGradient(0, 0, 0, ch);
    cg.addColorStop(0, '#4a3527');
    cg.addColorStop(1, '#241a13');
    ctx.fillStyle = cg;
    ctx.fillRect(0, 0, cw, ch);
    ctx.fillStyle = 'rgba(120,90,60,0.35)';
    ctx.fillRect(0, 0, cw, ch * 0.18);
    ctx.restore();

    // warm lantern light
    var gl = ctx.createRadialGradient(lampX, lampY, 0, lampX, lampY, fh * 3.2);
    gl.addColorStop(0, 'rgba(255,190,110,0.22)');
    gl.addColorStop(0.5, 'rgba(255,175,95,0.08)');
    gl.addColorStop(1, 'rgba(255,175,95,0)');
    ctx.fillStyle = gl;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,214,150,0.9)';
    ctx.beginPath(); ctx.arc(lampX, lampY, fh * 0.05, 0, TAU); ctx.fill();

    ctx.fillStyle = 'rgba(150,135,110,0.10)';
    for (var d = 0; d < 46; d++) {
      var dx = ((d * 211 + t2 * 26) % (W + 60)) - 30;
      var dy = ground + ((d * 37) % (H - ground));
      ctx.fillRect(dx, dy, 2, 2);
    }

    if (vignette) ctx.drawImage(vignette, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 0, W, H);
  }

  function drawMourner(x, y, h, ph) {
    var sway = Math.sin(ph * 2) * h * 0.03;
    ctx.fillStyle = '#08070a';
    ctx.fillRect(x - h * 0.13, y - h * 0.45, h * 0.1, h * 0.45 + Math.sin(ph * 2) * h * 0.04);
    ctx.fillRect(x + h * 0.03, y - h * 0.45, h * 0.1, h * 0.45 - Math.sin(ph * 2) * h * 0.04);
    ctx.beginPath();
    ctx.moveTo(x - h * 0.17 + sway, y - h * 0.46);
    ctx.lineTo(x + h * 0.17 + sway, y - h * 0.46);
    ctx.lineTo(x + h * 0.13 + sway, y - h * 0.92);
    ctx.lineTo(x - h * 0.13 + sway, y - h * 0.92);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x + sway, y - h * 1.0, h * 0.115, 0, TAU);
    ctx.fill();
    // rim light so the shape reads against the dark
    ctx.strokeStyle = 'rgba(190,180,165,0.14)';
    ctx.lineWidth = Math.max(1, h * 0.012);
    ctx.beginPath();
    ctx.arc(x + sway, y - h * 1.0, h * 0.115, -2.4, -0.6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + h * 0.13 + sway, y - h * 0.9);
    ctx.lineTo(x + h * 0.13 + sway, y - h * 0.5);
    ctx.stroke();
  }
  // wide shot: the burial, a big crowd around the grave, dirt going in
  function renderBurial(t3) {
    var W = G.VW, H = G.VH;
    var horizon = H * 0.42;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#06070c');
    sky.addColorStop(0.7, '#181c24');
    sky.addColorStop(1, '#2a2a30');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    var mg = ctx.createRadialGradient(W * 0.76, horizon * 0.22, 0, W * 0.76, horizon * 0.22, H * 0.36);
    mg.addColorStop(0, 'rgba(140,160,190,0.12)');
    mg.addColorStop(1, 'rgba(140,160,190,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, horizon);

    // rows of graves going back
    for (var row = 0; row < 3; row++) {
      var ry = horizon - 4 + row * H * 0.035;
      var s = 0.6 + row * 0.3;
      for (var i = 0; i < 22; i++) {
        var gx = (i * 89 + row * 47) % W;
        ctx.fillStyle = 'rgba(16,14,15,' + (0.5 + row * 0.15) + ')';
        ctx.beginPath();
        ctx.ellipse(gx, ry, 34 * s, 11 * s, 0, 0, TAU);
        ctx.fill();
        if (i % 3 === 0) {
          ctx.fillStyle = 'rgba(92,84,76,' + (0.35 + row * 0.12) + ')';
          ctx.fillRect(gx - 5 * s, ry - 20 * s, 10 * s, 20 * s);
          ctx.fillStyle = 'rgba(120,110,100,0.25)';
          ctx.fillRect(gx - 5 * s, ry - 20 * s, 10 * s, 4 * s);
        }
      }
    }

    var gr = ctx.createLinearGradient(0, horizon, 0, H);
    gr.addColorStop(0, '#2b2318');
    gr.addColorStop(0.5, '#1b160f');
    gr.addColorStop(1, '#0b0908');
    ctx.fillStyle = gr;
    ctx.fillRect(0, horizon, W, H - horizon);

    var cx = W * 0.48, cy = H * 0.60;

    // crowd
    if (!cut.crowd) {
      cut.crowd = [];
      for (var p = 0; p < 44; p++) {
        var ang = (-0.05 + (p / 43) * 1.1) * Math.PI;
        var ring = (p % 3);
        var rad = W * (0.26 + ring * 0.085) * (0.9 + hash2(p, 3, 5) * 0.3);
        var px = cx + Math.cos(ang) * rad;
        var py = cy + Math.sin(ang) * rad * 0.42;
        if (py < horizon + 14) py = horizon + 14 + hash2(p, 7, 2) * 26;
        cut.crowd.push({
          x: px, y: py,
          h: 26 + (py - horizon) * 0.16 + hash2(p, 13, 4) * 8,
          ph: hash2(p, 11, 9) * 6.28
        });
      }
      cut.crowd.sort(function (a, b) { return a.y - b.y; });
    }

    // open grave
    var pitW = W * 0.20, pitH = pitW * 0.36;
    ctx.fillStyle = 'rgba(0,0,0,0.88)';
    ctx.beginPath();
    ctx.ellipse(cx, cy, pitW, pitH, 0, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(122,102,74,0.6)';
    ctx.lineWidth = Math.max(2, W * 0.007);
    ctx.beginPath();
    ctx.ellipse(cx, cy, pitW, pitH, 0, 0, TAU);
    ctx.stroke();
    // fresh dirt heap
    var dg = ctx.createRadialGradient(cx - pitW * 1.7, cy + pitH * 0.4, 0, cx - pitW * 1.7, cy + pitH * 0.4, pitW * 0.95);
    dg.addColorStop(0, '#3a2e20');
    dg.addColorStop(1, '#1a140d');
    ctx.fillStyle = dg;
    ctx.beginPath();
    ctx.ellipse(cx - pitW * 1.7, cy + pitH * 0.45, pitW * 0.95, pitH * 1.1, 0, 0, TAU);
    ctx.fill();

    // people
    for (var k = 0; k < cut.crowd.length; k++) {
      var m = cut.crowd[k];
      var sway = Math.sin(t3 * 1.1 + m.ph) * m.h * 0.02;
      ctx.fillStyle = 'rgba(8,7,10,0.95)';
      ctx.beginPath();
      ctx.ellipse(m.x + sway, m.y - m.h * 0.55, m.h * 0.2, m.h * 0.45, 0, 0, TAU);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(m.x + sway, m.y - m.h * 1.02, m.h * 0.135, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = 'rgba(200,186,164,0.10)';
      ctx.lineWidth = Math.max(1, m.h * 0.03);
      ctx.beginPath();
      ctx.arc(m.x + sway, m.y - m.h * 1.02, m.h * 0.135, -2.5, -0.7);
      ctx.stroke();
    }

    // the man with the shovel
    var sx = cx + pitW * 2.0, sy = cy + pitH * 0.4;
    var sh = 76;
    var swing = Math.sin(t3 * 1.7);
    ctx.fillStyle = 'rgba(6,5,8,0.97)';
    ctx.beginPath();
    ctx.ellipse(sx, sy - sh * 0.55, sh * 0.21, sh * 0.46, 0, 0, TAU);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(sx, sy - sh * 1.06, sh * 0.145, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = 'rgba(200,186,164,0.12)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy - sh * 1.06, sh * 0.145, -2.5, -0.7);
    ctx.stroke();
    ctx.save();
    ctx.translate(sx - sh * 0.1, sy - sh * 0.82);
    ctx.rotate(-0.9 + swing * 0.55);
    ctx.strokeStyle = '#4a3c2c';
    ctx.lineWidth = sh * 0.075;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-sh * 0.6, sh * 0.6);
    ctx.stroke();
    ctx.fillStyle = '#5a5048';
    ctx.beginPath();
    ctx.ellipse(-sh * 0.65, sh * 0.65, sh * 0.14, sh * 0.2, 0.7, 0, TAU);
    ctx.fill();
    ctx.restore();

    // dirt flying into the grave
    for (var d = 0; d < 16; d++) {
      var tt = (t3 * 0.7 + d / 16) % 1;
      var dx = lerp(sx - sh * 0.65, cx, tt);
      var dy = lerp(sy - sh * 0.25, cy, tt) - Math.sin(tt * Math.PI) * H * 0.10;
      ctx.fillStyle = 'rgba(72,58,40,' + (0.8 - tt * 0.55) + ')';
      ctx.fillRect(dx, dy, Math.max(2, W * 0.007), Math.max(2, W * 0.007));
    }

    // lantern light over the crowd
    var lx = cx - W * 0.33, ly = cy - H * 0.03;
    var lg = ctx.createRadialGradient(lx, ly, 0, lx, ly, W * 0.40);
    lg.addColorStop(0, 'rgba(255,190,108,0.22)');
    lg.addColorStop(0.45, 'rgba(255,175,95,0.09)');
    lg.addColorStop(1, 'rgba(255,175,95,0)');
    ctx.fillStyle = lg;
    ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(255,212,140,0.9)';
    ctx.beginPath();
    ctx.arc(lx, ly, Math.max(4, W * 0.01), 0, TAU);
    ctx.fill();
    ctx.fillStyle = 'rgba(60,44,26,0.9)';
    ctx.fillRect(lx - W * 0.012, ly, W * 0.024, H * 0.03);

    // dust in the air
    ctx.fillStyle = 'rgba(160,148,126,0.06)';
    for (var hz = 0; hz < 30; hz++) {
      var hx = ((hz * 173 + t3 * 18) % (W + 40)) - 20;
      var hy = horizon + ((hz * 61) % (H - horizon));
      ctx.fillRect(hx, hy, 3, 3);
    }

    if (vignette) ctx.drawImage(vignette, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 0, W, H);
  }
  // ---------------------------------------------------------------- drive
  // Interactive ambulance drive to the cemetery: pseudo-3D road, gas + brake.
  var drive = { speed: 0, dist: 0, target: 460, t: 0, gas: false, brake: false, done: false };

  function startDrive() {
    G.screen = 'drive';
    G.paused = false;
    drive.speed = 0; drive.dist = 0; drive.t = 0;
    drive.gas = false; drive.brake = false; drive.done = false;
    show('s-drive');
    A.init(); A.resume();
    A.sirenStart();
    A.sirenLevel(0.2);
    driveHud();
  }

  function driveHud() {
    var kmh = Math.round(drive.speed * 34);
    $('spd').textContent = arNum(kmh) + ' كم/س';
    $('dist').textContent = 'الطريق للمقابر: ' + arNum(Math.max(0, Math.round(drive.target - drive.dist))) + ' م';
  }

  function updateDrive(dt) {
    drive.t += dt;
    var acc = 0;
    if (drive.gas) acc += 26;
    if (drive.brake) acc -= 55;
    acc -= drive.speed * 1.6;                       // drag
    drive.speed = clamp(drive.speed + acc * dt, 0, 7.5);
    drive.dist += drive.speed * dt * 7;
    A.sirenLevel(clamp(drive.speed / 7.5, 0.12, 1));
    driveHud();
    if (drive.dist >= drive.target && !drive.done) {
      drive.done = true;
      A.sirenStop();
      A.murmurStart();
      setTimeout(function () {
        if (G.screen !== 'drive') return;
        startCut(11);
        cut.phase = -1;
      }, 900);
    }
  }

  function renderDrive() {
    var W = G.VW, H = G.VH, sp = drive.speed;
    var horizon = H * 0.40;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    var sky = ctx.createLinearGradient(0, 0, 0, horizon);
    sky.addColorStop(0, '#05060b');
    sky.addColorStop(0.6, '#151824');
    sky.addColorStop(1, '#33323c');
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, horizon);

    // moon
    var mg = ctx.createRadialGradient(W * 0.78, horizon * 0.30, 0, W * 0.78, horizon * 0.30, H * 0.30);
    mg.addColorStop(0, 'rgba(160,175,200,0.16)');
    mg.addColorStop(1, 'rgba(160,175,200,0)');
    ctx.fillStyle = mg;
    ctx.fillRect(0, 0, W, horizon);
    ctx.fillStyle = 'rgba(210,215,225,0.35)';
    ctx.beginPath(); ctx.arc(W * 0.78, horizon * 0.30, H * 0.022, 0, TAU); ctx.fill();

    // far skyline
    ctx.fillStyle = '#0d0c12';
    for (var i = 0; i < 20; i++) {
      var bx = (i * 131) % W;
      var bw2 = 26 + (i % 4) * 12;
      var bh2 = 16 + (i % 5) * 14;
      ctx.fillRect(bx, horizon - bh2, bw2, bh2);
    }

    // ground
    var grd = ctx.createLinearGradient(0, horizon, 0, H);
    grd.addColorStop(0, '#171420');
    grd.addColorStop(1, '#08070a');
    ctx.fillStyle = grd;
    ctx.fillRect(0, horizon, W, H - horizon);

    // low fog band over the road
    var fg2 = ctx.createLinearGradient(0, horizon - H * 0.04, 0, horizon + H * 0.14);
    fg2.addColorStop(0, 'rgba(70,78,94,0)');
    fg2.addColorStop(0.45, 'rgba(70,78,94,0.22)');
    fg2.addColorStop(1, 'rgba(70,78,94,0)');
    ctx.fillStyle = fg2;
    ctx.fillRect(0, horizon - H * 0.04, W, H * 0.18);

    // road (perspective trapezoid)
    var topHalf = W * 0.045, botHalf = W * 0.62;
    ctx.beginPath();
    ctx.moveTo(W / 2 - topHalf, horizon);
    ctx.lineTo(W / 2 + topHalf, horizon);
    ctx.lineTo(W / 2 + botHalf, H);
    ctx.lineTo(W / 2 - botHalf, H);
    ctx.closePath();
    ctx.fillStyle = '#1b1a20';
    ctx.fill();
    ctx.strokeStyle = 'rgba(190,180,160,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // centre dashes
    var off = (drive.dist * 0.09) % 1;
    for (var d = 0; d < 16; d++) {
      var t0 = ((d + off) / 16), t1 = t0 + 0.035;
      if (t0 > 1) continue;
      var y0 = horizon + Math.pow(t0, 2.2) * (H - horizon);
      var y1 = horizon + Math.pow(Math.min(1, t1), 2.2) * (H - horizon);
      var w0 = lerp(topHalf, botHalf, Math.pow(t0, 2.2)) * 0.05;
      ctx.fillStyle = 'rgba(220,210,190,0.30)';
      ctx.beginPath();
      ctx.moveTo(W / 2 - w0, y0);
      ctx.lineTo(W / 2 + w0, y0);
      ctx.lineTo(W / 2 + w0 * 1.4, y1);
      ctx.lineTo(W / 2 - w0 * 1.4, y1);
      ctx.closePath();
      ctx.fill();
    }

    // roadside posts, palms, low graves walls
    for (var k = 0; k < 18; k++) {
      var tt = ((k + (drive.dist * 0.045) % 1) / 18);
      if (tt > 1) continue;
      var yy = horizon + Math.pow(tt, 2.2) * (H - horizon);
      var scale = Math.pow(tt, 2.2);
      var side = k % 2 ? 1 : -1;
      var xx = W / 2 + side * (lerp(topHalf, botHalf, scale) + scale * W * 0.10);
      var ph = 26 + scale * H * 0.22;
      ctx.fillStyle = 'rgba(8,7,10,0.92)';
      if (k % 3 === 0) {
        ctx.fillRect(xx - ph * 0.05, yy - ph, ph * 0.1, ph);
        ctx.fillStyle = 'rgba(255,200,120,0.55)';
        ctx.beginPath(); ctx.arc(xx, yy - ph, ph * 0.07, 0, TAU); ctx.fill();
        var lg = ctx.createRadialGradient(xx, yy - ph, 0, xx, yy - ph, ph * 1.4);
        lg.addColorStop(0, 'rgba(255,190,110,0.14)');
        lg.addColorStop(1, 'rgba(255,190,110,0)');
        ctx.fillStyle = lg;
        ctx.fillRect(xx - ph * 1.4, yy - ph * 1.4, ph * 2.8, ph * 2.8);
      } else {
        ctx.beginPath();
        ctx.ellipse(xx, yy, ph * 0.16, ph * 0.42, 0, 0, TAU);
        ctx.fill();
        ctx.fillRect(xx - ph * 0.02, yy - ph * 0.1, ph * 0.04, ph * 0.12);
      }
    }

    // headlight cone
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    var hl = ctx.createRadialGradient(W / 2, H * 1.02, 0, W / 2, H * 1.02, H * 0.62);
    hl.addColorStop(0, 'rgba(255,244,208,0.22)');
    hl.addColorStop(0.5, 'rgba(255,240,200,0.08)');
    hl.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = hl;
    ctx.fillRect(0, horizon, W, H - horizon);
    ctx.restore();

    // rain streaks, faster with speed
    ctx.strokeStyle = 'rgba(170,180,200,0.16)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (var r = 0; r < 70; r++) {
      var rx = ((r * 97 + drive.t * (140 + sp * 90)) % (W + 40)) - 20;
      var ry = ((r * 53 + drive.t * (420 + sp * 260)) % (H + 40)) - 20;
      ctx.moveTo(rx, ry);
      ctx.lineTo(rx - 4 - sp, ry + 14 + sp * 3);
    }
    ctx.stroke();

    // bonnet + wing mirrors
    ctx.fillStyle = '#0b0b0e';
    ctx.beginPath();
    ctx.moveTo(0, H);
    ctx.lineTo(0, H * 0.86);
    ctx.quadraticCurveTo(W * 0.5, H * 0.78, W, H * 0.86);
    ctx.lineTo(W, H);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(180,30,30,0.55)';
    ctx.fillRect(0, H * 0.855, W, H * 0.012);

    if (vignette) ctx.drawImage(vignette, 0, 0);
    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 0, W, H);
  }
  // ---------------------------------------------------------------- voice
  // Narrator / whispers in Egyptian Arabic. Clips are bundled with the game
  // (generated for this game, nothing licensed from anyone).
  var VOICE = {
    intro1: 'voice/aza_intro1.mp3',
    intro2: 'voice/aza_intro2.mp3',
    intro3: 'voice/aza_intro3.mp3',
    end: 'voice/aza_end.mp3',
    caught: 'voice/aza_caught.mp3',
    all: 'voice/aza_all.mp3',
    wh1: 'voice/aza_wh1.mp3',
    wh2: 'voice/aza_wh2.mp3',
    wh3: 'voice/aza_wh3.mp3',
    wh4: 'voice/aza_wh4.mp3',
    wh5: 'voice/aza_wh5.mp3',
    istirja_m: 'voice/aza_istirja_m.mp3',
    istirja_f: 'voice/aza_istirja_f.mp3',
    condol1: 'voice/aza_condol1.mp3',
    condol2: 'voice/aza_condol2.mp3'
  };
  var VO = {
    el: null, cur: '', narrating: false, lastWhisper: -99,
    init: function () {
      if (this.el) return;
      try {
        this.el = new Audio();
        this.el.preload = 'auto';
        this.el.addEventListener('ended', function () { VO.narrating = false; });
        this.el.addEventListener('error', function () { VO.narrating = false; });
      } catch (e) { this.el = null; }
    },
    play: function (id, opts) {
      if (!G.sound) return;
      this.init();
      if (!this.el || !VOICE[id]) return;
      opts = opts || {};
      if (this.narrating && !opts.interrupt) return;
      try {
        this.el.pause();
        this.el.src = VOICE[id];
        this.el.volume = opts.vol == null ? 1 : opts.vol;
        this.narrating = !!opts.narrate;
        var pr = this.el.play();
        if (pr && pr.catch) pr.catch(function () { });
      } catch (e) { }
    },
    stop: function () {
      this.narrating = false;
      if (this.el) { try { this.el.pause(); } catch (e) { } }
    },
    whisper: function () {
      if (!G.sound) return;
      if (G.t - this.lastWhisper < 3) return;
      this.lastWhisper = G.t;
      var ids = ['wh1', 'wh2', 'wh3', 'wh4', 'wh5'];
      this.play(ids[Math.floor(Math.random() * ids.length)], { vol: 0.55, interrupt: false });
    }
  };
  function say(text) { /* spoken lines come from the bundled clips */ }

  // Recitation played quietly behind the azaa scenes.
  // Source: Surah Yaseen, reciter Mishary Rashid Alafasy, from everyayah.com
  // (files offered there for free download and use). Trimmed to 64 s, mono.
  var QURAN = {
    el: null,
    init: function () {
      if (this.el) return;
      try {
        this.el = new Audio('quran/yasin.mp3');
        this.el.loop = true;
        this.el.volume = 0.30;
      } catch (e) { this.el = null; }
    },
    play: function () {
      if (!G.sound) return;
      this.init();
      if (!this.el) return;
      try { var p = this.el.play(); if (p && p.catch) p.catch(function () { }); } catch (e) { }
    },
    stop: function () {
      if (!this.el) return;
      try { this.el.pause(); } catch (e) { }
    }
  };

  // ---------------------------------------------------------------- story
  var STORY = [
    {
      vo: 'intro1',
      text: 'الساعة اتنين ونص بالليل.\nالراجل اللي اتوفي اتغسل واتكفن، والناس صلّوا عليه ودفنوه النهاردة، ورجعوا قعدوا العزاء.\n\nالسرادق اتلم، والناس مشيت، وإنت قاعد لوحدك بتقفل البيت.\nبس فاضل حاجات جوه لازم ترجع لأهل البيت قبل بكرة: الشمعة، المفتاح، والصورة.\n\nادخل لمّهم واطلع من الباب.\nومتنساش تقفل النور وراك.'
    },
    {
      vo: 'intro2',
      text: 'الباب اللي طلعت منه مش بيوصلك للشارع.\nإنت واقف في السرادق، الكراسي لسه مرصوصة زي ما الناس سابتها، والفانوس اللي نوّر العزاء لسه شغال.\n\nقالولك: كل حاجة تخص الميت لازم تتلم قبل الفجر.\nوفي حاجة في السرادق مش عايزة الحاجات تتلم.\n\nلمّ الأربع حاجات، واوصل للبوابة.'
    },
    {
      vo: 'intro3',
      text: 'لقيت نفسك في المقابر، والطريق للقبر لسه طويل.\nالناس شايلين النعش وودّوه المقابر.\nولسه فاضل شوية تراب ما اتدلقش، وأهل الميت مستنيين.\n\nخد المفتاح والصورة، وروح للقبر.\n\nمتجريش، ومتكسرش حاجة، ومتردّش على اللي بينده باسمك.'
    }
  ];

  var CLEAR_LINES = [
    'طلعت من الباب. بس الباب ما وصلكش للشارع.',
    'السرادق فضل وراك. البوابة فتحت على المقابر.',
    'وصلت.'
  ];

  var END_TEXT = 'وصلت للقبر وحطيت الحاجات جنبه.\nالتراب اتدلق، والدعا خلص، والناس مشيت واحدة واحدة.\n\nإنت وقفت لوحدك شوية، زي ما بيقف كل واحد فينا.\nولما رجعت لورا، لقيت خطاويك على التراب... مش لوحدها.\n\nخلصت «ليلة العزاء».\nشكراً إنك لعبت.';

  // ---------------------------------------------------------------- flow
  function goTitle() {
    G.screen = 'title';
    G.paused = false;
    VO.stop();
    QURAN.stop();
    if (A.sirenNode) A.sirenStop();
    show('s-title');
    $('btnContinue').className = 'b' + (G.unlocked > 0 ? '' : ' hide');
    $('btnReset').className = 'b ghost' + (G.unlocked > 0 || G.deaths > 0 ? '' : ' hide');
    $('btnSound').textContent = 'الصوت: ' + (G.sound ? 'مفتوح' : 'مقفول');
    $('btnSound2').textContent = $('btnSound').textContent;
    if ($('btnQual')) $('btnQual').textContent = 'الجرافيك: ' + qs().name;
  }

  function showStory(i) {
    storyLevel = i;
    G.screen = 'story';
    QURAN.stop();
    show('s-story');
    $('storyText').textContent = STORY[i].text;
    $('btnStoryGo').textContent = 'يلا';
    VO.play(STORY[i].vo, { narrate: true, interrupt: true });
  }

  function beginLevel(i) {
    VO.stop();
    startLevel(i);
    G.screen = 'play';
    hudOn();
    A.resume();
    if (i <= 1) QURAN.play(); else QURAN.stop();
    if (i === 0) toast('لمّ ' + arNum(G.total) + ' حاجات');
  }

  function endGame() {
    G.screen = 'end';
    G.unlocked = LEVELS.length - 1;
    writeSave();
    QURAN.stop();
    $('endText').textContent = END_TEXT;
    show('s-end');
    VO.play('end', { narrate: true, interrupt: true });
  }

  function pauseGame() {
    if (G.screen !== 'play' || G.over) return;
    G.paused = true;
    G.screen = 'pause';
    show('s-pause');
    $('btnSound2').textContent = 'الصوت: ' + (G.sound ? 'مفتوح' : 'مقفول');
    VO.stop();
  }

  function resumeGame() {
    G.paused = false;
    G.screen = 'play';
    hudOn();
  }

  // ---------------------------------------------------------------- input
  var joy = { id: null, bx: 0, by: 0, kx: 0, ky: 0, on: false };

  function joyStart(x, y, id) {
    joy.id = id; joy.bx = x; joy.by = y; joy.kx = x; joy.ky = y; joy.on = true;
    input.x = input.y = 0;
  }
  function joyMove(x, y) {
    if (!joy.on) return;
    var dx = x - joy.bx, dy = y - joy.by;
    var d = Math.hypot(dx, dy), max = Math.max(52, Math.min(G.VW, G.VH) * 0.11);
    if (d > max) { dx *= max / d; dy *= max / d; d = max; }
    joy.kx = joy.bx + dx; joy.ky = joy.by + dy;
    var m = d / max;
    if (m < 0.16) { input.x = input.y = 0; return; }
    var n = Math.hypot(dx, dy) || 1;
    var amp = Math.min(1, m * 1.35);
    input.x = dx / n * amp;
    input.y = dy / n * amp;
  }
  function joyEnd() { joy.on = false; input.x = input.y = 0; }

  function drawJoy() {
    if (!joy.on) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(200,180,150,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(joy.bx, joy.by, 46, 0, TAU); ctx.stroke();
    ctx.fillStyle = 'rgba(210,190,155,0.14)';
    ctx.beginPath(); ctx.arc(joy.kx, joy.ky, 20, 0, TAU); ctx.fill();
    ctx.restore();
  }

  function bindInput() {
    cv.addEventListener('touchstart', function (ev) {
      ev.preventDefault();
      A.init(); A.resume();
      if (G.screen !== 'play' || G.paused) return;
      var t = ev.changedTouches[0];
      joyStart(t.clientX, t.clientY, t.identifier);
    }, { passive: false });
    cv.addEventListener('touchmove', function (ev) {
      ev.preventDefault();
      if (!joy.on) return;
      for (var i = 0; i < ev.changedTouches.length; i++) {
        var t = ev.changedTouches[i];
        if (t.identifier === joy.id) joyMove(t.clientX, t.clientY);
      }
    }, { passive: false });
    cv.addEventListener('touchend', function (ev) {
      ev.preventDefault();
      for (var i = 0; i < ev.changedTouches.length; i++) {
        if (ev.changedTouches[i].identifier === joy.id) joyEnd();
      }
    }, { passive: false });
    cv.addEventListener('touchcancel', function () { joyEnd(); });

    cv.addEventListener('mousedown', function (ev) {
      A.init(); A.resume();
      if (G.screen !== 'play' || G.paused) return;
      joyStart(ev.clientX, ev.clientY, 'm');
    });
    window.addEventListener('mousemove', function (ev) { if (joy.on) joyMove(ev.clientX, ev.clientY); });
    window.addEventListener('mouseup', function () { joyEnd(); });

    var act = $('actBtn');
    act.addEventListener('touchstart', function (ev) { ev.preventDefault(); ev.stopPropagation(); tryAct(); }, { passive: false });
    act.addEventListener('click', function (ev) { ev.preventDefault(); tryAct(); });

    var keys = {};
    window.addEventListener('keydown', function (ev) {
      keys[ev.key] = true;
      if (ev.key === ' ' || ev.key === 'e' || ev.key === 'E') { ev.preventDefault(); tryAct(); }
      if (ev.key === 'Escape') { G.paused ? resumeGame() : pauseGame(); }
    });
    window.addEventListener('keyup', function (ev) { keys[ev.key] = false; });
    setInterval(function () {
      var x = (keys['ArrowRight'] || keys['d'] ? 1 : 0) - (keys['ArrowLeft'] || keys['a'] ? 1 : 0);
      var y = (keys['ArrowDown'] || keys['s'] ? 1 : 0) - (keys['ArrowUp'] || keys['w'] ? 1 : 0);
      if (x || y) {
        var n = Math.hypot(x, y);
        input.x = x / n; input.y = y / n;
      } else if (!joy.on && (input.x || input.y) && !keys._k) {
        input.x = input.y = 0;
      }
      keys._k = !!(x || y);
    }, 50);

    // ---- buttons
    $('btnStart').onclick = function () {
      A.init(); A.resume();
      showStory(0);
    };
    $('btnContinue').onclick = function () {
      A.init(); A.resume();
      showStory(G.unlocked);
    };
    $('btnSound').onclick = toggleSound;
    $('btnSound2').onclick = toggleSound;
    $('btnQual').onclick = function () {
      QUAL.auto = false;
      applyTier((QUAL.tier + 2) % 3);
      $('btnQual').textContent = 'الجرافيك: ' + qs().name;
      toast('الجرافيك: ' + qs().name);
    };
    $('btnReset').onclick = function () {
      G.unlocked = 0; G.deaths = 0; writeSave(); goTitle(); toast('اتمسح');
    };
    $('btnStoryGo').onclick = function () {
      beginLevel(G.screen === 'story' ? currentStoryLevel() : 0);
    };
    $('btnStorySkip').onclick = function () {
      beginLevel(currentStoryLevel());
    };
    $('pauseBtn').onclick = pauseGame;
    $('btnResume').onclick = resumeGame;
    $('btnRestart').onclick = function () { VO.stop(); beginLevel(G.level); };
    $('btnQuit').onclick = quit;
    $('btnRetry').onclick = function () { beginLevel(G.level); };
    $('btnDeadMenu').onclick = goTitle;
    $('btnNext').onclick = function () {
      var n = G.level + 1;
      if (n >= LEVELS.length) { endGame(); return; }
      if (n === 2 && !G.cutDone) { G.cutDone = true; startDrive(); return; }
      showStory(n);
    };
    $('btnCutGo').onclick = function () { stopCut(); showStory(2); };
    ['btnGas', 'btnBrake'].forEach(function (id) {
      var el = $(id);
      var set = function (v) { if (id === 'btnGas') drive.gas = v; else drive.brake = v; };
      el.addEventListener('touchstart', function (ev) { ev.preventDefault(); set(true); }, { passive: false });
      el.addEventListener('touchend', function (ev) { ev.preventDefault(); set(false); }, { passive: false });
      el.addEventListener('touchcancel', function () { set(false); });
      el.addEventListener('mousedown', function (ev) { ev.preventDefault(); set(true); });
      el.addEventListener('mouseup', function () { set(false); });
      el.addEventListener('mouseleave', function () { set(false); });
    });
    $('btnClearMenu').onclick = goTitle;
    $('btnEndAgain').onclick = function () { showStory(0); };
    $('btnEndMenu').onclick = goTitle;

    window.addEventListener('resize', function () { resize(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden && G.screen === 'play') pauseGame();
    });
    window.azaBack = function () {
      if (G.screen === 'play') { pauseGame(); return true; }
      if (G.screen === 'pause') { resumeGame(); return true; }
      if (G.screen === 'title') return false;
      goTitle();
      return true;
    };
  }

  var storyLevel = 0;
  function currentStoryLevel() { return storyLevel; }

  function toggleSound() {
    G.sound = !G.sound;
    writeSave();
    A.init();
    A.setMuted(!G.sound);
    if (!G.sound) { VO.stop(); QURAN.stop(); }
    else if (G.screen === 'play' && G.level <= 1) QURAN.play();
    $('btnSound').textContent = 'الصوت: ' + (G.sound ? 'مفتوح' : 'مقفول');
    $('btnSound2').textContent = $('btnSound').textContent;
  }

  function quit() {
    if (window.AndroidHost && window.AndroidHost.exitApp) { window.AndroidHost.exitApp(); return; }
    goTitle();
  }

  // ---------------------------------------------------------------- loop
  var lastT = 0;
  function loop(ts) {
    var raw = lastT ? (ts - lastT) / 1000 : 0.016;
    var dt = Math.min(0.05, raw);
    lastT = ts;
    if (QUAL.auto && !QUAL.done && G.screen === 'play' && !G.paused) {
      QUAL.probe++; QUAL.probeSum += Math.min(0.12, raw);
      if (QUAL.probe >= 100) {
        var avg = QUAL.probeSum / QUAL.probe;
        var t = avg > 0.042 ? 0 : (avg > 0.027 ? 1 : 2);
        if (t < QUAL.tier) { applyTier(t); toast('الجرافيك اتنزّل لـ' + qs().name); }
        QUAL.done = true;
      }
    }
    if (typeof updateParticles === 'function') updateParticles(dt);
    if (G.screen === 'cut') {
      renderCut(dt);
    } else if (G.screen === 'drive') {
      updateDrive(dt);
      renderDrive();
    } else {
      update(dt);
      render();
      if (G.screen === 'play' && !G.paused) drawJoy();
    }
    requestAnimationFrame(loop);
  }

  // ---------------------------------------------------------------- test hooks
  window.onerror = function (m, s, l, c) {
    var el = $('testlog');
    if (el) el.textContent += 'ERR ' + m + ' @' + l + ':' + c + '\n';
    return false;
  };

  function nearestAny() {
    var best = null, bd = 1e9;
    for (var i = 0; i < G.items.length; i++) {
      var it = G.items[i];
      if (it.taken) continue;
      var d = dist(G.player, it);
      if (d < bd) { bd = d; best = it; }
    }
    return best;
  }

  function botSolve(levelIdx) {
    G.frozen = true; G.debugBot = true;
    startLevel(levelIdx);
    G.screen = 'play'; G.paused = false;
    for (var i = 0; i < G.ents.length; i++) G.ents[i].frozen = true;
    var steps = 0, maxSteps = 12000, done = false, noPath = 0;
    while (steps < maxSteps) {
      var it = nearestAny();
      var target = it || (G.collected >= G.total ? G.exit : null);
      if (!target) break;
      var d = dist(G.player, target);
      if (d < 0.85) {
        tryAct();
        steps += 4;
        if (G.over) { done = true; break; }
        continue;
      }
      var path = bfsPath(G.player.x, G.player.y, target.x, target.y);
      if (!path.length) { noPath++; if (noPath > 3) break; steps += 10; continue; }
      var n = path[0];
      var dx = n.x - G.player.x, dy = n.y - G.player.y, dd = Math.hypot(dx, dy);
      if (dd < 0.02) { G.player.x = n.x; G.player.y = n.y; }
      else {
        var s = Math.min(dd, LEVELS[levelIdx].speed / 60);
        G.player.x += dx / dd * s;
        G.player.y += dy / dd * s;
      }
      steps++;
      update(1 / 60);
      if (G.over) { done = true; break; }
    }
    return { level: levelIdx, done: done, steps: steps, collected: G.collected, total: G.total, secs: +(steps / 60).toFixed(1) };
  }
  window.__bot = botSolve;
  window.__test = { G: G, startLevel: startLevel, update: update, render: render, tryAct: tryAct, bfsPath: bfsPath };

  // ---------------------------------------------------------------- boot
  function boot() {
    loadSave();
    try {
      var qv = localStorage.getItem('aza.quality');
      if (qv !== null) { QUAL.tier = clamp(parseInt(qv, 10) || 0, 0, 2); }
    } catch (e) { }
    resize();
    buildGrain();
    bindInput();
    goTitle();

    if (Q.shot != null) {
      // screenshot harness: start a level, walk a bit, freeze for the capture
      if (Q.shot === 'drive') {
        startDrive();
        drive.speed = Q.sp ? +Q.sp : 4.2;
        drive.dist = Q.d ? +Q.d : 140;
        driveHud();
        requestAnimationFrame(loop);
        return;
      }
      if (Q.shot === 'cut') {
        startCut();
        if (Q.t) { cut.t = +Q.t; cut.phase = -1; }
        requestAnimationFrame(loop);
        return;
      }
      if (Q.shot === 'story') { showStory(parseInt(Q.n, 10) || 0); requestAnimationFrame(loop); return; }
      var lv = parseInt(Q.shot, 10) || 0;
      startLevel(lv);
      G.screen = 'play';
      storyLevel = lv;
      if (Q.items) {
        for (var i = 0; i < Math.min(+Q.items, G.items.length); i++) { G.items[i].taken = true; G.collected++; }
        updateCounter();
      }
      if (Q.x) { G.player.x = +Q.x; G.player.y = +Q.y; G.cam.x = G.player.x; G.cam.y = G.player.y; }
      if (Q.ent) { G.ents[0].x = +Q.ent.split(',')[0]; G.ents[0].y = +Q.ent.split(',')[1]; }
      if (Q.act) $('actBtn').className = 'on';
      G.frozen = true;
      for (var fe = 0; fe < G.ents.length; fe++) G.ents[fe].frozen = true;
      requestAnimationFrame(loop);
      return;
    }
    if (Q.flow) {
      var log = [];
      var grab = function () {
        G.items.forEach(function (it) { it.taken = true; });
        G.collected = G.total; updateCounter();
        G.player.x = G.exit.x; G.player.y = G.exit.y; tryAct();
      };
      try {
        showStory(0); beginLevel(0); log.push('L0 play');
        grab(); log.push('L0 done=' + G.over);
        showStory(1); beginLevel(1); log.push('L1 play');
        grab(); log.push('L1 done=' + G.over);
        startDrive(); drive.dist = drive.target - 1; drive.speed = 4; updateDrive(0.5);
        log.push('drive=' + drive.done);
        startCut(11); renderCut(0.016); log.push('cut ph=' + cut.phase);
        renderCut(13); log.push('cut ph2=' + cut.phase);
        showStory(2); beginLevel(2); log.push('L2 play');
        grab(); log.push('L2 done=' + G.over);
      } catch (e) { log.push('ERR ' + e.message + ' @ ' + (e.stack || '').split('\n')[1]); }
      setTimeout(function () {
        log.push('screen=' + G.screen);
        $('testlog').textContent += 'FLOW\n' + log.join('\n') + '\n';
        document.title = 'FLOW ' + log.join(' | ');
      }, 1600);
      requestAnimationFrame(loop);
      return;
    }
    if (Q.audiotest) {
      var ids = Object.keys(VOICE), res = [], left = ids.length + 1;
      var done = function () {
        left--;
        if (left > 0) return;
        var el = $('testlog');
        el.textContent += 'AUDIO\n' + res.join('\n') + '\n';
        document.title = 'AUDIO ' + res.join(' | ');
      };
      ids.forEach(function (id) {
        var a = new Audio(VOICE[id]);
        a.addEventListener('loadedmetadata', function () { res.push(id + '=' + a.duration.toFixed(1)); done(); });
        a.addEventListener('error', function () { res.push(id + '=ERR'); done(); });
      });
      var q = new Audio('quran/yasin.mp3');
      q.addEventListener('loadedmetadata', function () { res.push('quran=' + q.duration.toFixed(1)); done(); });
      q.addEventListener('error', function () { res.push('quran=ERR'); done(); });
      return;
    }
    if (Q.bot != null) {
      var out = [];
      for (var l = 0; l < LEVELS.length; l++) out.push(JSON.stringify(botSolve(l)));
      var el = $('testlog');
      el.textContent += 'BOT\n' + out.join('\n') + '\n';
      document.title = 'BOT ' + out.join(' | ');
      G.screen = 'title';
      show('s-title');
      return;
    }
    requestAnimationFrame(loop);
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
