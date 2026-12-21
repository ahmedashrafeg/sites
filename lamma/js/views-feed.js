/* ===== لمة — الرئيسية والبوستات ===== */

function postCardHtml(p, liked, opts) {
  opts = opts || {};
  const likeCount = (p.likes && p.likes[0] && p.likes[0].count) || 0;
  const commentCount = (p.comments && p.comments[0] && p.comments[0].count) || 0;
  const mine = p.author_id === state.me.id;
  const author = p.author || { display_name: 'مستخدم' };
  return `
  <div class="card post" data-id="${p.id}">
    <div class="post-head row">
      ${avatarImg(author, 'a40')}
      <div class="grow" style="flex:1;min-width:0">
        <a class="name" href="#/u/${esc(author.username || '')}">${esc(author.display_name || author.username || '')}</a>
        <div class="small muted">${timeAgo(p.created_at)}${opts.groupName ? ' · ' + esc(opts.groupName) : ''}</div>
      </div>
      <button class="icon-btn" data-act="more" style="color:#98a2b3;font-size:20px;line-height:1">⋯</button>
    </div>
    ${p.content ? `<div class="post-body">${esc(p.content)}</div>` : ''}
    ${p.image_url ? `<img class="post-img" src="${esc(p.image_url)}" alt="" loading="lazy" data-act="img">` : ''}
    <div class="post-stats">
      <span>${likeCount ? '❤ ' + likeCount : ''}</span>
      <span>${commentCount ? commentCount + ' تعليق' : ''}</span>
    </div>
    <div class="post-actions">
      <button data-act="like" class="${liked ? 'liked' : ''}">
        <svg viewBox="0 0 24 24"><path fill="currentColor" d="M12 21s-7.5-4.6-9.6-9A5.6 5.6 0 0 1 12 5.4 5.6 5.6 0 0 1 21.6 12c-2.1 4.4-9.6 9-9.6 9z"/></svg>
        ${liked ? 'أعجبني' : 'أعجبني'}
      </button>
      <button data-act="comment">
        <svg viewBox="0 0 24 24"><path fill="currentColor" d="M20 2H4a2 2 0 0 0-2 2v18l4-4h14a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2z"/></svg>
        تعليق
      </button>
      ${mine ? `<button data-act="delete" class="muted">
        <svg viewBox="0 0 24 24"><path fill="currentColor" d="M6 7h12l-1 13H7L6 7zm3-3h6l1 2H8l1-2z"/></svg>
        حذف</button>` : ''}
    </div>
    <div class="comments hidden"></div>
  </div>`;
}

function bindPostCards(root) {
  root.addEventListener('click', async (e) => {
    const card = e.target.closest('.post');
    if (!card) return;
    const id = Number(card.dataset.id);
    const btn = e.target.closest('[data-act]');
    if (!btn) return;
    const act = btn.dataset.act;

    if (act === 'img') {
      const src = e.target.src;
      openModal(`<h3>الصورة</h3><img src="${esc(src)}" style="width:100%;border-radius:12px"><button class="btn big" onclick="closeModal()">إغلاق</button>`);
      return;
    }

    if (act === 'like') {
      const liked = btn.classList.contains('liked');
      btn.classList.toggle('liked');
      try {
        await toggleLike(id, liked);
        const stats = card.querySelector('.post-stats span');
        let n = parseInt((stats.textContent || '').replace(/\D/g, '') || '0', 10);
        n = liked ? Math.max(0, n - 1) : n + 1;
        stats.textContent = n ? '❤ ' + n : '';
      } catch (err) {
        btn.classList.toggle('liked');
        toast(requireAuthMsg(err));
      }
      return;
    }

    if (act === 'comment') {
      const box = card.querySelector('.comments');
      box.classList.toggle('hidden');
      if (!box.dataset.loaded) {
        box.innerHTML = loading();
        try {
          const list = await listComments(id);
          box.dataset.loaded = '1';
          box.innerHTML = `
            <div class="comment-list">${list.map(c => `
              <div class="comment">
                ${avatarImg(c.author, 'a34')}
                <div class="bubble"><b>${esc((c.author && c.author.display_name) || '')}</b><br>${esc(c.content)}</div>
              </div>`).join('') || '<div class="small muted" style="margin-bottom:8px">مفيش تعليقات، كن أول واحد</div>'}</div>
            <div class="comment-form">
              <input type="text" placeholder="اكتب تعليق..." maxlength="500">
              <button class="btn primary small" data-act="send-comment">إرسال</button>
            </div>`;
        } catch (err) {
          box.innerHTML = empty(requireAuthMsg(err));
        }
      }
      return;
    }

    if (act === 'send-comment') {
      const box = card.querySelector('.comments');
      const inp = box.querySelector('.comment-form input');
      const text = inp.value.trim();
      if (!text) return;
      btn.disabled = true;
      try {
        const c = await addComment(id, text);
        const list = box.querySelector('.comment-list');
        if (list.querySelector('.muted')) list.innerHTML = '';
        list.insertAdjacentHTML('beforeend', `
          <div class="comment">
            ${avatarImg(state.profile, 'a34')}
            <div class="bubble"><b>${esc(state.profile.display_name)}</b><br>${esc(c.content)}</div>
          </div>`);
        inp.value = '';
        const stats = card.querySelectorAll('.post-stats span')[1];
        let n = parseInt((stats.textContent || '').replace(/\D/g, '') || '0', 10) + 1;
        stats.textContent = n + ' تعليق';
      } catch (err) {
        toast(requireAuthMsg(err));
      }
      btn.disabled = false;
      return;
    }

    if (act === 'delete') {
      if (!confirm('تحذف البوست ده؟')) return;
      try {
        await deletePost(id);
        card.remove();
        toast('اتحذف');
      } catch (err) { toast(requireAuthMsg(err)); }
      return;
    }

    if (act === 'more') {
      openModal(`<h3>خيارات</h3>
        <button class="btn big" data-x="report">إبلاغ عن البوست</button>
        <button class="btn big" onclick="closeModal()" style="margin-top:8px">إغلاق</button>`);
      $('#modal-box [data-x="report"]').onclick = async () => {
        try { await reportPost(id, 'بلاغ من مستخدم'); toast('تم الإبلاغ، شكراً'); closeModal(); }
        catch (err) { toast(requireAuthMsg(err)); }
      };
    }
  });

  // إرسال تعليق بالإنتر
  root.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.matches('.comment-form input')) {
      const card = e.target.closest('.post');
      const btn = card.querySelector('[data-act="send-comment"]');
      if (btn) btn.click();
    }
  });
}

