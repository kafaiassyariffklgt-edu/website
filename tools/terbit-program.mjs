#!/usr/bin/env node
/* terbit-program.mjs — gabung draf program yang diluluskan ke dalam data sedia ada.

   Dijalankan oleh GitHub Actions (.github/workflows/terbit-program.yml) dengan
   PAYLOAD = JSON array baris draf daripada Papan KAFA (/program-flow).

   Tingkah laku:
   - Baris BAHARU (slug tiada dalam data/aktiviti.json): tambah entri baharu dan
     cipta folder program/<slug>/{program,semasa,laporan}.json dengan nilai lalai
     yang sah (rujukan: program/_templat/ dan tools/program.mjs).
   - Baris SEDIA ADA (padanan slug): kemas kini medan draf dan selaraskan medan
     kongruen dalam program/<slug>/program.json supaya check-site.py lulus.
   - Entri lain dalam data/aktiviti.json dikekalkan (TIDAK ditulis ganti).
   - Fail butiran sedia ada (tentatif, gambar, semasa, laporan) tidak ditimpa.

   Selepas skrip ini, workflow menjalankan:
     node tools/program.mjs bina --tanpa-semak
     node tools/bina-pangkalan-data.mjs
     node tools/bina-sitemap.mjs
     python tools/check-site.py
     node tools/check-motion.mjs
*/

import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAIL_AKTIVITI = path.join(AKAR, 'data', 'aktiviti.json');
const FAIL_PROGRAM = path.join(AKAR, 'data', 'program.json');
const DIR_PROGRAM = path.join(AKAR, 'program');

const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

const bersih = (v, max = 2000) => String(v ?? '').trim().slice(0, max);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

function hariIni() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' });
}

function tarikhSah(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  const [y, m, d] = s.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

function formatTarikh(iso) {
  const [y, m, d] = String(iso || '').split('-').map(Number);
  if (!y || !m || !d) return String(iso || '');
  return `${d} ${BULAN[m - 1] || ''} ${y}`.trim();
}

function slugSah(s) {
  return typeof s === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(s);
}

function slugOf(tajuk, tarikh) {
  let s = bersih(tajuk, 120)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60)
    .replace(/-+$/g, '');
  const y = bersih(tarikh, 10).slice(0, 4);
  if (y && !s.includes(y)) s += '-' + y;
  return s || 'program-' + y;
}

function bacaJson(laluan, lalai) {
  try {
    return JSON.parse(readFileSync(laluan, 'utf8'));
  } catch {
    return lalai;
  }
}

function tulisJson(laluan, nilai) {
  writeFileSync(laluan, JSON.stringify(nilai, null, 2) + '\n');
}

function programLalai(entry, hari) {
  return {
    slug: entry.slug,
    tajuk: entry.tajuk,
    kategori: entry.kategori,
    ringkas: entry.ringkas,
    pengenalan: entry.caption || entry.ringkas || entry.tajuk,
    tarikh_mula: entry.tarikh,
    tarikh_tamat: entry.tarikh_tamat || entry.tarikh,
    ...(entry.masa ? { masa: entry.masa } : {}),
    ...(entry.lokasi ? { lokasi: entry.lokasi } : {}),
    ...(entry.masa_mula ? { masa_mula: entry.masa_mula } : {}),
    status: entry.status || 'disahkan',
    peserta: { jumlah: 0, ringkas: '', senarai: [] },
    slot: [],
    tindakan: [],
    tentatif: [],
    dikemaskini: hari,
    sumber: entry.sumber || '',
  };
}

function semasaLalai(entry, hari) {
  const mula = entry.tarikh;
  const tamat = entry.tarikh_tamat || entry.tarikh;
  const status = hari < mula ? 'belum_mula' : hari <= tamat ? 'aktif' : 'selesai';
  const catatan = status === 'belum_mula'
    ? 'Ruang laporan semasa akan dikemas kini sepanjang program berlangsung.'
    : status === 'aktif'
      ? 'Program sedang berlangsung. Kemas kini semasa akan diterbitkan dari semasa ke semasa.'
      : 'Tiada kemas kini semasa direkodkan dalam data awam.';
  return { status, dikemaskini: hari, ringkasan: '', catatan, kemas_kini: [], slot: [] };
}

