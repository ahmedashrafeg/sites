/* ===== لمة — البروفايل والأصدقاء ===== */

function profileHeaderHtml(p, opts) {
  opts = opts || {};
  return `
  <div class="card" style="overflow:visible">
    <div class="cover" ${p.cover_url ? `style="background:url('${esc(p.cover_url)}') center/cover"` : ''}></div>
    <div class="profile-head">
      <img class="avatar a120" src="${avatarUrl(p)}" style="border:4px solid #fff;box-shadow:var(--shadow)">
      <h2 style="margin:8px 0 0;font-size:20px">${esc(p.display_name)}</h2>
      <div class="muted small" dir="ltr" style="text-align:right">@${esc(p.username)}</div>
      ${p.bio ? `<div style="margin-top:8px;font-size:14px">${esc(p.bio)}</div>` : ''}
      <div class="profile-stats">
        <div><b id="stat-friends">—</b><span class="muted small">صديق</span></div>
        <div><b id="stat-posts">—</b><span class="muted small">بوست</span></div>
      </div>
      ${opts.actions || ''}
    </div>
  </div>`;
}

async function renderProfile(username) {
  const view = $('#view');
  $('#page-title').textContent = 'الملف الشخصي';
  view.innerHTML = loading();
  try {
    const p = await getProfileByUsername(username);
    if (!p) { view.innerHTML = empty('المستخدم ده مش موجود'); return; }
    const isMe = p.id === state.me.id;

    let actions = '';
    if (isMe) {
      actions = `<div class="profile-actions">
        <button class="btn small primary" id="edit-profile">تعديل الملف</button>
      </div>`;
    } else {
      actions = `<div class="profile-actions" id="friend-actions">${loading()}</div>`;
    }

    view.innerHTML = profileHeaderHtml(p, { actions }) +
      `<div class="section-title">البوستات</div><div id="profile-posts">${loading()}</div>`;
    if (window.InstallUI) view.insertAdjacentHTML('beforeend', InstallUI.card());
    bindPostCards(view);

    const posts = await listFeed({ authorId: p.id, limit: 30 });
    const liked = await myLikes(posts.map(x => x.id));
    $('#stat-posts').textContent = posts.length;
    $('#profile-posts').innerHTML = posts.length
      ? posts.map(x => postCardHtml(x, liked.has(x.id))).join('')
      : empty('مفيش بوستات لسه');

    const friends = await listFriends();
    // عدد أصدقاء الشخص ده
    const { count } = await sb.from('friendships').select('*', { count: 'exact', head: true })
      .eq('status', 'accepted').or(`requester_id.eq.${p.id},addressee_id.eq.${p.id}`);
    $('#stat-friends').textContent = count || 0;

    if (isMe) {
      $('#edit-profile').onclick = () => openEditProfile();
      return;
    }

    const box = $('#friend-actions');
    const fr = await friendshipWith(p.id);
    if (fr && fr.status === 'accepted') {
      box.innerHTML = `<button class="btn small ghost" id="btn-msg">إرسال رسالة</button>
        <button class="btn small danger" id="btn-unfriend">إزالة صديق</button>`;
      $('#btn-msg').onclick = () => openChatWith(p.id, p);
      $('#btn-unfriend').onclick = async () => {
        if (!confirm('تشيله من الأصدقاء؟')) return;
        await removeFriendship(fr.id);
        renderProfile(username);
      };
    } else if (fr && fr.status === 'pending' && fr.requester_id === state.me.id) {
      box.innerHTML = `<button class="btn small" disabled>تم إرسال طلب صداقة</button>
        <button class="btn small ghost" id="btn-msg">إرسال رسالة</button>`;
      $('#btn-msg').onclick = () => openChatWith(p.id, p);
    } else if (fr && fr.status === 'pending') {
      box.innerHTML = `<button class="btn small primary" id="btn-accept">قبول طلب الصداقة</button>
        <button class="btn small" id="btn-reject">رفض</button>`;
      $('#btn-accept').onclick = async () => { await acceptFriendRequest(fr.id); toast('بقيتوا أصدقاء'); renderProfile(username); };
      $('#btn-reject').onclick = async () => { await removeFriendship(fr.id); renderProfile(username); };
    } else {
      box.innerHTML = `<button class="btn small primary" id="btn-add">إضافة صديق</button>
        <button class="btn small ghost" id="btn-msg">إرسال رسالة</button>`;
      $('#btn-add').onclick = async () => {
        await sendFriendRequest(p.id);
        toast('اتبعت طلب الصداقة');
        renderProfile(username);
      };
      $('#btn-msg').onclick = () => openChatWith(p.id, p);
    }
  } catch (err) {
    view.innerHTML = empty(requireAuthMsg(err));
  }
}

