// URL produksi mesti sepadan dengan hasil `wrangler deploy`.
// Semasa pembangunan, gunakan Worker tempatan (wrangler dev) pada port 8787.
const TEMPATAN = ['localhost', '127.0.0.1', '[::1]', '::1'].includes(location.hostname);
const API = TEMPATAN
  ? 'http://127.0.0.1:8787'
  : 'https://papan-worker.asyariff-kafa.workers.dev';
const W = new URLSearchParams(location.search).get('w') || 'utama';
const $ = (id) => document.getElementById(id);
const read = (s, k) => { try { return s.getItem(k) || ''; } catch { return ''; } };
const save = (s, k, v) => { try { s.setItem(k, v); } catch {} };

const guest = read(localStorage, 'papan_guest') || crypto.randomUUID();
save(localStorage, 'papan_guest', guest);
$('name').value = read(localStorage, 'papan_name');
$('name').oninput = () => save(localStorage, 'papan_name', $('name').value);
let adminKey = read(sessionStorage, 'papan_admin');

async function api(path, data) {
  const headers = {};
  if (adminKey) headers['X-Admin-Key'] = adminKey;
  if (data) headers['Content-Type'] = 'application/json';
  const res = await fetch(API + path, { headers, method: data ? 'POST' : 'GET', body: data && JSON.stringify(data) });
  const out = await res.json();
  if (!res.ok) throw new Error(out.error);
  return out;
}

// textContent sahaja: input pengguna tidak dijalankan sebagai HTML.
function el(tag, text, cls) {
  const e = document.createElement(tag);
  if (text) e.textContent = text;
  if (cls) e.className = cls;
  return e;
}

async function act(fn) {
  try { await fn(); $('msg').textContent = ''; await load(); }
  catch (e) { $('msg').textContent = e.message; }
}

function form(label, send) {
  const box = el('div');
  const input = el('textarea');
  input.maxLength = 2000;
  input.placeholder = label;
  const btn = el('button', 'Hantar');
  btn.onclick = () => act(async () => {
    await send({ name: $('name').value, guest_id: guest, body: input.value });
    input.value = '';
    if (!adminKey) alert('Dihantar. Menunggu kelulusan admin.');
  });
  box.append(input, btn);
  return box;
}

function card(item, type, isAdmin) {
  const c = el('div', '', 'card' + (item.status === 'pending' ? ' pending' : ''));
  c.append(el('strong', item.author_name), el('div', item.body));
  if (isAdmin) {
    for (const [action, label] of [['approve', 'Lulus'], ['delete', 'Padam']]) {
      if (action === 'approve' && item.status === 'approved') continue;
      const b = el('button', label);
      b.onclick = () => act(() => api('/api/admin/moderate', { type, id: item.id, action }));
      c.append(b);
    }
  }
  return c;
}

async function load() {
  const d = await api('/api/board?w=' + encodeURIComponent(W));
  $('title').textContent = d.workspace ? d.workspace.title : 'Papan belum dicipta';
  $('addSection').hidden = !d.isAdmin;
  $('board').replaceChildren(...d.sections.map((s) => {
    const col = el('section', '', 'col');
    col.append(el('h2', s.title), form('Tulis post', (x) => api('/api/post', { ...x, section_id: s.id })));
    for (const p of d.posts.filter((p) => p.section_id === s.id)) {
      const pc = card(p, 'post', d.isAdmin);
      for (const k of d.comments.filter((k) => k.post_id === p.id)) pc.append(card(k, 'comment', d.isAdmin));
      pc.append(form('Komen', (x) => api('/api/comment', { ...x, post_id: p.id })));
      col.append(pc);
    }
    return col;
  }));
}

$('adminBtn').onclick = () => act(async () => {
  adminKey = prompt('Kunci admin') || '';
  save(sessionStorage, 'papan_admin', adminKey);
  const d = await api('/api/board?w=' + encodeURIComponent(W));
  if (!d.isAdmin) { adminKey = ''; save(sessionStorage, 'papan_admin', ''); throw new Error('Kunci salah'); }
  if (!d.workspace) {
    const title = prompt('Nama papan baharu');
    if (title) await api('/api/admin/workspace', { id: W, title });
  }
});

$('addSection').onclick = () => {
  const title = prompt('Nama section');
  if (title) act(() => api('/api/admin/section', { workspace_id: W, title }));
};

load().catch((e) => { $('msg').textContent = 'Gagal memuatkan: ' + e.message; });
