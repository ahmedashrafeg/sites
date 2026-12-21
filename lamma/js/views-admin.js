/* ===== لمة — لوحة الإدارة ===== */

async function renderAdmin() {
  const view = $('#view');
  $('#page-title').textContent = 'لوحة الإدارة';
  if (!state.profile || !state.profile.is_admin) {
    view.innerHTML = empty('الصفحة دي للمشرفين بس');
    return;
  }
  view.innerHTML = `
    <div class="stat-grid" id="admin-stats">${loading()}</div>
    <div class="section-title">بلاغات</div>
    <div id="admin-reports">${loading()}</div>
    <div class="section-title">المستخدمين</div>
    <div id="admin-users">${loading()}</div>`;

  try {
    const s = await adminStats();
    $('#admin-stats').innerHTML = `
      <div class="stat"><b>${s.profiles}</b>مستخدم</div>
      <div class="stat"><b>${s.posts}</b>بوست</div>
      <div class="stat"><b>${s.groups}</b>جروب</div>
      <div class="stat"><b>${s.messages}</b>رسالة</div>
      <div class="stat"><b>${s.comments}</b>تعليق</div>
      <div class="stat"><b>${s.reports}</b>بلاغ</div>`;
  } catch (err) {
    $('#admin-stats').innerHTML = empty(requireAuthMsg(err));
  }

  try {
    const reports = await adminReports();
    $('#admin-reports').innerHTML = reports.length ? `<div class="card">${reports.map(r => `
      <div class="list-row" style="align-items:flex-start">
        <div class="grow">
          <div class="small"><b>${esc((r.reporter && r.reporter.username) || 'مستخدم')}</b> بلّغ: ${esc(r.reason || '')}</div>
          <div class="small muted" style="margin:4px 0">${esc((r.post && r.post.content) || '—')}</div>
          <div class="small muted">${timeAgo(r.created_at)}</div>
        </div>
        <button class="btn small danger" data-del-post="${r.post_id}">حذف البوست</button>
        <button class="btn small" data-resolve="${r.id}">تم</button>
      </div>`).join('')}</div>` : empty('مفيش بلاغات');
    $$('#admin-reports [data-del-post]').forEach(b => b.onclick = async () => {
      await deletePost(Number(b.dataset.delPost)); toast('اتحذف'); renderAdmin();
    });
    $$('#admin-reports [data-resolve]').forEach(b => b.onclick = async () => {
      await resolveReport(Number(b.dataset.resolve)); renderAdmin();
    });
  } catch (err) {
    $('#admin-reports').innerHTML = empty(requireAuthMsg(err));
  }

  try {
    const users = await adminUsers();
    $('#admin-users').innerHTML = `<div class="card">${users.map(u => `
      <div class="list-row">
        ${avatarImg(u, 'a34')}
        <div class="grow"><div class="name">${esc(u.display_name)}</div>
          <div class="small muted" dir="ltr">@${esc(u.username)}</div></div>
        ${u.is_admin ? '<span class="chip">مشرف</span>' : ''}
        ${u.is_banned ? '<span class="pill" style="color:var(--danger)">موقوف</span>' : ''}
        <button class="btn small ${u.is_banned ? '' : 'danger'}" data-ban="${u.id}" data-state="${u.is_banned ? '0' : '1'}">
          ${u.is_banned ? 'رجّعه' : 'إيقاف'}
        </button>
      </div>`).join('')}</div>`;
    $$('#admin-users [data-ban]').forEach(b => b.onclick = async () => {
      await setBanned(b.dataset.ban, b.dataset.state === '1');
      toast('اتعدل'); renderAdmin();
    });
  } catch (err) {
    $('#admin-users').innerHTML = empty(requireAuthMsg(err));
  }
}
