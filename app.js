// MOODIT – web-sovellus (Supabase)
import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.118.0/+esm';

const C = window.MOODIT_CONFIG || {};
const t = (window.MOODIT_I18N && window.MOODIT_I18N.t) || ((k) => k);
const $ = (s) => document.querySelector(s);
const h = (t, a = {}, ...kids) => {
  const e = document.createElement(t);
  for (const k in a) {
    const v = a[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k === 'style') e.style.cssText = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else e.setAttribute(k, v === true ? '' : v);
  }
  for (const c of kids.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : String(c));
  return e;
};
const NOTE = ['#fff3a8', '#ffd6cc', '#d4f0c4', '#cfe3ff', '#ead9ff', '#ffffff'];
const BOARD = ['#ff5a36', '#2b59ff', '#1f9d6b', '#e8b10e', '#b048d8', '#141414'];
const okHex = (c) => (/^#[0-9a-f]{6}$/i.test(c || '') ? c : '#cccccc');
const httpsOnly = (s) => (typeof s === 'string' && s.startsWith('https://') ? s : '');
/* ---------- YouTube ---------- */
// linkki → { id, start, short } tai null (watch, youtu.be, shorts, live, embed, music)
function ytOf(url) {
  let u; try { u = new URL(String(url || '')); } catch { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  const host = u.hostname.toLowerCase().replace(/^(www|m|music)\./, '');
  let id = '', short = false;
  if (host === 'youtu.be') id = u.pathname.split('/')[1] || '';
  else if (host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const m = /^\/(shorts|live|embed|v)\/([^/]+)/.exec(u.pathname);
    if (m) { id = m[2]; short = m[1] === 'shorts'; } else if (u.pathname === '/watch') id = u.searchParams.get('v') || '';
  }
  if (!/^[\w-]{11}$/.test(id)) return null;
  const tm = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec(u.searchParams.get('t') || u.searchParams.get('start') || '');
  return { id, short, start: tm ? (+tm[1] || 0) * 3600 + (+tm[2] || 0) * 60 + (+tm[3] || 0) : 0 };
}
const ytPoster = (y) => `https://i.ytimg.com/vi/${y.id}/hqdefault.jpg`;
// YouTube-kortti: videokortti ilman omaa tiedostoa tai linkkikortti, jonka osoite on YouTube-video
const ytCard = (d) => (d.type === 'link' || (d.type === 'video' && !httpsOnly(d.data?.src)) ? ytOf(d.data?.url) : null);
const ytFrame = (y, title) => h('iframe', { class: 'yt', title: title || 'YouTube', allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: true, referrerpolicy: 'strict-origin-when-cross-origin',
  src: `https://www.youtube-nocookie.com/embed/${y.id}?autoplay=1&playsinline=1&rel=0${y.start ? '&start=' + y.start : ''}` });
async function ytTitle(url) {
  try {
    const c = new AbortController(); setTimeout(() => c.abort(), 4000);
    const r = await fetch('https://www.youtube.com/oembed?format=json&url=' + encodeURIComponent(url), { signal: c.signal });
    return r.ok ? String((await r.json()).title || '') : '';
  } catch { return ''; }
}
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_VIDEO = 50 * 1024 * 1024;

const SVGNS = 'http://www.w3.org/2000/svg';
const S = (tag, a = {}, ...kids) => { const e = document.createElementNS(SVGNS, tag); for (const k in a) if (a[k] != null) e.setAttribute(k, a[k]); for (const c of kids.flat()) if (c) e.append(c); return e; };
const ICON = (d) => `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DRAW_COLS = ['#141414', '#ff5a36', '#2b59ff', '#1f9d6b', '#e8b10e', '#ffffff'];
const DRAW_SIZES = [3, 7, 14];

const show = (id) => { for (const v of ['setup', 'login', 'home', 'board', 'week']) $('#' + v).hidden = v !== id; };
function toast(m) { const el = $('#toast'); el.textContent = m; el.classList.add('on'); clearTimeout(toast.t); toast.t = setTimeout(() => el.classList.remove('on'), 2800); }
function note(m) { const n = $('#note'); n.textContent = m || ''; n.hidden = !m; }
// Palvelimen ja tietokannan virheet käännetään käyttäjän kielelle.
const ERRS = [
  [/Kutsulinkki ei ole voimassa/i, 'err.invite'],
  [/Kirjaudu ensin/i, 'err.login'],
  [/Vain omistaja voi vaihtaa kutsulinkin/i, 'err.ownerInvite'],
  [/Vain taulun omistaja voi muuttaa/i, 'err.ownerOnly'],
  [/only request this after (\d+) seconds?/i, 'err.wait'],
  [/rate limit|too many requests/i, 'err.rateLimit'],
  [/token has expired|otp.*(expired|invalid)|invalid.*(otp|token)/i, 'login.badCode'],
  [/jwt expired|session.*(expired|missing|not found)|refresh token/i, 'err.session'],
  [/row-level security|permission denied|not authorized|unauthorized/i, 'err.denied'],
  [/failed to fetch|networkerror|load failed|network request failed/i, 'err.network'],
  [/maximum allowed size|payload too large|too large/i, 'err.tooBig'],
  [/mime type|file type/i, 'err.fileType'],
  [/email.*(invalid|valid)|invalid.*email|unable to validate email/i, 'err.email'],
  [/signups? not allowed|signup.*disabled/i, 'err.signup'],
];
const errText = (e) => {
  const m = String((e && (e.message || e.error_description || e.msg)) || '');
  for (const [re, k] of ERRS) { const x = m.match(re); if (x) return t(k, x[1] || ''); }
  return m || t('err.generic');
};

if (!C.supabaseUrl || !C.anonKey || C.supabaseUrl.includes('OMA-PROJEKTI')) {
  show('setup');
  throw new Error('MOODIT: config.js missing');
}
// Selainlaajennus lukee asetukset tästä.
document.head.append(h('meta', { name: 'moodit-config', content: JSON.stringify({ supabaseUrl: C.supabaseUrl, anonKey: C.anonKey, site: location.origin + location.pathname }) }));

const sb = createClient(C.supabaseUrl, C.anonKey, { auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true } });

let me = null, myName = '', boards = [], cur = null, canEdit = false, isOwner = false;
let items = new Map(), els = new Map(), names = {}, chBoard = null, chList = null;
let children = {}, parentTitle = '', connectFrom = null, arrowSel = null;
const busy = new Set();

/* ---------- nimet ---------- */
async function resolveNames(ids) {
  const need = [...new Set(ids)].filter((i) => i && !(i in names));
  if (!need.length) return;
  const { data } = await sb.from('profiles').select('id,name').in('id', need);
  for (const i of need) names[i] = '';
  for (const p of data || []) names[p.id] = p.name || '';
}
const nm = (i) => (i && i === me ? t('you') : names[i] || t('someone'));

/* ---------- dialogi ---------- */
function ask(title, body, okText = t('ok'), { cancel = t('cancel'), danger = false } = {}) {
  return new Promise((res) => {
    const d = $('#dlg');
    $('#dtitle').textContent = title;
    $('#dbody').replaceChildren(...body);
    $('#dok').textContent = okText;
    $('#dok').className = 'btn ' + (danger ? 'danger' : 'pri');
    $('#dok').hidden = !okText;
    $('#dcancel').textContent = cancel;
    d.classList.add('on');
    setTimeout(() => d.querySelector('#dbody input:not([type=checkbox])')?.focus(), 30);
    const done = (v) => { d.classList.remove('on'); $('#dform').onsubmit = null; $('#dcancel').onclick = null; res(v); };
    $('#dform').onsubmit = (e) => { e.preventDefault(); done(true); };
    $('#dcancel').onclick = () => done(false);
  });
}
const closeDialog = () => $('#dcancel').click();
function chips(list, val, on) {
  const w = h('div', { class: 'chips' });
  const draw = () => w.replaceChildren(...list.map((c) => h('button', { type: 'button', style: 'background:' + c, 'aria-label': c, 'aria-pressed': String(c === val), onclick: () => { val = c; on(c); draw(); } })));
  draw();
  return w;
}

/* ---------- kirjautuminen ---------- */
let loginEmail = '';
$('#login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const err = $('#login-err');
  err.textContent = '';
  if (!$('#step-code').hidden) return verify();
  loginEmail = $('#email').value.trim();
  if (!loginEmail) return;
  $('#send').disabled = true;
  const { error } = await sb.auth.signInWithOtp({ email: loginEmail, options: { emailRedirectTo: location.origin + location.pathname } });
  $('#send').disabled = false;
  if (error) { err.textContent = errText(error); return; }
  $('#step-email').hidden = true;
  $('#step-code').hidden = false;
  $('#code').focus();
});
async function verify() {
  const token = $('#code').value.replace(/\s/g, '');
  if (!token) return;
  $('#verify').disabled = true;
  const { error } = await sb.auth.verifyOtp({ email: loginEmail, token, type: 'email' });
  $('#verify').disabled = false;
  if (error) $('#login-err').textContent = t('login.badCode');
}
$('#again').addEventListener('click', () => { $('#step-email').hidden = false; $('#step-code').hidden = true; $('#login-err').textContent = ''; });
if (C.google) {
  $('#google-wrap').hidden = false;
  $('#google').addEventListener('click', () => sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: location.origin + location.pathname } }));
}
$('#login-btn').addEventListener('click', () => { try { sessionStorage.setItem('moodit-after', location.hash); } catch {} location.hash = ''; showLogin(); });

function showLogin() {
  show('login');
  $('#new-board').hidden = true; $('#share').hidden = true; $('#title').hidden = true; $('#me').hidden = true; $('#week-btn').hidden = true; $('#boards-btn').hidden = true;
  $('#login-btn').hidden = true;
}

$('#me').addEventListener('click', async () => {
  const inp = h('input', { type: 'text', maxlength: '60', value: myName, autocomplete: 'nickname' });
  const out = h('button', { type: 'button', class: 'btn', onclick: async () => { closeDialog(); await sb.auth.signOut(); } }, t('profile.logout'));
  if (!(await ask(t('profile.title'), [h('p', { class: 'muted' }, t('profile.text')), inp, out], t('save')))) return;
  const v = inp.value.trim().slice(0, 60);
  if (v && v !== myName) {
    const { error } = await sb.from('profiles').update({ name: v }).eq('id', me);
    if (error) return toast(errText(error));
    myName = v; names[me] = v; setAvatar(); toast(t('profile.saved'));
  }
});
function setAvatar() { $('#me').textContent = (myName || '?').trim().charAt(0).toUpperCase() || '?'; }

/* ---------- galleria ---------- */
async function loadBoards() {
  const { data, error } = await sb.rpc('editable_boards');
  if (error) { $('#grid').replaceChildren(h('p', { class: 'empty' }, t('home.loadErr') + errText(error))); return; }
  boards = data || [];
  await resolveNames(boards.map((b) => b.owner));
  if (!cur) renderHome();
}
function renderHome() {
  const tiles = boards.filter((b) => !b.parent).map((b) => {
    const pv = (Array.isArray(b.preview) ? b.preview : []).slice(0, 4);
    const cov = httpsOnly(b.cover);
    const mos = cov
      ? h('div', { class: 'mos one cover' }, h('img', { src: cov, alt: '', loading: 'lazy' }))
      : h('div', { class: 'mos' + (pv.length === 1 ? ' one' : ''), style: pv.length ? '' : 'background:' + okHex(b.color) },
        pv.map((p) => (p.k === 'img' && httpsOnly(p.s) ? h('img', { src: p.s, alt: '', loading: 'lazy' }) : h('div', { style: 'background:' + okHex(p.c) }))));
    return h('a', { class: 'tile', href: '#b-' + b.id }, mos, h('b', {}, String(b.title || t('untitled'))),
      h('small', {}, (b.owner === me ? t('home.own') : t('home.by') + nm(b.owner)) + (b.is_public ? t('home.public') : '')));
  });
  $('#grid').replaceChildren(h('button', { class: 'tile new', onclick: newBoard }, t('top.new')), ...tiles);
  if (!tiles.length) $('#grid').append(h('p', { class: 'empty' }, t('home.empty')));
}
async function newBoard() {
  let col = BOARD[Math.floor(Math.random() * BOARD.length)];
  const inp = h('input', { type: 'text', placeholder: t('new.ph'), maxlength: '120' });
  if (!(await ask(t('new.title'), [inp, chips(BOARD, col, (c) => (col = c))], t('new.create')))) return;
  const { data, error } = await sb.from('boards').insert({ title: inp.value.trim() || t('untitledBoard'), color: col, owner: me }).select('id').single();
  if (error) return toast(errText(error));
  location.hash = 'b-' + data.id;
}
$('#new-board').addEventListener('click', newBoard);
function subscribeList() {
  if (chList) return;
  let tm = 0;
  const reload = () => { clearTimeout(tm); tm = setTimeout(loadBoards, 300); };
  chList = sb.channel('boards-list')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'boards' }, reload)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'board_members' }, reload)
    .subscribe();
}

/* ---------- taulu ---------- */
async function openBoard(id) {
  closeBoardChannel(); stopConnect(); closeShow();
  items = new Map(); els.forEach((e) => e.remove()); els.clear(); $('#canvas').replaceChildren(); children = {}; parentTitle = ''; arrowSel = null;
  const { data: b, error } = await sb.from('boards').select('id,title,owner,is_public,color,cover,parent').eq('id', id).maybeSingle();
  if (error || !b) {
    cur = null;
    if (!me) { note(t('board.loginToView')); try { sessionStorage.setItem('moodit-after', '#b-' + id); } catch {} location.hash = ''; showLogin(); return; }
    toast(t('board.notFound')); location.hash = ''; return;
  }
  cur = b;
  isOwner = !!me && b.owner === me;
  canEdit = isOwner;
  if (me && !isOwner) {
    if (b.parent) canEdit = boards.some((x) => x.id === b.id); // alitaulu: oikeudet ylemmältä taululta
    else {
      const { data: m } = await sb.from('board_members').select('role').eq('board_id', id).eq('user_id', me).maybeSingle();
      canEdit = m?.role === 'editor';
    }
  }
  if (b.parent) { const { data: pb } = await sb.from('boards').select('title').eq('id', b.parent).maybeSingle(); parentTitle = pb ? String(pb.title || t('untitled')) : ''; }
  await loadChildren();
  show('board');
  setBoardChrome();
  const { data: rows, error: e2 } = await sb.from('items').select('*').eq('board_id', id);
  if (e2) { note(t('board.loadErr') + errText(e2)); return; }
  for (const r of rows || []) items.set(r.id, r);
  await resolveNames([...items.values()].map((v) => v.created_by));
  drawItems();
  chBoard = sb.channel('board-' + id, { config: { broadcast: { self: false } } })
    .on('broadcast', { event: 'cur' }, ({ payload }) => showCursor(payload))
    .on('postgres_changes', { event: '*', schema: 'public', table: 'boards', filter: 'parent=eq.' + id }, async () => { await loadChildren(); drawItems(); })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'items', filter: 'board_id=eq.' + id }, async (p) => {
      if (p.eventType === 'DELETE') { items.delete(p.old.id); drawItems(); return; }
      const r = p.new; if (!r || r.board_id !== id) return;
      if (busy.has(r.id)) return;
      items.set(r.id, r); await resolveNames([r.created_by]); drawItems();
    })
    .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'items' }, (p) => { if (p.old && items.has(p.old.id)) { items.delete(p.old.id); drawItems(); } })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'boards', filter: 'id=eq.' + id }, (p) => {
      if (p.eventType === 'DELETE') { toast(t('board.deleted')); location.hash = ''; return; }
      cur = { ...cur, ...p.new }; setBoardChrome();
    })
    .subscribe();
}
function closeBoardChannel() { if (chBoard) { sb.removeChannel(chBoard); chBoard = null; } for (const c of Object.values(cursors)) clearTimeout(c.tm); cursors = {}; }
async function loadChildren() {
  const { data } = await sb.from('boards').select('id,title,color,preview,cover').eq('parent', cur.id);
  children = {}; for (const c of data || []) children[c.id] = c;
}
function setBoardChrome() {
  const ti = $('#title');
  ti.hidden = false;
  if (document.activeElement !== ti) ti.value = cur ? String(cur.title || '') : '';
  ti.readOnly = !canEdit;
  $('#tools').hidden = !canEdit;
  $('#present').hidden = false;
  $('#up').hidden = !cur?.parent;
  $('#up-title').textContent = parentTitle;
  $('#share').hidden = !me || !canEdit && !isOwner;
  $('#new-board').hidden = true; $('#week-btn').hidden = true; $('#boards-btn').hidden = true;
  $('#login-btn').hidden = !!me;
  if (!me) note(cur?.is_public ? t('board.publicView') : '');
  else if (!canEdit) note(t('board.viewOnly'));
  else note('');
  document.title = (cur?.title ? cur.title + ' – ' : '') + 'MOODIT';
}
$('#title').addEventListener('change', async (e) => {
  if (!cur || !canEdit) return;
  const v = e.target.value.trim().slice(0, 120) || t('untitledBoard');
  const { error } = await sb.from('boards').update({ title: v }).eq('id', cur.id);
  if (error) toast(errText(error));
});
$('#title').addEventListener('keydown', (e) => { if (e.key === 'Enter') e.target.blur(); });

/* ---------- jakaminen ---------- */
$('#share').addEventListener('click', async () => {
  if (!cur) return;
  const base = location.origin + location.pathname;
  if (cur.parent) {
    const link = h('input', { type: 'text', readonly: true, value: base + '#b-' + cur.id, onfocus: (e) => e.target.select() });
    ask(t('share.title', String(cur.title || '')), [h('p', { class: 'muted' }, t('share.sub')), h('h4', {}, t('share.subLink')), link,
      h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn pri', onclick: () => navigator.clipboard.writeText(link.value).then(() => toast(t('share.copied')), () => toast(t('share.copyManual'))) }, t('share.copy2')),
        h('button', { type: 'button', class: 'btn', onclick: () => { closeDialog(); location.hash = 'b-' + cur.parent; } }, t('share.openParent')))], '', { cancel: t('close') });
    return;
  }
  const { data: inv } = await sb.from('board_invites').select('code').eq('board_id', cur.id).maybeSingle();
  const invUrl = inv ? base + '#join-' + inv.code : '';
  const invInput = h('input', { type: 'text', readonly: true, value: invUrl, onfocus: (e) => e.target.select() });
  const copy = (v) => navigator.clipboard.writeText(v).then(() => toast(t('share.copied')), () => toast(t('share.copyManual')));
  const body = [
    h('h4', {}, t('share.invite')),
    h('p', { class: 'muted' }, t('share.inviteText')),
    invInput,
    h('div', { class: 'row' }, h('button', { type: 'button', class: 'btn pri', onclick: () => copy(invInput.value) }, t('share.copy')),
      isOwner ? h('button', { type: 'button', class: 'btn', onclick: async () => {
        const { data, error } = await sb.rpc('reset_invite', { b: cur.id });
        if (error) return toast(errText(error));
        invInput.value = base + '#join-' + data; toast(t('share.resetDone'));
      } }, t('share.reset')) : null),
  ];
  if (isOwner) {
    const pub = h('input', { type: 'checkbox' }); pub.checked = !!cur.is_public;
    const pubUrl = h('input', { type: 'text', readonly: true, value: base + '#b-' + cur.id, onfocus: (e) => e.target.select() });
    pubUrl.hidden = !cur.is_public;
    pub.addEventListener('change', async () => {
      const { error } = await sb.from('boards').update({ is_public: pub.checked }).eq('id', cur.id);
      if (error) { pub.checked = !pub.checked; return toast(errText(error)); }
      cur.is_public = pub.checked; pubUrl.hidden = !pub.checked;
    });
    body.push(h('h4', {}, t('share.public')), h('label', { class: 'switch' }, pub, t('share.publicText')), pubUrl);
  }
  const { data: mem } = await sb.from('board_members').select('user_id,role').eq('board_id', cur.id);
  await resolveNames([cur.owner, ...(mem || []).map((m) => m.user_id)]);
  const list = h('div', {}, h('div', { class: 'mem' }, h('span', {}, nm(cur.owner) + t('share.owner'))));
  for (const m of mem || []) {
    const row = h('div', { class: 'mem' }, h('span', {}, nm(m.user_id)));
    if (isOwner) row.append(h('button', { type: 'button', class: 'btn danger', onclick: async () => {
      const { error } = await sb.from('board_members').delete().eq('board_id', cur.id).eq('user_id', m.user_id);
      if (error) return toast(errText(error)); row.remove();
    } }, t('share.remove')));
    list.append(row);
  }
  body.push(h('h4', {}, t('share.members')), list);
  if (isOwner) body.push(h('button', { type: 'button', class: 'btn danger', onclick: async () => { closeDialog(); deleteBoard(); } }, t('share.deleteBoard')));
  else body.push(h('button', { type: 'button', class: 'btn danger', onclick: async () => {
    closeDialog();
    const { error } = await sb.from('board_members').delete().eq('board_id', cur.id).eq('user_id', me);
    if (error) return toast(errText(error)); toast(t('share.left')); location.hash = '';
  } }, t('share.leave')));
  ask(t('share.title', String(cur.title || '')), body, '', { cancel: t('close') });
});
async function deleteBoard() {
  if (!cur || !isOwner) return;
  if (!(await ask(t('del.title', String(cur.title || '')), [h('p', { class: 'muted' }, t('del.text'))], t('del.ok'), { danger: true }))) return;
  const { error } = await sb.from('boards').delete().eq('id', cur.id);
  if (error) return toast(errText(error));
  location.hash = '';
}

/* ---------- kortit ---------- */
const q = new Map();
function serial(id, fn) {
  const p = (q.get(id) || Promise.resolve()).then(fn).then((r) => { if (r && r.error) throw r.error; }).catch((e) => toast(t('save.err') + errText(e)));
  q.set(id, p);
  return p;
}
const COLS = ['x', 'y', 'w', 'z'];
function save(id, patch) {
  const it = items.get(id);
  if (!it) return;
  const upd = {};
  const data = { ...(it.data || {}) };
  let dataChanged = false;
  for (const k in patch) { if (COLS.includes(k)) upd[k] = Math.round(patch[k]); else { data[k] = patch[k]; dataChanged = true; } }
  if (dataChanged) upd.data = data;
  const next = { ...it, ...upd };
  items.set(id, next);
  return serial(id, () => sb.from('items').update(upd).eq('id', id));
}
/* ---------- sijoittelu: vapaa paikka ja kasvava taulu ---------- */
const CAN = { minW: 3200, minH: 2400, max: 19500, gap: 18 };
// arvioitu korkeus kortille, jota ei ole vielä piirretty
const estH = (d) => { const w = +d.w || 240, y = ytCard(d); if (y) return w * (y.short ? 1.78 : 0.5625) + 80; return ({ image: w * 1.1 + 40, video: w * 0.6 + 50, note: 170, color: w * 0.75 + 50, palette: 170, link: 110, todo: 200, draw: w * 0.67 + 20, board: w * 0.75 + 60 })[d.type] ?? 200; };
const rectOf = (d) => { const el = els.get(d.id); return { x: +d.x || 0, y: +d.y || 0, w: (el && el.offsetWidth) || +d.w || 240, h: (el && el.offsetHeight) || estH(d) }; };
// lähin vapaa kohta (px, py):stä, kun tiedetään muiden korttien laatikot
function freeIn(rects, w, h, px, py) {
  const g = CAN.gap;
  const hit = (x, y) => rects.some((r) => x < r.x + r.w + g && x + w + g > r.x && y < r.y + r.h + g && y + h + g > r.y);
  px = Math.max(10, Math.round(px)); py = Math.max(10, Math.round(py));
  if (!hit(px, py)) return { x: px, y: py };
  for (let ring = 1; ring < 120; ring++) {
    const c = [];
    for (let k = -ring; k <= ring; k++) c.push([px + k * 40, py - ring * 40], [px + k * 40, py + ring * 40], [px - ring * 40, py + k * 40], [px + ring * 40, py + k * 40]);
    c.sort((a, b) => Math.hypot(a[0] - px, a[1] - py) - Math.hypot(b[0] - px, b[1] - py));
    for (const [x, y] of c) if (x >= 10 && y >= 10 && x <= CAN.max && y <= CAN.max && !hit(x, y)) return { x, y };
  }
  return { x: px, y: py };
}
const boardRects = (skip) => [...items.values()].filter((d) => d.type !== 'arrow' && d.id !== skip).map(rectOf);
function spot(w = 240, type = 'note', data = null) {
  const wr = $('#wrap'), h = estH({ type, w, data });
  // näkyvän alueen keskeltä, kuitenkin niin että kortti mahtuu alapalkin yläpuolelle
  return freeIn(boardRects(), w, h, wr.scrollLeft + wr.clientWidth / 2 - w / 2, wr.scrollTop + Math.max(40, Math.min(wr.clientHeight / 2 - h / 2, wr.clientHeight - h - 120)));
}
// taulu kasvaa korttien mukana (marginaali oikealle ja alas)
function fitCanvas(extraX = 0, extraY = 0) {
  let mx = 0, my = 0;
  for (const d of items.values()) { if (d.type === 'arrow') continue; const r = rectOf(d); mx = Math.max(mx, r.x + r.w); my = Math.max(my, r.y + r.h); }
  const W = Math.min(CAN.max + 500, Math.max(CAN.minW, mx + 1400, extraX + 1400)), H = Math.min(CAN.max + 500, Math.max(CAN.minH, my + 1000, extraY + 1000));
  const cv = $('#canvas');
  if (cv.offsetWidth !== W) cv.style.width = W + 'px';
  if (cv.offsetHeight !== H) cv.style.height = H + 'px';
  const ar = cv.querySelector('svg.arrows'); if (ar) { ar.setAttribute('width', W); ar.setAttribute('height', H); }
}
async function childSpot(boardId, w, type, itemData = null) {
  const { data } = await sb.from('items').select('x,y,w,type,data').eq('board_id', boardId);
  const rs = (data || []).filter((d) => d.type !== 'arrow').map((d) => ({ x: +d.x || 0, y: +d.y || 0, w: +d.w || 240, h: estH(d) }));
  return freeIn(rs, w, estH({ type, w, data: itemData }), 80, 80);
}
// päällekkäiset kortit erilleen; muut pysyvät paikallaan
function tidy() {
  if (!canEdit) return;
  const list = [...items.values()].filter((d) => d.type !== 'arrow').sort((a, b) => (a.z || 0) - (b.z || 0));
  const over = (a, b) => a.x < b.x + b.w && a.x + a.w > b.x && a.y < b.y + b.h && a.y + a.h > b.y;
  // ensin pidetään paikallaan kaikki, jotka eivät ole minkään alempana olevan päällä
  const placed = [], move = [];
  for (const d of list) { const r = rectOf(d); if (placed.some((p) => over(r, p))) move.push([d, r]); else placed.push(r); }
  for (const [d, r] of move) {
    const p = freeIn(placed, r.w, r.h, r.x, r.y);
    save(d.id, { x: p.x, y: p.y });
    placed.push({ ...r, x: p.x, y: p.y });
  }
  const n = move.length;
  drawItems();
  toast(n ? t('tidy.done', n) : t('tidy.none'));
}
async function addItem(type, data, w = 240, pos = null, boardId = null) {
  if (!cur || !canEdit) return;
  const id = crypto.randomUUID();
  if (boardId && boardId !== cur.id) { // suoraan alitauluun (ei näy tällä taululla)
    const p = pos || await childSpot(boardId, w, type, data);
    const { error } = await sb.from('items').insert({ id, board_id: boardId, type, x: Math.round(p.x), y: Math.round(p.y), w, z: Date.now(), data });
    if (error) { toast(t('add.err') + errText(error)); return null; }
    return id;
  }
  const at = type === 'arrow' ? { x: 0, y: 0 } : pos ? freeIn(boardRects(), w, estH({ type, w, data }), Math.min(CAN.max, pos.x), Math.min(CAN.max, pos.y)) : spot(w, type, data);
  const row = { id, board_id: cur.id, type, ...at, w, z: Date.now(), data, created_by: me };
  items.set(id, row); drawItems();
  if (type !== 'arrow') els.get(id)?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' }); // uusi kortti näkyviin
  const { error } = await sb.from('items').insert({ id, board_id: row.board_id, type, x: row.x, y: row.y, w, z: row.z, data });
  if (error) { items.delete(id); drawItems(); toast(t('add.err') + errText(error)); return null; }
  return id;
}
// Kansikuva: kuvakortin kuva tai videon esikatselukuva
const coverOf = (d) => (d.type === 'image' ? httpsOnly(d.data?.src) : d.type === 'video' && httpsOnly(d.data?.poster) ? d.data.poster : ytCard(d) ? ytPoster(ytCard(d)) : '');
const COVER_ICON = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="m3 16 5-5 4 4 3-3 6 6"/><circle cx="16" cy="9" r="1.6" fill="currentColor"/></svg>';
async function setCover(url) {
  if (!cur) return;
  const prev = cur.cover || null;
  cur = { ...cur, cover: url || null };
  drawItems();
  const { error } = await sb.from('boards').update({ cover: url || null }).eq('id', cur.id);
  if (error) { cur = { ...cur, cover: prev }; drawItems(); return toast(errText(error)); }
  toast(url ? t('cover.set') : t('cover.removed'));
}
async function removeItem(id) {
  const d = items.get(id);
  if (d?.type === 'board' && UUID.test(d.data?.board || '')) {
    const c = children[d.data.board];
    if (c) {
      if (!(await ask(t('board.delSub', String(c.title || t('untitled'))), [h('p', { class: 'muted' }, t('board.delSubText'))], t('del.ok'), { danger: true }))) return;
      const { error } = await sb.from('boards').delete().eq('id', c.id);
      if (error) return toast(errText(error));
      delete children[c.id];
    }
  }
  const gone = [id, ...[...items.values()].filter((a) => a.type === 'arrow' && (a.data?.from === id || a.data?.to === id)).map((a) => a.id)];
  for (const g of gone) { items.delete(g); serial(g, () => sb.from('items').delete().eq('id', g)); }
  if (arrowSel && gone.includes(arrowSel)) arrowSel = null;
  drawItems();
}

const sig = (d) => JSON.stringify([d.type, d.x, d.y, d.w, d.data, d.created_by, canEdit, names[d.created_by] || '', coverOf(d) && coverOf(d) === cur?.cover, d.type === 'board' ? children[d.data?.board] || null : 0]);
function drawItems() {
  const cv = $('#canvas');
  for (const [id, el] of els) if (!items.has(id)) { el.remove(); els.delete(id); }
  const order = [...items.values()].filter((d) => d.type !== 'arrow').sort((a, b) => (a.z || 0) - (b.z || 0));
  order.forEach((d, i) => {
    const old = els.get(d.id);
    if (busy.has(d.id)) { if (old) old.style.zIndex = i + 1; return; }
    const js = sig(d);
    let el = old;
    if (!old || old._js !== js) { el = itemEl(d); el._js = js; if (old) old.replaceWith(el); else cv.append(el); els.set(d.id, el); }
    el.style.zIndex = i + 1; // ei siirretä elementtejä: video jatkaa toistoa
  });
  drawArrows();
  fitCanvas();
  const hint = cv.querySelector('.hint');
  if (!items.size && !hint) cv.append(h('p', { class: 'hint' }, canEdit ? t('board.emptyEdit') : t('board.emptyView')));
  if (items.size && hint) hint.remove();
}

function itemEl(d) {
  const id = d.id, D = d.data || {};
  const w = Math.max(120, Math.min(900, +d.w || 240));
  const yt = ytCard(d);
  const el = h('div', { class: 'it n-' + (yt ? 'video' : d.type) + (canEdit ? ' ed' : '') + ((+d.y || 0) < 44 ? ' barin' : ''), 'data-id': id, style: `left:${+d.x || 0}px;top:${+d.y || 0}px;width:${w}px`, tabindex: '0' });
  if (canEdit) {
    const bar = h('div', { class: 'bar' });
    if (d.type === 'note') bar.append(h('button', { title: t('item.color'), 'aria-label': t('item.color'), onclick: (e) => { e.stopPropagation(); const i = (NOTE.indexOf(D.bg) + 1) % NOTE.length; save(id, { bg: NOTE[i] }); drawItems(); } }, h('span', { class: 'swatch' })));
    const cv = coverOf(d);
    if (cv) {
      const pb = h('button', { title: t('item.palette'), 'aria-label': t('item.palette'), onclick: (e) => { e.stopPropagation(); paletteFrom(d, cv); } });
      pb.innerHTML = ICON('<circle cx="12" cy="12" r="9"/><circle cx="8" cy="10" r="1.3" fill="currentColor"/><circle cx="12" cy="7.5" r="1.3" fill="currentColor"/><circle cx="16" cy="10" r="1.3" fill="currentColor"/><path d="M12 21a3 3 0 0 1 0-6h3"/>');
      bar.append(pb);
    }
    if (d.type === 'draw') {
      const db = h('button', { title: t('item.draw'), 'aria-label': t('item.draw'), onclick: (e) => { e.stopPropagation(); startDraw(id); } });
      db.innerHTML = ICON('<path d="m14 4 6 6-10 10H4v-6z"/>');
      bar.append(db);
    }
    if (cv) {
      const on = cur?.cover === cv;
      const cb = h('button', { class: on ? 'on' : null, title: on ? t('item.uncover') : t('item.cover'), 'aria-label': on ? t('item.uncover') : t('item.cover'), 'aria-pressed': on ? 'true' : 'false',
        onclick: (e) => { e.stopPropagation(); setCover(on ? null : cv); } });
      cb.innerHTML = COVER_ICON;
      bar.append(cb);
    }
    bar.append(h('button', { title: t('item.front'), 'aria-label': t('item.front'), onclick: (e) => { e.stopPropagation(); save(id, { z: Date.now() }); drawItems(); } }, '↑'));
    bar.append(h('button', { title: t('item.delete'), 'aria-label': t('item.delete'), onclick: (e) => { e.stopPropagation(); removeItem(id); } }, '✕'));
    el.append(bar);
  }
  el.append(h('div', { class: 'who' }, t('item.addedBy', nm(d.created_by))));
  const editable = (tag, cls, val, field, ph) => {
    const e = h(tag, { class: cls, 'data-ph': ph || '' });
    e.textContent = String(val || '');
    if (canEdit) {
      e.addEventListener('dblclick', () => { e.contentEditable = 'true'; busy.add(id); e.focus(); });
      e.addEventListener('blur', () => { e.contentEditable = 'false'; busy.delete(id); const v = e.innerText.trim().slice(0, 5000); if (v !== String(D[field] || '')) { save(id, { [field]: v }); drawItems(); } });
      e.addEventListener('keydown', (ev) => { if (ev.key === 'Escape') e.blur(); });
    }
    return e;
  };
  const capPh = canEdit ? t('item.capPh') : '';
  if (d.type === 'note') { el.style.background = okHex(D.bg || NOTE[0]); el.append(h('div', { class: 'tape' }), editable('div', '', D.text, 'text')); }
  else if (d.type === 'image') {
    const s = httpsOnly(D.src);
    el.append(s ? h('img', { src: s, alt: String(D.cap || t('item.image')), draggable: 'false', loading: 'lazy' }) : h('div', { class: 'vph' }), editable('div', 'cap', D.cap, 'cap', capPh));
  } else if (yt) {
    // soitin ladataan YouTubesta vasta, kun Toista-nappia painetaan
    const name = String(D.cap || D.title || ''), stop = (e) => e.stopPropagation();
    const box = h('div', { class: 'vbox ytb' + (yt.short ? ' short' : '') });
    box.append(h('img', { src: httpsOnly(D.poster) || ytPoster(yt), alt: name, draggable: 'false', loading: 'lazy' }),
      h('button', { class: 'play', type: 'button', 'aria-label': t('item.play'), title: t('item.play'), onpointerdown: stop,
        onclick: (e) => { e.stopPropagation(); box.replaceChildren(ytFrame(yt, name)); } }));
    el.append(box, h('a', { class: 'vsrc', href: D.url, target: '_blank', rel: 'noopener', onpointerdown: stop }, t('item.watch') + 'YouTube'),
      d.type === 'link' ? editable('div', 'cap', D.title, 'title', capPh) : editable('div', 'cap', D.cap, 'cap', capPh));
  } else if (d.type === 'video') {
    const s = httpsOnly(D.src), ps = httpsOnly(D.poster), u = httpsOnly(D.url);
    const box = h('div', { class: 'vbox' });
    if (s) {
      // ei automaattista toistoa: Toista-nappi, ääni ja koko näyttö
      const v = h('video', { src: ps ? s : s + '#t=0.1', poster: ps || null, loop: true, playsinline: true, preload: 'metadata' }); v.muted = true;
      const stop = (e) => e.stopPropagation();
      const pb = h('button', { class: 'play', type: 'button', 'aria-label': t('item.play'), title: t('item.play'), onpointerdown: stop,
        onclick: (e) => { e.stopPropagation(); if (v.paused) v.play().catch(() => {}); else v.pause(); } });
      const syncPlay = () => { box.classList.toggle('on', !v.paused); pb.setAttribute('aria-label', v.paused ? t('item.play') : t('item.pause')); pb.title = pb.getAttribute('aria-label'); };
      v.addEventListener('play', syncPlay); v.addEventListener('pause', syncPlay);
      const snd = h('button', { class: 'snd', type: 'button', 'aria-label': t('item.soundAria'), onpointerdown: stop,
        onclick: (e) => { e.stopPropagation(); v.muted = !v.muted; if (!v.muted) v.play().catch(() => {}); snd.textContent = v.muted ? t('item.sound') : t('item.mute'); } }, t('item.sound'));
      const fs = h('button', { class: 'vfs', type: 'button', 'aria-label': t('item.fullscreen'), title: t('item.fullscreen'), onpointerdown: stop,
        onclick: (e) => {
          e.stopPropagation();
          const go = v.requestFullscreen || v.webkitRequestFullscreen || v.webkitEnterFullscreen;
          if (!go) return;
          v.controls = true; v.muted = false; snd.textContent = t('item.mute');
          Promise.resolve(go.call(v)).then(() => v.play().catch(() => {})).catch(() => { v.controls = false; });
        } });
      fs.innerHTML = ICON('<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>');
      const fsOff = () => { if (document.fullscreenElement !== v) { v.controls = false; v.muted = true; snd.textContent = t('item.sound'); } };
      v.addEventListener('fullscreenchange', fsOff); v.addEventListener('webkitendfullscreen', fsOff);
      box.append(v, pb, h('div', { class: 'vctl' }, snd, fs));
    } else box.append(ps ? h('img', { src: ps, alt: '', draggable: 'false', loading: 'lazy' }) : h('div', { class: 'vph' }), h('span', { class: 'play' }));
    el.append(box);
    if (u) { let host = ''; try { host = new URL(u).hostname.replace(/^www\./, ''); } catch {} el.append(h('a', { class: 'vsrc', href: u, target: '_blank', rel: 'noopener', onpointerdown: (e) => e.stopPropagation() }, (s ? t('item.source') : t('item.watch')) + host)); }
    el.append(editable('div', 'cap', D.cap, 'cap', capPh));
  } else if (d.type === 'color') {
    const c = okHex(D.c);
    el.append(h('div', { class: 'sw', style: 'background:' + c }), h('div', { class: 'lab' }, editable('span', '', D.name, 'name', ''), h('code', {}, c.toUpperCase())));
  } else if (d.type === 'link') {
    const u = String(D.url || ''); let host = ''; try { host = new URL(u).hostname; } catch {}
    el.append(/^https?:\/\//.test(u) ? h('a', { href: u, target: '_blank', rel: 'noopener', onpointerdown: (e) => e.stopPropagation() }, String(D.title || host || u)) : h('b', {}, String(D.title || u)), h('small', {}, host));
  } else if (d.type === 'palette') {
    const cols = (Array.isArray(D.colors) ? D.colors : []).map(okHex).slice(0, 8);
    el.append(h('div', { class: 'pal' }, cols.map((c) => h('button', { type: 'button', class: 'pc', title: c.toUpperCase(), style: 'background:' + c, onpointerdown: (e) => e.stopPropagation(),
      onclick: (e) => { e.stopPropagation(); navigator.clipboard.writeText(c.toUpperCase()).then(() => toast(t('palette.copied', c.toUpperCase())), () => {}); } }))),
      h('div', { class: 'pal-codes' }, cols.map((c) => h('code', {}, c.toUpperCase()))), editable('div', 'cap', D.name, 'name', canEdit ? t('palette.namePh') : ''));
  } else if (d.type === 'draw') {
    el.append(drawSvg(D.s));
  } else if (d.type === 'board') {
    const c = children[D.board];
    if (c) {
      const cov = httpsOnly(c.cover), pv = (Array.isArray(c.preview) ? c.preview : []).slice(0, 4);
      const mos = cov ? h('div', { class: 'mos one' }, h('img', { src: cov, alt: '', draggable: 'false', loading: 'lazy' }))
        : h('div', { class: 'mos' + (pv.length === 1 ? ' one' : ''), style: pv.length ? '' : 'background:' + okHex(c.color) },
          pv.map((p) => (p.k === 'img' && httpsOnly(p.s) ? h('img', { src: p.s, alt: '', draggable: 'false', loading: 'lazy' }) : h('div', { style: 'background:' + okHex(p.c) }))));
      el.append(mos, h('div', { class: 'bfoot' }, h('b', {}, String(c.title || t('untitled'))),
        h('a', { class: 'btn pri sm', href: '#b-' + c.id, onpointerdown: (e) => e.stopPropagation() }, t('board.open'))));
      el.addEventListener('dblclick', () => { location.hash = 'b-' + c.id; });
    } else el.append(h('div', { class: 'bfoot' }, h('b', { class: 'muted' }, t('board.gone'))));
  } else if (d.type === 'todo') {
    const list = Array.isArray(D.list) ? D.list : [];
    el.append(editable('h4', '', D.title || t('item.list'), 'title'), ...list.map((row, i) => {
      const cb = h('input', { type: 'checkbox', disabled: !canEdit }); cb.checked = !!row.done;
      cb.addEventListener('change', () => { save(id, { list: list.map((x, j) => (j === i ? { t: x.t, done: cb.checked } : x)) }); drawItems(); });
      return h('label', { onpointerdown: (e) => e.stopPropagation() }, cb, h('span', { class: row.done ? 'done' : '' }, String(row.t || '')));
    }));
    if (canEdit) {
      const inp = h('input', { placeholder: t('item.addRow'), 'aria-label': t('item.addRowAria'), onpointerdown: (e) => e.stopPropagation(), onfocus: () => busy.add(id), onblur: () => busy.delete(id) });
      el.append(h('form', { onsubmit: (e) => { e.preventDefault(); const v = inp.value.trim(); if (!v) return; inp.value = ''; busy.delete(id); save(id, { list: [...list, { t: v.slice(0, 300), done: false }] }); drawItems(); setTimeout(() => els.get(id)?.querySelector('form input')?.focus(), 0); } }, inp));
    }
  }
  if (canEdit) {
    const rs = h('div', { class: 'rs', title: t('item.resize') });
    el.append(rs);
    rs.addEventListener('pointerdown', (e) => resize(e, id, el));
    el.addEventListener('pointerdown', (e) => drag(e, id, el));
  }
  return el;
}
function drag(e, id, el) {
  if (e.button !== 0 || connectFrom !== null || el.classList.contains('drawing') || e.target.isContentEditable || e.target.closest('.bar,input,a,.rs,button,.dtools')) return;
  const sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop; let moved = false;
  // osoitin kaapataan vasta kun korttia oikeasti liikutetaan: muuten kaksoisklikkaus
  // (kuvatekstin ja lapun muokkaus) ohjautuisi kortille eikä tekstiin
  const pid = e.pointerId; busy.add(id);
  const movable = !['board', 'arrow'].includes(items.get(id)?.type);
  let tg = null;
  const mv = (ev) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    if (!moved) { try { el.setPointerCapture(pid); } catch {} }
    moved = true; el.classList.add('drag');
    const nx = Math.max(0, Math.min(CAN.max, ox + dx)), ny = Math.max(0, Math.min(CAN.max, oy + dy));
    el.style.left = nx + 'px'; el.style.top = ny + 'px';
    fitCanvas(nx + el.offsetWidth, ny + el.offsetHeight);
    if (movable) { tg = dropTargetAt(ev.clientX, ev.clientY, el); markDrop(tg); el.classList.toggle('into', !!tg); }
    drawArrows();
  };
  const up = (ev) => {
    removeEventListener('pointermove', mv); removeEventListener('pointerup', up); removeEventListener('pointercancel', up);
    el.classList.remove('drag', 'into'); busy.delete(id); markDrop(null);
    if (moved && tg && ev.type === 'pointerup') { moveItem(id, tg); return; }
    if (moved) { save(id, { x: el.offsetLeft, y: el.offsetTop, z: Date.now() }); el._js = sig(items.get(id)); drawItems(); }
  };
  addEventListener('pointermove', mv); addEventListener('pointerup', up); addEventListener('pointercancel', up);
}
function resize(e, id, el) {
  e.stopPropagation(); e.preventDefault();
  const sx = e.clientX, ow = el.offsetWidth, tg = e.target;
  tg.setPointerCapture(e.pointerId); busy.add(id);
  const mv = (ev) => { el.style.width = Math.max(120, Math.min(900, ow + ev.clientX - sx)) + 'px'; drawArrows(); };
  const up = () => { tg.removeEventListener('pointermove', mv); tg.removeEventListener('pointerup', up); busy.delete(id); save(id, { w: el.offsetWidth }); el._js = sig(items.get(id)); };
  tg.addEventListener('pointermove', mv); tg.addEventListener('pointerup', up);
}

/* ---------- tiedostot ---------- */
function shrink(file, max) {
  return new Promise((res, rej) => {
    const img = new Image(); const u = URL.createObjectURL(file);
    img.onload = () => {
      const s = Math.min(1, max / Math.max(img.width, img.height));
      const c = document.createElement('canvas'); c.width = Math.round(img.width * s); c.height = Math.round(img.height * s);
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(img, 0, 0, c.width, c.height);
      URL.revokeObjectURL(u); c.toBlob((b) => (b ? res(b) : rej()), 'image/jpeg', 0.86);
    };
    img.onerror = () => { URL.revokeObjectURL(u); rej(new Error(t('file.readErr'))); };
    img.src = u;
  });
}
async function upload(blob, ext, type) {
  const path = `${me}/${crypto.randomUUID()}.${ext}`;
  const { error } = await sb.storage.from('media').upload(path, blob, { contentType: type, cacheControl: '31536000', upsert: false });
  if (error) throw error;
  return sb.storage.from('media').getPublicUrl(path).data.publicUrl;
}
async function addFiles(files, boardId = null) {
  if (!canEdit) return toast(t('file.viewOnly'));
  let n = 0;
  for (const f of files) {
    try {
      if (f.type.startsWith('video/')) {
        if (f.size > MAX_VIDEO) { toast(t('file.videoBig')); continue; }
        toast(t('file.loadingVideo'));
        const ext = f.type.includes('webm') ? 'webm' : f.type.includes('quicktime') ? 'mov' : 'mp4';
        if (await addItem('video', { src: await upload(f, ext, f.type), cap: '' }, 320, null, boardId)) n++;
      } else if (f.type.startsWith('image/')) {
        toast(t('file.loadingImage'));
        const keep = f.type === 'image/gif' && f.size < 10 * 1024 * 1024;
        const src = keep ? await upload(f, 'gif', 'image/gif') : await upload(await shrink(f, 1600), 'jpg', 'image/jpeg');
        if (await addItem('image', { src, cap: '' }, 280, null, boardId)) n++;
      }
    } catch (e) { toast(t('file.err') + errText(e)); }
  }
  if (boardId && n) toast(t('move.done', String(children[boardId]?.title || t('untitled'))));
}

/* ---------- linkki → video (palvelinfunktio grab hakee tiedoston) ---------- */
async function grab(body) {
  const tok = (await sb.auth.getSession()).data.session?.access_token;
  const r = await fetch(C.supabaseUrl + '/functions/v1/grab', { method: 'POST', headers: { 'content-type': 'application/json', apikey: C.anonKey, authorization: 'Bearer ' + (tok || C.anonKey) }, body: JSON.stringify(body) });
  if (r.status === 413) throw Object.assign(new Error(t('file.videoBig')), { tooBig: true });
  if (!r.ok) throw new Error(t('err.generic') + ' (' + r.status + ')');
  return r;
}
async function addLink(url, boardId = null, title = '') {
  if (!canEdit) return toast(t('file.viewOnly'));
  const yt = ytOf(url);
  if (yt) {
    const cap = String(title || await ytTitle(url)).slice(0, 140);
    const ok = await addItem('video', { src: '', poster: ytPoster(yt), url: url.replace(/^http:/i, 'https:'), cap }, yt.short ? 260 : 400, null, boardId);
    if (ok && boardId) toast(t('move.done', String(children[boardId]?.title || t('untitled'))));
    return ok;
  }
  let info = null;
  if (/^https:\/\//i.test(url) && (/\/\/(?:www\.|mobile\.)?(?:twitter|x|fxtwitter|vxtwitter|fixupx)\.com\/[^/?#]+\/status/i.test(url) || /\.(mp4|webm|mov)(\?|#|$)/i.test(url))) {
    try { info = await (await grab({ url })).json(); } catch (e) { console.warn('MOODIT grab:', e); }
  }
  if (info && (info.kind === 'tweet' || info.kind === 'direct')) {
    toast(t('file.loadingVideo'));
    try {
      let blob = null, big = false;
      for (const u of info.kind === 'tweet' ? info.urls : [url]) { // paras laatu, joka mahtuu 50 Mt:uun
        try { blob = await (await grab({ fetch: u })).blob(); if (blob.size && blob.size <= MAX_VIDEO) break; blob = null; }
        catch (e) { if (e.tooBig) big = true; else throw e; }
      }
      if (!blob) throw new Error(big ? t('file.videoBig') : t('err.generic'));
      const type = /^video\/(mp4|webm|quicktime)$/.test(blob.type) ? blob.type : 'video/mp4';
      const ext = type.endsWith('webm') ? 'webm' : type.endsWith('quicktime') ? 'mov' : 'mp4';
      let poster = '';
      if (info.poster) { try { poster = await upload(await (await grab({ fetch: info.poster })).blob(), 'jpg', 'image/jpeg'); } catch {} }
      const src = await upload(blob, ext, type);
      const ok = await addItem('video', { src, poster, url: info.kind === 'tweet' ? url.replace(/[?#].*$/, '') : '', cap: String(title || '').slice(0, 140) }, 320, null, boardId);
      if (ok) { toast(t('link.videoSaved')); if (boardId) toast(t('move.done', String(children[boardId]?.title || t('untitled')))); }
      return ok;
    } catch (e) { toast(t('link.videoFail') + errText(e)); }
  }
  return addItem('link', { url, title: String(title || '').slice(0, 120) }, 260, null, boardId);
}

/* ---------- siirto alitauluun ja takaisin ---------- */
// Kortin alla oleva pudotuskohde: alitaulukortti tai yläpalkin ‹-nappi (ylempään tauluun)
function dropTargetAt(x, y, self) {
  for (const n of document.elementsFromPoint(x, y)) {
    if (self && (n === self || self.contains(n))) continue;
    if (n.closest?.('#up') && cur?.parent && !$('#up').hidden) return { el: $('#up'), board: cur.parent, title: parentTitle };
    const card = n.closest?.('.it.n-board');
    if (card) { const c = children[items.get(card.dataset.id)?.data?.board]; return c ? { el: card, board: c.id, title: String(c.title || t('untitled')) } : null; }
    if (n.closest?.('.it')) return null;
  }
  return null;
}
let dropHi = null;
function markDrop(tg) {
  if (dropHi && dropHi !== tg?.el) dropHi.classList.remove('drop-into');
  dropHi = tg?.el || null;
  if (dropHi) dropHi.classList.add('drop-into');
}
async function moveItem(id, tg) {
  const d = items.get(id); if (!d) return;
  const nid = crypto.randomUUID();
  const p = await childSpot(tg.board, +d.w || 240, d.type, d.data);
  const { error } = await sb.from('items').insert({ id: nid, board_id: tg.board, type: d.type, w: d.w, data: d.data, x: p.x, y: p.y, z: Date.now() });
  if (error) { toast(errText(error)); const el = els.get(id); if (el) el._js = ''; drawItems(); return; }
  await removeItem(id); // poistaa alkuperäisen ja siihen liittyvät nuolet
  toast(t('move.done', tg.title));
}

/* ---------- työkalut ---------- */
async function tool(k) {
  if (!canEdit) return;
  if (k === 'note') addItem('note', { text: t('note.default'), bg: NOTE[Math.floor(Math.random() * 5)] }, 220);
  else if (k === 'image') $('#file').click();
  else if (k === 'color') {
    const pick = h('input', { type: 'color', value: '#ff5a36', style: 'width:100%;height:56px;border:0;background:none' });
    const nmI = h('input', { type: 'text', placeholder: t('color.name'), maxlength: '40' });
    if (await ask(t('color.title'), [pick, nmI], t('add'))) addItem('color', { c: okHex(pick.value), name: nmI.value.trim() }, 180);
  } else if (k === 'link') {
    const u = h('input', { type: 'url', placeholder: 'https://…', required: true });
    const tt = h('input', { type: 'text', placeholder: t('link.titlePh'), maxlength: '120' });
    if (await ask(t('link.title'), [u, tt], t('add'))) { let url = u.value.trim(); if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url; if (url) addLink(url, null, tt.value.trim()); }
  } else if (k === 'todo') addItem('todo', { title: t('item.list'), list: [] }, 240);
  else if (k === 'paste') pasteDialog();
  else if (k === 'draw') { const id = await addItem('draw', { s: [] }, 360); if (id) startDraw(id); }
  else if (k === 'arrow') startConnect();
  else if (k === 'board') newSubBoard();
  else if (k === 'tidy') tidy();
}
function pasteDialog() {
  const box = h('div', { class: 'pbox', contenteditable: 'true', role: 'textbox', 'aria-label': t('paste.box'), 'data-ph': t('paste.box') });
  box.addEventListener('paste', (e) => {
    e.preventDefault(); e.stopPropagation();
    const fs = [...(e.clipboardData?.files || [])].filter((f) => /^(image|video)\//.test(f.type));
    const txt = e.clipboardData?.getData('text')?.trim();
    if (fs.length) { closeDialog(); addFiles(fs); }
    else if (txt && /^https?:\/\/\S+$/.test(txt)) { closeDialog(); addLink(txt); }
    else { box.textContent = ''; toast(t('paste.noImage')); }
  });
  box.addEventListener('beforeinput', (e) => { if (e.inputType !== 'insertFromPaste') e.preventDefault(); });
  const how = h('div', { class: 'how' },
    h('b', {}, t('paste.h1')), h('p', {}, t('paste.p1')),
    h('b', {}, t('paste.h2')), h('p', {}, t('paste.p2')),
    h('b', {}, t('paste.h3')), h('p', {}, t('paste.p3')));
  ask(t('paste.title'), [how, box], '', { cancel: t('close') });
  setTimeout(() => box.focus(), 40);
}
$('#tools').addEventListener('click', (e) => { const b = e.target.closest('[data-add]'); if (b) tool(b.dataset.add); });
$('#file').addEventListener('change', (e) => { addFiles([...e.target.files]); e.target.value = ''; });

let dc = 0; const dz = $('#drop');
const onBoard = () => !$('#board').hidden && canEdit;
addEventListener('dragenter', (e) => { if (onBoard() && e.dataTransfer?.types?.includes('Files')) { dc++; dz.classList.add('on'); } });
addEventListener('dragleave', () => { if (--dc <= 0) { dc = 0; dz.classList.remove('on'); markDrop(null); } });
addEventListener('dragover', (e) => { if (onBoard()) { e.preventDefault(); if (!dragTask) markDrop(dropTargetAt(e.clientX, e.clientY)); } });
addEventListener('drop', (e) => {
  if (!onBoard()) return;
  e.preventDefault(); dc = 0; dz.classList.remove('on');
  const tg = dropTargetAt(e.clientX, e.clientY); markDrop(null);
  const dt = e.dataTransfer; if (!dt) return;
  const fs = [...dt.files].filter((f) => /^(image|video)\//.test(f.type));
  if (fs.length) return addFiles(fs, tg?.board || null);
  const u = (dt.getData('text/uri-list') || dt.getData('text/plain') || '').split('\n').map((s) => s.trim()).find((s) => /^https?:\/\//.test(s));
  if (u) addLink(u, tg?.board || null);
});
addEventListener('paste', (e) => {
  if (!onBoard() || document.activeElement?.isContentEditable || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const fs = [...(e.clipboardData?.files || [])].filter((f) => /^(image|video)\//.test(f.type));
  if (fs.length) { e.preventDefault(); addFiles(fs); return; }
  const txt = e.clipboardData?.getData('text')?.trim();
  if (!txt) return;
  if (/^https?:\/\/\S+$/.test(txt)) addLink(txt);
  else addItem('note', { text: txt.slice(0, 2000), bg: NOTE[0] }, 240);
});

/* ---------- alitaulut ---------- */
async function newSubBoard() {
  let col = BOARD[Math.floor(Math.random() * BOARD.length)];
  const inp = h('input', { type: 'text', placeholder: t('board.subPh'), maxlength: '120' });
  if (!(await ask(t('board.newSub'), [inp, chips(BOARD, col, (c) => (col = c))], t('new.create')))) return;
  const { data, error } = await sb.from('boards').insert({ title: inp.value.trim() || t('untitledBoard'), color: col, owner: me, parent: cur.id }).select('id,title,color,preview,cover').single();
  if (error) return toast(errText(error));
  children[data.id] = data;
  await addItem('board', { board: data.id }, 240);
  loadBoards();
}
$('#up').addEventListener('click', () => { if (cur?.parent) location.hash = 'b-' + cur.parent; });

/* ---------- väripaletti kuvasta ---------- */
function loadImg(src) {
  return new Promise((res, rej) => { const i = new Image(); i.crossOrigin = 'anonymous'; i.onload = () => res(i); i.onerror = () => rej(new Error('img')); i.src = src; });
}
const hex = (r, g, b) => '#' + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, '0')).join('');
async function extractPalette(src, k = 5) {
  const img = await loadImg(src);
  const c = document.createElement('canvas'); const sc = Math.min(1, 96 / Math.max(img.width, img.height));
  c.width = Math.max(1, Math.round(img.width * sc)); c.height = Math.max(1, Math.round(img.height * sc));
  const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(img, 0, 0, c.width, c.height);
  const px = x.getImageData(0, 0, c.width, c.height).data; // heittää virheen, jos kuva ei salli CORSia
  const pts = []; const bins = new Map();
  for (let i = 0; i < px.length; i += 4) {
    if (px[i + 3] < 128) continue;
    const p = [px[i], px[i + 1], px[i + 2]]; pts.push(p);
    const key = (p[0] >> 4) << 8 | (p[1] >> 4) << 4 | (p[2] >> 4);
    const bn = bins.get(key) || { n: 0, r: 0, g: 0, b: 0 }; bn.n++; bn.r += p[0]; bn.g += p[1]; bn.b += p[2]; bins.set(key, bn);
  }
  if (!pts.length) throw new Error('empty');
  const d2 = (a, b) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
  const cand = [...bins.values()].sort((a, b) => b.n - a.n).map((bn) => [bn.r / bn.n, bn.g / bn.n, bn.b / bn.n]);
  let cen = [];
  for (const min of [48, 32, 18, 0]) { for (const cc of cand) { if (cen.length >= k) break; if (cen.every((e) => d2(e, cc) > min * min)) cen.push(cc); } if (cen.length >= k) break; }
  for (let it = 0; it < 6; it++) { // k-means hiomaan sävyt
    const acc = cen.map(() => [0, 0, 0, 0]);
    for (const p of pts) { let bi = 0, bd = Infinity; cen.forEach((e, j) => { const dd = d2(p, e); if (dd < bd) { bd = dd; bi = j; } }); const a = acc[bi]; a[0] += p[0]; a[1] += p[1]; a[2] += p[2]; a[3]++; }
    cen = cen.map((e, j) => (acc[j][3] ? [acc[j][0] / acc[j][3], acc[j][1] / acc[j][3], acc[j][2] / acc[j][3]] : e));
  }
  const lum = (e) => 0.2126 * e[0] + 0.7152 * e[1] + 0.0722 * e[2];
  return cen.sort((a, b) => lum(b) - lum(a)).map((e) => hex(...e));
}
async function paletteFrom(d, src) {
  toast(t('palette.loading'));
  try {
    const colors = await extractPalette(src);
    d = items.get(d.id) || d;
    const w = Math.max(120, Math.min(900, +d.w || 240));
    await addItem('palette', { colors, name: '' }, 260, { x: (+d.x || 0) + w + 24, y: +d.y || 0 });
  } catch { toast(t('palette.err')); }
}

/* ---------- piirros ---------- */
function drawSvg(strokes) {
  return S('svg', { class: 'draw', viewBox: '0 0 600 400', 'aria-hidden': 'true' },
    (Array.isArray(strokes) ? strokes : []).map((k) => S('path', { d: String(k.d || '').replace(/[^MLml0-9 .\-]/g, ''), stroke: okHex(k.c), 'stroke-width': Math.max(1, Math.min(30, +k.w || 3)), fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' })));
}
function startDraw(id) {
  const el = els.get(id), d = items.get(id);
  if (!el || !d || el.classList.contains('drawing') || !canEdit) return;
  busy.add(id); el.classList.add('drawing');
  let strokes = Array.isArray(d.data?.s) ? [...d.data.s] : [];
  let col = DRAW_COLS[0], size = DRAW_SIZES[0];
  const svg = el.querySelector('svg.draw');
  const tools = h('div', { class: 'dtools', onpointerdown: (e) => e.stopPropagation() });
  const redraw = () => svg.replaceChildren(...drawSvg(strokes).childNodes);
  const paint = () => tools.replaceChildren(
    ...DRAW_COLS.map((c) => h('button', { type: 'button', class: 'dc' + (c === col ? ' on' : ''), style: 'background:' + c, 'aria-label': c, onclick: () => { col = c; paint(); } })),
    h('span', { class: 'sep' }),
    ...DRAW_SIZES.map((z) => h('button', { type: 'button', class: 'ds' + (z === size ? ' on' : ''), 'aria-label': t('draw.size') + ' ' + z, onclick: () => { size = z; paint(); } }, h('i', { style: `width:${z + 2}px;height:${z + 2}px` }))),
    h('span', { class: 'sep' }),
    h('button', { type: 'button', class: 'dt', onclick: () => { strokes.pop(); redraw(); save(id, { s: strokes }); } }, t('draw.undo')),
    h('button', { type: 'button', class: 'dt pri', onclick: done }, t('draw.done')));
  paint(); el.append(tools);
  let pts = null, path = null;
  const at = (e) => { const r = svg.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / r.width * 600), Math.round((e.clientY - r.top) / r.height * 400)]; };
  const down = (e) => {
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault(); svg.setPointerCapture(e.pointerId);
    pts = [at(e)];
    path = S('path', { stroke: col, 'stroke-width': size, fill: 'none', 'stroke-linecap': 'round', 'stroke-linejoin': 'round', d: `M${pts[0][0]} ${pts[0][1]}L${pts[0][0]} ${pts[0][1]}` });
    svg.append(path);
  };
  const move = (e) => {
    if (!pts) return;
    const p = at(e), l = pts[pts.length - 1];
    if (Math.hypot(p[0] - l[0], p[1] - l[1]) < 2.5) return;
    pts.push(p); path.setAttribute('d', 'M' + pts.map((q) => q.join(' ')).join('L'));
  };
  const up = () => {
    if (!pts) return;
    const dd = 'M' + (pts.length > 1 ? pts : [pts[0], pts[0]]).map((q) => q.join(' ')).join('L');
    pts = null;
    if (JSON.stringify(strokes).length + dd.length > 150000) { toast(t('draw.full')); redraw(); return; }
    strokes.push({ c: col, w: size, d: dd }); save(id, { s: strokes });
  };
  svg.addEventListener('pointerdown', down); svg.addEventListener('pointermove', move);
  svg.addEventListener('pointerup', up); svg.addEventListener('pointercancel', up);
  function done() {
    svg.removeEventListener('pointerdown', down); svg.removeEventListener('pointermove', move);
    svg.removeEventListener('pointerup', up); svg.removeEventListener('pointercancel', up);
    el.classList.remove('drawing'); tools.remove(); busy.delete(id); el._js = ''; drawItems();
  }
  el._stopDraw = done;
}

/* ---------- nuolet ---------- */
function startConnect() {
  if (connectFrom !== null) return stopConnect();
  connectFrom = ''; document.body.classList.add('connecting'); note(t('arrow.pick1'));
}
function stopConnect() {
  if (connectFrom === null) return;
  connectFrom = null; document.body.classList.remove('connecting');
  document.querySelectorAll('.it.pick').forEach((e) => e.classList.remove('pick'));
  if (cur) setBoardChrome();
}
$('#canvas').addEventListener('click', (e) => {
  if (connectFrom !== null) {
    const it = e.target.closest('.it'); if (!it) return;
    e.preventDefault(); e.stopPropagation();
    const id = it.dataset.id;
    if (!connectFrom) { connectFrom = id; it.classList.add('pick'); note(t('arrow.pick2')); return; }
    if (id === connectFrom) return;
    const from = connectFrom; stopConnect();
    addItem('arrow', { from, to: id }, 80, { x: 0, y: 0 });
    return;
  }
  if (arrowSel && !e.target.closest('.arrow-del')) { arrowSel = null; drawArrows(); }
}, true);
addEventListener('keydown', (e) => { if (e.key === 'Escape') { stopConnect(); if (arrowSel) { arrowSel = null; drawArrows(); } } });
function boxOf(id) {
  const el = els.get(id); if (!el || !el.isConnected) return null;
  return { x: el.offsetLeft, y: el.offsetTop, w: el.offsetWidth, h: el.offsetHeight };
}
function edge(b, tx, ty) { // piste laatikon reunalla kohti (tx, ty)
  const cx = b.x + b.w / 2, cy = b.y + b.h / 2, dx = tx - cx, dy = ty - cy;
  if (!dx && !dy) return [cx, cy];
  const s = Math.min(Math.abs((b.w / 2 + 8) / (dx || 1e-9)), Math.abs((b.h / 2 + 8) / (dy || 1e-9)));
  return [cx + dx * s, cy + dy * s];
}
function drawArrows() {
  const cv = $('#canvas');
  let svg = cv.querySelector('svg.arrows');
  if (!svg) {
    svg = S('svg', { class: 'arrows', width: $('#canvas').offsetWidth || 3200, height: $('#canvas').offsetHeight || 2400 },
      S('defs', {}, S('marker', { id: 'ah', viewBox: '0 0 10 10', refX: 8, refY: 5, markerWidth: 7, markerHeight: 7, orient: 'auto-start-reverse' }, S('path', { d: 'M0 0L10 5L0 10z', fill: 'context-stroke' }))));
    cv.prepend(svg);
  }
  svg.querySelectorAll('g').forEach((g) => g.remove());
  cv.querySelector('.arrow-del')?.remove();
  for (const a of items.values()) {
    if (a.type !== 'arrow') continue;
    const A = boxOf(a.data?.from), B = boxOf(a.data?.to);
    if (!A || !B) continue;
    const [x1, y1] = edge(A, B.x + B.w / 2, B.y + B.h / 2), [x2, y2] = edge(B, A.x + A.w / 2, A.y + A.h / 2);
    const dpath = `M${x1} ${y1}L${x2} ${y2}`;
    const g = S('g', { class: 'ar' + (arrowSel === a.id ? ' sel' : '') }, S('path', { class: 'line', d: dpath, 'marker-end': 'url(#ah)' }));
    if (canEdit) {
      const hit = S('path', { class: 'hit', d: dpath });
      hit.addEventListener('click', (e) => { e.stopPropagation(); arrowSel = a.id; drawArrows(); });
      g.append(hit);
    }
    svg.append(g);
    if (canEdit && arrowSel === a.id) {
      cv.append(h('button', { type: 'button', class: 'arrow-del', title: t('arrow.delete'), 'aria-label': t('arrow.delete'), style: `left:${(x1 + x2) / 2 - 15}px;top:${(y1 + y2) / 2 - 15}px`,
        onclick: (e) => { e.stopPropagation(); const id = arrowSel; arrowSel = null; removeItem(id); } }, '✕'));
    }
  }
}

/* ---------- kaverien kursorit ---------- */
let cursors = {}, lastSend = 0, curTimer = 0;
const hue = (s) => { let x = 0; for (const ch of String(s)) x = (x * 31 + ch.charCodeAt(0)) >>> 0; return x % 360; };
function showCursor(p) {
  if (!p || typeof p.u !== 'string' || p.u === me || !cur) return;
  const c = cursors[p.u];
  if (p.gone) { if (c) { c.el.remove(); clearTimeout(c.tm); delete cursors[p.u]; } return; }
  const x = Math.max(0, Math.min(CAN.max, +p.x || 0)), y = Math.max(0, Math.min(CAN.max, +p.y || 0));
  let o = c;
  if (!o) {
    const el = h('div', { class: 'cursor', style: `--c:hsl(${hue(p.u)} 80% 50%)` });
    el.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M2 2l6 16 2.5-6.5L17 9z" fill="var(--c)" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/></svg>';
    el.append(h('span', {}));
    $('#canvas').append(el); o = cursors[p.u] = { el };
  }
  o.el.querySelector('span').textContent = String(p.n || t('someone')).slice(0, 40);
  o.el.style.transform = `translate(${x}px,${y}px)`;
  clearTimeout(o.tm); o.tm = setTimeout(() => { o.el.remove(); delete cursors[p.u]; }, 10000);
}
$('#wrap').addEventListener('pointermove', (e) => {
  if (!chBoard || !me || !cur) return;
  const now = Date.now(); if (now - lastSend < 70) { clearTimeout(curTimer); curTimer = setTimeout(() => send(e), 80); return; }
  send(e);
  function send(ev) {
    lastSend = Date.now();
    const r = $('#canvas').getBoundingClientRect();
    chBoard?.send({ type: 'broadcast', event: 'cur', payload: { u: me, n: myName, x: Math.round(ev.clientX - r.left), y: Math.round(ev.clientY - r.top) } });
  }
});
$('#wrap').addEventListener('pointerleave', () => { clearTimeout(curTimer); if (chBoard && me) chBoard.send({ type: 'broadcast', event: 'cur', payload: { u: me, gone: true } }); });

/* ---------- esitystila ---------- */
let showEl = null, showIdx = 0, slides = [];
function slideOf(d) {
  const D = d.data || {};
  if (d.type === 'image' && httpsOnly(D.src)) return [h('img', { src: D.src, alt: String(D.cap || '') }), D.cap];
  const yt = ytCard(d);
  if (yt) return [h('div', { class: 'syt' + (yt.short ? ' short' : '') }, ytFrame(yt, String(D.cap || D.title || ''))), D.cap || D.title];
  if (d.type === 'video' && (httpsOnly(D.src) || httpsOnly(D.poster))) {
    if (httpsOnly(D.src)) { const v = h('video', { src: D.src, poster: httpsOnly(D.poster) || null, controls: true, autoplay: true, loop: true, playsinline: true }); return [v, D.cap]; }
    return [h('img', { src: D.poster, alt: '' }), D.cap];
  }
  if (d.type === 'note') return [h('div', { class: 'snote', style: 'background:' + okHex(D.bg || NOTE[0]) }, String(D.text || '')), ''];
  if (d.type === 'color') return [h('div', { class: 'spal' }, h('div', { style: 'background:' + okHex(D.c) }, h('code', {}, okHex(D.c).toUpperCase()))), D.name];
  if (d.type === 'palette') return [h('div', { class: 'spal' }, (D.colors || []).map((c) => h('div', { style: 'background:' + okHex(c) }, h('code', {}, okHex(c).toUpperCase())))), D.name];
  if (d.type === 'draw' && Array.isArray(D.s) && D.s.length) return [h('div', { class: 'sdraw' }, drawSvg(D.s)), ''];
  return null;
}
function openShow() {
  if (!cur) return;
  slides = [...items.values()].filter((d) => slideOf(d)).sort((a, b) => Math.round((a.y || 0) / 120) - Math.round((b.y || 0) / 120) || (a.x || 0) - (b.x || 0));
  if (!slides.length) return toast(t('show.empty'));
  showIdx = 0;
  showEl = h('div', { class: 'show', role: 'dialog', 'aria-label': t('top.present') },
    h('div', { class: 'stage' }), h('div', { class: 'scap' }),
    h('button', { type: 'button', class: 'snav prev', 'aria-label': t('show.prev'), onclick: () => go(-1) }, '‹'),
    h('button', { type: 'button', class: 'snav next', 'aria-label': t('show.next'), onclick: () => go(1) }, '›'),
    h('div', { class: 'sbar' }, h('span', { class: 'cnt' }), h('button', { type: 'button', class: 'sclose', onclick: closeShow }, t('show.close'))));
  document.body.append(showEl);
  showEl.requestFullscreen?.().catch(() => {});
  render();
}
function render() {
  const [node, cap] = slideOf(slides[showIdx]);
  showEl.querySelector('.stage').replaceChildren(node);
  showEl.querySelector('.scap').textContent = String(cap || '');
  showEl.querySelector('.cnt').textContent = `${showIdx + 1} / ${slides.length}`;
}
function go(n) { if (!showEl) return; showIdx = (showIdx + n + slides.length) % slides.length; render(); }
function closeShow() {
  if (!showEl) return;
  showEl.remove(); showEl = null;
  if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
}
$('#present').addEventListener('click', openShow);
addEventListener('keydown', (e) => {
  if (!showEl) return;
  if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown') { e.preventDefault(); go(1); }
  else if (e.key === 'ArrowLeft' || e.key === 'PageUp') { e.preventDefault(); go(-1); }
  else if (e.key === 'Escape') closeShow();
});
document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement && showEl) closeShow(); });

/* ---------- oma viikkosuunnitelma ---------- */
let weekStart = null, tasks = [], chTasks = null, dragTask = null;
const ymd = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fromYmd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
const mondayOf = (d) => { const x = new Date(d.getFullYear(), d.getMonth(), d.getDate()); x.setDate(x.getDate() - ((x.getDay() + 6) % 7)); return x; };
const isoWeek = (d) => { const x = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())); x.setUTCDate(x.getUTCDate() + 4 - (x.getUTCDay() || 7)); return Math.ceil(((x - Date.UTC(x.getUTCFullYear(), 0, 1)) / 864e5 + 1) / 7); };
const locale = () => ((window.MOODIT_I18N && window.MOODIT_I18N.lang) === 'en' ? 'en-GB' : 'fi-FI');
const weekDays = () => Array.from({ length: 7 }, (_, i) => ymd(addDays(weekStart, i)));
async function openWeek(start) {
  weekStart = mondayOf(start ? fromYmd(start) : new Date());
  show('week'); note('');
  $('#new-board').hidden = true; $('#week-btn').hidden = true; $('#boards-btn').hidden = false; $('#me').hidden = false; $('#login-btn').hidden = true;
  document.title = t('week.title', isoWeek(weekStart)) + ' – MOODIT';
  renderWeek();
  await loadTasks();
  if (matchMedia('(max-width:760px)').matches) $('.wday.today')?.scrollIntoView({ block: 'start', behavior: 'instant' });
}
async function loadTasks() {
  const days = weekDays();
  const { data, error } = await sb.from('tasks').select('id,day,text,done,pos').gte('day', days[0]).lte('day', days[6]).order('pos');
  if (error) return toast(errText(error));
  if (weekStart && ymd(weekStart) === days[0]) { tasks = data || []; renderWeek(); }
}
function subscribeTasks() {
  if (chTasks || !me) return;
  let tm = 0;
  chTasks = sb.channel('tasks-' + me)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'tasks', filter: 'owner=eq.' + me }, () => {
      if ($('#week').hidden) return;
      clearTimeout(tm); tm = setTimeout(loadTasks, 250); // toiselta laitteelta tulleet muutokset
    }).subscribe();
}
function renderWeek() {
  if (!weekStart) return;
  const days = weekDays(), today = ymd(new Date());
  const L = locale();
  $('#week-title').textContent = t('week.title', isoWeek(weekStart));
  const end = addDays(weekStart, 6);
  $('#week-range').textContent = `${weekStart.toLocaleDateString(L, { day: 'numeric', month: 'numeric' })} – ${end.toLocaleDateString(L, { day: 'numeric', month: 'numeric', year: 'numeric' })}`;
  const thisWeek = days.includes(today);
  $('#week-today').disabled = thisWeek;
  const late = thisWeek ? tasks.filter((x) => !x.done && x.day < today) : [];
  $('#week-carry').hidden = !late.length;
  $('#week-carry').textContent = t('week.carry', late.length);
  const cols = days.map((day) => {
    const d = fromYmd(day), list = tasks.filter((x) => x.day === day).sort((a, b) => a.pos - b.pos);
    const done = list.filter((x) => x.done).length;
    const ul = h('ul', { class: 'wlist' }, list.map((x) => taskEl(x)));
    const inp = h('input', { type: 'text', class: 'wadd', placeholder: t('week.addPh'), maxlength: '500', 'aria-label': t('week.addPh') + ' ' + d.toLocaleDateString(L, { weekday: 'long' }),
      onkeydown: (e) => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const v = inp.value; inp.value = ''; addTask(day, v); } } });
    const col = h('section', { class: 'wday' + (day === today ? ' today' : '') + (day < today ? ' past' : ''), 'data-day': day },
      h('header', {},
        h('b', {}, d.toLocaleDateString(L, { weekday: 'short' }).replace('.', '')),
        h('span', {}, d.toLocaleDateString(L, { day: 'numeric', month: 'numeric' })),
        day === today ? h('em', {}, t('week.todayLabel')) : null,
        list.length ? h('small', {}, `${done}/${list.length}`) : null),
      ul, inp);
    col.addEventListener('dragover', (e) => { if (!dragTask) return; e.preventDefault(); col.classList.add('over'); });
    col.addEventListener('dragleave', (e) => { if (!col.contains(e.relatedTarget)) col.classList.remove('over'); });
    col.addEventListener('drop', (e) => {
      e.preventDefault(); col.classList.remove('over');
      if (!dragTask) return;
      const before = e.target.closest('li.task');
      moveTask(dragTask, day, before && before.dataset.id !== dragTask ? before.dataset.id : null);
      dragTask = null;
    });
    return col;
  });
  // säilytetään kirjoitettava teksti ja kohdistus uudelleenpiirrossa
  const act = document.activeElement, keep = act && act.classList.contains('wadd') ? { day: act.closest('.wday')?.dataset.day, v: act.value } : null;
  $('#wgrid').replaceChildren(...cols);
  if (keep) { const i = $(`.wday[data-day="${keep.day}"] .wadd`); if (i) { i.value = keep.v; i.focus(); } }
}
function taskEl(x) {
  const txt = h('span', { class: 'wtext' }, String(x.text));
  const li = h('li', { class: 'task' + (x.done ? ' done' : ''), draggable: 'true', 'data-id': x.id },
    h('button', { type: 'button', class: 'wchk', role: 'checkbox', 'aria-checked': x.done ? 'true' : 'false', 'aria-label': x.done ? t('week.undo') : t('week.done'), onclick: () => updateTask(x.id, { done: !x.done }) }),
    txt,
    h('button', { type: 'button', class: 'wdel', 'aria-label': t('week.del'), title: t('week.del'), onclick: () => deleteTask(x.id) }, '✕'));
  txt.addEventListener('dblclick', () => {
    li.draggable = false; txt.contentEditable = 'plaintext-only'; txt.focus();
    const r = document.createRange(); r.selectNodeContents(txt); const sel = getSelection(); sel.removeAllRanges(); sel.addRange(r);
  });
  txt.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); txt.blur(); } if (e.key === 'Escape') { txt.textContent = x.text; txt.blur(); } });
  txt.addEventListener('blur', () => {
    if (txt.contentEditable !== 'plaintext-only') return;
    txt.contentEditable = 'false'; li.draggable = true;
    const v = txt.textContent.trim().slice(0, 500);
    if (!v) deleteTask(x.id); else if (v !== x.text) updateTask(x.id, { text: v });
  });
  li.addEventListener('dragstart', (e) => { dragTask = x.id; li.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', x.text); });
  li.addEventListener('dragend', () => { li.classList.remove('dragging'); dragTask = null; document.querySelectorAll('.wday.over').forEach((c) => c.classList.remove('over')); });
  return li;
}
async function addTask(day, text) {
  text = String(text || '').trim().slice(0, 500);
  if (!text) return;
  const pos = Math.max(0, ...tasks.filter((x) => x.day === day).map((x) => x.pos)) + 1;
  const row = { id: crypto.randomUUID(), day, text, done: false, pos };
  tasks.push(row); renderWeek();
  const { error } = await sb.from('tasks').insert(row);
  if (error) { tasks = tasks.filter((x) => x.id !== row.id); renderWeek(); toast(errText(error)); }
}
async function updateTask(id, patch) {
  const x = tasks.find((y) => y.id === id); if (!x) return;
  const prev = { ...x }; Object.assign(x, patch); renderWeek();
  const { error } = await sb.from('tasks').update(patch).eq('id', id);
  if (error) { Object.assign(x, prev); renderWeek(); toast(errText(error)); }
}
async function deleteTask(id) {
  const prev = tasks; tasks = tasks.filter((x) => x.id !== id); renderWeek();
  const { error } = await sb.from('tasks').delete().eq('id', id);
  if (error) { tasks = prev; renderWeek(); toast(errText(error)); }
}
function moveTask(id, day, beforeId) {
  const list = tasks.filter((x) => x.day === day && x.id !== id).sort((a, b) => a.pos - b.pos);
  let pos;
  const i = beforeId ? list.findIndex((x) => x.id === beforeId) : -1;
  if (i < 0) pos = (list.length ? list[list.length - 1].pos : 0) + 1;
  else pos = i === 0 ? list[0].pos - 1 : (list[i - 1].pos + list[i].pos) / 2;
  updateTask(id, { day, pos });
}
$('#week-btn').addEventListener('click', () => { location.hash = 'week'; });
$('#boards-btn').addEventListener('click', () => { location.hash = ''; });
$('#week-prev').addEventListener('click', () => { location.hash = 'week-' + ymd(addDays(weekStart, -7)); });
$('#week-next').addEventListener('click', () => { location.hash = 'week-' + ymd(addDays(weekStart, 7)); });
$('#week-today').addEventListener('click', () => { location.hash = 'week'; });
$('#week-carry').addEventListener('click', async () => {
  const today = ymd(new Date());
  const late = tasks.filter((x) => !x.done && x.day < today);
  let pos = Math.max(0, ...tasks.filter((x) => x.day === today).map((x) => x.pos));
  for (const x of late) await updateTask(x.id, { day: today, pos: ++pos });
  toast(t('week.carried', late.length));
});

/* ---------- reititys ---------- */
async function route() {
  const hash = location.hash;
  if (/access_token=|error_description=/.test(hash)) return; // Supabase käsittelee kirjautumislinkin
  const join = hash.match(/^#join-([0-9a-f]{8,64})$/i);
  const bm = hash.match(/^#b-([0-9a-f-]{36})$/i);
  if (join) {
    if (!me) { try { sessionStorage.setItem('moodit-after', hash); } catch {} note(t('join.login')); showLogin(); return; }
    const { data, error } = await sb.rpc('join_board', { invite: join[1] });
    if (error) { toast(errText(error)); location.hash = ''; return; }
    toast(t('join.done'));
    location.hash = 'b-' + data;
    return;
  }
  if (bm && UUID.test(bm[1])) { if (cur?.id !== bm[1]) await openBoard(bm[1]); return; }
  closeBoardChannel(); stopConnect(); closeShow(); cur = null; canEdit = false; isOwner = false;
  $('#title').hidden = true; $('#share').hidden = true; $('#tools').hidden = true; $('#present').hidden = true; $('#up').hidden = true; document.title = 'MOODIT';
  const wk = hash.match(/^#week(?:-(\d{4}-\d{2}-\d{2}))?$/);
  if (wk) {
    if (!me) { try { sessionStorage.setItem('moodit-after', hash); } catch {} showLogin(); return; }
    await openWeek(wk[1] && !isNaN(fromYmd(wk[1])) ? wk[1] : null); return;
  }
  weekStart = null;
  if (!me) { showLogin(); return; }
  note('');
  show('home'); $('#new-board').hidden = false; $('#week-btn').hidden = false; $('#boards-btn').hidden = true; $('#me').hidden = false; $('#login-btn').hidden = true;
  renderHome();
}
addEventListener('hashchange', route);
$('#home-link').addEventListener('click', (e) => { e.preventDefault(); location.hash = ''; if (!location.hash) route(); });

/* ---------- käynnistys ---------- */
async function onSession(session) {
  const uid = session?.user?.id || null;
  if (uid === me) return;
  me = uid;
  if (me) {
    const { data } = await sb.from('profiles').select('name').eq('id', me).maybeSingle();
    myName = data?.name || session.user.email?.split('@')[0] || '';
    names[me] = myName; setAvatar(); $('#me').hidden = false;
    if (/access_token=/.test(location.hash)) history.replaceState(null, '', location.pathname);
    let after = ''; try { after = sessionStorage.getItem('moodit-after') || ''; sessionStorage.removeItem('moodit-after'); } catch {}
    await loadBoards();
    subscribeList(); subscribeTasks();
    if (after && after !== location.hash) { location.hash = after; return; }
  } else {
    boards = []; if (chList) { sb.removeChannel(chList); chList = null; }
    tasks = []; if (chTasks) { sb.removeChannel(chTasks); chTasks = null; }
    $('#me').hidden = true;
  }
  cur = null;
  route();
}
sb.auth.onAuthStateChange((_ev, session) => { setTimeout(() => onSession(session), 0); });
const { data: { session } } = await sb.auth.getSession();
if (!session) route();