function openEditProfile() {
  const p = state.profile;
  openModal(`
    <h3>تعديل الملف</h3>
    <label class="small" style="font-weight:700">الاسم
      <input id="ep-name" class="inp" style="width:100%;margin-top:6px;padding:11px;border:1px solid var(--line);border-radius:11px" value="${esc(p.display_name)}">
    </label>
    <label class="small" style="font-weight:700;display:block;margin-top:10px">نبذة عنك
      <textarea id="ep-bio" style="width:100%;margin-top:6px;padding:11px;border:1px solid var(--line);border-radius:11px;min-height:70px">${esc(p.bio || '')}</textarea>
    </label>
    <div class="row" style="margin-top:12px;gap:8px">
      <button class="btn small" id="ep-avatar">تغيير الصورة</button>
      <button class="btn small" id="ep-cover">تغيير الغلاف</button>
    </div>
    <button class="btn primary big" id="ep-save" style="margin-top:14px">حفظ</button>
    <button class="btn big" onclick="closeModal()" style="margin-top:8px">إلغاء</button>
  `);
  $('#ep-avatar').onclick = () => pickImage(async (blob) => {
    toast('بيرفع الصورة...');
    const url = await uploadImage(blob, 'avatar');
    await updateMyProfile({ avatar_url: url });
    toast('اتغيرت الصورة'); closeModal(); navigate('me');
  });
  $('#ep-cover').onclick = () => pickImage(async (blob) => {
    toast('بيرفع الغلاف...');
    const url = await uploadImage(blob, 'cover');
    await updateMyProfile({ cover_url: url });
    toast('اتغير الغلاف'); closeModal(); navigate('me');
  });
  $('#ep-save').onclick = async () => {
    try {
      await updateMyProfile({
        display_name: $('#ep-name').value.trim() || state.profile.display_name,
        bio: $('#ep-bio').value.trim() || null
      });
      closeModal(); toast('اتحفظ'); navigate('me');
    } catch (err) { toast(requireAuthMsg(err)); }
  };
}

async function renderMe() {
  const view = $('#view');
  $('#page-title').textContent = 'حسابي';
  const p = state.profile;
  view.innerHTML = profileHeaderHtml(p, {
    actions: `<div class="profile-actions">
      <button class="btn small primary" id="edit-profile">تعديل الملف</button>
      ${p.is_admin ? '<button class="btn small" id="admin-btn">لوحة الإدارة</button>' : ''}
      <button class="btn small danger" id="logout">خروج</button>
    </div>`
  }) + `<div class="section-title">بوستاتي</div><div id="my-posts">${loading()}</div>`;
  bindPostCards(view);
  $('#edit-profile').onclick = () => openEditProfile();
  if (p.is_admin) $('#admin-btn').onclick = () => navigate('admin');
  $('#logout').onclick = async () => { await signOut(); showAuth(); };

  try {
    const posts = await listFeed({ authorId: state.me.id, limit: 30 });
    const liked = await myLikes(posts.map(x => x.id));
    $('#stat-posts').textContent = posts.length;
    const friends = await listFriends();
    $('#stat-friends').textContent = friends.length;
    $('#my-posts').innerHTML = posts.length
      ? posts.map(x => postCardHtml(x, liked.has(x.id))).join('')
      : empty('لسه مفيش بوستات');
  } catch (err) {
    $('#my-posts').innerHTML = empty(requireAuthMsg(err));
  }
}

