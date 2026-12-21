/* ===== لمة — الباك اند (Supabase) ===== */
const CFG = window.LAMMA;
const sb = supabase.createClient(CFG.SUPABASE_URL, CFG.SUPABASE_ANON_KEY, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: false }
});

const state = {
  me: null,          // auth user
  profile: null,     // profiles row
  route: 'feed',
  chatChannel: null
};

/* ---------- auth ---------- */
function emailFor(username) {
  return String(username).trim().toLowerCase() + '@' + CFG.EMAIL_DOMAIN;
}
function cleanUsername(u) {
  return String(u || '').trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
}

async function signUp(name, username, password) {
  const uname = cleanUsername(username);
  if (uname.length < 3) throw new Error('اسم المستخدم لازم ٣ حروف إنجليزي على الأقل');
  if (!password || password.length < 6) throw new Error('كلمة السر لازم ٦ حروف على الأقل');
  if (!name || name.trim().length < 2) throw new Error('اكتب اسمك');

  const { data: exists } = await sb.from('profiles').select('id').eq('username', uname).maybeSingle();
  if (exists) throw new Error('اسم المستخدم ده محجوز، جرّب اسم تاني');

  const { data, error } = await sb.auth.signUp({
    email: emailFor(uname),
    password,
    options: { data: { username: uname, display_name: name.trim() } }
  });
  if (error) {
    if (/already registered|exists/i.test(error.message)) throw new Error('اسم المستخدم ده محجوز، جرّب اسم تاني');
    throw error;
  }
  return data;
}

async function signIn(username, password) {
  const { data, error } = await sb.auth.signInWithPassword({
    email: emailFor(cleanUsername(username)), password
  });
  if (error) throw new Error('اسم المستخدم أو كلمة السر غلط');
  return data;
}

async function signOut() {
  if (state.chatChannel) { try { sb.removeChannel(state.chatChannel); } catch (e) {} state.chatChannel = null; }
  await sb.auth.signOut();
  state.me = null; state.profile = null;
}

async function loadProfile() {
  const { data: { user } } = await sb.auth.getUser();
  if (!user) { state.me = null; state.profile = null; return null; }
  state.me = user;
  for (let i = 0; i < 4; i++) {
    const { data, error } = await sb.from('profiles').select('*').eq('id', user.id).maybeSingle();
    if (error) throw error;
    if (data) { state.profile = data; return data; }
    await new Promise(r => setTimeout(r, 400));
  }
  // احتياطي: اعمل البروفايل لو التريجر ما اشتغلش
  const uname = (user.user_metadata && user.user_metadata.username) || (user.email || '').split('@')[0];
  const dname = (user.user_metadata && user.user_metadata.display_name) || uname;
  const { data, error } = await sb.from('profiles')
    .insert({ id: user.id, username: uname, display_name: dname }).select().single();
  if (error) throw error;
  state.profile = data;
  return data;
}

/* ---------- media ---------- */
async function uploadImage(blob, prefix) {
  if (!blob) return null;
  const ext = (blob.type || '').indexOf('png') >= 0 ? 'png' : 'jpg';
  const path = `${state.me.id}/${prefix || 'img'}-${Date.now()}.${ext}`;
  const { error } = await sb.storage.from(CFG.BUCKET).upload(path, blob, {
    contentType: blob.type || 'image/jpeg', upsert: false, cacheControl: '31536000'
  });
  if (error) throw error;
  const { data } = sb.storage.from(CFG.BUCKET).getPublicUrl(path);
  return data.publicUrl;
}

/* ---------- posts ---------- */
const POST_SELECT = 'id,content,image_url,created_at,author_id,group_id,' +
  'author:profiles!author_id(id,username,display_name,avatar_url),likes(count),comments(count)';

async function listFeed(opts) {
  opts = opts || {};
  let q = sb.from('posts').select(POST_SELECT).order('created_at', { ascending: false }).limit(opts.limit || 20);
  if (opts.groupId) q = q.eq('group_id', opts.groupId);
  else q = q.is('group_id', null);
  if (opts.authorId) q = q.eq('author_id', opts.authorId);
  const { data, error } = await q;
  if (error) throw error;
  return data || [];
}

async function myLikes(postIds) {
  if (!postIds.length) return new Set();
  const { data } = await sb.from('likes').select('post_id').eq('user_id', state.me.id).in('post_id', postIds);
  return new Set((data || []).map(r => r.post_id));
}

