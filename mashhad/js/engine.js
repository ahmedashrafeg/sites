import { buildScript, promptFor, ctaLine } from './templates.js';

const G = 'https://generativelanguage.googleapis.com/v1beta';
const sleep = ms => new Promise(r => setTimeout(r, ms));
export const has = k => !!(k && k.trim().length > 20);

async function jfetch(url, opts = {}, timeout = 120000){
  const ac = new AbortController();
  const id = setTimeout(() => ac.abort(), timeout);
  try {
    const res = await fetch(url, Object.assign({}, opts, {signal: ac.signal}));
    return res;
  } finally { clearTimeout(id); }
}
function parseJSONish(txt){
  if(!txt) return null;
  let s = txt.trim().replace(/^```(?:json)?/i,'').replace(/```$/,'').trim();
  const a = s.indexOf('{'), b = s.lastIndexOf('}');
  if(a >= 0 && b > a) s = s.slice(a, b+1);
  try { return JSON.parse(s); } catch(e) { return null; }
}
const PREF_TEXT = [
  m => /^models\/gemini-3(\.\d+)?-flash$/.test(m),
  m => /^models\/gemini-3(\.\d+)?-flash-lite$/.test(m),
  m => /^models\/gemini-2\.5-flash$/.test(m),
  m => /^models\/gemini-2\.0-flash$/.test(m),
  m => /flash/.test(m)
];
const IMG_MODELS = ['gemini-3.1-flash-image','gemini-2.5-flash-image','gemini-nano-banana-3','gemini-3.1-flash-lite-image'];
const TTS_INTERACT = 'gemini-3.8-flash-tts';
const TTS_GC = ['gemini-2.5-flash-preview-tts','gemini-3.1-flash-tts-preview','gemini-2.5-pro-preview-tts'];

