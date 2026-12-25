#!/usr/bin/env node
/**
 * bina-yuran.mjs — jana bahagian statik halaman yuran daripada data/yuran.json.
 *
 * Satu sumber kebenaran: semua angka, bank dan kaedah bayaran diedit dalam
 * data/yuran.json sahaja; halaman pages/yuran.html dijana semula daripada fail
 * itu. Skrip ini juga menyemak jumlah setiap pakej dan jumlah keseluruhan
 * supaya angka yang bercanggah gagal sebelum diterbitkan.
 *
 * Bahagian yang dijana (di antara penanda <!-- statik:NAMA:mula --> dan
 * <!-- statik:NAMA:tamat -->):
 *   yuran-ringkasan   pages/yuran.html  nota skop + jumlah A+B setiap tahun
 *   yuran-pakej-a     pages/yuran.html  jadual Pakej A (Bahagian A)
 *   yuran-pakej-b     pages/yuran.html  jadual Pakej B (Bahagian B)
 *   yuran-bayaran     pages/yuran.html  akaun bank + kaedah bayaran
 *   yuran-nota        pages/yuran.html  catatan + sumber
 *
 * Penggunaan:
 *   node tools/bina-yuran.mjs           tulis semula halaman
 *   node tools/bina-yuran.mjs --semak   gagal jika halaman tidak selaras
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAIL_DATA = path.join(AKAR, 'data', 'yuran.json');
const FAIL_HALAMAN = path.join(AKAR, 'pages', 'yuran.html');
const SEMAK_SAHAJA = process.argv.includes('--semak');

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
  });
}

function rupiah(nilai) {
  return `RM${Number(nilai).toFixed(2)}`;
}

/** Sahkan jumlah pakej dan jumlah A+B daripada item. */
function sahkan(data) {
  const kunci = data.tahun_tahun.map((t) => t.kunci);
  const [a, b] = data.bahagian;

  for (const bahagian of data.bahagian) {
    for (const k of kunci) {
      const jumlahItem = bahagian.item.reduce((jumlah, item) => jumlah + (item.nilai[k] ?? 0), 0);
      if (jumlahItem !== bahagian.jumlah[k]) {
        throw new Error(
          `${bahagian.kod} ${k}: jumlah item ${jumlahItem} tidak sepadan dengan jumlah ${bahagian.jumlah[k]}`
        );
      }
    }
  }

  for (const k of kunci) {
    const jumlahAB = a.jumlah[k] + b.jumlah[k];
    if (jumlahAB !== data.jumlah_keseluruhan[k]) {
      throw new Error(
        `Jumlah A+B ${k}: ${jumlahAB} tidak sepadan dengan jumlah keseluruhan ${data.jumlah_keseluruhan[k]}`
      );
    }
  }
}

function janaRingkasan(data) {
  const [a, b] = data.bahagian;
  const item = data.tahun_tahun
    .map(
      (t) => `  <li class="yuran-ringkasan__item">
    <span class="yuran-ringkasan__label">${esc(t.label)}</span>
    <strong class="yuran-ringkasan__nilai">${esc(rupiah(data.jumlah_keseluruhan[t.kunci]))}</strong>
    <span class="yuran-ringkasan__pecahan">${esc(a.kod)} ${esc(rupiah(a.jumlah[t.kunci]))} + ${esc(b.kod)} ${esc(rupiah(b.jumlah[t.kunci]))}</span>
  </li>`
    )
    .join('\n');

  return `<div class="notice yuran-skop" role="note">
  <p>${esc(data.skop)}</p>
</div>
<ul class="yuran-ringkasan">
${item}
</ul>`;
}

function janaJadual(data, bahagian) {
  const tahun = data.tahun_tahun;
  const kepalaTahun = tahun
    .map((t) => `        <th scope="col" class="yuran-table__nombor">${esc(t.label)}</th>`)
    .join('\n');

  const baris = bahagian.item
    .map((item) => {
      const sel = tahun
        .map((t) => {
          const nilai = item.nilai[t.kunci];
          const teks =
            nilai === null || nilai === undefined
              ? '<span class="yuran-table__kosong" aria-label="Tiada">–</span>'
              : esc(rupiah(nilai));
          return `        <td class="yuran-table__nombor">${teks}</td>`;
        })
        .join('\n');
      const nota = item.nota ? `<span class="yuran-table__nota">${esc(item.nota)}</span>` : '';
      return `      <tr>
        <td class="yuran-table__bil">${esc(item.bil)}</td>
        <th scope="row">${esc(item.nama)}${nota}</th>
${sel}
      </tr>`;
    })
    .join('\n');

  const jumlah = tahun
    .map(
      (t) =>
        `        <td class="yuran-table__nombor">${esc(rupiah(bahagian.jumlah[t.kunci]))}</td>`
    )
    .join('\n');

  const catatan = (bahagian.catatan || [])
    .map((teks) => `<p class="note-small">${esc(teks)}</p>`)
    .join('\n');

  return `<div class="table-wrap yuran-jadual" tabindex="0" role="region" aria-label="Jadual ${esc(bahagian.kod)} — ${esc(bahagian.tajuk)}">
  <table class="data-table yuran-table">
    <caption>${esc(bahagian.kod)} — ${esc(bahagian.tajuk)}. Nilai dalam Ringgit Malaysia (RM).</caption>
    <thead>
      <tr>
        <th scope="col" class="yuran-table__bil">Bil.</th>
        <th scope="col">Perkara</th>
${kepalaTahun}
      </tr>
    </thead>
    <tbody>
${baris}
    </tbody>
    <tfoot>
      <tr class="yuran-table__jumlah">
        <th scope="row" colspan="2">Jumlah ${esc(bahagian.kod)}</th>
${jumlah}
      </tr>
    </tfoot>
  </table>
</div>
${catatan}`;
}