async function createPost(content, blob, groupId) {
  let image_url = null;
  if (blob) image_url = await uploadImage(blob, 'post');
  const { data, error } = await sb.from('posts').insert({
    author_id: state.me.id, content: content || null, image_url, group_id: groupId || null
  }).select().single();
  if (error) throw error;
  return data;
}

async function deletePost(id) {
  const { error } = await sb.from('posts').delete().eq('id', id);
  if (error) throw error;
}

async function toggleLike(postId, liked) {
  if (liked) {
    const { error } = await sb.from('likes').delete().eq('post_id', postId).eq('user_id', state.me.id);
    if (error) throw error;
  } else {
    const { error } = await sb.from('likes').insert({ post_id: postId, user_id: state.me.id });
    if (error && !/duplicate/i.test(error.message)) throw error;
  }
}

async function listComments(postId) {
  const { data, error } = await sb.from('comments')
    .select('id,content,created_at,author_id,author:profiles!author_id(id,username,display_name,avatar_url)')
    .eq('post_id', postId).order('created_at', { ascending: true }).limit(100);
  if (error) throw error;
  return data || [];
}

async function addComment(postId, content) {
  const { data, error } = await sb.from('comments')
    .insert({ post_id: postId, author_id: state.me.id, content }).select().single();
  if (error) throw error;
  return data;
}

async function reportPost(postId, reason) {
  const { error } = await sb.from('reports').insert({ reporter_id: state.me.id, post_id: postId, reason });
  if (error) throw error;
}