async function renderFeed() {
  const view = $('#view');
  $('#page-title').textContent = 'لمة';
  view.innerHTML = `
    <div class="card card-pad composer">
      <div class="row" style="align-items:flex-start">
        ${avatarImg(state.profile, 'a40')}
        <textarea id="composer-text" placeholder="إيه اللي في دماغك يا ${esc((state.profile.display_name || '').split(' ')[0])}؟" maxlength="3000"></textarea>
      </div>
      <div id="composer-preview"></div>
      <div class="composer-actions" style="margin-top:6px">
        <button class="file-btn" id="composer-photo">
          <svg viewBox="0 0 24 24" width="18" height="18"><path fill="currentColor" d="M21 19V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2zM8.5 13.5l2.5 3 3.5-4.5 4.5 6H5l3.5-4.5z"/></svg>
          صورة
        </button>
        <button class="btn primary small" id="composer-send">نشر</button>
      </div>
    </div>
    <div id="feed-list">${loading()}</div>`;

  bindPostCards(view);

  let pendingBlob = null;
  $('#composer-photo').onclick = () => pickImage((blob) => {
    pendingBlob = blob;
    const url = URL.createObjectURL(blob);
    $('#composer-preview').innerHTML = `<div class="preview"><img src="${url}"><button id="rm-img">✕</button></div>`;
    $('#rm-img').onclick = () => { pendingBlob = null; $('#composer-preview').innerHTML = ''; };
  });

  $('#composer-send').onclick = async () => {
    const text = $('#composer-text').value.trim();
    if (!text && !pendingBlob) return toast('اكتب حاجة أو اختار صورة');
    const btn = $('#composer-send');
    btn.disabled = true; btn.textContent = 'جاري النشر...';
    try {
      const p = await createPost(text, pendingBlob, null);
      pendingBlob = null;
      $('#composer-text').value = '';
      $('#composer-preview').innerHTML = '';
      const full = Object.assign({}, p, { author: state.profile, likes: [{ count: 0 }], comments: [{ count: 0 }] });
      const list = $('#feed-list');
      if (list.querySelector('.empty')) list.innerHTML = '';
      list.insertAdjacentHTML('afterbegin', postCardHtml(full, false));
      toast('اتنشر');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      toast(requireAuthMsg(err));
    }
    btn.disabled = false; btn.textContent = 'نشر';
  };

  try {
    const posts = await listFeed({ limit: 25 });
    const liked = await myLikes(posts.map(p => p.id));
    $('#feed-list').innerHTML = posts.length
      ? posts.map(p => postCardHtml(p, liked.has(p.id))).join('')
      : empty('لسه مفيش بوستات. ابدأ انت واكتب أول حاجة 👋');
  } catch (err) {
    $('#feed-list').innerHTML = empty(requireAuthMsg(err));
  }
}