function laporanLalai(entry, hari) {
  const tamat = entry.tarikh_tamat || entry.tarikh;
  return {
    status: 'belum',
    dikemaskini: hari,
    catatan: hari > tamat
      ? 'Laporan akhir, dokumentasi dan penilaian belum diterbitkan dalam data awam.'
      : `Laporan akhir, dokumentasi dan penilaian akan diterbitkan selepas program tamat pada ${formatTarikh(tamat)}.`,
    laporan: { ringkasan: '', metrik: [], hasil: [], dapatan: [] },
    dokumentasi: { ringkasan: '', gambar: [] },
    rumusan: { perenggan: [], petikan: { teks: '', oleh: '' } },
    kelebihan: [],
    penambahbaikan: [],
    tindakan_susulan: [],
  };
}

/* ---------- 1. Baca dan sahkan PAYLOAD ---------- */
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

const hari = hariIni();
const senarai = [];
for (const r of rows) {
  if (!isObj(r)) {
    console.error('Baris tidak sah:', JSON.stringify(r));
    process.exit(1);
  }
  const tarikh = bersih(r.tarikh, 10);
  const tajuk = bersih(r.tajuk, 160);
  if (!tarikhSah(tarikh) || !tajuk) {
    console.error('Baris tidak sah:', JSON.stringify(r));
    process.exit(1);
  }
  let slug = bersih(r.slug, 100).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '');
  if (!slugSah(slug)) slug = slugOf(tajuk, tarikh);
  let tamat = '';
  const tamatMentah = bersih(r.tarikh_tamat, 10);
  if (tamatMentah) {
    if (!tarikhSah(tamatMentah) || tamatMentah < tarikh) {
      console.error(`tarikh_tamat tidak sah bagi '${slug}': ${tamatMentah}`);
      process.exit(1);
    }
    tamat = tamatMentah;
  }
  senarai.push({ r, slug, tarikh, tajuk, tamat });
}

/* ---------- 2. Baca data sedia ada ---------- */
const aktiviti = bacaJson(FAIL_AKTIVITI, []);
if (!Array.isArray(aktiviti)) {
  console.error('data/aktiviti.json mesti array.');
  process.exit(1);
}

const indeks = new Map();
let idMaks = 0;
for (const x of aktiviti) {
  if (!isObj(x)) continue;
  if (typeof x.slug === 'string' && x.slug) indeks.set(x.slug, x);
  const id = Number(x.id);
  if (Number.isFinite(id) && id > idMaks) idMaks = Math.floor(id);
}

/* ---------- 3. Gabung baris draf (upsert) ---------- */
const baharu = [];
const dikemas = [];

