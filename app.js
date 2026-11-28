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
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const MAX_VIDEO = 50 * 1024 * 1024;

const show = (id) => { for (const v of ['setup', 'login', 'home', 'board']) $('#' + v).hidden = v !== id; };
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
  $('#new-board').hidden = true; $('#share').hidden = true; $('#title').hidden = true; $('#me').hidden = true;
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
  const tiles = boards.map((b) => {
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
  if (!boards.length) $('#grid').append(h('p', { class: 'empty' }, t('home.empty')));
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
  closeBoardChannel();
  items = new Map(); els.forEach((e) => e.remove()); els.clear(); $('#canvas').replaceChildren();
  const { data: b, error } = await sb.from('boards').select('id,title,owner,is_public,color,cover').eq('id', id).maybeSingle();
  if (error || !b) {
    cur = null;
    if (!me) { note(t('board.loginToView')); try { sessionStorage.setItem('moodit-after', '#b-' + id); } catch {} location.hash = ''; showLogin(); return; }
    toast(t('board.notFound')); location.hash = ''; return;
  }
  cur = b;
  isOwner = !!me && b.owner === me;
  canEdit = isOwner;
  if (me && !isOwner) {
    const { data: m } = await sb.from('board_members').select('role').eq('board_id', id).eq('user_id', me).maybeSingle();
    canEdit = m?.role === 'editor';
  }
  show('board');
  setBoardChrome();
  const { data: rows, error: e2 } = await sb.from('items').select('*').eq('board_id', id);
  if (e2) { note(t('board.loadErr') + errText(e2)); return; }
  for (const r of rows || []) items.set(r.id, r);
  await resolveNames([...items.values()].map((v) => v.created_by));
  drawItems();
  chBoard = sb.channel('board-' + id)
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
function closeBoardChannel() { if (chBoard) { sb.removeChannel(chBoard); chBoard = null; } }
function setBoardChrome() {
  const ti = $('#title');
  ti.hidden = false;
  if (document.activeElement !== ti) ti.value = cur ? String(cur.title || '') : '';
  ti.readOnly = !canEdit;
  $('#tools').hidden = !canEdit;
  $('#share').hidden = !me || !canEdit && !isOwner;
  $('#new-board').hidden = true;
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
function spot() { const w = $('#wrap'); const sx = Math.min(260, w.clientWidth / 3), sy = Math.min(160, w.clientHeight / 4); return { x: Math.max(10, Math.round(w.scrollLeft + w.clientWidth / 2 - 130 + (Math.random() * 2 - 1) * sx)), y: Math.max(10, Math.round(w.scrollTop + w.clientHeight / 2 - 160 + (Math.random() * 2 - 1) * sy)) }; }
async function addItem(type, data, w = 240) {
  if (!cur || !canEdit) return;
  const id = crypto.randomUUID();
  const row = { id, board_id: cur.id, type, ...spot(), w, z: Date.now(), data, created_by: me };
  items.set(id, row); drawItems();
  const { error } = await sb.from('items').insert({ id, board_id: row.board_id, type, x: row.x, y: row.y, w, z: row.z, data });
  if (error) { items.delete(id); drawItems(); toast(t('add.err') + errText(error)); }
}
// Kansikuva: kuvakortin kuva tai videon esikatselukuva
const coverOf = (d) => (d.type === 'image' ? httpsOnly(d.data?.src) : d.type === 'video' ? httpsOnly(d.data?.poster) : '');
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
function removeItem(id) { items.delete(id); drawItems(); serial(id, () => sb.from('items').delete().eq('id', id)); }

const sig = (d) => JSON.stringify([d.type, d.x, d.y, d.w, d.data, d.created_by, canEdit, names[d.created_by] || '', coverOf(d) && coverOf(d) === cur?.cover]);
function drawItems() {
  const cv = $('#canvas');
  for (const [id, el] of els) if (!items.has(id)) { el.remove(); els.delete(id); }
  const order = [...items.values()].sort((a, b) => (a.z || 0) - (b.z || 0));
  order.forEach((d, i) => {
    const old = els.get(d.id);
    if (busy.has(d.id)) { if (old) old.style.zIndex = i + 1; return; }
    const js = sig(d);
    let el = old;
    if (!old || old._js !== js) { el = itemEl(d); el._js = js; if (old) old.replaceWith(el); else cv.append(el); els.set(d.id, el); }
    el.style.zIndex = i + 1; // ei siirretä elementtejä: video jatkaa toistoa
  });
  const hint = cv.querySelector('.hint');
  if (!items.size && !hint) cv.append(h('p', { class: 'hint' }, canEdit ? t('board.emptyEdit') : t('board.emptyView')));
  if (items.size && hint) hint.remove();
}

function itemEl(d) {
  const id = d.id, D = d.data || {};
  const w = Math.max(120, Math.min(900, +d.w || 240));
  const el = h('div', { class: 'it n-' + d.type + (canEdit ? ' ed' : ''), style: `left:${+d.x || 0}px;top:${+d.y || 0}px;width:${w}px`, tabindex: '0' });
  if (canEdit) {
    const bar = h('div', { class: 'bar' });
    if (d.type === 'note') bar.append(h('button', { title: t('item.color'), 'aria-label': t('item.color'), onclick: (e) => { e.stopPropagation(); const i = (NOTE.indexOf(D.bg) + 1) % NOTE.length; save(id, { bg: NOTE[i] }); drawItems(); } }, h('span', { class: 'swatch' })));
    const cv = coverOf(d);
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
  } else if (d.type === 'video') {
    const s = httpsOnly(D.src), ps = httpsOnly(D.poster), u = httpsOnly(D.url);
    const box = h('div', { class: 'vbox' });
    if (s) {
      const v = h('video', { src: s, poster: ps || null, loop: true, autoplay: true, playsinline: true, preload: 'metadata' }); v.muted = true;
      box.append(v, h('button', { class: 'snd', type: 'button', 'aria-label': t('item.soundAria'), onpointerdown: (e) => e.stopPropagation(),
        onclick: (e) => { e.stopPropagation(); v.muted = !v.muted; if (!v.muted) v.play().catch(() => {}); e.currentTarget.textContent = v.muted ? t('item.sound') : t('item.mute'); } }, t('item.sound')));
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
  if (e.button !== 0 || e.target.isContentEditable || e.target.closest('.bar,input,a,.rs,button')) return;
  const sx = e.clientX, sy = e.clientY, ox = el.offsetLeft, oy = el.offsetTop; let moved = false;
  el.setPointerCapture(e.pointerId); busy.add(id);
  const mv = (ev) => {
    const dx = ev.clientX - sx, dy = ev.clientY - sy;
    if (!moved && Math.hypot(dx, dy) < 4) return;
    moved = true; el.classList.add('drag');
    el.style.left = Math.max(0, Math.min(3100, ox + dx)) + 'px'; el.style.top = Math.max(0, Math.min(2300, oy + dy)) + 'px';
  };
  const up = () => {
    el.removeEventListener('pointermove', mv); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
    el.classList.remove('drag'); busy.delete(id);
    if (moved) { save(id, { x: el.offsetLeft, y: el.offsetTop, z: Date.now() }); el._js = sig(items.get(id)); drawItems(); }
  };
  el.addEventListener('pointermove', mv); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
}
function resize(e, id, el) {
  e.stopPropagation(); e.preventDefault();
  const sx = e.clientX, ow = el.offsetWidth, tg = e.target;
  tg.setPointerCapture(e.pointerId); busy.add(id);
  const mv = (ev) => { el.style.width = Math.max(120, Math.min(900, ow + ev.clientX - sx)) + 'px'; };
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
async function addFiles(files) {
  if (!canEdit) return toast(t('file.viewOnly'));
  for (const f of files) {
    try {
      if (f.type.startsWith('video/')) {
        if (f.size > MAX_VIDEO) { toast(t('file.videoBig')); continue; }
        toast(t('file.loadingVideo'));
        const ext = f.type.includes('webm') ? 'webm' : f.type.includes('quicktime') ? 'mov' : 'mp4';
        await addItem('video', { src: await upload(f, ext, f.type), cap: '' }, 320);
      } else if (f.type.startsWith('image/')) {
        toast(t('file.loadingImage'));
        const keep = f.type === 'image/gif' && f.size < 10 * 1024 * 1024;
        const src = keep ? await upload(f, 'gif', 'image/gif') : await upload(await shrink(f, 1600), 'jpg', 'image/jpeg');
        await addItem('image', { src, cap: '' }, 280);
      }
    } catch (e) { toast(t('file.err') + errText(e)); }
  }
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
    if (await ask(t('link.title'), [u, tt], t('add'))) { let url = u.value.trim(); if (url && !/^https?:\/\//i.test(url)) url = 'https://' + url; if (url) addItem('link', { url, title: tt.value.trim() }, 260); }
  } else if (k === 'todo') addItem('todo', { title: t('item.list'), list: [] }, 240);
  else if (k === 'paste') pasteDialog();
}
function pasteDialog() {
  const box = h('div', { class: 'pbox', contenteditable: 'true', role: 'textbox', 'aria-label': t('paste.box'), 'data-ph': t('paste.box') });
  box.addEventListener('paste', (e) => {
    e.preventDefault(); e.stopPropagation();
    const fs = [...(e.clipboardData?.files || [])].filter((f) => /^(image|video)\//.test(f.type));
    const txt = e.clipboardData?.getData('text')?.trim();
    if (fs.length) { closeDialog(); addFiles(fs); }
    else if (txt && /^https?:\/\/\S+$/.test(txt)) { closeDialog(); addItem('link', { url: txt, title: '' }, 260); }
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
addEventListener('dragleave', () => { if (--dc <= 0) { dc = 0; dz.classList.remove('on'); } });
addEventListener('dragover', (e) => { if (onBoard()) e.preventDefault(); });
addEventListener('drop', (e) => {
  if (!onBoard()) return;
  e.preventDefault(); dc = 0; dz.classList.remove('on');
  const dt = e.dataTransfer; if (!dt) return;
  const fs = [...dt.files].filter((f) => /^(image|video)\//.test(f.type));
  if (fs.length) return addFiles(fs);
  const u = (dt.getData('text/uri-list') || dt.getData('text/plain') || '').split('\n').map((s) => s.trim()).find((s) => /^https?:\/\//.test(s));
  if (u) addItem('link', { url: u, title: '' }, 260);
});
addEventListener('paste', (e) => {
  if (!onBoard() || document.activeElement?.isContentEditable || /INPUT|TEXTAREA/.test(document.activeElement?.tagName)) return;
  const fs = [...(e.clipboardData?.files || [])].filter((f) => /^(image|video)\//.test(f.type));
  if (fs.length) { e.preventDefault(); addFiles(fs); return; }
  const txt = e.clipboardData?.getData('text')?.trim();
  if (!txt) return;
  if (/^https?:\/\/\S+$/.test(txt)) addItem('link', { url: txt, title: '' }, 260);
  else addItem('note', { text: txt.slice(0, 2000), bg: NOTE[0] }, 240);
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
  closeBoardChannel(); cur = null; canEdit = false; isOwner = false;
  $('#title').hidden = true; $('#share').hidden = true; $('#tools').hidden = true; document.title = 'MOODIT';
  if (!me) { showLogin(); return; }
  note('');
  show('home'); $('#new-board').hidden = false; $('#me').hidden = false; $('#login-btn').hidden = true;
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
    subscribeList();
    if (after && after !== location.hash) { location.hash = after; return; }
  } else {
    boards = []; if (chList) { sb.removeChannel(chList); chList = null; }
    $('#me').hidden = true;
  }
  cur = null;
  route();
}
sb.auth.onAuthStateChange((_ev, session) => { setTimeout(() => onSession(session), 0); });
const { data: { session } } = await sb.auth.getSession();
if (!session) route();
