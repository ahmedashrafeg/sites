/* ===== لمة — الجروبات ===== */

async function renderGroups() {
  const view = $('#view');
  $('#page-title').textContent = 'الجروبات';
  view.innerHTML = `
    <div class="card card-pad spread">
      <div><b>جروبات لمة</b><div class="small muted">انضم لجروب أو اعمل جروب لأصحابك</div></div>
      <button class="btn primary small" id="new-group">جروب جديد</button>
    </div>
    <div id="my-groups"></div>
    <div class="section-title">كل الجروبات</div>
    <div id="all-groups">${loading()}</div>`;

  $('#new-group').onclick = () => openNewGroup();

  try {
    const mine = await myGroups();
    $('#my-groups').innerHTML = mine.length
      ? `<div class="section-title">جروباتي</div>` + mine.map(g => groupRow(g, true)).join('')
      : '';
    bindGroupRows(view);

    const all = await listGroups();
    const mineIds = new Set(mine.map(g => g.id));
    const rest = all.filter(g => !mineIds.has(g.id));
    $('#all-groups').innerHTML = rest.length ? rest.map(g => groupRow(g, false)).join('')
      : empty(mine.length ? 'كل الجروبات اللي موجودة انت عضو فيها' : 'مفيش جروبات لسه، اعمل أول واحد');
    bindGroupRows(view);
  } catch (err) {
    $('#all-groups').innerHTML = empty(requireAuthMsg(err));
  }
}

function groupRow(g, joined) {
  const members = (g.group_members && g.group_members[0] && g.group_members[0].count) || 0;
  return `<div class="card" data-gid="${g.id}" style="cursor:pointer">
    <div class="row" style="padding:12px">
      <img class="avatar a52" src="${g.cover_url ? esc(g.cover_url) : avatarUrl({ display_name: g.name })}" alt="">
      <div class="grow" style="flex:1;min-width:0">
        <div class="name truncate">${esc(g.name)}</div>
        <div class="small muted truncate">${esc(g.description || '')}</div>
        <div class="small muted">${members} عضو${joined ? ' · عضو فيه' : ''}</div>
      </div>
      <span class="pill">${joined ? 'مفتوح' : 'انضم'}</span>
    </div>
  </div>`;
}

function bindGroupRows(root) {
  $$('[data-gid]', root).forEach(el => {
    el.onclick = (e) => { if (!e.target.closest('[data-join]')) navigate('group', { id: el.dataset.gid }); };
  });
}

function openNewGroup() {
  openModal(`
    <h3>جروب جديد</h3>
    <input id="ng-name" placeholder="اسم الجروب" style="width:100%;padding:12px;border:1px solid var(--line);border-radius:11px">
    <textarea id="ng-desc" placeholder="وصف الجروب (اختياري)" style="width:100%;margin-top:8px;padding:12px;border:1px solid var(--line);border-radius:11px;min-height:70px"></textarea>
    <button class="btn small" id="ng-cover" style="margin-top:10px">صورة للجروب</button>
    <div id="ng-preview"></div>
    <button class="btn primary big" id="ng-create" style="margin-top:12px">إنشاء</button>
    <button class="btn big" onclick="closeModal()" style="margin-top:8px">إلغاء</button>`);
  let cover = null;
  $('#ng-cover').onclick = () => pickImage(b => {
    cover = b;
    $('#ng-preview').innerHTML = `<div class="preview"><img src="${URL.createObjectURL(b)}"></div>`;
  });
  $('#ng-create').onclick = async () => {
    const name = $('#ng-name').value.trim();
    if (name.length < 2) return toast('اكتب اسم الجروب');
    const btn = $('#ng-create'); btn.disabled = true; btn.textContent = 'جاري الإنشاء...';
    try {
      const g = await createGroup(name, $('#ng-desc').value.trim(), cover);
      closeModal(); toast('اتعمل الجروب');
      navigate('group', { id: g.id });
    } catch (err) { toast(requireAuthMsg(err)); btn.disabled = false; btn.textContent = 'إنشاء'; }
  };
}

async function renderGroup(params) {
  const view = $('#view');
  const id = Number(params.id);
  view.innerHTML = loading();
  try {
    const g = await getGroup(id);
    if (!g) { view.innerHTML = empty('الجروب مش موجود'); return; }
    $('#page-title').textContent = g.name;
    const inGroup = await amInGroup(id);
    const members = await listGroupMembers(id);

    view.innerHTML = `
      <div class="card">
        <div class="cover" style="height:110px;${g.cover_url ? `background:url('${esc(g.cover_url)}') center/cover` : ''}"></div>
        <div class="card-pad">
          <h2 style="margin:0;font-size:19px">${esc(g.name)}</h2>
          <div class="small muted">${members.length} عضو</div>
          ${g.description ? `<p style="margin:8px 0 0;font-size:14px">${esc(g.description)}</p>` : ''}
          <div class="profile-actions">
            ${inGroup
              ? `<button class="btn small danger" id="leave-group">خروج من الجروب</button>`
              : `<button class="btn small primary" id="join-group">انضم للجروب</button>`}
          </div>
        </div>
      </div>
      ${inGroup ? `
      <div class="card card-pad composer">
        <div class="row" style="align-items:flex-start">
          ${avatarImg(state.profile, 'a40')}
          <textarea id="g-post-text" placeholder="اكتب حاجة في ${esc(g.name)}..." style="flex:1"></textarea>
        </div>
        <div id="g-post-preview"></div>
        <div class="composer-actions">
          <button class="file-btn" id="g-photo">صورة</button>
          <button class="btn primary small" id="g-send">نشر</button>
        </div>
      </div>` : ''}
      <div class="section-title">بوستات الجروب</div>
      <div id="group-posts">${loading()}</div>`;

    if (inGroup) {
      let blob = null;
      $('#g-photo').onclick = () => pickImage(b => {
        blob = b;
        $('#g-post-preview').innerHTML = `<div class="preview"><img src="${URL.createObjectURL(b)}"></div>`;
      });
      $('#g-send').onclick = async () => {
        const text = $('#g-post-text').value.trim();
        if (!text && !blob) return toast('اكتب حاجة');
        const btn = $('#g-send'); btn.disabled = true;
        try {
          const p = await createPost(text, blob, id);
          blob = null; $('#g-post-text').value = ''; $('#g-post-preview').innerHTML = '';
          const full = Object.assign({}, p, { author: state.profile, likes: [{ count: 0 }], comments: [{ count: 0 }] });
          $('#group-posts').insertAdjacentHTML('afterbegin', postCardHtml(full, false, { groupName: g.name }));
          toast('اتنشر');
        } catch (err) { toast(requireAuthMsg(err)); }
        btn.disabled = false;
      };
      $('#leave-group').onclick = async () => { await leaveGroup(id); toast('خرجت من الجروب'); renderGroup(params); };
    } else {
      $('#join-group').onclick = async () => { await joinGroup(id); toast('انضميت'); renderGroup(params); };
    }

    bindPostCards(view);
    const posts = await listFeed({ groupId: id, limit: 30 });
    const liked = await myLikes(posts.map(x => x.id));
    $('#group-posts').innerHTML = posts.length
      ? posts.map(x => postCardHtml(x, liked.has(x.id), { groupName: g.name })).join('')
      : empty('مفيش بوستات في الجروب ده لسه');
  } catch (err) {
    view.innerHTML = empty(requireAuthMsg(err));
  }
}