export const Engine = {
  cfg: {apiKey:'', imageProxy:'', textEngine:'auto', imageEngine:'auto', voiceEngine:'auto'},
  modelCache: null,
  set(cfg){ this.cfg = Object.assign({}, this.cfg, cfg || {}); },
  useGemini(which){
    const v = this.cfg[which + 'Engine'] || 'auto';
    if(v === 'gemini') return has(this.cfg.apiKey);
    if(v === 'free') return false;
    return has(this.cfg.apiKey);
  },

  async listModels(){
    if(this.modelCache) return this.modelCache;
    const res = await jfetch(G + '/models?pageSize=200&key=' + encodeURIComponent(this.cfg.apiKey), {}, 30000);
    if(!res.ok) throw new Error('models ' + res.status);
    const j = await res.json();
    this.modelCache = (j.models || []).filter(m => (m.supportedGenerationMethods||[]).includes('generateContent')).map(m => m.name);
    return this.modelCache;
  },
  async pickTextModel(){
    let names = [];
    try { names = await this.listModels(); } catch(e){}
    for(const test of PREF_TEXT){
      const hit = names.find(n => test(n) && !/image|tts|embedding|vision|live|audio/.test(n));
      if(hit) return hit.replace(/^models\//,'');
    }
    return 'gemini-2.5-flash';
  },
  async testKey(){
    if(!has(this.cfg.apiKey)) return {ok:false, msg:'no key'};
    try {
      this.modelCache = null;
      const names = await this.listModels();
      const t = await this.pickTextModel();
      return {ok:true, models:names.length, text:t};
    } catch(e){ return {ok:false, msg:String(e.message||e)}; }
  },

  // ---------- SCRIPT ----------
  async writeScript({topic, style, lang, count = 14}){
    if(this.useGemini('text')){
      try {
        const model = await this.pickTextModel();
        const ar = lang !== 'en';
        const sys = ar
          ? 'أنت كاتب سيناريوهات مصري محترف لفيديوهات قصيرة على فيسبوك. تكتب بالعامية المصرية الطبيعية، جمل قصيرة تُقرأ بصوت عالٍ، وتنتهي كل حلقة بدعوة للمتابعة.'
          : 'You write tight short-video scripts for Facebook. Natural spoken English, short lines that read well aloud, ending with a follow call-to-action.';
        const user = ar
          ? `اكتب سيناريو فيديو عن: "${topic}".\nالنوع: ${style}.\nالعدد المطلوب: ${count} سطر بالظبط (كل سطر مشهد).\nكل سطر من ٨ لـ ١٨ كلمة، وكل سطر جملة كاملة تنفع تتقال لوحدها.\nأول سطر يكون خُطّاف يشد المشاهد. آخر سطر دعوة للمتابعة.\nومع كل سطر اكتب prompt بالإنجليزي لصورة سينمائية رأسية تعبّر عن السطر نفسه (بدون أي نص داخل الصورة).\nرجّع JSON فقط بالشكل: {"title":"...","lines":[{"text":"...","prompt":"..."}]}`
          : `Write a video script about: "${topic}".\nStyle: ${style}.\nExactly ${count} lines (one line = one scene), 8 to 18 words each, each a complete spoken sentence.\nFirst line is a hook. Last line asks viewers to follow.\nFor each line give an English prompt for a cinematic vertical image that matches it (no text inside the image).\nReturn JSON only: {"title":"...","lines":[{"text":"...","prompt":"..."}]}`;
        const body = {
          systemInstruction: {parts:[{text: sys}]},
          contents: [{role:'user', parts:[{text: user}]}],
          generationConfig: {temperature: 0.95, topP: 0.95, responseMimeType: 'application/json'}
        };
        const res = await jfetch(`${G}/models/${model}:generateContent?key=${encodeURIComponent(this.cfg.apiKey)}`, {
          method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)
        }, 120000);
        if(!res.ok) throw new Error('gemini ' + res.status);
        const j = await res.json();
        const txt = ((j.candidates||[])[0]||{}).content?.parts?.map(p=>p.text).join('\n') || '';
        const data = parseJSONish(txt);
        if(data && Array.isArray(data.lines) && data.lines.length){
          const lines = data.lines.filter(l => l && l.text).map((l,i) => ({
            text: String(l.text).trim(),
            prompt: (l.prompt && String(l.prompt).trim()) || promptFor(String(l.text), style, i)
          }));
          if(lines.length) return {title: (data.title||topic||'').trim(), lines, engine:'gemini'};
        }
        throw new Error('bad json');
      } catch(e){
        // fall through to the free builder
      }
    }
    const s = buildScript(topic, style, lang);
    return Object.assign({}, s, {engine:'free'});
  },

  // ---------- IMAGES ----------
  async image({prompt, style, seed, onWait}){
    if(this.useGemini('image')) return await this.geminiImage(prompt, style);
    return await this.freeImage(prompt, style, seed, onWait);
  },
  async geminiImage(prompt, style){
    const aspect = {aspectRatio:'9:16'};
    let lastErr = null;
    for(const model of IMG_MODELS){
      try {
        const body = {contents:[{role:'user', parts:[{text: prompt}]}],
          generationConfig:{responseModalities:['IMAGE'], imageConfig: aspect}};
        const res = await jfetch(`${G}/models/${model}:generateContent?key=${encodeURIComponent(this.cfg.apiKey)}`, {
          method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)
        }, 180000);
        const j = await res.json().catch(()=>({}));
        if(!res.ok) { lastErr = new Error('img ' + model + ' ' + res.status + ' ' + (j.error?.message||'')); continue; }
        const parts = (((j.candidates||[])[0]||{}).content||{}).parts || [];
        for(const p of parts){
          const d = p.inlineData || p.inline_data;
          if(d && d.data) return new Blob([b64ToBytes(d.data)], {type: d.mimeType || d.mime_type || 'image/png'});
        }
        lastErr = new Error('no image in response');
      } catch(e){ lastErr = e; }
    }
    throw lastErr || new Error('image failed');
  },
  async freeImage(prompt, style, seed, onWait){
    const w = 768, h = 1344;
    const poll = 'https://image.pollinations.ai/prompt/' + encodeURIComponent(prompt.slice(0,900))
      + `?width=${w}&height=${h}&nologo=true&model=flux&seed=${seed||Math.floor(Math.random()*1e6)}`;
    const proxy = String(this.cfg.imageProxy || '').trim();
    if(!proxy) { const e = new Error('NO_IMAGE_ROUTE'); e.code = 'NO_IMAGE_ROUTE'; throw e; }
    const url = proxy.indexOf('{url}') >= 0 ? proxy.replace('{url}', encodeURIComponent(poll))
      : proxy + (proxy.indexOf('?') >= 0 ? '&' : '?') + 'url=' + encodeURIComponent(poll);
    for(let attempt=0; attempt<5; attempt++){
      let res;
      try { res = await jfetch(url, {}, 180000); } catch(e){ if(attempt>=4) throw e; await sleep(6000); continue; }
      const ct = res.headers.get('content-type') || '';
      if(res.ok && ct.startsWith('image/')) return await res.blob();
      const txt = await res.text().catch(()=> '');
      const m = /Retry after (\d+)\s*s/i.exec(txt);
      const wait = m ? Math.min(90, parseInt(m[1],10) + 2) : 47;
      if(onWait) await onWait(wait, attempt); else await sleep(wait*1000);
    }
    throw new Error('image rate limited');
  },
  // Designed fallback card: always works, no network, no key.
  cardImage(text, style){
    const W = 768, H = 1344;
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    const x = c.getContext('2d');
    const P = {
      horror:    ['#120C10', '#2A1116', '#D2544B'],
      farming:   ['#0B1410', '#16301F', '#7FC97F'],
      religious: ['#0A0F12', '#1B2420', '#D8C08A'],
      general:   ['#0C0C12', '#1D1A16', '#E9B95C']
    }[style] || ['#0C0C12', '#1D1A16', '#E9B95C'];
    const g = x.createLinearGradient(0, 0, W, H);
    g.addColorStop(0, P[0]); g.addColorStop(.6, P[1]); g.addColorStop(1, P[0]);
    x.fillStyle = g; x.fillRect(0,0,W,H);
    // soft light
    const r = x.createRadialGradient(W*0.5, H*0.32, 10, W*0.5, H*0.32, H*0.55);
    r.addColorStop(0, P[2] + '55'); r.addColorStop(1, 'rgba(0,0,0,0)');
    x.fillStyle = r; x.fillRect(0,0,W,H);
    // geometry
    x.strokeStyle = 'rgba(255,255,255,.06)'; x.lineWidth = 2;
    for(let i=0;i<9;i++){ x.beginPath(); x.arc(W*0.5, H*0.34, 70 + i*46, 0, Math.PI*2); x.stroke(); }
    // grain
    for(let i=0;i<9000;i++){ x.fillStyle = 'rgba(255,255,255,'+(Math.random()*0.035)+')'; x.fillRect(Math.random()*W, Math.random()*H, 1.4, 1.4); }
    // bottom scrim
    const sg = x.createLinearGradient(0, H*0.5, 0, H);
    sg.addColorStop(0, 'rgba(0,0,0,0)'); sg.addColorStop(1, 'rgba(0,0,0,.75)');
    x.fillStyle = sg; x.fillRect(0, H*0.5, W, H*0.5);
    return new Promise(res => c.toBlob(b => res(b), 'image/jpeg', 0.9));
  },

  // ---------- SPEECH ----------
  async speech({text, lang, voice}){
    if(this.useGemini('voice')){
      try {
        const blob = await this.geminiSpeech(text, voice || 'Kore');
        if(blob) return [blob];
      } catch(e){ /* fall back to free */ }
    }
    return await this.freeSpeech(text, lang);
  },
  async geminiSpeech(text, voice){
    const style = 'narration, calm and clear, natural Egyptian Arabic pacing';
    // 1) Interactions API (Gemini 3.x TTS)
    try {
      const body = {
        model: TTS_INTERACT,
        input: [{type:'user_input', content:[{type:'text', text, annotations:[{type:'speech_metadata', style}]}]}],
        response_format: {type:'audio'},
        generation_config: {speech_config: [{voice}]}
      };
      const res = await jfetch(`${G}/interactions?key=${encodeURIComponent(this.cfg.apiKey)}`, {
        method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)
      }, 180000);
      if(res.ok){
        const j = await res.json();
        const b = extractAudioFromInteraction(j);
        if(b) return b;
      }
    } catch(e){}
    // 2) generateContent on a TTS model (returns WAV, or PCM to wrap)
    for(const model of TTS_GC){
      try {
        const body = {
          contents: [{parts:[{text}]}],
          generationConfig: {responseModalities:['AUDIO'], speechConfig:{voiceConfig:{prebuiltVoiceConfig:{voiceName: voice}}}}
        };
        const res = await jfetch(`${G}/models/${model}:generateContent?key=${encodeURIComponent(this.cfg.apiKey)}`, {
          method:'POST', headers:{'Content-Type':'application/json'}, body: JSON.stringify(body)
        }, 180000);
        if(!res.ok) continue;
        const j = await res.json();
        const parts = (((j.candidates||[])[0]||{}).content||{}).parts || [];
        for(const p of parts){
          const d = p.inlineData || p.inline_data;
          if(d && d.data){
            const bytes = b64ToBytes(d.data);
            const mime = String(d.mimeType || d.mime_type || '');
            if(bytes[0]===0x52 && bytes[1]===0x49) return new Blob([bytes], {type:'audio/wav'}); // RIFF
            return new Blob([pcmToWav(bytes, 24000)], {type:'audio/wav'});
          }
        }
      } catch(e){}
    }
    return null;
  },
  async freeSpeech(text, lang){
    const proxy = String(this.cfg.imageProxy || '').trim();
    if(!proxy){
      const e = new Error('NO_VOICE_ROUTE'); e.code = 'NO_VOICE_ROUTE'; throw e;
    }
    const tl = lang === 'en' ? 'en' : 'ar';
    const base = proxy.replace(/\/img\/?$/, '').replace(/\/$/, '');
    const chunks = splitForTTS(text, 190);
    const out = [];
    for(const c of chunks){
      const url = base + '/tts?lang=' + tl + '&text=' + encodeURIComponent(c);
      const r = await jfetch(url, {}, 45000);
      if(!r.ok) throw new Error('tts ' + r.status);
      const blob = await r.blob();
      if(blob.size < 600) throw new Error('tts empty');
      out.push(blob);
      await sleep(80);
    }
    if(!out.length) throw new Error('tts empty');
    return out;
  }
};

