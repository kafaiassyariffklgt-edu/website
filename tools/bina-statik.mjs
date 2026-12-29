#!/usr/bin/env node
/**
 * bina-statik.mjs — jana senarai program statik dalam HTML daripada data/aktiviti.json.
 *
 * Mengapa: senarai program dahulu hanya wujud selepas JavaScript berjalan, jadi
 * pelayar tanpa JavaScript dan robot enjin carian tidak nampak takwim sekolah.
 * Skrip ini menulis kad program terus ke dalam HTML (progressive enhancement).
 * JavaScript (js/modules/aktiviti.js) kemudian hanya menapis program yang sudah
 * berlalu, menyerlahkan program terdekat dan menukar fasa mengikut tarikh hari ini.
 *
 * Markup kad mesti sepadan dengan renderCard() dalam js/modules/aktiviti.js:
 * stub tarikh, pil fasa (akan-datang / sedang-berlangsung / selepas), penanda
 * "Terdekat" dan kelas .program-card.
 *
 * Bahagian yang dijana (di antara penanda <!-- statik:NAMA:mula --> dan
 * <!-- statik:NAMA:tamat -->):
 *   program-seterusnya  index.html          4 program disahkan terdekat
 *   senarai-program     pages/program.html  semua program (terbaru dahulu)
 *   jadual-takwim       pages/takwim.html   semua program ikut tahun (terkini dahulu), Januari–Disember
 *
 * Penggunaan:
 *   node tools/bina-statik.mjs           tulis perubahan ke fail
 *   node tools/bina-statik.mjs --semak   semak sahaja (kod keluar 1 jika lapuk)
 *
 * Jalankan semula setiap kali data/aktiviti.json berubah, dan sebelum terbitan,
 * kerana "program seterusnya" bergantung pada tarikh hari ini.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEMAK_SAHAJA = process.argv.includes('--semak');

const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

const FASA = {
  'akan-datang': 'Akan datang',
  'sedang-berlangsung': 'Sedang berlangsung',
  selepas: 'Selepas program',
};

function esc(nilai = '') {
  return String(nilai).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}

function tarikhHariIni() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' });
}

function pecahTarikh(iso) {
  const [tahun, bulan, hari] = String(iso || '').split('-').map(Number);
  if (!tahun || !bulan || !hari) return null;
  return { tahun, bulan, hari };
}

function tarikhTamat(item) {
  const mula = String(item?.tarikh || '');
  const tamat = String(item?.tarikh_tamat || '');
  return tamat && mula && tamat >= mula ? tamat : mula;
}

function formatTarikhJulat(mula, tamat) {
  if (!mula) return 'Tarikh belum disahkan';
  const a = pecahTarikh(mula);
  const b = pecahTarikh(tamat || mula);
  if (!a) return String(mula);
  if (!b || (a.tahun === b.tahun && a.bulan === b.bulan && a.hari === b.hari)) {
    return `${a.hari} ${BULAN[a.bulan - 1]} ${a.tahun}`;
  }
  if (a.tahun === b.tahun && a.bulan === b.bulan) {
    return `${a.hari}–${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
  }
  if (a.tahun === b.tahun) {
    return `${a.hari} ${BULAN[a.bulan - 1]} – ${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
  }
  return `${a.hari} ${BULAN[a.bulan - 1]} ${a.tahun} – ${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
}

function stubTarikh(mula, tamat) {
  const a = pecahTarikh(mula);
  if (!a) return { hari: '—', bulan: 'Tarikh', tahun: 'belum' };
  const b = pecahTarikh(tamat) || a;
  let hari;
  let bulan;
  if (a.bulan === b.bulan && a.tahun === b.tahun) {
    hari = a.hari === b.hari ? String(a.hari) : `${a.hari}–${b.hari}`;
    bulan = BULAN_PENDEK[b.bulan - 1];
  } else if (a.tahun === b.tahun) {
    hari = `${a.hari}–${b.hari}`;
    bulan = `${BULAN_PENDEK[a.bulan - 1]}–${BULAN_PENDEK[b.bulan - 1]}`;
  } else {
    hari = String(a.hari);
    bulan = `${BULAN_PENDEK[a.bulan - 1]} ${String(a.tahun).slice(2)}`;
  }
  return { hari, bulan, tahun: String(b.tahun) };
}

function fasaProgram(item, hariIni = tarikhHariIni()) {
  if (!item?.tarikh) return null;
  if (item.status_program === 'selesai') return 'selepas';
  if (hariIni < item.tarikh) return 'akan-datang';
  if (hariIni <= tarikhTamat(item)) return 'sedang-berlangsung';
  return 'selepas';
}

/** Imej tempatan sahaja; awalan laluan mengikut lokasi halaman. */
function imejTempatan(src, awalan) {
  const laluan = String(src || '').replaceAll('\\', '/');
  if (!laluan || laluan.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(laluan)) return '';
  if (laluan.split('/').includes('..')) return '';
  return `${awalan}${laluan}`;
}

