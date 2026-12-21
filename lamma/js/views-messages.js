/* ===== لمة — الرسايل ===== */

async function renderMessages() {
  const view = $('#view');
  $('#page-title').textContent = 'الرسايل';
  view.innerHTML = `<div id="conv-list">${loading()}</div>`;
  try {
    const convs = await listConversations();
    if (!convs.length) {
      $('#conv-list').innerHTML = empty('مفيش رسايل لسه. افتح بروفايل أي حد ودوس "إرسال رسالة"');
      return;
    }
    $('#conv-list').innerHTML = convs.map(c => `
      <div class="card" data-conv="${c.id}" data-other="${esc(c.other ? c.other.id : '')}" style="cursor:pointer">
        <div class="row" style="padding:12px">
          ${avatarImg(c.other, 'a52')}
          <div class="grow" style="flex:1;min-width:0">
            <div class="name">${esc((c.other && c.other.display_name) || 'مستخدم')}</div>
            <div class="small muted">${c.last_message_at ? 'آخر رسالة ' + timeAgo(c.last_message_at) : 'ابدأ المحادثة'}</div>
          </div>
        </div>
      </div>`).join('');
    $$('#conv-list [data-conv]').forEach(el => {
      el.onclick = () => navigate('chat', { convId: el.dataset.conv, otherId: el.dataset.other });
    });
  } catch (err) {
    $('#conv-list').innerHTML = empty(requireAuthMsg(err));
  }
}

async function openChatWith(otherId, otherProfile) {
  try {
    const convId = await getOrCreateConversation(otherId);
    navigate('chat', { convId, otherId, name: otherProfile ? otherProfile.display_name : '' });
  } catch (err) {
    toast(requireAuthMsg(err));
  }
}

async function renderChat(params) {
  const view = $('#view');
  const convId = Number(params.convId);
  let otherId = params.otherId;
  $('#page-title').textContent = 'رسالة';

  let other = null;
  try {
    if (!otherId) {
      const { data: conv } = await sb.from('conversations')
        .select('user_a,user_b').eq('id', convId).maybeSingle();
      if (conv) otherId = conv.user_a === state.me.id ? conv.user_b : conv.user_a;
    }
    other = otherId ? await getProfile(otherId) : null;
  } catch (e) {}

  view.innerHTML = `
    <div class="chat-wrap">
      <div class="chat-head">
        <button class="icon-btn" id="chat-back" style="color:var(--muted)">
          <svg viewBox="0 0 24 24" width="22" height="22"><path fill="currentColor" d="M9 6l6 6-6 6"/></svg>
        </button>
        ${avatarImg(other, 'a40')}
        <div style="flex:1;min-width:0">
          <div class="name">${esc((other && other.display_name) || params.name || 'محادثة')}</div>
          <div class="small muted" dir="ltr" style="text-align:right">@${esc((other && other.username) || '')}</div>
        </div>
      </div>
      <div class="chat-body" id="chat-body">${loading()}</div>
      <div class="chat-input">
        <button class="icon-btn" id="chat-img" style="color:var(--primary)">
          <svg viewBox="0 0 24 24" width="24" height="24"><path fill="currentColor" d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5z"/></svg>
        </button>
        <input id="chat-text" type="text" placeholder="اكتب رسالة..." maxlength="2000">
        <button id="chat-send">
          <svg viewBox="0 0 24 24" width="20" height="20"><path fill="currentColor" d="M2 21l21-9L2 3v7l15 2-15 2z"/></svg>
        </button>
      </div>
    </div>`;

  $('#chat-back').onclick = () => navigate('messages');

  const body = $('#chat-body');

  function bubble(m) {
    const me = m.sender_id === state.me.id;
    return `<div class="bubble-row ${me ? 'me' : ''}" data-mid="${m.id}">
      <div class="bubble-msg">${m.content ? esc(m.content) : ''}${m.image_url ? `<img src="${esc(m.image_url)}" style="border-radius:10px;margin-top:6px;max-height:240px">` : ''}</div>
    </div>`;
  }
  function scrollDown() { body.scrollTop = body.scrollHeight; }

  try {
    const msgs = await listMessages(convId);
    body.innerHTML = msgs.length ? msgs.map(bubble).join('') : empty('ابدأ الكلام 👋');
    scrollDown();
  } catch (err) {
    body.innerHTML = empty(requireAuthMsg(err));
  }

  subscribeMessages(convId, (m) => {
    if (body.querySelector('.empty')) body.innerHTML = '';
    if (body.querySelector(`[data-mid="${m.id}"]`)) return;
    body.insertAdjacentHTML('beforeend', bubble(m));
    scrollDown();
  });

  async function send(blob) {
    const inp = $('#chat-text');
    const text = inp.value.trim();
    if (!text && !blob) return;
    inp.value = '';
    try {
      const m = await sendMessage(convId, text, blob);
      if (!body.querySelector(`[data-mid="${m.id}"]`) && !document.querySelector(`[data-mid="${m.id}"]`)) {
        if (body.querySelector('.empty')) body.innerHTML = '';
        body.insertAdjacentHTML('beforeend', bubble(m));
        scrollDown();
      }
    } catch (err) {
      toast(requireAuthMsg(err));
      inp.value = text;
    }
  }

  $('#chat-send').onclick = () => send(null);
  $('#chat-text').addEventListener('keydown', (e) => { if (e.key === 'Enter') send(null); });
  $('#chat-img').onclick = () => pickImage((blob) => send(blob));
}