async function renderFriends() {
  const view = $('#view');
  $('#page-title').textContent = 'الأصدقاء';
  view.innerHTML = `
    <div class="card card-pad">
      <input id="people-search" type="text" placeholder="دوّر على حد باسمه أو بـ username"
        style="width:100%;padding:12px;border:1px solid var(--line);border-radius:12px;outline:none">
      <div id="search-results"></div>
    </div>
    <div id="requests"></div>
    <div class="section-title">أصدقائي</div>
    <div class="card" id="friends-list">${loading()}</div>`;

  const searchInput = $('#people-search');
  let t = null;
  searchInput.oninput = () => {
    clearTimeout(t);
    const q = searchInput.value.trim();
    if (q.length < 2) { $('#search-results').innerHTML = ''; return; }
    t = setTimeout(async () => {
      $('#search-results').innerHTML = loading();
      try {
        const users = (await searchPeople(q)).filter(u => u.id !== state.me.id);
        $('#search-results').innerHTML = users.length ? users.map(u => `
          <div class="list-row">
            ${avatarImg(u, 'a40')}
            <div class="grow"><a class="name" href="#/u/${esc(u.username)}">${esc(u.display_name)}</a>
              <div class="small muted" dir="ltr">@${esc(u.username)}</div></div>
            <button class="btn small primary" data-add="${u.id}">إضافة</button>
          </div>`).join('') : empty('مفيش نتايج');
        $$('#search-results [data-add]').forEach(b => b.onclick = async () => {
          b.disabled = true;
          try { await sendFriendRequest(b.dataset.add); b.textContent = 'اتبعت'; }
          catch (err) { toast(requireAuthMsg(err)); b.disabled = false; }
        });
      } catch (err) { $('#search-results').innerHTML = empty(requireAuthMsg(err)); }
    }, 400);
  };

  try {
    const reqs = await listIncomingRequests();
    if (reqs.length) {
      $('#requests').innerHTML = `<div class="section-title">طلبات صداقة (${reqs.length})</div>
        <div class="card">${reqs.map(r => `
          <div class="list-row">
            ${avatarImg(r.requester, 'a40')}
            <div class="grow"><a class="name" href="#/u/${esc(r.requester.username)}">${esc(r.requester.display_name)}</a>
              <div class="small muted">عايز يبقى صاحبك</div></div>
            <button class="btn small primary" data-acc="${r.id}">قبول</button>
            <button class="btn small" data-rej="${r.id}">رفض</button>
          </div>`).join('')}</div>`;
      $$('#requests [data-acc]').forEach(b => b.onclick = async () => {
        await acceptFriendRequest(Number(b.dataset.acc)); toast('بقيتوا أصدقاء'); renderFriends();
      });
      $$('#requests [data-rej]').forEach(b => b.onclick = async () => {
        await removeFriendship(Number(b.dataset.rej)); renderFriends();
      });
    }
    const friends = await listFriends();
    $('#friends-list').innerHTML = friends.length ? friends.map(f => `
      <div class="list-row">
        ${avatarImg(f.other, 'a40')}
        <div class="grow"><a class="name" href="#/u/${esc(f.other.username)}">${esc(f.other.display_name)}</a>
          <div class="small muted" dir="ltr">@${esc(f.other.username)}</div></div>
        <button class="btn small ghost" data-msg="${f.other.id}">رسالة</button>
      </div>`).join('') : empty('لسه مفيش أصدقاء. دوّر على حد وابعته طلب صداقة');
    $$('#friends-list [data-msg]').forEach(b => b.onclick = async () => {
      const u = friends.find(f => f.other.id === b.dataset.msg);
      openChatWith(b.dataset.msg, u ? u.other : null);
    });
    updateNotifBadge();
  } catch (err) {
    $('#friends-list').innerHTML = empty(requireAuthMsg(err));
  }
}

async function updateNotifBadge() {
  try {
    const reqs = await listIncomingRequests();
    const badge = $('#notif-badge');
    if (reqs.length) { badge.textContent = reqs.length; badge.classList.remove('hidden'); }
    else badge.classList.add('hidden');
  } catch (e) {}
}
