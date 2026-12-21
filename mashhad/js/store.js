const DB = 'mashhad-db', VER = 1;
let dbp = null;
function open(){
  if(dbp) return dbp;
  dbp = new Promise((res, rej) => {
    const r = indexedDB.open(DB, VER);
    r.onupgradeneeded = () => {
      const db = r.result;
      if(!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', {keyPath:'id'});
      if(!db.objectStoreNames.contains('blobs')) db.createObjectStore('blobs');
    };
    r.onsuccess = () => res(r.result);
    r.onerror = () => rej(r.error);
  });
  return dbp;
}
async function tx(store, mode){
  const db = await open();
  return db.transaction(store, mode).objectStore(store);
}
export const Store = {
  async saveProject(p){
    const s = await tx('projects','readwrite');
    return new Promise((res, rej) => { const r = s.put(p); r.onsuccess = () => res(true); r.onerror = () => rej(r.error); });
  },
  async listProjects(){
    const s = await tx('projects','readonly');
    return new Promise((res, rej) => { const r = s.getAll(); r.onsuccess = () => res((r.result||[]).sort((a,b)=>b.updated-a.updated)); r.onerror = () => rej(r.error); });
  },
  async getProject(id){
    const s = await tx('projects','readonly');
    return new Promise((res, rej) => { const r = s.get(id); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  },
  async deleteProject(id){
    const s = await tx('projects','readwrite');
    return new Promise((res, rej) => { const r = s.delete(id); r.onsuccess = () => res(true); r.onerror = () => rej(r.error); });
  },
  async putBlob(key, blob){
    const s = await tx('blobs','readwrite');
    return new Promise((res, rej) => { const r = s.put(blob, key); r.onsuccess = () => res(key); r.onerror = () => rej(r.error); });
  },
  async getBlob(key){
    const s = await tx('blobs','readonly');
    return new Promise((res, rej) => { const r = s.get(key); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); });
  },
  async deleteBlob(key){
    const s = await tx('blobs','readwrite');
    return new Promise((res, rej) => { const r = s.delete(key); r.onsuccess = () => res(true); r.onerror = () => rej(r.error); });
  }
};
const SET_KEY = 'mashhad.settings.v1';
export const DEFAULTS = {
  apiKey:'', imageProxy:'', lang:'ar', textEngine:'auto', imageEngine:'auto', voiceEngine:'auto',
  voiceAr:'Kore', voiceEn:'Kore', resolution:720, parts:0, watermark:true, music:true, style:'general'
};
export function loadSettings(){
  try{ return Object.assign({}, DEFAULTS, JSON.parse(localStorage.getItem(SET_KEY)||'{}')); }
  catch(e){ return Object.assign({}, DEFAULTS); }
}
export function saveSettings(s){
  try{ localStorage.setItem(SET_KEY, JSON.stringify(s)); }catch(e){}
}
