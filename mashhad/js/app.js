import { STR, t } from './i18n.js';
import { Store, loadSettings, saveSettings, DEFAULTS } from './store.js';
import { Engine, has, ctaLine, promptFor } from './engine.js';
import { Film } from './render.js';

const $ = s => document.querySelector(s);
const app = $('#app');
const S = {
  lang: 'ar', route: 'home', settings: null, project: null,
  images: new Map(),   // lineId -> {blob, url}
  audio: new Map(),    // lineId -> {buffers:[], dur}
  busy: false, cancel: false, lastRender: null, audioCtx: null
};
const uid = () => Math.random().toString(36).slice(2, 9);
const T = k => t(S.lang, k);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt = sec => { sec = Math.max(0, Math.round(sec)); const m = Math.floor(sec/60), s = sec%60; return m + ':' + String(s).padStart(2,'0'); };

function toast(msg, ms = 2600){
  const el = $('#toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), ms);
}
function ac(){
  if(!S.audioCtx){ const A = window.AudioContext || window.webkitAudioContext; S.audioCtx = new A(); }
  if(S.audioCtx.state === 'suspended') S.audioCtx.resume().catch(()=>{});
  return S.audioCtx;
}
function applyLang(){
  document.documentElement.lang = S.lang;
  document.documentElement.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  document.body.dir = S.lang === 'ar' ? 'rtl' : 'ltr';
  $('#langBtn').textContent = S.lang === 'ar' ? 'EN' : 'ع';
  document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = T(el.getAttribute('data-i18n')); });
}
function applyStyle(style){ document.body.dataset.style = style || 'general'; }
function go(route){
  S.route = route;
  if(location.hash !== '#/' + route) { try { history.pushState(null, '', '#/' + route); } catch(e){} }
  render(); window.scrollTo({top:0, behavior:'smooth'});
}
function routeFromHash(){
  const h = (location.hash || '').replace(/^#\/?/, '');
  return ['home','script','scenes','voice','export','settings','library','help'].indexOf(h) >= 0 ? h : 'home';
}
window.addEventListener('popstate', () => { S.route = routeFromHash(); render(); });
window.addEventListener('hashchange', () => { S.route = routeFromHash(); render(); });

function newProject(topic, style){
  return { id: uid(), created: Date.now(), updated: Date.now(), topic: topic||'', style: style||S.settings.style,
    title: topic||'', lang: S.lang, lines: [], exported: 0 };
}
async function saveProject(){
  if(!S.project) return;
  S.project.updated = Date.now();
  const plain = Object.assign({}, S.project, { lines: S.project.lines.map(l => ({ id:l.id, text:l.text, prompt:l.prompt })) });
  try { await Store.saveProject(plain); } catch(e){}
}
function lines(){ return S.project ? S.project.lines : []; }
function stats(){
  const n = lines().length;
  let dur = 0;
  for(const l of lines()){ const a = S.audio.get(l.id); dur += Math.max(2.2, (a ? a.dur : 0) + 0.28); }
  const imgOk = lines().filter(l => S.images.get(l.id)).length;
  const audOk = lines().filter(l => S.audio.get(l.id)).length;
  return {n, dur, imgOk, audOk};
}

/* ---------------- screens ---------------- */
function heroHTML(){
  return `<section class="hero fade-up">
    <div class="hero-media"><img src="assets/img/cover.jpg" alt="مشهد"></div>
    <div class="hero-body">
      <span class="hero-eyebrow">${esc(T('heroEyebrow'))}</span>
      <h1>${esc(T('heroTitle'))}</h1>
      <p>${esc(T('heroBody'))}</p>
    </div>
  </section>`;
}
function stepper(step){
  const names = [T('step1'), T('step2'), T('step3'), T('step4')];
  return `<div class="stepper">${names.map((n,i)=>`<div class="st ${i<=step?'on':''}" title="${esc(n)}"></div>`).join('')}</div>`;
}

function viewHome(){
  const p = S.project;
  const resume = p && p.lines.length ? `<div class="card" style="display:flex;align-items:center;gap:12px">
      <div style="flex:1;min-width:0">
        <div class="tiny">${esc(T('keepProject'))}</div>
        <div style="font-weight:800;margin-top:3px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.title||p.topic||'')}</div>
        <div class="tiny" style="margin-top:4px">${p.lines.length} ${esc(T('scenesCount'))} · ${fmt(stats().dur)}</div>
      </div>
      <button class="btn btn-ghost" style="width:auto;padding:11px 16px" data-act="resume">${esc(T('open'))}</button>
    </div>` : '';
  const needsSetup = !has(S.settings.apiKey) && !String(S.settings.imageProxy||'').trim();
  const notice = needsSetup ? `<div class="card" style="border-color:rgba(233,185,92,.35);background:linear-gradient(180deg,rgba(233,185,92,.10),rgba(233,185,92,.03))">
      <div style="display:flex;gap:12px;align-items:flex-start">
        <div style="flex:1;min-width:0"><div style="font-weight:800;font-size:14.5px">${esc(T('setupNeeded'))}</div></div>
        <button class="btn btn-quiet" style="width:auto;flex:0 0 auto;padding:9px 12px" data-act="toSettings">${esc(T('setupCta'))}</button>
      </div>
    </div>` : '';
  return `${heroHTML()}
  ${notice}
  ${resume}
  <div class="card fade-up">
    <label class="lbl" for="topic">${esc(T('topicLabel'))}</label>
    <input class="field" id="topic" placeholder="${esc(T('topicPh'))}" value="${esc(p && p.topic || '')}" autocomplete="off">
    <div class="section-title">${esc(T('styleLabel'))}</div>
    <div class="chips" id="styleChips">
      ${['horror','farming','religious','general'].map(s => `<button class="chip" data-style="${s}" aria-pressed="${(S.settings.style===s)?'true':'false'}">${esc(T('st_'+s))}</button>`).join('')}
    </div>
    <button class="btn btn-primary" data-act="write" style="margin-top:14px">${esc(T('writeScript'))}</button>
    <div class="hint">${esc(T('costNote'))}</div>
  </div>
  <div class="card fade-up">
    <div class="card-head"><h3>${esc(T('orPaste'))}</h3></div>
    <textarea id="pasteBox" placeholder="${esc(T('pastePh'))}"></textarea>
    <button class="btn btn-ghost" data-act="usePaste" style="margin-top:12px">${esc(T('useScript'))}</button>
  </div>`;
}

function viewScript(){
  const p = S.project;
  return `${stepper(0)}
  <div class="card-head"><h2>${esc(T('scriptTitle'))}</h2><span class="pill">${lines().length} ${esc(T('scenesCount'))}</span></div>
  <div class="hint" style="margin-bottom:12px">${esc(T('scriptHint'))}</div>
  <div class="card flush" id="lineList">
    ${lines().map((l,i)=>`<div class="scene">
      <div class="scene-num">${i+1}</div>
      <div class="scene-body">
        <textarea class="scene-text" rows="2" data-line="${l.id}">${esc(l.text)}</textarea>
        <div class="scene-meta"><span class="pill">${l.text.trim().split(/\s+/).length} ${S.lang==='en'?'words':'كلمة'}</span></div>
      </div>
    </div>`).join('')}
  </div>
  <div class="btn-row">
    <button class="btn btn-quiet" data-act="addLine">${esc(T('addLine'))}</button>
    <button class="btn btn-quiet" data-act="rewrite">${esc(T('regenerate'))}</button>
  </div>
  <button class="btn btn-primary" data-act="toScenes" style="margin-top:12px">${esc(T('next'))}</button>`;
}

function viewScenes(){
  const st = stats();
  return `${stepper(1)}
  <div class="card-head"><h2>${esc(T('scenesTitle'))}</h2><span class="pill">${st.imgOk}/${st.n}</span></div>
  <div class="hint" style="margin-bottom:10px">${esc(T('scenesHint'))}</div>
  <div class="bar ${S.busy?'indet':''}" id="imgBar"><i style="width:${st.n?Math.round(st.imgOk/st.n*100):0}%"></i></div>
  <div id="waitMsg" class="tiny" style="min-height:16px;margin-bottom:10px"></div>
  <div class="card flush" id="sceneList">
    ${lines().map((l,i)=>{
      const im = S.images.get(l.id);
      return `<div class="scene">
        <div class="scene-num">${i+1}</div>
        <div class="scene-thumb">${im?`<img src="${im.url}" alt="">`:`<span class="ph">${esc(T('pending'))}</span>`}</div>
        <div class="scene-body">
          <div class="scene-text" style="font-size:14px">${esc(l.text)}</div>
          <div class="scene-meta">
            <span class="pill ${im?'ok':''}">${im?esc(T('done')):esc(T('pending'))}</span>
            ${im?'':`<button class="pill" data-genone="${l.id}" style="cursor:pointer">${esc(T('genOne'))}</button>`}
          </div>
        </div>
      </div>`;
    }).join('')}
  </div>
  <div class="btn-row">
    <button class="btn btn-primary" data-act="genAll">${esc(T('genAll'))}</button>
  </div>
  <button class="btn btn-ghost" data-act="toVoice" style="margin-top:10px">${esc(T('next'))}</button>`;
}

function viewVoice(){
  const st = stats();
  const voiceOpts = S.lang === 'en'
    ? [['Kore', T('voiceEn')], ['Charon', T('voiceArM')]]
    : [['Kore', T('voiceAr')], ['Charon', T('voiceArM')], ['Aoede', T('voiceAr')]];
  return `${stepper(2)}
  <div class="card-head"><h2>${esc(T('voiceTitle'))}</h2><span class="pill">${st.audOk}/${st.n}</span></div>
  <div class="hint" style="margin-bottom:12px">${esc(T('voiceHint'))}</div>
  <div class="card">
    <label class="lbl" for="voiceSel">${esc(T('voicePick'))}</label>
    <select id="voiceSel">
      ${voiceOpts.map(([v,label])=>`<option value="${v}" ${((S.settings.lang==='en'?S.settings.voiceEn:S.settings.voiceAr)===v)?'selected':''}>${esc(label)}</option>`).join('')}
    </select>
  </div>
  <div class="bar ${S.busy?'indet':''}" id="audBar"><i style="width:${st.n?Math.round(st.audOk/st.n*100):0}%"></i></div>
  <div class="card flush" id="voiceList">
    ${lines().map((l,i)=>{
      const a = S.audio.get(l.id);
      return `<div class="scene">
        <div class="scene-num">${i+1}</div>
        <div class="scene-body">
          <div class="scene-text" style="font-size:14px">${esc(l.text)}</div>
          <div class="scene-meta">
            <span class="pill ${a?'ok':''}">${a?fmt(a.dur):esc(T('pending'))}</span>
            ${a?`<button class="pill" data-play="${l.id}" style="cursor:pointer">${esc(T('preview'))}</button>`:''}
          </div>
        </div>
      </div>`;
    }).join('')}
  </div>
  <button class="btn btn-primary" data-act="genVoice">${esc(T('genVoice'))}</button>
  <button class="btn btn-ghost" data-act="toExport" style="margin-top:10px">${esc(T('next'))}</button>`;
}

function viewExport(){
  const st = stats();
  const res = S.settings.resolution;
  const parts = S.settings.parts;
  const auto = Math.max(1, Math.ceil(st.dur / 100));
  return `${stepper(3)}
  <div class="card-head"><h2>${esc(T('exportTitle'))}</h2><span class="pill">${fmt(st.dur)}</span></div>
  <div class="hint" style="margin-bottom:12px">${esc(T('exportHint'))}</div>
  <div class="canvas-wrap">
    <canvas id="stage" width="540" height="960"></canvas>
    <span class="stage-badge" id="stageBadge">${esc(T('step4'))}</span>
  </div>
  <div class="btn-row" style="margin-bottom:12px">
    <button class="btn btn-ghost" data-act="preview">${esc(T('preview'))}</button>
    <button class="btn btn-quiet" data-act="stopPreview" style="flex:0 0 auto;width:auto">${esc(T('stop'))}</button>
  </div>
  <div class="card">
    <div class="row"><div><div class="row-t">${esc(T('resolution'))}</div><div class="row-s">720 × 1280 · 9:16</div></div>
      <select id="resSel" style="width:130px">
        <option value="720" ${res===720?'selected':''}>720p</option>
        <option value="1080" ${res===1080?'selected':''}>1080p</option>
      </select></div>
    <div class="row"><div><div class="row-t">${esc(T('parts'))}</div><div class="row-s">${esc(T('partsAuto'))}: ${auto}</div></div>
      <select id="partsSel" style="width:130px">
        <option value="0" ${parts===0?'selected':''}>${esc(T('partsAuto'))}</option>
        <option value="1" ${parts===1?'selected':''}>1</option>
        <option value="2" ${parts===2?'selected':''}>2</option>
        <option value="3" ${parts===3?'selected':''}>3</option>
        <option value="5" ${parts===5?'selected':''}>5</option>
      </select></div>
    <div class="row"><div><div class="row-t">${esc(T('music'))}</div></div>
      <div class="switch" role="switch" data-toggle="music" aria-checked="${S.settings.music?'true':'false'}"></div></div>
    <div class="row"><div><div class="row-t">${esc(T('watermark'))}</div></div>
      <div class="switch" role="switch" data-toggle="watermark" aria-checked="${S.settings.watermark?'true':'false'}"></div></div>
  </div>
  <div class="bar ${S.busy?'indet':''}" id="recBar"><i></i></div>
  <div class="tiny" id="recMsg" style="min-height:18px;margin-bottom:8px"></div>
  <button class="btn btn-primary" data-act="make" id="makeBtn">${esc(T('makeVideo'))}</button>
  <div id="results"></div>
  <div class="tiny" style="margin-top:10px">${esc(T('mp4note'))}</div>`;
}

function viewSettings(){
  const s = S.settings;
  const sel = (id, val, opts) => `<select id="${id}" style="width:140px">${opts.map(o=>`<option value="${o[0]}" ${val===o[0]?'selected':''}>${esc(o[1])}</option>`).join('')}</select>`;
  const engOpts = [['auto', T('auto')], ['free', T('free')], ['gemini', 'Gemini']];
  return `<div class="card-head"><h2>${esc(T('settings'))}</h2></div>
  <div class="card">
    <div class="card-head"><h3>${esc(T('keyTitle'))}</h3><span class="pill ${has(s.apiKey)?'ok':''}">${has(s.apiKey)?'Gemini':esc(T('free'))}</span></div>
    <input class="field" id="keyField" type="password" placeholder="${esc(T('keyPh'))}" value="${esc(s.apiKey)}" autocomplete="off" spellcheck="false">
    <div class="hint">${esc(T('keyHint'))}</div>
    <div class="btn-row">
      <button class="btn btn-ghost" data-act="saveKey">${esc(T('save'))}</button>
      <button class="btn btn-quiet" data-act="testKey">${esc(T('test'))}</button>
    </div>
    <div class="tiny" id="keyMsg" style="margin-top:8px"></div>
    <a class="link small" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener" style="display:inline-block;margin-top:10px">${esc(T('keyLink'))}</a>
  </div>
  <div class="card">
    <div class="card-head"><h3>${esc(T('proxyTitle'))}</h3></div>
    <input class="field" id="proxyField" placeholder="${esc(T('proxyPh'))}" value="${esc(s.imageProxy||'')}" autocomplete="off" spellcheck="false" dir="ltr">
    <div class="hint">${esc(T('proxyHint'))}</div>
    <button class="btn btn-ghost" data-act="saveProxy" style="margin-top:10px">${esc(T('save'))}</button>
  </div>
  <div class="card">
    <div class="card-head"><h3>${esc(T('engineTitle'))}</h3></div>
    <div class="row"><div><div class="row-t">${esc(T('textEngine'))}</div></div>${sel('engText', s.textEngine, engOpts)}</div>
    <div class="row"><div><div class="row-t">${esc(T('imageEngine'))}</div></div>${sel('engImage', s.imageEngine, engOpts)}</div>
    <div class="row"><div><div class="row-t">${esc(T('voiceEngine'))}</div></div>${sel('engVoice', s.voiceEngine, engOpts)}</div>
    <div class="hint">${esc(T('imgCostNote'))}</div>
  </div>
  <div class="card">
    <div class="row"><div><div class="row-t">${esc(T('library'))}</div></div>
      <button class="btn btn-quiet" style="width:auto" data-act="toLibrary">${esc(T('open'))}</button></div>
    <div class="row"><div><div class="row-t">${esc(T('help'))}</div></div>
      <button class="btn btn-quiet" style="width:auto" data-act="toHelp">${esc(T('open'))}</button></div>
    <div class="row"><div><div class="row-t">${esc(T('devcredit'))}</div><div class="row-s">MASHHAD · ${esc(T('version'))} 1.0.0</div></div></div>
  </div>`;
}

function viewLibrary(){
  return `<div class="card-head"><h2>${esc(T('library'))}</h2></div>
  <div id="libList" class="fade-up"><div class="empty">…</div></div>`;
}
function viewHelp(){
  return `<div class="card-head"><h2>${esc(T('help'))}</h2></div>
  <div class="card">
    <p class="small muted">${esc(T('about'))}</p>
    <ul class="steps">
      <li>${esc(T('topicLabel'))} → ${esc(T('writeScript'))}</li>
      <li>${esc(T('genAll'))} → ${esc(T('genVoice'))}</li>
      <li>${esc(T('makeVideo'))} → ${esc(T('downloadAll'))}</li>
    </ul>
  </div>
  <div class="card"><h3>${esc(T('installHint'))}</h3></div>
  <div class="card"><h3>${esc(T('keyTitle'))}</h3><div class="hint">${esc(T('keyHint'))}</div>
    <a class="link small" href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">${esc(T('keyLink'))}</a></div>
  <div class="card"><h3>${esc(T('engineTitle'))}</h3><div class="hint">${esc(T('imgCostNote'))}</div><div class="hint">${esc(T('mp4note'))}</div></div>`;
}

function render(){
  const views = {home:viewHome, script:viewScript, scenes:viewScenes, voice:viewVoice, export:viewExport, settings:viewSettings, library:viewLibrary, help:viewHelp};
  const fn = views[S.route] || viewHome;
  app.innerHTML = fn();
  if (window.InstallUI && S.route === 'settings') { app.insertAdjacentHTML('beforeend', InstallUI.card()); }
  $('#backBtn').hidden = S.route === 'home';
  applyLang();
  afterRender();
  if(S.route === 'export') initStage();
  if(S.route === 'library') fillLibrary();
}

/* ---------------- wiring ---------------- */
function afterRender(){
  app.querySelectorAll('[data-style]').forEach(b => b.addEventListener('click', () => {
    S.settings.style = b.dataset.style; saveSettings(S.settings); applyStyle(S.settings.style);
    app.querySelectorAll('[data-style]').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false'));
    if(S.project) S.project.style = S.settings.style;
  }));
  app.querySelectorAll('.scene-text[data-line]').forEach(ta => {
    const autosize = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
    autosize(); ta.addEventListener('input', () => { autosize(); const l = lines().find(x=>x.id===ta.dataset.line); if(l){ l.text = ta.value; l.prompt = promptFor(ta.value, S.project.style, 0); debounceSave(); } });
  });
  app.querySelectorAll('[data-genone]').forEach(b => b.addEventListener('click', () => genOne(b.dataset.genone)));
  app.querySelectorAll('[data-play]').forEach(b => b.addEventListener('click', () => playLine(b.dataset.play)));
  app.querySelectorAll('[data-toggle]').forEach(sw => sw.addEventListener('click', () => {
    const k = sw.dataset.toggle; S.settings[k] = !S.settings[k];
    sw.setAttribute('aria-checked', S.settings[k] ? 'true' : 'false'); saveSettings(S.settings);
  }));
  const act = {
    write: () => startWrite(),
    usePaste: () => startPaste(),
    resume: () => { go(S.project.lines.length ? 'script' : 'home'); },
    addLine: () => { S.project.lines.push({id:uid(), text:'', prompt:''}); saveProject(); render(); },
    rewrite: () => startWrite(true),
    toScenes: () => { if(!lines().length) return toast(T('needLines')); saveProject(); go('scenes'); },
    genAll: () => genAllImages(),
    toVoice: () => { if(stats().imgOk < lines().length) toast(T('needImages')); go('voice'); },
    genVoice: () => genAllVoice(),
    toExport: () => go('export'),
    preview: () => previewFilm(),
    stopPreview: () => { if(S.film) S.film.stop(); },
    make: () => makeVideos(),
    saveKey: () => saveKey(),
    saveProxy: () => { S.settings.imageProxy = ($('#proxyField').value||'').trim(); saveSettings(S.settings); Engine.set(S.settings); toast(T('saved')); },
    testKey: () => testKey(),
    toSettings: () => go('settings'),
    toLibrary: () => go('library'),
    toHelp: () => go('help')
  };
  app.querySelectorAll('[data-act]').forEach(b => b.addEventListener('click', () => {
    const f = act[b.dataset.act]; if(f) f();
  }));
  const resSel = $('#resSel'); if(resSel) resSel.addEventListener('change', () => { S.settings.resolution = +resSel.value; saveSettings(S.settings); });
  const partsSel = $('#partsSel'); if(partsSel) partsSel.addEventListener('change', () => { S.settings.parts = +partsSel.value; saveSettings(S.settings); });
  const voiceSel = $('#voiceSel'); if(voiceSel) voiceSel.addEventListener('change', () => {
    if(S.lang === 'en') S.settings.voiceEn = voiceSel.value; else S.settings.voiceAr = voiceSel.value;
    saveSettings(S.settings);
  });
  ['engText','engImage','engVoice'].forEach(id => { const el = $('#'+id); if(el) el.addEventListener('change', () => {
    const k = id === 'engText' ? 'textEngine' : id === 'engImage' ? 'imageEngine' : 'voiceEngine';
    S.settings[k] = el.value; saveSettings(S.settings); Engine.set(S.settings);
  });});
}
let saveT = null;
function debounceSave(){ clearTimeout(saveT); saveT = setTimeout(saveProject, 600); }

$('#backBtn').addEventListener('click', () => {
  const order = ['home','script','scenes','voice','export'];
  const i = order.indexOf(S.route);
  go(i > 0 ? order[i-1] : 'home');
});
$('#langBtn').addEventListener('click', () => {
  S.lang = S.lang === 'ar' ? 'en' : 'ar';
  S.settings.lang = S.lang; saveSettings(S.settings); render();
});
$('#settingsBtn').addEventListener('click', () => go('settings'));
$('#sheet').addEventListener('click', e => { if(e.target.id === 'sheet' || e.target.className === 'sheet-backdrop') closeSheet(); });
function closeSheet(){ $('#sheet').hidden = true; }
function openSheet(html){ $('#sheetBody').innerHTML = html; $('#sheet').hidden = false; }

/* ---------------- script ---------------- */
async function startWrite(rewrite){
  const topic = ($('#topic') && $('#topic').value || '').trim() || (S.project && S.project.topic) || '';
  if(!topic) { toast(T('topicLabel') + '?'); return; }
  const style = S.settings.style;
  applyStyle(style);
  const btn = app.querySelector('[data-act="write"]');
  if(btn){ btn.disabled = true; btn.innerHTML = `<span class="spin"></span> ${esc(T('generatingScript'))}`; }
  S.project = newProject(topic, style);
  try {
    const out = await Engine.writeScript({topic, style, lang:S.lang, count:14});
    S.project.title = out.title || topic;
    S.project.lines = out.lines.map(l => ({id:uid(), text:l.text, prompt:l.prompt}));
    S.project.engine = out.engine;
    S.images.clear(); S.audio.clear();
    await saveProject();
    go('script');
    toast(out.engine === 'gemini' ? 'Gemini' : T('engineFree'));
  } catch(e){
    toast(T('error') + ': ' + (e.message||e));
    if(btn){ btn.disabled = false; btn.textContent = T('writeScript'); }
  }
}
function startPaste(){
  const txt = ($('#pasteBox') && $('#pasteBox').value || '').trim();
  if(!txt) return toast(T('needLines'));
  const style = S.settings.style;
  const topic = ($('#topic') && $('#topic').value || '').trim();
  const raw = txt.split(/\n+/).map(s => s.trim()).filter(Boolean);
  S.project = newProject(topic || raw[0].slice(0,40), style);
  S.project.title = topic || raw[0].slice(0,40);
  S.project.lines = raw.map((text,i) => ({id:uid(), text, prompt:promptFor(text, style, i)}));
  S.images.clear(); S.audio.clear();
  saveProject(); go('script');
}

/* ---------------- images ---------------- */
async function genOne(id){
  const l = lines().find(x => x.id === id); if(!l) return;
  const card = app.querySelector(`[data-genone="${id}"]`);
  if(card){ card.textContent = '…'; }
  try {
    const blob = await Engine.image({prompt: l.prompt, style: S.project.style, seed: Math.floor(Math.random()*1e6),
      onWait: async (sec, attempt) => { await countdown(sec, attempt); }});
    const url = URL.createObjectURL(blob);
    S.images.set(id, {blob, url});
    try { await Store.putBlob('img-' + S.project.id + '-' + id, blob); } catch(e){}
    if(S.route === 'scenes') render();
  } catch(e){
    if(e && (e.code === 'NO_IMAGE_ROUTE' || e.message === 'NO_IMAGE_ROUTE')){
      const blob = await Engine.cardImage(l.text, S.project.style);
      S.images.set(id, {blob, url:URL.createObjectURL(blob), card:true});
      if(S.route === 'scenes') render();
      return;
    }
    toast(T('error') + ': ' + (e.message||e));
    if(S.route === 'scenes') render();
  }
}
async function genAllImages(){
  if(S.busy) return;
  S.busy = true; S.cancel = false; render();
  const todo = lines().filter(l => !S.images.get(l.id));
  for(const l of todo){
    if(S.cancel) break;
    await genOneSilent(l);
    if(S.route === 'scenes') render();
  }
  S.busy = false;
  if(S.route === 'scenes') render();
}
async function genOneSilent(l){
  const bar = $('#imgBar > i');
  try {
    const blob = await Engine.image({prompt:l.prompt, style:S.project.style, seed: Math.floor(Math.random()*1e6),
      onWait: async (sec, attempt) => { await countdown(sec, attempt); }});
    const url = URL.createObjectURL(blob);
    S.images.set(l.id, {blob, url});
    try { await Store.putBlob('img-' + S.project.id + '-' + l.id, blob); } catch(e){}
    const st = stats(); if(bar) bar.style.width = Math.round(st.imgOk/st.n*100) + '%';
  } catch(e){
    if(e && (e.code === 'NO_IMAGE_ROUTE' || e.message === 'NO_IMAGE_ROUTE')){
      const blob = await Engine.cardImage(l.text, S.project.style);
      S.images.set(l.id, {blob, url:URL.createObjectURL(blob), card:true});
      const st = stats(); if(bar) bar.style.width = Math.round(st.imgOk/st.n*100) + '%';
      return;
    }
    toast(T('error') + ': ' + (e.message||e));
  }
}
async function countdown(sec, attempt){
  const el = $('#waitMsg');
  for(let i = sec; i > 0; i--){
    if(el) el.textContent = `${T('rateLimit')} ${i}${T('seconds')}…`;
    await new Promise(r => setTimeout(r, 1000));
    if(S.cancel) return;
  }
  if(el) el.textContent = '';
}

/* ---------------- voice ---------------- */
async function genAllVoice(){
  if(S.busy) return;
  S.busy = true; S.cancel = false; render();
  const voice = S.lang === 'en' ? S.settings.voiceEn : S.settings.voiceAr;
  for(const l of lines()){
    if(S.cancel) break;
    if(S.audio.get(l.id)) continue;
    await genVoiceLine(l, voice);
    if(S.route === 'voice') render();
  }
  S.busy = false;
  if(S.route === 'voice') render();
}
async function genVoiceLine(l, voice){
  try {
    const blobs = await Engine.speech({text:l.text, lang:S.lang, voice});
    const buffers = [];
    let dur = 0;
    for(const b of blobs){
      const arr = await b.arrayBuffer();
      const buf = await ac().decodeAudioData(arr.slice(0));
      buffers.push(buf); dur += buf.duration;
    }
    S.audio.set(l.id, {buffers, dur});
    const bar = $('#audBar > i'); const st = stats();
    if(bar) bar.style.width = Math.round(st.audOk/st.n*100) + '%';
  } catch(e){
    if(e && (e.code === 'NO_VOICE_ROUTE' || e.message === 'NO_VOICE_ROUTE')){ toast(T('voiceNeedsRoute'), 4200); return; }
    toast(T('error') + ': ' + (e.message||e));
  }
}
function playLine(id){
  const a = S.audio.get(id); if(!a) return;
  const c = ac(); let at = c.currentTime + 0.02;
  for(const b of a.buffers){ const s = c.createBufferSource(); s.buffer = b; s.connect(c.destination); s.start(at); at += b.duration; }
}

/* ---------------- export ---------------- */
let STAGE_FILM = null;
async function buildScenes(list){
  const scenes = [];
  for(const l of list){
    const im = S.images.get(l.id);
    let image = null;
    if(im){ try { image = await createImageBitmap(im.blob); } catch(e){ image = null; } }
    const a = S.audio.get(l.id);
    scenes.push({image, text:l.text, audio: a ? a.buffers : [], audioDur: a ? a.dur : 0, pan: (Math.random()>0.5?1:-1)});
  }
  return scenes;
}
function splitParts(list, n){
  if(n <= 1) return [list];
  const out = []; const per = Math.ceil(list.length / n);
  for(let i = 0; i < n; i++){
    const chunk = list.slice(i*per, (i+1)*per);
    if(chunk.length) out.push(chunk);
  }
  return out;
}
async function ensureCta(){
  if(S._cta) return S._cta;
  const text = ctaLine(S.lang);
  try {
    const blobs = await Engine.speech({text, lang:S.lang, voice: S.lang==='en'?S.settings.voiceEn:S.settings.voiceAr});
    const buffers = []; let dur = 0;
    for(const b of blobs){ const buf = await ac().decodeAudioData((await b.arrayBuffer()).slice(0)); buffers.push(buf); dur += buf.duration; }
    S._cta = {text, audio:buffers, dur};
  } catch(e){ S._cta = {text, audio:[], dur:0}; }
  return S._cta;
}
async function initStage(){
  const st = stats();
  const cv = $('#stage'); if(!cv) return;
  cv.width = 540; cv.height = 960;
  const scenes = await buildScenes(lines());
  STAGE_FILM = new Film({canvas: cv, scenes, opts:{width:540, height:960, style:S.project?S.project.style:'general', watermark:S.settings.watermark, music:false, lang:S.lang}});
  await STAGE_FILM.init();
  STAGE_FILM.draw(0.2);
}
async function previewFilm(){
  if(!STAGE_FILM) await initStage();
  const cv = $('#stage'); if(!cv) return;
  if(STAGE_FILM.opts.width !== 540){ STAGE_FILM = null; await initStage(); }
  if(!STAGE_FILM) return;
  STAGE_FILM.opts.music = S.settings.music;
  STAGE_FILM.playPreview((p, tt) => {
    const badge = $('#stageBadge'); if(badge){ badge.setAttribute('dir','ltr'); badge.textContent = fmt(tt || 0) + ' / ' + fmt(STAGE_FILM.total); }
  });
}
async function makeVideos(){
  if(S.busy) return;
  const st = stats();
  if(!st.n) return toast(T('needLines'));
  if(st.imgOk < st.n) return toast(T('needImages'));
  if(st.audOk < st.n) toast(T('noAudioWarn'));
  const auto = Math.max(1, Math.ceil(st.dur / 100));
  const nParts = S.settings.parts === 0 ? auto : S.settings.parts;
  const groups = splitParts(lines(), nParts);
  const width = S.settings.resolution === 1080 ? 1080 : 720;
  const height = Math.round(width * 16 / 9);
  S.busy = true; S.cancel = false;
  const btn = $('#makeBtn'); if(btn){ btn.disabled = true; btn.innerHTML = `<span class="spin"></span> ${esc(T('rendering'))}`; }
  const bar = $('#recBar > i'); if(bar && $('#recBar')) $('#recBar').classList.remove('indet');
  const msg = $('#recMsg');
  const results = $('#results'); if(results) results.innerHTML = '';
  const out = [];
  for(let gi = 0; gi < groups.length; gi++){
    let list = groups[gi].slice();
    if(groups.length > 1){ const cta = await ensureCta(); list.push({id:'cta-'+gi, text:cta.text, _cta:true}); }
    const scenes = [];
    for(const l of list){
      const im = S.images.get(l.id);
      let image = null;
      if(im){ try { image = await createImageBitmap(im.blob); } catch(e){} }
      const a = (l._cta ? {buffers:S._cta.audio, dur:S._cta.dur} : S.audio.get(l.id));
      scenes.push({image: image || (list.length ? null : null), text:l.text, audio: a ? a.buffers : [], audioDur: a ? a.dur : 0, pan: gi % 2 ? -1 : 1});
    }
    const film = new Film({canvas: $('#stage'), scenes, opts:{width, height, style:S.project.style, watermark:S.settings.watermark, music:S.settings.music, lang:S.lang}});
    const {blob, ext} = await film.record({
      onTick: (tt, total) => {
        if(bar) bar.style.width = Math.round(((gi + tt/total) / groups.length) * 100) + '%';
        if(msg) msg.textContent = `${T('rendering')} ${gi+1}/${groups.length} · ${fmt(tt)} / ${fmt(total)}`;
        const badge = $('#stageBadge'); if(badge){ badge.setAttribute('dir','ltr'); badge.textContent = fmt(tt); }
      }
    });
    const name = `مشهد-${(S.project.title||'video').slice(0,30).replace(/[\\/:*?"<>|]/g,' ').trim()}-${gi+1}.${ext}`;
    const url = URL.createObjectURL(blob);
    out.push({url, name, size: blob.size, ext});
    if(results) results.insertAdjacentHTML('beforeend', `
      <div class="card" style="margin-top:12px">
        <div class="card-head"><h3>${esc(T('downloadPart'))} ${gi+1}</h3><span class="pill ok">${(blob.size/1048576).toFixed(1)} MB</span></div>
        <a class="btn btn-primary" href="${url}" download="${esc(name)}">${esc(T('downloadPart'))} ${gi+1} (${ext.toUpperCase()})</a>
      </div>`);
  }
  S.busy = false;
  if(btn){ btn.disabled = false; btn.textContent = T('makeVideo'); }
  if(msg) msg.textContent = '';
  if(bar) bar.style.width = '100%';
  S.project.exported = (S.project.exported||0) + out.length;
  saveProject();
  toast(T('savedToLibrary'));
  if(out.length && out[0].ext === 'webm') toast('WebM — Facebook needs MP4. Try Chrome on the phone.', 5000);
}

/* ---------------- settings ---------------- */
function saveKey(){
  const v = ($('#keyField').value || '').trim();
  S.settings.apiKey = v; saveSettings(S.settings); Engine.set(S.settings);
  const m = $('#keyMsg'); if(m) m.textContent = T('saved');
  toast(T('saved'));
}
async function testKey(){
  const v = ($('#keyField').value || '').trim();
  S.settings.apiKey = v; saveSettings(S.settings); Engine.set(S.settings);
  const m = $('#keyMsg'); if(m) m.textContent = '…';
  const r = await Engine.testKey();
  if(m) m.textContent = r.ok ? `${T('testOk')} · ${r.models} models · ${r.text}` : `${T('testFail')}: ${r.msg}`;
}

/* ---------------- library ---------------- */
async function fillLibrary(){
  const box = $('#libList'); if(!box) return;
  let list = [];
  try { list = await Store.listProjects(); } catch(e){}
  if(!list.length){ box.innerHTML = `<div class="empty">${esc(T('emptyLibrary'))}</div>`; return; }
  box.innerHTML = list.map(p => `<div class="card">
    <div class="card-head">
      <div style="min-width:0"><h3 style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(p.title||p.topic||'')}</h3>
      <div class="tiny" style="margin-top:3px">${(p.lines||[]).length} ${esc(T('scenesCount'))} · ${esc(T('st_'+(p.style||'general')))}</div></div>
      <span class="pill">${new Date(p.updated||p.created).toLocaleDateString(S.lang==='ar'?'ar-EG':'en-GB')}</span>
    </div>
    <div class="btn-row">
      <button class="btn btn-ghost" data-open="${p.id}">${esc(T('open'))}</button>
      <button class="btn btn-quiet" data-del="${p.id}" style="flex:0 0 auto;width:auto">${esc(T('del'))}</button>
    </div>
  </div>`).join('');
  box.querySelectorAll('[data-open]').forEach(b => b.addEventListener('click', async () => {
    const p = await Store.getProject(b.dataset.open); if(!p) return;
    S.project = p; S.settings.style = p.style || 'general'; applyStyle(S.settings.style);
    S.images.clear(); S.audio.clear();
    for(const l of p.lines){
      try { const blob = await Store.getBlob('img-' + p.id + '-' + l.id); if(blob) S.images.set(l.id, {blob, url:URL.createObjectURL(blob)}); } catch(e){}
    }
    go('script');
  }));
  box.querySelectorAll('[data-del]').forEach(b => b.addEventListener('click', async () => {
    await Store.deleteProject(b.dataset.del);
    if(S.project && S.project.id === b.dataset.del) S.project = null;
    fillLibrary();
  }));
}

/* ---------------- boot ---------------- */
async function boot(){
  S.route = routeFromHash();
  S.settings = loadSettings();
  S.lang = S.settings.lang || 'ar';
  Engine.set(S.settings);
  applyStyle(S.settings.style);
  applyLang();
  render();
  try {
    const last = (await Store.listProjects())[0];
    if(last && !S.project && last.lines && last.lines.length){
      S.project = last;
      S.settings.style = last.style || S.settings.style; applyStyle(S.settings.style);
      for(const l of last.lines){
        try { const blob = await Store.getBlob('img-' + last.id + '-' + l.id); if(blob) S.images.set(l.id, {blob, url:URL.createObjectURL(blob)}); } catch(e){}
      }
      if(S.route === 'home') render();
    }
  } catch(e){}
  window.MASHHAD = {S, Engine, Film, version:'1.0.0'};
  if('serviceWorker' in navigator){
    navigator.serviceWorker.register('sw.js').catch(()=>{});
  }
}
boot();
