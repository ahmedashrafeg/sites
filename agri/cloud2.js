/* طبقة البيانات: Supabase (قراءة عامة، كتابة للمشرف فقط عبر RLS على السيرفر) */
window.CLOUD = (function () {
  var URL = 'https://fltticqdofsaztyugznt.supabase.co';
  var KEY = 'sb_publishable_F_dzlzhG4pirSZM5eNNHEQ_BcfZqOj-';
  var TK = 'agri.admin.session.v1';
  var ADMIN_EMAIL = 'ahmedgooma696@gmail.com';

  function sess() { try { return JSON.parse(localStorage.getItem(TK) || 'null'); } catch (e) { return null; } }
  function setSess(s) { try { s ? localStorage.setItem(TK, JSON.stringify(s)) : localStorage.removeItem(TK); } catch (e) { } }
  function headers(auth) {
    var h = { 'apikey': KEY, 'Content-Type': 'application/json' };
    if (auth) h.Authorization = 'Bearer ' + auth;
    return h;
  }
  function call(method, path, body, auth) {
    var opt = { method: method, headers: headers(auth), cache: 'no-store' };
    if (body !== undefined) opt.body = JSON.stringify(body);
    return fetch(URL + path, opt).then(function (r) {
      return r.text().then(function (t) {
        var d = null;
        try { d = t ? JSON.parse(t) : null; } catch (e) { }
        return { ok: r.ok, status: r.status, data: d };
      });
    }).catch(function (e) { return { ok: false, status: 'offline', err: String(e && e.message || e) }; });
  }
  function token() { var s = sess(); return (s && s.access_token) ? s.access_token : ''; }
  function out(a) {
    return { id: a.id, s: a.section, t: a.title, w: a.lede || '', g: a.tags || [], b: a.body, at: (a.published_at || '').slice(0, 10) };
  }
  function inRow(a) {
    return { id: a.id, section: a.s, title: a.t, lede: a.w || '', tags: a.g || [], body: a.b, published_at: (a.at || new Date().toISOString()).slice(0, 10) + 'T00:00:00Z' };
  }

  return {
    base: URL,
    adminEmail: ADMIN_EMAIL,
    session: sess,
    isAdmin: function () { var s = sess(); return !!(s && s.access_token && (!s.expires_at || s.expires_at > Date.now())); },
    signIn: function (email, pw) {
      return fetch(URL + '/auth/v1/token?grant_type=password', {
        method: 'POST',
        headers: { 'apikey': KEY, 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email, password: pw })
      }).then(function (r) { return r.json().then(function (d) { return { ok: r.ok, status: r.status, data: d }; }); })
        .then(function (res) {
          if (!res.ok || !res.data || !res.data.access_token) {
            return { ok: false, status: res.status, msg: (res.data && (res.data.error_description || res.data.msg)) || 'بيانات الدخول غلط.' };
          }
          if (((res.data.user && res.data.user.email) || '').toLowerCase() !== ADMIN_EMAIL) {
            setSess(null);
            return { ok: false, status: 403, msg: 'الحساب ده مش حساب المشرف.' };
          }
          var s = {
            access_token: res.data.access_token,
            refresh_token: res.data.refresh_token,
            email: ADMIN_EMAIL,
            expires_at: Date.now() + ((res.data.expires_in || 3600) * 1000) - 60000
          };
          setSess(s);
          return { ok: true, data: s };
        });
    },
    signOut: function () { setSess(null); },
    get: function (key) {
      if (key === 'content') {
        return call('GET', '/rest/v1/articles?select=*&order=published_at.desc').then(function (r) {
          if (!r.ok) return r;
          return { ok: true, data: { v: 1, articles: (r.data || []).map(out) } };
        });
      }
      if (key === 'meta') {
        return call('GET', '/rest/v1/notifs?select=*&order=created_at.desc').then(function (r) {
          if (!r.ok) return r;
          return {
            ok: true, data: {
              users: [], v: 1,
              notifs: (r.data || []).map(function (n) { return { id: n.id, t: n.title, b: n.body, at: n.created_at }; })
            }
          };
        });
      }
      if (key.indexOf('stats:') === 0) {
        var site = key.slice(6);
        return call('GET', '/rest/v1/stats?select=*&site=eq.' + encodeURIComponent(site)).then(function (r) {
          if (!r.ok) return r;
          var row = (r.data || [])[0];
          if (!row) return { ok: false, status: 404, missing: true };
          return { ok: true, data: { v: row.visits, i: row.installs, days: row.days || {}, dev: row.devices || {} } };
        });
      }
      return Promise.resolve({ ok: false, status: 404, missing: true });
    },
    put: function (key, obj) {
      var t = token();
      if (!t) return Promise.resolve({ ok: false, status: 401 });
      if (key === 'content') {
        var rows = (obj.articles || []).map(inRow);
        return call('DELETE', '/rest/v1/articles?id=not.is.null', undefined, t).then(function (d) {
          if (!d.ok) return d;
          if (!rows.length) return { ok: true };
          return call('POST', '/rest/v1/articles', rows, t);
        });
      }
      if (key === 'meta') {
        var ns = (obj.notifs || []).map(function (n) {
          return { id: n.id, title: n.t, body: n.b || '', created_at: n.at || new Date().toISOString() };
        });
        return call('DELETE', '/rest/v1/notifs?id=not.is.null', undefined, t).then(function (d) {
          if (!d.ok) return d;
          if (!ns.length) return { ok: true };
          return call('POST', '/rest/v1/notifs', ns, t);
        });
      }
      return Promise.resolve({ ok: false, status: 400 });
    },
    del: function () { return Promise.resolve({ ok: false, status: 400 }); }
  };
})();