/**
 * Baca dimensi asal imej (WebP/PNG/JPEG/SVG) terus daripada fail supaya kad
 * program boleh memaparkan atribut width/height dan mengelak lonjakan susun atur
 * (CLS). Pulangkan null jika format tidak dikenali atau fail tiada.
 */
function dimensiImej(src) {
  try {
    const buf = readFileSync(path.join(AKAR, src));
    const ext = path.extname(src).toLowerCase();
    if (ext === '.svg') {
      const teks = buf.toString('utf8', 0, Math.min(buf.length, 800));
      const vb = teks.match(/viewBox=["']\s*[-\d.]+\s+[-\d.]+\s+([\d.]+)\s+([\d.]+)\s*["']/i);
      if (vb) return { lebar: Math.round(Number(vb[1])), tinggi: Math.round(Number(vb[2])) };
      const w = teks.match(/\bwidth=["']([\d.]+)/i);
      const h = teks.match(/\bheight=["']([\d.]+)/i);
      if (w && h) return { lebar: Math.round(Number(w[1])), tinggi: Math.round(Number(h[1])) };
      return null;
    }
    if (ext === '.webp' && buf.length >= 30) {
      const jenis = buf.toString('ascii', 12, 16);
      if (jenis === 'VP8 ') {
        return { lebar: buf.readUInt16LE(26) & 0x3fff, tinggi: buf.readUInt16LE(28) & 0x3fff };
      }
      if (jenis === 'VP8L') {
        const b = buf.readUInt32LE(21);
        return { lebar: (b & 0x3fff) + 1, tinggi: ((b >> 14) & 0x3fff) + 1 };
      }
      if (jenis === 'VP8X' && buf.length >= 30) {
        return { lebar: 1 + buf.readUIntLE(24, 3), tinggi: 1 + buf.readUIntLE(27, 3) };
      }
      return null;
    }
    if (ext === '.png' && buf.length >= 24) {
      return { lebar: buf.readUInt32BE(16), tinggi: buf.readUInt32BE(20) };
    }
    if ((ext === '.jpg' || ext === '.jpeg') && buf.length > 4) {
      let i = 2;
      while (i + 9 < buf.length) {
        if (buf[i] !== 0xff) { i += 1; continue; }
        const penanda = buf[i + 1];
        if (penanda >= 0xc0 && penanda <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(penanda)) {
          return { tinggi: buf.readUInt16BE(i + 5), lebar: buf.readUInt16BE(i + 7) };
        }
        if (penanda === 0xd8 || (penanda >= 0xd0 && penanda <= 0xd9)) { i += 2; continue; }
        i += 2 + buf.readUInt16BE(i + 2);
      }
    }
  } catch {
    /* fail tiada atau tidak dapat dibaca — biarkan tanpa dimensi */
  }
  return null;
}

function pilFasa(item, hariIni, fasa) {
  if (item.status !== 'disahkan') {
    return '<span class="status-pill status-pill--draf">Cadangan</span>';
  }
  if (!fasa) return '';
  return `<span class="phase-pill phase-pill--${fasa}">${esc(FASA[fasa])}</span>`;
}

function kadProgram(item, { awalan, pautanProgram, terdekat, hariIni }) {
  const slug = item.slug || item.id || '';
  const url = `${pautanProgram}?slug=${encodeURIComponent(slug)}`;
  const disahkan = item.status === 'disahkan';
  const fasa = fasaProgram(item, hariIni);
  const tamat = tarikhTamat(item);
  const stub = stubTarikh(item.tarikh, tamat);
  const gambar = Array.isArray(item.gambar)
    ? item.gambar.find((g) => g && typeof g.src === 'string' && typeof g.alt === 'string')
    : null;
  const src = gambar ? imejTempatan(gambar.src, awalan) : '';
  const dimensi = src ? dimensiImej(gambar.src) : null;
  const attrDimensi = dimensi ? ` width="${dimensi.lebar}" height="${dimensi.tinggi}"` : '';

  const media = src
    ? `<section class="card__media program-card__media">
      <img src="${esc(src)}"${attrDimensi} alt="${esc(gambar.alt)}" loading="lazy" decoding="async">
    </section>`
    : '';

  const flag = terdekat ? '<span class="program-card__flag">Terdekat</span>' : '';
  const tarikh = item.tarikh
    ? `<time datetime="${esc(item.tarikh)}">${esc(formatTarikhJulat(item.tarikh, tamat))}</time>`
    : '<span>Tarikh belum disahkan</span>';
  const dataFasa = disahkan && fasa ? ` data-fasa="${esc(fasa)}"` : '';

  return `<article class="card program-card${terdekat ? ' is-nearest' : ''}" data-tarikh="${esc(item.tarikh || '')}" data-tamat="${esc(tamat || '')}"${dataFasa}>
${flag || media ? `    ${flag}${media}\n` : ''}    <section class="program-card__row">
      <section class="program-card__stub" aria-hidden="true">
        <span class="program-card__day">${esc(stub.hari)}</span>
        <span class="program-card__month">${esc(stub.bulan)}</span>
        <span class="program-card__year">${esc(stub.tahun)}</span>
      </section>
      <section class="card__body program-card__body">
        <section class="program-card__meta">
          ${tarikh}
          ${item.kategori ? `<span class="card__tag">${esc(item.kategori)}</span>` : ''}
        </section>
        <h3 class="program-card__title"><a href="${esc(url)}">${esc(item.tajuk || '')}</a></h3>
        <p class="program-card__summary">${esc(item.ringkas || '')}</p>${
          item.lokasi
            ? `\n        <p class="program-card__place"><span class="visually-hidden">Lokasi: </span>${esc(item.lokasi)}</p>`
            : ''
        }
        <section class="program-card__foot">
          ${pilFasa(item, hariIni, fasa)}
          <a class="card__link" href="${esc(url)}">Lihat butiran</a>
        </section>
      </section>
    </section>
  </article>`;
}

function programAkanDatang(items, hariIni) {
  return items
    .filter(
      (i) =>
        i.status === 'disahkan' &&
        i.status_program !== 'selesai' &&
        i.tarikh &&
        (tarikhTamat(i) || i.tarikh) >= hariIni
    )
    .sort((a, b) => a.tarikh.localeCompare(b.tarikh));
}

function janaSeterusnya(items, hariIni) {
  const akan = programAkanDatang(items, hariIni)
    .filter((i) => !i.sorotan)
    .slice(0, 4);
  const pilihan = { awalan: '', pautanProgram: 'pages/program.html', hariIni };
  if (!akan.length) {
    return '<p class="empty">Tiada program akan datang dalam data awam buat masa ini. ' +
      'Sila semak halaman <a href="pages/program.html">Program</a> untuk kalendar penuh.</p>';
  }
  return akan.map((item, n) => kadProgram(item, { ...pilihan, terdekat: n === 0 })).join('\n          ');
}

function janaSenarai(items, hariIni) {
  const susunan = [...items].sort((a, b) => String(b.tarikh || '').localeCompare(String(a.tarikh || '')));
  const terdekat = programAkanDatang(items, hariIni)[0];
  const pilihan = { awalan: '../', pautanProgram: 'program.html', hariIni };
  if (!susunan.length) return '<p class="empty">Belum ada program untuk dipaparkan.</p>';
  return susunan
    .map((item) => kadProgram(item, { ...pilihan, terdekat: Boolean(terdekat && item.id === terdekat.id) }))
    .join('\n          ');
}

/* --------------------------------------------------------------------------
   Jadual takwim penuh (mesti sepadan dengan barisJadual() dalam
   js/modules/takwim.js; JavaScript menggantikan baris ini dengan versi
   yang menapis mengikut fasa dan kategori).
   -------------------------------------------------------------------------- */

function namaHari(iso) {
  const t = pecahTarikh(iso);
  if (!t) return '';
  return ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'][
    new Date(Date.UTC(t.tahun, t.bulan - 1, t.hari)).getUTCDay()
  ] || '';
}

function barisJadual(item, hariIni) {
  const fasa = item.status === 'disahkan' ? fasaProgram(item, hariIni) : 'draf';
  const slug = item.slug || item.id || '';
  const url = `program.html?slug=${encodeURIComponent(slug)}`;
  const tamat = tarikhTamat(item) || item.tarikh;
  const tarikhTeks = formatTarikhJulat(item.tarikh, tamat);
  const hariTeks =
    item.tarikh === tamat
      ? namaHari(item.tarikh)
      : `${namaHari(item.tarikh)} - ${namaHari(tamat)}`;
  const masaHtml =
    [item.masa, item.lokasi]
      .filter((nilai) => typeof nilai === 'string' && nilai.trim())
      .map((nilai) => esc(nilai))
      .join('<br>') || '<span class="takwim-muted">Belum disahkan</span>';
  return `<tr data-tarikh="${esc(item.tarikh)}" data-kategori="${esc(item.kategori || '')}" data-fasa="${esc(fasa)}">
    <td data-label="Tarikh"><time datetime="${esc(item.tarikh)}">${esc(tarikhTeks)}</time></td>
    <td data-label="Hari">${esc(hariTeks)}</td>
    <td data-label="Program">
      <a class="takwim-table__link" href="${esc(url)}">${esc(item.tajuk || '')}</a>
      ${item.ringkas ? `<span class="takwim-table__ringkas">${esc(item.ringkas)}</span>` : ''}
    </td>
    <td data-label="Kategori">${item.kategori ? `<span class="card__tag">${esc(item.kategori)}</span>` : '-'}</td>
    <td data-label="Masa &amp; lokasi" class="takwim-table__masa">${masaHtml}</td>
    <td data-label="Fasa">${pilFasa(item, hariIni, fasa)}</td>
    <td data-label="Butiran" class="takwim-table__action"><a class="card__link" href="${esc(url)}">Butiran<span class="visually-hidden"> ${esc(item.tajuk || '')}</span></a></td>
  </tr>`;
}

function janaJadual(items, hariIni) {
  const susunan = items
    .filter((item) => item && item.tarikh)
    .sort(
      (a, b) =>
        String(b.tarikh).slice(0, 4).localeCompare(String(a.tarikh).slice(0, 4)) ||
        String(a.tarikh).localeCompare(String(b.tarikh)) ||
        String(tarikhTamat(a)).localeCompare(String(tarikhTamat(b))) ||
        String(a.tajuk || '').localeCompare(String(b.tajuk || ''), 'ms')
    );
  if (!susunan.length) {
    return '<tr class="takwim-table__kosong"><td colspan="7">Tiada program sepadan dengan penapis yang dipilih.</td></tr>';
  }
  return susunan.map((item) => barisJadual(item, hariIni)).join('\n          ');
}

function gantiBahagian(html, nama, kandungan) {
  const corak = new RegExp(
    `(<!-- statik:${nama}:mula -->)[\\s\\S]*?(<!-- statik:${nama}:tamat -->)`
  );
  if (!corak.test(html)) throw new Error(`Penanda "statik:${nama}" tidak dijumpai.`);
  return html.replace(corak, (_, mula, tamat) => `${mula}\n          ${kandungan}\n          ${tamat}`);
}

async function proses(fail, bahagian, jana, items, hariIni) {
  const laluan = path.join(AKAR, fail);
  const asal = await readFile(laluan, 'utf8');
  const baru = gantiBahagian(asal, bahagian, jana(items, hariIni));
  return { fail, laluan, asal, baru, berubah: asal !== baru };
}

async function utama() {
  const data = JSON.parse(await readFile(path.join(AKAR, 'data', 'aktiviti.json'), 'utf8'));
  const items = data.filter((i) => i && i.status !== 'ditarik');
  const hariIni = tarikhHariIni();

  const hasil = await Promise.all([
    proses('index.html', 'program-seterusnya', janaSeterusnya, items, hariIni),
    proses('pages/program.html', 'senarai-program', janaSenarai, items, hariIni),
    proses('pages/takwim.html', 'jadual-takwim', janaJadual, items, hariIni),
  ]);

  const lapuk = hasil.filter((h) => h.berubah).map((h) => h.fail);
  if (!lapuk.length) {
    console.log(`Senarai statik sudah terkini (${hariIni}). Tiada perubahan.`);
    return;
  }
  if (SEMAK_SAHAJA) {
    console.error(`LAPUK: ${lapuk.join(', ')}. Jalankan "node tools/bina-statik.mjs".`);
    process.exitCode = 1;
    return;
  }
  await Promise.all(hasil.filter((h) => h.berubah).map((h) => writeFile(h.laluan, h.baru, 'utf8')));
  console.log(`Dikemas kini: ${lapuk.join(', ')} (tarikh rujukan ${hariIni}).`);
}

utama().catch((ralat) => {
  console.error('Gagal:', ralat.message);
  process.exitCode = 1;
});
