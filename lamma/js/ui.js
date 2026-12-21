/* ===== لمة — helpers ===== */
const $ = (s, r) => (r || document).querySelector(s);
const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));

function esc(s) {
  return String(s == null ? '' : s)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

function timeAgo(iso) {
  const t = new Date(iso).getTime();
  const d = Math.floor((Date.now() - t) / 1000);
  if (d < 60) return 'دلوقتي';
  if (d < 3600) return 'منذ ' + Math.floor(d / 60) + ' دقيقة';
  if (d < 86400) return 'منذ ' + Math.floor(d / 3600) + ' ساعة';
  if (d < 172800) return 'أمس';
  if (d < 604800) return 'منذ ' + Math.floor(d / 86400) + ' أيام';
  const dt = new Date(iso);
  const months = ['يناير','فبراير','مارس','أبريل','مايو','يونيو','يوليو','أغسطس','سبتمبر','أكتوبر','نوفمبر','ديسمبر'];
  return dt.getDate() + ' ' + months[dt.getMonth()] + ' ' + dt.getFullYear();
}

const AV_COLORS = ['#0b7a6b','#0f6b7a','#7a4b0b','#5b21b6','#be123c','#065f46','#1d4ed8','#9a3412'];
function avatarUrl(profile) {
  if (profile && profile.avatar_url) return profile.avatar_url;
  const name = (profile && (profile.display_name || profile.username)) || '؟';
  const ch = name.trim().charAt(0).toUpperCase();
  let h = 0;
  for (let i = 0; i < name.length; i++) h = (h * 31 + name.charCodeAt(i)) % 997;
  const color = AV_COLORS[h % AV_COLORS.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="120" height="120" viewBox="0 0 120 120">
    <rect width="120" height="120" fill="${color}"/>
    <text x="60" y="60" font-size="54" font-family="Tahoma,Arial" font-weight="bold" fill="#ffffff"
      text-anchor="middle" dominant-baseline="central">${esc(ch)}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function avatarImg(profile, cls) {
  return `<img class="avatar ${cls || 'a40'}" src="${avatarUrl(profile)}" alt="" loading="lazy">`;
}

let toastTimer = null;
function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.add('hidden'), 2600);
}

function openModal(html) {
  $('#modal-box').innerHTML = html;
  $('#modal').classList.remove('hidden');
}
function closeModal() {
  $('#modal').classList.add('hidden');
  $('#modal-box').innerHTML = '';
}
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal') closeModal();
});

function loading() { return '<div class="loading"><div class="spinner dark"></div></div>'; }
function empty(msg) { return `<div class="empty">${esc(msg)}</div>`; }

function requireAuthMsg(err) {
  const m = (err && err.message) || '';
  if (/JWT|token|expired/i.test(m)) return 'الجلسة خلصت، سجّل دخول تاني';
  return m || 'حصل خطأ، جرّب تاني';
}

/* أزرار رفع الصور: ضغط الصورة قبل الرفع عشان النت الضعيف */
function pickImage(cb) {
  const inp = document.createElement('input');
  inp.type = 'file';
  inp.accept = 'image/*';
  inp.onchange = () => { if (inp.files && inp.files[0]) compressImage(inp.files[0]).then(cb); };
  inp.click();
}

function compressImage(file, maxSide, quality) {
  maxSide = maxSide || 1280;
  quality = quality || 0.82;
  return new Promise((resolve) => {
    if (!/^image\//.test(file.type)) return resolve(file);
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      let { width: w, height: h } = img;
      const scale = Math.min(1, maxSide / Math.max(w, h));
      w = Math.round(w * scale); h = Math.round(h * scale);
      const c = document.createElement('canvas');
      c.width = w; c.height = h;
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      c.toBlob((b) => resolve(b || file), 'image/jpeg', quality);
    };
    img.onerror = () => { URL.revokeObjectURL(url); resolve(file); };
    img.src = url;
  });
}
