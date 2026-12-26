#!/usr/bin/env node
/* terbit-program.mjs — tulis data/aktiviti.json & data/program.json
   daripada payload draf yang diluluskan (dihantar oleh GitHub Actions). */

import { readFileSync, writeFileSync } from 'node:fs';

const raw = process.env.PAYLOAD || '';
let rows;
try {
  rows = JSON.parse(raw);
} catch {
  console.error('PAYLOAD bukan JSON yang sah.');
  process.exit(1);
}
if (!Array.isArray(rows) || !rows.length) {
  console.error('PAYLOAD mesti array program yang tidak kosong.');
  process.exit(1);
}

const bersih = (v, max = 2000) => String(v ?? '').trim().slice(0, max);
const slugOf = (tajuk, tarikh) => {
  let s = bersih(tajuk, 120).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
  const y = bersih(tarikh, 10).slice(0, 4);
  if (y && !s.includes(y)) s += '-' + y;
  return s || 'program-' + y;
};

let lama = [];
try {
  lama = JSON.parse(readFileSync('data/aktiviti.json', 'utf8'));
  if (!Array.isArray(lama)) lama = [];
} catch {}

const indeksLama = new Map(lama.map((x) => [x.slug, x]));
let id = 0;
for (const x of lama) id = Math.max(id, Number(x.id) || 0);

const aktiviti = rows.map((r) => {
  const tarikh = bersih(r.tarikh, 10);
  const tajuk = bersih(r.tajuk, 160);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tarikh) || !tajuk) {
    console.error('Baris tidak sah:', JSON.stringify(r));
    process.exit(1);
  }
  const slug = bersih(r.slug, 100) || slugOf(tajuk, tarikh);
  const old = indeksLama.get(slug) || {};
  id += 1;
  const out = {
    id: old.id || id,
    slug,
    tarikh,
    tajuk,
    kategori: bersih(r.kategori || old.kategori, 80),
    kumpulan: bersih(r.kumpulan || old.kumpulan, 80),
    status: bersih(r.status || old.status || 'disahkan', 40),
    ringkas: bersih(r.ringkas || old.ringkas, 500),
    caption: bersih(r.caption || old.caption, 600),
    sumber: bersih(r.sumber || old.sumber, 200) || 'Kalendar program sekolah (data awam).',
    folder: bersih(r.folder || old.folder || slug, 120)
  };
  for (const k of ['laporan', 'gambar', 'masa', 'lokasi']) {
    if (old[k] !== undefined) out[k] = old[k];
    if (r[k] !== undefined) out[k] = r[k];
  }
  return out;
});

const program = aktiviti.map((x, i) => ({ id: i + 1, tarikh: x.tarikh, tajuk: x.tajuk, kategori: x.kategori }));

writeFileSync('data/aktiviti.json', JSON.stringify(aktiviti, null, 2) + '\n');
writeFileSync('data/program.json', JSON.stringify(program, null, 2) + '\n');
console.log(`Ditulis: aktiviti.json (${aktiviti.length}), program.json (${program.length})`);
