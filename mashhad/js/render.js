// Timeline rendering: canvas composition + audio mix + MediaRecorder capture.
const GAP = 0.28;           // seconds of tail after each line
const MIN_SCENE = 2.2;      // minimum scene length when a line has no audio

export function pickMime(){
  const list = [
    'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
    'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
    'video/mp4;codecs=avc1',
    'video/mp4',
    'video/webm;codecs=vp9,opus',
    'video/webm;codecs=vp8,opus',
    'video/webm'
  ];
  for(const m of list){ try { if(MediaRecorder.isTypeSupported(m)) return m; } catch(e){} }
  return '';
}
export const extFor = m => (m && m.indexOf('mp4') >= 0) ? 'mp4' : 'webm';

function noiseTile(size = 160){
  const c = document.createElement('canvas'); c.width = c.height = size;
  const x = c.getContext('2d'); const img = x.createImageData(size, size);
  for(let i=0;i<img.data.length;i+=4){
    const v = 120 + Math.random()*135;
    img.data[i] = img.data[i+1] = img.data[i+2] = v; img.data[i+3] = 22;
  }
  x.putImageData(img, 0, 0);
  return c;
}

export class Film {
  constructor(o){
    this.canvas = o.canvas;
    this.scenes = o.scenes;            // [{image, text, audio:[AudioBuffer]}]
    this.opts = Object.assign({width:720, height:1280, style:'general', watermark:true, music:true, lang:'ar', title:''}, o.opts||{});
    this.ctx = null; this.total = 0; this.starts = [];
    this.recorder = null; this.stopped = false; this.playing = false;
    this.grain = noiseTile();
  }
  async init(){
    const c = this.canvas;
    c.width = this.opts.width; c.height = this.opts.height;
    this.ctx = c.getContext('2d', {alpha:false});
    if(document.fonts && document.fonts.ready) { try { await document.fonts.ready; } catch(e){} }
    let t = 0;
    for(const s of this.scenes){
      const dur = Math.max(MIN_SCENE, (s.audioDur || 0) + GAP);
      this.starts.push(t);
      s._start = t; s._dur = dur;
      t += dur;
    }
    this.total = t;
  }
  ctxAudio(){
    if(!this.ac){
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ac = new AC();
      this.master = this.ac.createGain(); this.master.gain.value = 1;
      this.master.connect(this.ac.destination);
      this.dest = this.ac.createMediaStreamDestination();
      this.master.connect(this.dest);
    }
    return this.ac;
  }
  scheduleAudio(t0){
    const ac = this.ctxAudio();
    const voiceGain = ac.createGain(); voiceGain.gain.value = 1.0; voiceGain.connect(this.master);
    for(const s of this.scenes){
      if(!s.audio || !s.audio.length) continue;
      let at = t0 + s._start + 0.02;
      for(const buf of s.audio){
        const src = ac.createBufferSource(); src.buffer = buf; src.connect(voiceGain);
        src.start(Math.max(at, ac.currentTime));
        at += buf.duration;
      }
    }
    if(this.opts.music) this.scheduleMusic(t0, voiceGain);
  }
  scheduleMusic(t0, voiceGain){
    const ac = this.ac;
    const style = this.opts.style;
    const bus = ac.createGain();
    bus.gain.value = 0.0;
    bus.connect(this.master);
    const end = t0 + this.total + 0.6;
    const fadeIn = 1.2, fadeOut = 1.4;
    bus.gain.setValueAtTime(0.0001, t0);
    bus.gain.exponentialRampToValueAtTime(style === 'religious' ? 0.075 : 0.06, t0 + fadeIn);
    bus.gain.setValueAtTime(style === 'religious' ? 0.075 : 0.06, Math.max(t0 + fadeIn, end - fadeOut));
    bus.gain.exponentialRampToValueAtTime(0.0001, end);

    const scale = style === 'horror' ? [0, 1, 3, 6, 8]      // minor-ish
      : style === 'farming' ? [0, 4, 7, 9, 12]              // major pentatonic
      : style === 'religious' ? [0, 2, 4, 7, 9]             // major pentatonic soft
      : [0, 3, 7, 10, 12];
    const root = style === 'horror' ? 110 : 196;
    // drone / pad
    const pad = ac.createOscillator(); const padG = ac.createGain();
    pad.type = style === 'horror' ? 'sine' : 'triangle';
    pad.frequency.value = root / 2;
    padG.gain.value = style === 'horror' ? 0.5 : 0.32;
    const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = style === 'horror' ? 320 : 900;
    pad.connect(padG); padG.connect(lp); lp.connect(bus);
    pad.start(t0); pad.stop(end);
    // slow arpeggio
    const step = style === 'horror' ? 2.6 : 1.15;
    let i = 0;
    for(let at = t0 + 1.0; at < end - 0.8; at += step, i++){
      const deg = scale[(i * (style === 'horror' ? 3 : 2)) % scale.length] + (i % 2 ? 12 : 0);
      const f = root * Math.pow(2, deg / 12);
      const o = ac.createOscillator(); const g = ac.createGain();
      o.type = style === 'horror' ? 'sine' : 'triangle';
      o.frequency.value = f;
      const peak = style === 'horror' ? 0.10 : 0.13;
      g.gain.setValueAtTime(0.0001, at);
      g.gain.exponentialRampToValueAtTime(peak, at + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, at + step * 0.85);
      o.connect(g); g.connect(bus);
      o.start(at); o.stop(at + step);
    }
  }
  sceneAt(t){
    let i = 0;
    for(let k=0;k<this.scenes.length;k++){ if(t >= this.scenes[k]._start) i = k; }
    return i;
  }
  draw(t){
    const {width:W, height:H, style} = this.opts;
    const ctx = this.ctx;
    if(!this.scenes.length){ this.drawEmpty(W, H); return; }
    ctx.save();
    ctx.fillStyle = '#07070A'; ctx.fillRect(0,0,W,H);
    const idx = this.sceneAt(t);
    const sc = this.scenes[idx];
    const local = t - sc._start;
    const prog = Math.min(1, Math.max(0, local / sc._dur));
    // previous scene crossfade
    if(idx > 0 && local < 0.42){
      const prev = this.scenes[idx-1];
      this.drawStill(prev, 1, W, H, 1);
      ctx.globalAlpha = local / 0.42;
      this.drawStill(sc, prog, W, H);
      ctx.globalAlpha = 1;
    } else {
      this.drawStill(sc, prog, W, H);
    }
    // scrim
    const grad = ctx.createLinearGradient(0, H*0.42, 0, H);
    grad.addColorStop(0, 'rgba(4,4,6,0)');
    grad.addColorStop(0.45, 'rgba(4,4,6,.62)');
    grad.addColorStop(1, 'rgba(4,4,6,.94)');
    ctx.fillStyle = grad; ctx.fillRect(0, H*0.42, W, H*0.58);
    // side vignette
    const vg = ctx.createRadialGradient(W/2, H*0.45, W*0.25, W/2, H*0.5, H*0.72);
    vg.addColorStop(0,'rgba(0,0,0,0)'); vg.addColorStop(1,'rgba(0,0,0,.55)');
    ctx.fillStyle = vg; ctx.fillRect(0,0,W,H);
    // text
    this.drawText(sc, local, W, H);
    // watermark
    if(this.opts.watermark){
      ctx.save();
      ctx.globalAlpha = 0.9;
      ctx.font = `700 ${Math.round(W*0.030)}px Tajawal, sans-serif`;
      ctx.fillStyle = 'rgba(246,242,233,.62)';
      ctx.textAlign = 'left'; ctx.direction = 'ltr';
      ctx.fillText('مشهد', W*0.045, H*0.055);
      ctx.restore();
    }
    // grain
    ctx.save();
    ctx.globalAlpha = 0.35;
    const ox = Math.floor(Math.random()*160), oy = Math.floor(Math.random()*160);
    for(let y=-oy; y<H; y+=160) for(let x=-ox; x<W; x+=160) ctx.drawImage(this.grain, x, y);
    ctx.restore();
    ctx.restore();
  }
  drawEmpty(W, H){
    const ctx = this.ctx;
    const g = ctx.createLinearGradient(0,0,W,H);
    g.addColorStop(0,'#141420'); g.addColorStop(1,'#08080C');
    ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
    ctx.fillStyle = 'rgba(246,242,233,.30)';
    ctx.font = `700 ${Math.round(W*0.045)}px Tajawal, sans-serif`;
    ctx.textAlign = 'center'; ctx.direction = 'rtl';
    ctx.fillText('مشهد', W/2, H*0.5);
  }
  drawStill(sc, prog, W, H, alpha){
    const ctx = this.ctx;
    const img = sc.image;
    ctx.save();
    if(alpha !== undefined) ctx.globalAlpha = alpha;
    if(!img){
      const g = ctx.createLinearGradient(0,0,W,H);
      g.addColorStop(0,'#171722'); g.addColorStop(1,'#0A0A10');
      ctx.fillStyle = g; ctx.fillRect(0,0,W,H);
      ctx.restore(); return;
    }
    const zoom = 1.06 + 0.07*prog;
    const panX = (prog - 0.5) * W * 0.02 * (sc.pan === -1 ? -1 : 1);
    const panY = (prog - 0.5) * H * 0.012;
    const iw = img.width, ih = img.height;
    const scale = Math.max(W/iw, H/ih) * zoom;
    const dw = iw*scale, dh = ih*scale;
    const dx = (W - dw)/2 + panX, dy = (H - dh)/2 + panY;
    ctx.drawImage(img, dx, dy, dw, dh);
    ctx.restore();
  }
  drawText(sc, local, W, H){
    const ctx = this.ctx;
    const txt = (sc.text||'').trim();
    if(!txt) return;
    const appear = Math.min(1, Math.max(0, (local - 0.08) / 0.32));
    ctx.save();
    ctx.globalAlpha = appear;
    ctx.direction = this.opts.lang === 'en' ? 'ltr' : 'rtl';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    let size = Math.round(W * (txt.length > 150 ? 0.043 : txt.length > 95 ? 0.049 : 0.056));
    const maxW = W * 0.86;
    let lines = [];
    for(let guard=0; guard<8; guard++){
      ctx.font = `800 ${size}px Tajawal, sans-serif`;
      lines = wrapText(ctx, txt, maxW);
      const blockH = lines.length * size * 1.42;
      if(blockH <= H*0.34) break;
      size = Math.round(size * 0.92);
    }
    const lineH = size * 1.42;
    const blockH = lines.length * lineH;
    let y = H * 0.90 - blockH + lineH * 0.78;
    // accent line
    ctx.globalAlpha = appear * 0.95;
    ctx.fillStyle = 'rgba(233,185,92,.85)';
    const aw = Math.min(W*0.18, 90);
    ctx.fillRect(W/2 - aw/2, y - lineH*0.95, aw, Math.max(2, W*0.004));
    ctx.globalAlpha = appear;
    ctx.fillStyle = '#FFFFFF';
    ctx.shadowColor = 'rgba(0,0,0,.85)'; ctx.shadowBlur = W*0.03; ctx.shadowOffsetY = W*0.006;
    for(const ln of lines){
      ctx.fillText(ln, W/2, y);
      y += lineH;
    }
    ctx.restore();
  }
  async playPreview(onTime){
    await this.init();
    this.playing = true; this.stopped = false;
    const ac = this.ctxAudio();
    if(ac.state === 'suspended') await ac.resume();
    const t0 = ac.currentTime + 0.08;
    this.scheduleAudio(t0);
    this.draw(0);
    return new Promise(resolve => {
      const tick = () => {
        const t = ac.currentTime - t0;
        if(this.stopped || t >= this.total){ this.playing = false; this.draw(Math.max(0, Math.min(this.total - 0.01, t))); if(onTime) onTime(1); resolve(); return; }
        this.draw(Math.max(0, t));
        if(onTime) onTime(Math.max(0, t) / this.total, t);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
  }
  async record({onProgress, onTick}){
    await this.init();
    const ac = this.ctxAudio();
    if(ac.state === 'suspended') await ac.resume();
    const stream = this.canvas.captureStream(30);
    this.dest.stream.getAudioTracks().forEach(tr => stream.addTrack(tr));
    const mime = pickMime();
    const bitrate = this.opts.width >= 1080 ? 6000000 : 3500000;
    const opts = {videoBitsPerSecond: bitrate, audioBitsPerSecond: 128000};
    if(mime) opts.mimeType = mime;
    const rec = new MediaRecorder(stream, opts);
    const chunks = [];
    rec.ondataavailable = e => { if(e.data && e.data.size) chunks.push(e.data); };
    const done = new Promise(res => { rec.onstop = () => res(); });
    this.recorder = rec; this.stopped = false;
    let wakeLock = null;
    try { if('wakeLock' in navigator) wakeLock = await navigator.wakeLock.request('screen'); } catch(e){}
    rec.start(1000);
    await new Promise(r => setTimeout(r, 160));
    const t0 = ac.currentTime + 0.05;
    this.scheduleAudio(t0);
    await new Promise(resolve => {
      const tick = () => {
        const t = ac.currentTime - t0;
        if(this.stopped){ resolve(); return; }
        if(t >= this.total){ this.draw(this.total - 0.01); resolve(); return; }
        this.draw(Math.max(0, t));
        if(onTick) onTick(t, this.total);
        if(onProgress) onProgress(Math.max(0,t) / this.total);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    try { rec.stop(); } catch(e){}
    await done;
    stream.getTracks().forEach(tr => { try{ tr.stop(); }catch(e){} });
    if(wakeLock){ try{ await wakeLock.release(); }catch(e){} }
    this.recorder = null;
    const blob = new Blob(chunks, {type: mime || 'video/webm'});
    return {blob, mime: mime || 'video/webm', ext: extFor(mime)};
  }
  stop(){
    this.stopped = true;
    if(this.recorder && this.recorder.state !== 'inactive'){ try{ this.recorder.stop(); }catch(e){} }
  }
}

export function wrapText(ctx, text, maxWidth){
  const words = String(text).replace(/\s+/g,' ').split(' ');
  const lines = []; let cur = '';
  for(const w of words){
    const test = cur ? cur + ' ' + w : w;
    if(ctx.measureText(test).width <= maxWidth || !cur) cur = test;
    else { lines.push(cur); cur = w; }
  }
  if(cur) lines.push(cur);
  return lines;
}