function janaBayaran(data) {
  const { bank, kaedah, bukti } = data.bayaran;
  const kaedahItem = kaedah
    .map(
      (k) =>
        `    <li><strong>${esc(k.nama)}</strong><span>${esc(k.keterangan)}</span></li>`
    )
    .join('\n');

  return `<div class="yuran-bayaran">
  <div class="yuran-bank">
    <p class="yuran-bank__eyebrow">Pindahan atas talian / Online</p>
    <h3 class="yuran-bank__nama">${esc(bank.nama)}</h3>
    <dl class="yuran-bank__butiran">
      <div class="yuran-bank__baris">
        <dt>No. akaun</dt>
        <dd class="yuran-bank__akaun-baris">
          <span class="yuran-bank__akaun">${esc(bank.no_akaun)}</span>
          <button type="button" class="yuran-salin" data-yuran-salin="${esc(bank.no_akaun)}" aria-label="Salin nombor akaun ${esc(bank.no_akaun)}">Salin</button>
        </dd>
      </div>
      <div class="yuran-bank__baris">
        <dt>Nama pemegang akaun</dt>
        <dd class="yuran-bank__pemegang">${esc(bank.pemegang)}</dd>
      </div>
    </dl>
    <p class="yuran-bank__bukti">${esc(bukti)}</p>
    <p class="visually-hidden" data-yuran-status role="status" aria-live="polite"></p>
  </div>
  <div class="yuran-kaedah">
    <h3>Kaedah bayaran</h3>
    <ul class="yuran-kaedah__list">
${kaedahItem}
    </ul>
  </div>
</div>`;
}

function janaNota(data) {
  const catatan = (data.catatan || []).map((teks) => `  <p>${esc(teks)}</p>`).join('\n');
  return `<div class="source-note">
  <p><strong>Sumber:</strong> ${esc(data.sumber)}</p>
  <p><strong>Skop tahun:</strong> ${esc(data.skop)}</p>
${catatan}
</div>`;
}

function gantiBahagian(html, nama, kandungan, indent) {
  const corak = new RegExp(
    `(<!-- statik:${nama}:mula -->)[\\s\\S]*?(<!-- statik:${nama}:tamat -->)`
  );
  if (!corak.test(html)) throw new Error(`Penanda "statik:${nama}" tidak dijumpai.`);
  const berindent = kandungan
    .split('\n')
    .map((baris) => (baris ? indent + baris : baris))
    .join('\n');
  return html.replace(corak, (_, mula, tamat) => `${mula}\n${berindent}\n${indent}${tamat}`);
}

async function utama() {
  const data = JSON.parse(await readFile(FAIL_DATA, 'utf8'));
  sahkan(data);

  const asal = await readFile(FAIL_HALAMAN, 'utf8');
  const [a, b] = data.bahagian;
  let html = asal;
  html = gantiBahagian(html, 'yuran-ringkasan', janaRingkasan(data), '      ');
  html = gantiBahagian(html, 'yuran-pakej-a', janaJadual(data, a), '        ');
  html = gantiBahagian(html, 'yuran-pakej-b', janaJadual(data, b), '      ');
  html = gantiBahagian(html, 'yuran-bayaran', janaBayaran(data), '        ');
  html = gantiBahagian(html, 'yuran-nota', janaNota(data), '      ');

  if (html === asal) {
    console.log(`Halaman yuran sudah terkini (${data.tajuk}). Tiada perubahan.`);
    return;
  }

  if (SEMAK_SAHAJA) {
    console.error('LAPUK: pages/yuran.html tidak selaras dengan data/yuran.json. Jalankan "node tools/bina-yuran.mjs".');
    process.exitCode = 1;
    return;
  }

  await writeFile(FAIL_HALAMAN, html, 'utf8');
  console.log('Dikemas kini: pages/yuran.html');
}

utama().catch((ralat) => {
  console.error('Gagal:', ralat.message);
  process.exitCode = 1;
});
