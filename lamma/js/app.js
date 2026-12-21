/* ===== لمة — التشغيل والتنقل ===== */

function showAuth() {
  $('#auth').classList.remove('hidden');
  $('#shell').classList.add('hidden');
}
function showShell() {
  $('#auth').classList.add('hidden');
  $('#shell').classList.remove('hidden');
}

function setActiveNav(route) {
  $$('.nav-btn').forEach(b => b.classList.toggle('active', b.dataset.route === route));
}

const ROUTES = {
  feed: () => { setActiveNav('feed'); return renderFeed(); },
  friends: () => { setActiveNav('friends'); return renderFriends(); },
  groups: () => { setActiveNav('groups'); return renderGroups(); },
  messages: () => { setActiveNav('messages'); return renderMessages(); },
  me: () => { setActiveNav('me'); return renderMe(); },
  admin: () => { setActiveNav('me'); return renderAdmin(); },
  profile: (p) => { setActiveNav(''); return renderProfile(p.username); },
  group: (p) => { setActiveNav('groups'); return renderGroup(p); },
  chat: (p) => { setActiveNav('messages'); return renderChat(p); }
};

let navSeq = 0;

async function renderRoute() {
  if (!state.profile) return;
  const hash = location.hash.replace(/^#\/?/, '');
  const parts = hash.split('/').filter(Boolean);
  const seq = ++navSeq;
  window.scrollTo(0, 0);
  try {
    if (parts[0] === 'u' && parts[1]) return ROUTES.profile({ username: decodeURIComponent(parts[1]) });
    if (parts[0] === 'g' && parts[1]) return ROUTES.group({ id: parts[1] });
    if (parts[0] === 'chat' && parts[1]) return ROUTES.chat({ convId: parts[1], otherId: parts[2] || null });
    const r = parts[0] || 'feed';
    if (ROUTES[r]) return ROUTES[r]({});
    location.hash = '#/feed';
  } catch (err) {
    $('#view').innerHTML = empty(requireAuthMsg(err));
  }
}

function navigate(route, params) {
  params = params || {};
  let hash = '#/' + route;
  if (route === 'profile') hash = '#/u/' + encodeURIComponent(params.username);
  else if (route === 'group') hash = '#/g/' + params.id;
  else if (route === 'chat') hash = '#/chat/' + params.convId + (params.otherId ? '/' + params.otherId : '');
  if (location.hash === hash) renderRoute();
  else location.hash = hash;
}

window.addEventListener('hashchange', renderRoute);

/* ---------- شاشة الدخول ---------- */
function bindAuth() {
  $$('.tab').forEach(tab => tab.onclick = () => {
    $$('.tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    const isLogin = tab.dataset.tab === 'login';
    $('#login-form').classList.toggle('hidden', !isLogin);
    $('#signup-form').classList.toggle('hidden', isLogin);
    $('#auth-msg').textContent = '';
  });

  $('#login-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#login-btn');
    const msg = $('#auth-msg');
    msg.textContent = '';
    btn.disabled = true; btn.textContent = 'بيدخل...';
    try {
      await signIn($('#login-username').value, $('#login-password').value);
      await startApp();
    } catch (err) {
      msg.textContent = err.message || 'مش عارف أدخل';
    }
    btn.disabled = false; btn.textContent = 'دخول';
  };

  $('#signup-form').onsubmit = async (e) => {
    e.preventDefault();
    const btn = $('#signup-btn');
    const msg = $('#auth-msg');
    msg.textContent = '';
    btn.disabled = true; btn.textContent = 'بينشئ الحساب...';
    try {
      await signUp($('#signup-name').value, $('#signup-username').value, $('#signup-password').value);
      const { data: { session } } = await sb.auth.getSession();
      if (!session) {
        // لو تأكيد الإيميل مفعّل
        await signIn($('#signup-username').value, $('#signup-password').value);
      }
      await startApp();
    } catch (err) {
      msg.textContent = err.message || 'مش عارف أعمل الحساب';
    }
    btn.disabled = false; btn.textContent = 'إنشاء الحساب';
  };
}

/* ---------- التشغيل ---------- */
async function startApp() {
  try {
    const profile = await loadProfile();
    if (!profile) { showAuth(); return; }
    showShell();
    if (!location.hash) location.hash = '#/feed';
    await renderRoute();
    updateNotifBadge();
  } catch (err) {
    console.error(err);
    toast(requireAuthMsg(err));
    showAuth();
  }
}

async function boot() {
  bindAuth();
  $('#btn-refresh').onclick = () => { renderRoute(); toast('اتحدث'); };
  $('#btn-notifs').onclick = () => navigate('friends');
  $$('.nav-btn').forEach(b => b.onclick = () => navigate(b.dataset.route));

  const { data: { session } } = await sb.auth.getSession();
  if (session) await startApp();
  else showAuth();

  sb.auth.onAuthStateChange((event) => {
    if (event === 'SIGNED_OUT') showAuth();
  });
}

document.addEventListener('DOMContentLoaded', boot);