for (const item of senarai) {
  const { r, slug, tarikh, tajuk } = item;
  const lama = indeks.get(slug) || null;
  let entry;

  if (lama) {
    const idx = aktiviti.indexOf(lama);
    entry = structuredClone(lama);
    entry.slug = slug;
    entry.tarikh = tarikh;
    entry.tajuk = tajuk;
    entry.kategori = bersih(r.kategori, 80) || entry.kategori || 'Lain-lain';
    entry.ringkas = bersih(r.ringkas, 500) || entry.ringkas || tajuk;
    entry.kumpulan = bersih(r.kumpulan, 80) || entry.kumpulan || '';
    entry.status = bersih(r.status, 40) || entry.status || 'disahkan';
    entry.sumber = bersih(r.sumber, 200) || entry.sumber || 'Kalendar program sekolah (data awam).';
    const caption = bersih(r.caption, 600);
    if (caption) entry.caption = caption;
    if (!entry.caption) entry.caption = entry.ringkas || tajuk;
    if (!entry.laporan) entry.laporan = `pages/program.html?slug=${slug}`;

    let tamat = item.tamat || bersih(entry.tarikh_tamat, 10) || '';
    if (tamat && tamat < tarikh) tamat = tarikh;
    if (tamat && tamat !== tarikh) entry.tarikh_tamat = tamat;
    else delete entry.tarikh_tamat;

    entry.folder = slug;
    if (idx >= 0) aktiviti[idx] = entry;
    indeks.set(slug, entry);
    dikemas.push(slug);
  } else {
    const tamat = item.tamat || tarikh;
    const ringkas = bersih(r.ringkas, 500) || tajuk;
    const kategori = bersih(r.kategori, 80) || 'Lain-lain';
    const status = bersih(r.status, 40) || 'disahkan';
    const sumber = bersih(r.sumber, 200) || 'Kalendar program sekolah (data awam).';
    idMaks += 1;
    entry = {
      id: idMaks,
      slug,
      tarikh,
      ...(tamat !== tarikh ? { tarikh_tamat: tamat } : {}),
      tajuk,
      kategori,
      kumpulan: bersih(r.kumpulan, 80),
      status,
      laporan: `pages/program.html?slug=${slug}`,
      ringkas,
      caption: bersih(r.caption, 600) || ringkas,
      ...(bersih(r.masa, 80) ? { masa: bersih(r.masa, 80) } : {}),
      ...(bersih(r.lokasi, 120) ? { lokasi: bersih(r.lokasi, 120) } : {}),
      sumber,
      folder: slug,
    };
    aktiviti.push(entry);
    indeks.set(slug, entry);
    baharu.push(slug);
  }

  /* ---------- 4. Pastikan folder & fail program/<slug>/ wujud ---------- */
  const dir = path.join(DIR_PROGRAM, slug);
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });

  const pathProgram = path.join(dir, 'program.json');
  const pathSemasa = path.join(dir, 'semasa.json');
  const pathLaporan = path.join(dir, 'laporan.json');

  if (!existsSync(pathSemasa)) tulisJson(pathSemasa, semasaLalai(entry, hari));
  if (!existsSync(pathLaporan)) tulisJson(pathLaporan, laporanLalai(entry, hari));

  const sediaAda = existsSync(pathProgram) ? bacaJson(pathProgram, null) : null;
  const prog = isObj(sediaAda) ? sediaAda : programLalai(entry, hari);

  /* Selaraskan medan yang disemak check-site.py (PROGRAM_FIELDS) + medan asas. */
  prog.slug = slug;
  prog.tajuk = entry.tajuk;
  prog.kategori = entry.kategori;
  prog.ringkas = entry.ringkas;
  prog.tarikh_mula = entry.tarikh;
  prog.tarikh_tamat = entry.tarikh_tamat || entry.tarikh;
  for (const k of ['masa', 'lokasi', 'masa_mula']) {
    const v = entry[k];
    const nilaiSedia = typeof prog[k] === 'string' ? prog[k].trim() : '';
    if (typeof v === 'string' && v.trim()) prog[k] = v;
    else if (!nilaiSedia) delete prog[k];
  }
  if (!bersih(prog.pengenalan, 4000)) {
    prog.pengenalan = entry.caption || entry.ringkas || entry.tajuk;
  }
  prog.status = entry.status || prog.status || 'disahkan';
  if (entry.sumber) prog.sumber = entry.sumber;
  prog.dikemaskini = hari;

  tulisJson(pathProgram, prog);
}

/* ---------- 5. Tulis data/aktiviti.json + data/program.json ---------- */
tulisJson(FAIL_AKTIVITI, aktiviti);
const program = aktiviti.map((x, i) => ({
  id: i + 1,
  tarikh: x.tarikh,
  tajuk: x.tajuk,
  kategori: x.kategori,
}));
tulisJson(FAIL_PROGRAM, program);

console.log(`Program baharu (${baharu.length}): ${baharu.join(', ') || '-'}`);
console.log(`Program dikemas kini (${dikemas.length}): ${dikemas.join(', ') || '-'}`);
console.log(`Jumlah dalam aktiviti.json: ${aktiviti.length}; program.json: ${program.length}`);