/* ---------- people ---------- */
async function getProfile(id) {
  const { data, error } = await sb.from('profiles').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
async function getProfileByUsername(u) {
  const { data, error } = await sb.from('profiles').select('*').eq('username', cleanUsername(u)).maybeSingle();
  if (error) throw error;
  return data;
}
async function searchPeople(q) {
  const term = String(q || '').trim();
  if (!term) return [];
  const { data, error } = await sb.from('profiles').select('*')
    .or(`username.ilike.%${term}%,display_name.ilike.%${term}%`)
    .limit(20);
  if (error) throw error;
  return data || [];
}
async function friendshipWith(otherId) {
  const { data, error } = await sb.from('friendships').select('*')
    .or(`and(requester_id.eq.${state.me.id},addressee_id.eq.${otherId}),and(requester_id.eq.${otherId},addressee_id.eq.${state.me.id})`)
    .maybeSingle();
  if (error) throw error;
  return data;
}
async function sendFriendRequest(otherId) {
  const { error } = await sb.from('friendships').insert({ requester_id: state.me.id, addressee_id: otherId });
  if (error && !/duplicate/i.test(error.message)) throw error;
}
async function acceptFriendRequest(id) {
  const { error } = await sb.from('friendships').update({ status: 'accepted' }).eq('id', id);
  if (error) throw error;
}
async function removeFriendship(id) {
  const { error } = await sb.from('friendships').delete().eq('id', id);
  if (error) throw error;
}
async function listFriends() {
  const { data, error } = await sb.from('friendships')
    .select('id,status,requester_id,addressee_id,requester:profiles!requester_id(id,username,display_name,avatar_url),addressee:profiles!addressee_id(id,username,display_name,avatar_url)')
    .or(`requester_id.eq.${state.me.id},addressee_id.eq.${state.me.id}`).eq('status', 'accepted');
  if (error) throw error;
  return (data || []).map(f => ({
    id: f.id,
    other: f.requester_id === state.me.id ? f.addressee : f.requester
  }));
}
async function listIncomingRequests() {
  const { data, error } = await sb.from('friendships')
    .select('id,created_at,requester:profiles!requester_id(id,username,display_name,avatar_url)')
    .eq('addressee_id', state.me.id).eq('status', 'pending');
  if (error) throw error;
  return data || [];
}
async function listOutgoingRequests() {
  const { data, error } = await sb.from('friendships')
    .select('id,addressee_id').eq('requester_id', state.me.id).eq('status', 'pending');
  if (error) throw error;
  return data || [];
}

/* ---------- groups ---------- */
async function listGroups() {
  const { data, error } = await sb.from('groups')
    .select('id,name,description,cover_url,owner_id,created_at,group_members(count)')
    .order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}
async function myGroups() {
  const { data, error } = await sb.from('group_members')
    .select('group_id,role,groups!group_id(id,name,description,cover_url,group_members(count))')
    .eq('user_id', state.me.id);
  if (error) throw error;
  return (data || []).map(r => Object.assign({}, r.groups, { my_role: r.role }));
}
async function getGroup(id) {
  const { data, error } = await sb.from('groups').select('*').eq('id', id).maybeSingle();
  if (error) throw error;
  return data;
}
async function createGroup(name, description, blob) {
  let cover_url = null;
  if (blob) cover_url = await uploadImage(blob, 'group');
  const { data, error } = await sb.from('groups')
    .insert({ name, description, cover_url, owner_id: state.me.id }).select().single();
  if (error) throw error;
  await sb.from('group_members').insert({ group_id: data.id, user_id: state.me.id, role: 'admin' });
  return data;
}
async function joinGroup(id) {
  const { error } = await sb.from('group_members').insert({ group_id: id, user_id: state.me.id });
  if (error && !/duplicate/i.test(error.message)) throw error;
}
async function leaveGroup(id) {
  const { error } = await sb.from('group_members').delete().eq('group_id', id).eq('user_id', state.me.id);
  if (error) throw error;
}
async function amInGroup(id) {
  const { data } = await sb.from('group_members').select('group_id').eq('group_id', id).eq('user_id', state.me.id).maybeSingle();
  return !!data;
}
async function listGroupMembers(id) {
  const { data, error } = await sb.from('group_members')
    .select('role,user:profiles!user_id(id,username,display_name,avatar_url)')
    .eq('group_id', id).limit(100);
  if (error) throw error;
  return data || [];
}

/* ---------- messages ---------- */
async function getOrCreateConversation(otherId) {
  const { data, error } = await sb.rpc('get_or_create_conversation', { other: otherId });
  if (error) throw error;
  return data;
}
async function listConversations() {
  const { data, error } = await sb.from('conversations')
    .select('id,user_a,user_b,created_at,last_message_at,a:profiles!user_a(id,username,display_name,avatar_url),b:profiles!user_b(id,username,display_name,avatar_url)')
    .or(`user_a.eq.${state.me.id},user_b.eq.${state.me.id}`)
    .order('last_message_at', { ascending: false, nullsFirst: false }).limit(50);
  if (error) throw error;
  return (data || []).map(c => ({
    id: c.id, last_message_at: c.last_message_at,
    other: c.user_a === state.me.id ? c.b : c.a
  }));
}
async function listMessages(convId) {
  const { data, error } = await sb.from('messages')
    .select('id,content,image_url,created_at,sender_id')
    .eq('conversation_id', convId).order('created_at', { ascending: true }).limit(200);
  if (error) throw error;
  return data || [];
}
async function sendMessage(convId, content, blob) {
  let image_url = null;
  if (blob) image_url = await uploadImage(blob, 'msg');
  const { data, error } = await sb.from('messages')
    .insert({ conversation_id: convId, sender_id: state.me.id, content: content || null, image_url })
    .select().single();
  if (error) throw error;
  return data;
}
function subscribeMessages(convId, onNew) {
  if (state.chatChannel) { try { sb.removeChannel(state.chatChannel); } catch (e) {} }
  state.chatChannel = sb.channel('conv-' + convId)
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: 'conversation_id=eq.' + convId },
      (payload) => onNew(payload.new))
    .subscribe();
  return state.chatChannel;
}

/* ---------- admin ---------- */
async function adminStats() {
  const out = {};
  for (const t of ['profiles', 'posts', 'groups', 'comments', 'messages', 'reports']) {
    const { count } = await sb.from(t).select('*', { count: 'exact', head: true });
    out[t] = count || 0;
  }
  return out;
}
async function adminReports() {
  const { data, error } = await sb.from('reports')
    .select('id,reason,created_at,resolved,post_id,reporter:profiles!reporter_id(username),post:posts!post_id(id,content,author_id)')
    .eq('resolved', false).order('created_at', { ascending: false }).limit(50);
  if (error) throw error;
  return data || [];
}
async function adminUsers() {
  const { data, error } = await sb.from('profiles').select('*').order('created_at', { ascending: false }).limit(100);
  if (error) throw error;
  return data || [];
}
async function setBanned(userId, banned) {
  const { error } = await sb.from('profiles').update({ is_banned: banned }).eq('id', userId);
  if (error) throw error;
}
async function resolveReport(id) {
  const { error } = await sb.from('reports').update({ resolved: true }).eq('id', id);
  if (error) throw error;
}
async function updateMyProfile(patch) {
  const { data, error } = await sb.from('profiles').update(patch).eq('id', state.me.id).select().single();
  if (error) throw error;
  state.profile = data;
  return data;
}