function extractAudioFromInteraction(j){
  const cands = [];
  const walk = (o) => {
    if(!o || typeof o !== 'object') return;
    if(Array.isArray(o)) return o.forEach(walk);
    for(const k in o){
      const v = o[k];
      if(typeof v === 'string' && v.length > 400 && /^[A-Za-z0-9+/=\s]+$/.test(v.slice(0,200))){
        cands.push(v);
      } else if(v && typeof v === 'object') walk(v);
    }
  };
  walk(j);
  for(const c of cands){
    try {
      const bytes = b64ToBytes(c);
      if(bytes[0]===0x52 && bytes[1]===0x49) return new Blob([bytes], {type:'audio/wav'});
      if(bytes[0]===0x49 && bytes[1]===0x44 && bytes[2]===0x33) return new Blob([bytes], {type:'audio/mpeg'});
      if(bytes[0]===0xFF && (bytes[1]&0xE0)===0xE0) return new Blob([bytes], {type:'audio/mpeg'});
    } catch(e){}
  }
  return null;
}
export function b64ToBytes(b64){
  const s = String(b64).replace(/\s/g,'');
  const bin = atob(s);
  const out = new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++) out[i] = bin.charCodeAt(i);
  return out;
}
export function pcmToWav(pcmBytes, rate){
  const len = pcmBytes.length;
  const buf = new ArrayBuffer(44 + len);
  const v = new DataView(buf);
  const w = (o, s) => { for(let i=0;i<s.length;i++) v.setUint8(o+i, s.charCodeAt(i)); };
  w(0,'RIFF'); v.setUint32(4, 36 + len, true); w(8,'WAVE'); w(12,'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
  v.setUint32(24, rate, true); v.setUint32(28, rate*2, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
  w(36,'data'); v.setUint32(40, len, true);
  new Uint8Array(buf, 44).set(pcmBytes);
  return buf;
}
export function splitForTTS(text, max){
  const parts = String(text).split(/(?<=[.!?؟…،,])\s+/);
  const out = []; let cur = '';
  for(const p of parts){
    if((cur + ' ' + p).trim().length <= max) cur = (cur ? cur + ' ' : '') + p;
    else { if(cur) out.push(cur.trim()); cur = p; }
  }
  if(cur) out.push(cur.trim());
  return out.flatMap(s => s.length <= max ? [s] : s.match(new RegExp('.{1,' + max + '}(\\s|$)', 'g')).map(x=>x.trim())).filter(Boolean);
}
export { ctaLine, promptFor };
