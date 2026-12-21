// مشهد — image proxy (free). Deploy once on Cloudflare Workers (free plan).
// Route: GET /img?url=<encoded pollinations url>   -> streams the image back with CORS
// Optional: GET /img?prompt=<text>&w=768&h=1344    -> uses Workers AI flux-1-schnell (free daily neurons)
const CORS = {
  'access-control-allow-origin': '*',
  'access-control-allow-methods': 'GET,OPTIONS',
  'access-control-allow-headers': 'content-type',
  'access-control-max-age': '86400'
};
const json = (obj, status = 200) => new Response(JSON.stringify(obj), {
  status, headers: Object.assign({'content-type': 'application/json; charset=utf-8'}, CORS)
});
function b64ToBytes(b64){
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for(let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
export default {
  async fetch(req, env){
    if(req.method === 'OPTIONS') return new Response(null, {headers: CORS});
    const u = new URL(req.url);
    if(u.pathname === '/' ) return json({ok: true, app: 'mashhad-proxy', routes: ['/img', '/tts']});
    if(u.pathname === '/tts'){
      const text = (u.searchParams.get('text') || '').slice(0, 220);
      const lang = (u.searchParams.get('lang') || 'ar').replace(/[^a-z\-]/gi, '') || 'ar';
      if(!text) return json({error: 'missing text'}, 400);
      const g = 'https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&ttsspeed=1&tl='
        + lang + '&q=' + encodeURIComponent(text);
      const r = await fetch(g, {headers: {
        'user-agent': 'Mozilla/5.0 (Linux; Android 10) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0 Mobile Safari/537.36',
        'referer': 'https://translate.google.com/'
      }});
      const ct = r.headers.get('content-type') || '';
      if(!r.ok || !ct.startsWith('audio')) return json({error: 'tts upstream', status: r.status}, 502);
      return new Response(r.body, {headers: Object.assign({'content-type': 'audio/mpeg', 'cache-control': 'public, max-age=86400'}, CORS)});
    }
    if(u.pathname !== '/img') return json({error: 'not found'}, 404);
    const prompt = u.searchParams.get('prompt');
    if(prompt && env && env.AI){
      try {
        const w = parseInt(u.searchParams.get('w') || '768', 10);
        const h = parseInt(u.searchParams.get('h') || '1344', 10);
        const out = await env.AI.run('@cf/black-forest-labs/flux-1-schnell', {
          prompt, steps: 4, width: w, height: h
        });
        const bytes = b64ToBytes(out.image);
        return new Response(bytes, {headers: Object.assign({'content-type': 'image/jpeg', 'cache-control': 'public, max-age=86400'}, CORS)});
      } catch(e){ return json({error: 'ai failed', detail: String(e && e.message || e)}, 502); }
    }
    const target = u.searchParams.get('url');
    if(!target) return json({error: 'missing url'}, 400);
    let parsed;
    try { parsed = new URL(target); } catch(e){ return json({error: 'bad url'}, 400); }
    const allowed = ['image.pollinations.ai'];
    if(!allowed.includes(parsed.hostname)) return json({error: 'host not allowed'}, 403);
    const upstream = await fetch(parsed.toString(), {headers: {'accept': 'image/*'}});
    const ct = upstream.headers.get('content-type') || '';
    if(!upstream.ok || !ct.startsWith('image/')){
      const body = await upstream.text().catch(() => '');
      return json({error: 'upstream', status: upstream.status, body: body.slice(0, 300)}, 502);
    }
    return new Response(upstream.body, {
      headers: Object.assign({'content-type': ct, 'cache-control': 'public, max-age=86400'}, CORS)
    });
  }
};
