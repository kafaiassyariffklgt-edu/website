#!/usr/bin/env node
/**
 * program.mjs - alat tempatan tambah/kemas program tanpa AI atau LLM.
 *
 * Aliran penuh (deterministik, tiada pakej luar):
 *   tambah  cipta program/<slug>/{program,semasa,laporan}.json dan entri
 *           data/aktiviti.json, selaras statistik + konteks bot, jana HTML
 *           statik dan jalankan semakan laman.
 *   kemas   kemas kini program sedia ada (medan, tarikh, gambar,
 *           semasa/laporan melalui --dari fail.json).
 *   bina    selaras statistik/index (termasuk semua sorotan tarikh terkini) dan
 *           jana semula semua bahagian statik.
 *   semak   jalankan semakan penuh (bina --semak, konteks, check-site, motion).
 *   senarai papar senarai program.
 *
 * Contoh:
 *   node tools/program.mjs tambah
 *   node tools/program.mjs tambah --tajuk "Program Motivasi 2027" \
 *     --tarikh 2027-03-01 --kategori Kursus --ringkas "..." \
 *     --slug program-motivasi-2027
 *   node tools/program.mjs tambah --dari spesifikasi-program.json
 *   node tools/program.mjs tambah --dari spesifikasi.json --gambar \
 *     assets/img/sorotan/program-2027.svg
 *   node tools/program.mjs semak
 *
 * Sorotan program dipilih automatik: SEMUA program disahkan dengan tarikh sah
 * (tarikh mula menurun) digunakan untuk slaid, indeks dan pemilih di index.html.
 * Tiada had bilangan; tiada penanda manual diperlukan.
 *
 * Spesifikasi --dari (fail JSON): medan aktiviti/program di peringkat atas
 * (tajuk, slug, tarikh, tarikh_tamat/tamat, kategori, status, ringkas, caption,
 * pengenalan, masa, lokasi, penganjur, sasaran, sumber, gambar[{src,alt,kapsyen}],
 * laporan), pilihan "program" untuk medan lanjutan program.json
 * (tema, peserta, slot, tindakan, tentatif, tentatif_nota, nota), "semasa"
 * untuk menindih semasa.json, dan "laporanJson" untuk menindih laporan.json.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import readline from 'node:readline/promises';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const F = {
  aktiviti: path.join(AKAR, 'data', 'aktiviti.json'),
  statistik: path.join(AKAR, 'data', 'statistik.json'),
  site: path.join(AKAR, 'data', 'site.json'),
  konteks: path.join(AKAR, 'data', 'chatbot-kontekst.json'),
  index: path.join(AKAR, 'index.html'),
  programDir: path.join(AKAR, 'program'),
};
const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const BANTU = `Penggunaan: node tools/program.mjs <arahan> [pilihan]

Arahan:
  tambah [pilihan]        Cipta program baharu (wizard jika tiada argumen)
  kemas <slug> [pilihan]  Kemas kini program sedia ada
  bina                    Jana semula statistik, sorotan dan HTML statik
  semak                   Semak keselarasan data, bina --semak, check-site & motion
  senarai                 Papar senarai program

Pilihan tambah/kemas:
  --dari <fail.json>      Baca medan daripada fail JSON
  --tajuk, --slug, --kategori, --status (disahkan|draf)
  --tarikh YYYY-MM-DD, --tamat YYYY-MM-DD
  --ringkas, --caption, --pengenalan, --masa, --lokasi
  --penganjur, --sasaran, --sumber, --tema
  --gambar <laluan-relatif-akar>, --alt, --kapsyen   (gambar kad/sorotan)
  --kehadiran, --petikan, --petikan-oleh, --anyflip-url
  --draf                  Sama seperti --status draf
  --dry-run               Tunjuk perubahan tanpa menulis fail
  --tanpa-semak           Langkau check-site/check-motion selepas tambah/kemas
  --push                  Commit & push melalui push.js (repo mesti bersih dahulu)
`;
const BOLEAN = new Set([
  'draf', 'push', 'dry-run', 'tanpa-semak',
  'bantuan', 'help', 'tanpa-interaktif',
]);
const FLAG_MEDAN = {
  tajuk: 'tajuk', kategori: 'kategori', status: 'status', tarikh: 'tarikh',
  tamat: 'tamat', ringkas: 'ringkas', caption: 'caption',
  pengenalan: 'pengenalan', masa: 'masa', lokasi: 'lokasi',
  penganjur: 'penganjur', sasaran: 'sasaran', sumber: 'sumber', slug: 'slug',
  tema: 'tema', 'anyflip-url': 'anyflipUrl', kehadiran: 'kehadiran',
  petikan: 'petikan', 'petikan-oleh': 'petikan_oleh', 'laporan-url': 'laporan',
  id: 'id',
};

function esc(s = '') {
  return String(s).replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]
  ));
}
function escAttr(s = '') {
  return esc(s).replace(/\n/g, '&#10;');
}
function isObj(v) {
  return Boolean(v) && typeof v === 'object' && !Array.isArray(v);
}
function gabung(asas, ubah) {
  const out = structuredClone(asas ?? {});
  if (!isObj(ubah)) return out;
  for (const [k, v] of Object.entries(ubah)) {
    if (v === undefined) continue;
    out[k] = isObj(v) && isObj(out[k]) ? gabung(out[k], v) : structuredClone(v);
  }
  return out;
}
async function bacaJson(fail) {
  return JSON.parse((await readFile(fail, 'utf8')).replace(/^\uFEFF/, ''));
}
async function tulisJson(fail, data) {
  await writeFile(fail, `${JSON.stringify(data, null, 2)}\n`, 'utf8');
}
function hariIni() {
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' });
}
function pecahTarikh(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso ?? ''));
  if (!m) return null;
  const [tahun, bulan, hari] = m.slice(1).map(Number);
  const d = new Date(Date.UTC(tahun, bulan - 1, hari));
  if (d.getUTCFullYear() !== tahun || d.getUTCMonth() !== bulan - 1 || d.getUTCDate() !== hari) return null;
  return { tahun, bulan, hari };
}
function wajibTarikh(nilai, nama) {
  const teks = String(nilai ?? '').trim();
  if (!pecahTarikh(teks)) throw new Error(`${nama} mesti tarikh sah YYYY-MM-DD: ${nilai ?? '(kosong)'}`);
  return teks;
}
function formatTarikh(iso) {
  const p = pecahTarikh(iso);
  return p ? `${p.hari} ${BULAN[p.bulan - 1]} ${p.tahun}` : String(iso ?? '');
}
function formatTarikhHari(iso) {
  const p = pecahTarikh(iso);
  if (!p) return formatTarikh(iso);
  const hari = HARI[new Date(Date.UTC(p.tahun, p.bulan - 1, p.hari)).getUTCDay()];
  return `${formatTarikh(iso)} (${hari})`;
}
function formatTarikhHariJulat(mula, tamat) {
  const a = pecahTarikh(mula);
  const b = pecahTarikh(tamat || mula);
  if (!a) return formatTarikh(mula);
  const hariA = HARI[new Date(Date.UTC(a.tahun, a.bulan - 1, a.hari)).getUTCDay()];
  if (!b || (a.tahun === b.tahun && a.bulan === b.bulan && a.hari === b.hari)) {
    return `${formatTarikh(mula)} (${hariA})`;
  }
  const hariB = HARI[new Date(Date.UTC(b.tahun, b.bulan - 1, b.hari)).getUTCDay()];
  const teks = a.tahun === b.tahun && a.bulan === b.bulan
    ? `${a.hari}–${formatTarikh(tamat)}`
    : `${formatTarikh(mula)} – ${formatTarikh(tamat)}`;
  return `${teks} (${hariA} & ${hariB})`;
}
function wajibTeks(nilai, nama) {
  const teks = String(nilai ?? '').trim();
  if (!teks) throw new Error(`Medan '${nama}' wajib diisi.`);
  return teks;
}
function slugify(teks) {
  return String(teks ?? '')
    .normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}
function pilihanArgv(argv) {
  const posisi = [];
  const pilihan = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      posisi.push(a);
      continue;
    }
    const eq = a.indexOf('=');
    const k = eq === -1 ? a.slice(2) : a.slice(2, eq);
    if (eq !== -1) {
      pilihan[k] = a.slice(eq + 1);
    } else if (BOLEAN.has(k)) {
      pilihan[k] = true;
    } else if (argv[i + 1] !== undefined && !argv[i + 1].startsWith('--')) {
      pilihan[k] = argv[i + 1];
      i += 1;
    } else {
      pilihan[k] = true;
    }
  }
  return { posisi, pilihan };
}
async function bacaSpesimen(pilihan) {
  let spec = {};
  if (pilihan.dari !== undefined) {
    if (pilihan.dari === true) throw new Error('--dari memerlukan laluan fail JSON.');
    const fail = path.resolve(process.cwd(), String(pilihan.dari));
    const data = await bacaJson(fail);
    if (!isObj(data)) throw new Error(`--dari ${pilihan.dari}: kandungan mesti objek JSON.`);
    spec = data;
  }
  for (const [flag, medan] of Object.entries(FLAG_MEDAN)) {
    if (pilihan[flag] !== undefined && pilihan[flag] !== true) spec[medan] = String(pilihan[flag]);
  }
  if (pilihan.draf === true) spec.status = 'draf';
  if (pilihan.gambar !== undefined) {
    if (pilihan.gambar === true) throw new Error('--gambar memerlukan laluan fail.');
    spec.gambar = pilihan.gambar;
    spec._gambarFlag = true;
  }
  if (pilihan.alt !== undefined && pilihan.alt !== true) spec.alt = String(pilihan.alt);
  if (pilihan.kapsyen !== undefined && pilihan.kapsyen !== true) spec.kapsyen = String(pilihan.kapsyen);
  return spec;
}
function normalisasiGambar(spec, tajuk) {
  let arr = spec.gambar;
  if (arr === undefined || arr === null || arr === '') return [];
  const altLalai = `Poster grafik ${tajuk} - KAFAI As-Syariff Telok Datok.`;
  if (typeof arr === 'string') arr = [{ src: arr, alt: spec.alt, kapsyen: spec.kapsyen }];
  if (!Array.isArray(arr)) throw new Error("'gambar' mesti senarai {src, alt, kapsyen} atau laluan fail.");
  return arr.map((g) => {
    const item = typeof g === 'string' ? { src: g } : g;
    if (!isObj(item)) throw new Error('Setiap gambar mesti objek {src, alt, kapsyen}.');
    const src = String(item.src ?? '').trim().replaceAll('\\', '/');
    if (!src) throw new Error('Gambar tiada src.');
    if (src.startsWith('/') || src.startsWith('//') || src.split('/').includes('..') || /^[a-z][a-z0-9+.-]*:/i.test(src)) {
      throw new Error(`Laluan gambar mesti relatif kepada akar laman: ${src}`);
    }
    if (!existsSync(path.join(AKAR, src))) throw new Error(`Fail gambar tidak wujud: ${src}`);
    const alt = String(item.alt ?? spec.alt ?? altLalai).trim() || altLalai;
    const kapsyen = String(item.kapsyen ?? spec.kapsyen ?? alt).trim() || alt;
    return { src, alt, kapsyen };
  });
}
function semasaLalai({ tarikh, tamat }, hariIniIni) {
  const status = hariIniIni < tarikh ? 'belum_mula' : hariIniIni <= tamat ? 'aktif' : 'selesai';
  const catatan = status === 'belum_mula'
    ? 'Ruang laporan semasa akan dikemas kini sepanjang program berlangsung.'
    : status === 'aktif'
      ? 'Program sedang berlangsung. Kemas kini semasa akan diterbitkan dari semasa ke semasa.'
      : 'Tiada kemas kini semasa direkodkan dalam data awam.';
  return { status, dikemaskini: hariIniIni, ringkasan: '', catatan, kemas_kini: [], slot: [] };
}
function laporanLalai({ tamat }, hariIniIni) {
  return {
    status: 'belum',
    dikemaskini: hariIniIni,
    catatan: hariIniIni > tamat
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
function medanProgramLanjutan(spec) {
  const out = {};
  const sumber = isObj(spec.program) ? spec.program : {};
  const calon = ['tema', 'peserta', 'slot', 'tindakan', 'tentatif', 'tentatif_nota', 'nota'];
  for (const k of calon) {
    if (spec[k] !== undefined) out[k] = spec[k];
    if (sumber[k] !== undefined) out[k] = sumber[k];
  }
  return out;
}
function siapkanRekodBaru(spec, aktiviti, hariIniIni) {
  const tajuk = wajibTeks(spec.tajuk, 'tajuk');
  const slug = String(spec.slug || slugify(tajuk)).trim();
  if (!/^[a-z0-9][a-z0-9-]*$/.test(slug)) throw new Error(`Slug tidak sah: ${slug || '(kosong)'}`);
  if (aktiviti.some((i) => i && i.slug === slug)) throw new Error(`Slug sudah wujud dalam data/aktiviti.json: ${slug}`);
  if (existsSync(path.join(F.programDir, slug))) throw new Error(`Folder sudah wujud: program/${slug}`);
  const tarikh = wajibTarikh(spec.tarikh ?? spec.tarikh_mula, 'tarikh');
  const tamat = wajibTarikh(spec.tamat ?? spec.tarikh_tamat ?? tarikh, 'tarikh_tamat');
  if (tamat < tarikh) throw new Error('tarikh_tamat mesti sama atau selepas tarikh.');
  const kategori = wajibTeks(spec.kategori, 'kategori');
  const status = String(spec.status ?? 'disahkan').trim();
  if (!['disahkan', 'draf'].includes(status)) throw new Error("status mesti 'disahkan' atau 'draf'.");
  const ringkas = wajibTeks(spec.ringkas, 'ringkas');
  const caption = String(spec.caption ?? ringkas).trim() || ringkas;
  const pengenalan = String(spec.pengenalan ?? caption).trim() || caption;
  const sumber = String(spec.sumber ?? 'Kalendar program sekolah (data awam).').trim();
  const gambar = normalisasiGambar(spec, tajuk);
  const maxId = aktiviti.reduce((m, i) => Math.max(m, Number.isInteger(i?.id) ? i.id : 0), 0);
  const id = maxId + 1;
  const teks = (k) => {
    const v = spec[k];
    return typeof v === 'string' && v.trim() ? v.trim() : '';
  };
  const entry = {
    id,
    slug,
    tarikh,
    ...(tamat !== tarikh ? { tarikh_tamat: tamat } : {}),
    tajuk,
    kategori,
    status,
    laporan: teks('laporan') || `pages/program.html?slug=${slug}`,
    ringkas,
    caption,
    ...(teks('masa') ? { masa: teks('masa') } : {}),
    ...(teks('lokasi') ? { lokasi: teks('lokasi') } : {}),
    ...(teks('kehadiran') ? { kehadiran: teks('kehadiran') } : {}),
    ...(teks('petikan') ? { petikan: teks('petikan') } : {}),
    ...(teks('petikan_oleh') ? { petikan_oleh: teks('petikan_oleh') } : {}),
    ...(teks('anyflipUrl') ? { anyflipUrl: teks('anyflipUrl') } : {}),
    ...(gambar.length ? { gambar } : {}),
    sumber,
    folder: slug,
  };
  const lanjutan = medanProgramLanjutan(spec);
  const program = {
    slug,
    tajuk,
    ...(teks('tema') ? { tema: teks('tema') } : {}),
    kategori,
    ringkas,
    pengenalan,
    tarikh_mula: tarikh,
    tarikh_tamat: tamat,
    ...(teks('masa') ? { masa: teks('masa') } : {}),
    ...(teks('lokasi') ? { lokasi: teks('lokasi') } : {}),
    ...(teks('penganjur') ? { penganjur: teks('penganjur') } : {}),
    ...(teks('sasaran') ? { sasaran: teks('sasaran') } : {}),
    status,
    ...lanjutan,
    ...(gambar.length ? { gambar } : {}),
    dikemaskini: hariIniIni,
    sumber,
  };
  const semasa = gabung(semasaLalai({ tarikh, tamat }, hariIniIni), isObj(spec.semasa) ? spec.semasa : {});
  const laporan = gabung(
    laporanLalai({ tamat }, hariIniIni),
    isObj(spec.laporanJson) ? spec.laporanJson : isObj(spec.laporan_json) ? spec.laporan_json : {},
  );
  return { entry, program, semasa, laporan };
}
function namaJenama(site) {
  return String(site?.organisasi?.nama_singkat || site?.organisasi?.nama || '').trim();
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
function pautanButiran(rec) {
  const laporan = String(rec?.laporan || '').trim().replace(/^\/+/, '');
  if (laporan) return laporan;
  const slug = String(rec?.slug || rec?.id || '').trim();
  return slug ? `pages/program.html?slug=${encodeURIComponent(slug)}` : 'pages/program.html';
}
function nomborSorotan(n, jumlah) {
  return `${String(n).padStart(2, '0')} / ${String(jumlah).padStart(2, '0')}`;
}
function gambarSorotan(item) {
  const senarai = Array.isArray(item?.sorotanGambar) && item.sorotanGambar.length
    ? item.sorotanGambar
    : item?.gambar;
  return Array.isArray(senarai) ? senarai.filter((g) => g && g.src) : [];
}
function senaraiSorotan(aktiviti) {
  return aktiviti
    .filter((i) => i && i.status === 'disahkan' && pecahTarikh(i.tarikh))
    .sort((a, b) => {
      const tarikh = String(b.tarikh).localeCompare(String(a.tarikh));
      if (tarikh) return tarikh;
      const tamat = String(b.tarikh_tamat || b.tarikh).localeCompare(String(a.tarikh_tamat || a.tarikh));
      if (tamat) return tamat;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
}
function gambarSlideHtml(gambar, index) {
  const posisi = ['is-front', 'is-mid', 'is-back'][Math.min(index, 2)];
  const attr = index === 0 ? 'fetchpriority="high"' : 'loading="lazy"';
  const caption = gambar.kapsyen || gambar.alt || '';
  return `<figure class="sorotan__slide ${posisi}" data-sorotan-slide
                        data-caption="${escAttr(caption)}">
                  <img src="${escAttr(gambar.src)}"
                       width="1080" height="1350" decoding="async" ${attr}
                       draggable="false"
                       alt="${escAttr(gambar.alt || '')}">
                </figure>`;
}
function posterSlideHtml(rec, index, jumlah, jenama) {
  const posisi = ['is-front', 'is-mid', 'is-back'][Math.min(index, 2)];
  const caption = rec.ringkas || rec.caption || rec.tajuk || '';
  const tanggal = formatTarikhHariJulat(rec.tarikh, rec.tarikh_tamat);
  const meta = [rec.kategori, rec.lokasi].filter(Boolean).join(' · ');
  return `<figure class="sorotan__slide ${posisi}" data-sorotan-slide
                        data-caption="${escAttr(caption)}">
                  <div class="sorotan__poster">
                    <div class="sorotan__poster-top">
                      <span class="sorotan__poster-brand">${esc(jenama || '')}</span>
                      <span class="sorotan__poster-tag">Sorotan program</span>
                    </div>
                    <div class="sorotan__poster-main">
                      <span class="sorotan__poster-date">${esc(tanggal)}</span>
                      <strong class="sorotan__poster-title">${esc(rec.tajuk || '')}</strong>
                    </div>
                    <div class="sorotan__poster-foot">
                      <span class="sorotan__poster-meta">${esc(meta)}</span>
                      <span class="sorotan__poster-no" aria-hidden="true">${esc(nomborSorotan(index + 1, jumlah))}</span>
                    </div>
                  </div>
                </figure>`;
}
function kadRelHtml(rec, index, jumlah) {
  const slug = String(rec.slug || rec.id || '');
  const stub = stubTarikh(rec.tarikh, rec.tarikh_tamat);
  const nombor = String(index + 1).padStart(2, '0');
  const semasa = index === 0 ? ' aria-current="true"' : '';
  return `<li>
                  <a class="sorotan__card" href="${escAttr(pautanButiran(rec))}" data-sorotan-item="${escAttr(slug)}"${semasa}>
                    <span class="sorotan__card-stub" aria-hidden="true">
                      <span class="sorotan__card-day">${esc(stub.hari)}</span>
                      <span class="sorotan__card-month">${esc(stub.bulan)}</span>
                      <span class="sorotan__card-year">${esc(stub.tahun)}</span>
                    </span>
                    <span class="sorotan__card-body">
                      <span class="sorotan__card-head">
                        <span class="sorotan__card-tag">${esc(rec.kategori || '')}</span>
                        <span class="sorotan__card-num" aria-hidden="true">${nombor}</span>
                      </span>
                      <span class="sorotan__card-title">${esc(rec.tajuk || '')}</span>
                    </span>
                  </a>
                </li>`;
}
function kemasSorotanHtml(html, aktiviti, jenama) {
  const featured = senaraiSorotan(aktiviti);
  if (!featured.length) {
    return html.replace(/(<section class="sorotan"[^>]*?)(?:\s+hidden)?(\s+data-sorotan>)/, '$1 hidden$2');
  }
  const rec = featured[0];
  const jumlah = featured.length;
  const pad2 = (n) => String(n).padStart(2, '0');
  const paras = String(rec.caption ?? '').trim().split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const lead = String(rec.ringkas ?? '').trim() || paras[0] || '';
  const detail = paras.slice(1, 3).join('\n\n');
  const images = gambarSorotan(rec);
  const utama = images[0] || null;
  const caption = utama
    ? (utama.kapsyen || utama.alt || '')
    : (String(rec.ringkas ?? '').trim() || paras[0] || rec.tajuk || '');
  let out = html.replace(/(<section class="sorotan"[^>]*?)\s+hidden(\s+data-sorotan>)/, '$1$2');
  out = out.replace(/(<section class="sorotan"[^>]*?data-sorotan-brand=")[^"]*(")/,
    (_, a, b) => `${a}${escAttr(jenama || '')}${b}`);
  const ganti = (nama, corak, pengganti) => {
    if (!corak.test(out)) throw new Error(`index.html: corak sorotan '${nama}' tidak dijumpai.`);
    out = out.replace(corak, pengganti);
  };
  ganti('tajuk', /(<h2 class="sorotan__title" id="sorotan-title" data-sorotan-title>)[\s\S]*?(<\/h2>)/,
    (_, a, b) => `${a}${esc(rec.tajuk)}${b}`);
  const tanggal = formatTarikhHariJulat(rec.tarikh, rec.tarikh_tamat);
  ganti('tarikh', /(<time datetime=")[^"]*(" data-sorotan-date>)[\s\S]*?(<\/time>)/,
    (_, a, b, c) => `${a}${escAttr(rec.tarikh || '')}${b}${esc(tanggal)}${c}`);
  const fakta = [
    ['tarikh', '', rec.tarikh ? tanggal : '', '[data-sorotan-date]'],
    ['masa', 'time', rec.masa || '', '[data-sorotan-time]'],
    ['tempat', 'place', rec.lokasi || '', '[data-sorotan-place]'],
    ['kehadiran', 'attendance', rec.kehadiran == null ? '' : String(rec.kehadiran), '[data-sorotan-attendance]'],
  ];
  for (const [kunci, nama, nilai] of fakta) {
    const corakDiv = new RegExp(`(<(?:div|section) class="sorotan__fact" data-sorotan-fact="${kunci}")[^>]*(>)`);
    if (!corakDiv.test(out)) throw new Error(`index.html: data-sorotan-fact="${kunci}" tiada.`);
    out = out.replace(corakDiv, (_, a, b) => `${a}${nilai ? '' : ' hidden'}${b}`);
    if (nama) {
      const corakDd = new RegExp(`(<dd data-sorotan-${nama}>)[\\s\\S]*?(<\\/dd>)`);
      if (!corakDd.test(out)) throw new Error(`index.html: data-sorotan-${nama} tiada.`);
      out = out.replace(corakDd, (_, a, b) => `${a}${esc(nilai)}${b}`);
    }
  }
  ganti('lead', /(<p class="sorotan__lead" data-sorotan-lead>)[\s\S]*?(<\/p>)/,
    (_, a, b) => `${a}${esc(lead)}${b}`);
  ganti('teks', /(<p class="sorotan__text" data-sorotan-text)(?: hidden)?>[\s\S]*?(<\/p>)/,
    (_, a, b) => `${a}${detail ? '' : ' hidden'}>${esc(detail)}${b}`);
  ganti('petikan', /(<blockquote class="sorotan__quote" data-sorotan-quote)(?: hidden)?>[\s\S]*?(<\/blockquote>)/,
    (_, a, b) => `${a}${rec.petikan ? '' : ' hidden'}>\n                  <p data-sorotan-quote-text>${esc(rec.petikan || '')}</p>\n                  <cite data-sorotan-quote-cite>${esc(rec.petikan_oleh || '')}</cite>\n                ${b}`);
  ganti('laporan-row', /(<(?:div|section) class="btn-row" data-sorotan-report-row)(?: hidden)?>\s*<a class="btn" href="[^"]*"(\s+)data-sorotan-report>[\s\S]*?<\/a>\s*(<\/(?:div|section)>)/,
    (_, a, sp, tutup) => `${a}>\n                  <a class="btn" href="${escAttr(pautanButiran(rec))}"${sp}data-sorotan-report>Buka butiran program</a>\n                ${tutup}`);
  ganti('aria-label', /(<(?:div|section) class="sorotan__slideshow"[\s\S]*?aria-label=")[^"]*(")/,
    (_, a, b) => `${a}${escAttr(`Galeri gambar ${rec.tajuk || ''}`)}${b}`);
  ganti('stage', /(<(?:div|section) class="sorotan__stage" data-sorotan-stage>)[\s\S]*?\s*(?=<\/(?:div|section)>\s*\n\s*<(?:div|section) class="sorotan__controls")/,
    (_, a) => `${a}\n                ${images.length ? images.map(gambarSlideHtml).join('\n                ') : posterSlideHtml(rec, 0, jumlah, jenama)}\n              `);
  ganti('kiraan', /(<p class="sorotan__count" data-sorotan-count>)[\s\S]*?(<\/p>)/,
    (_, a, b) => `${a}1 / ${images.length || 1}${b}`);
  ganti('kapsyen', /(<p class="sorotan__caption" data-sorotan-caption aria-live="polite">)[\s\S]*?(<\/p>)/,
    (_, a, b) => `${a}${esc(caption)}${b}`);
  ganti('seq', /(<p class="sorotan__seq" data-sorotan-seq>)[\s\S]*?(<\/p>)/,
    (_, a, b) => `${a}${pad2(1)} / ${pad2(jumlah)}${b}`);
  ganti('jumlah', /(<span data-sorotan-total>)[\s\S]*?(<\/span>)/,
    (_, a, b) => `${a}${jumlah}${b}`);
  ganti('rel', /(<ol class="sorotan__rail" data-sorotan-rail[^>]*>)[\s\S]*?(<\/ol>)/,
    (_, a, b) => `${a}\n                ${featured.map((item, i) => kadRelHtml(item, i, jumlah)).join('\n                ')}\n              ${b}`);
  return out;
}
async function selarasSorotanIndex(aktiviti) {
  const asal = await readFile(F.index, 'utf8');
  const jenama = namaJenama(await bacaJson(F.site));
  const baru = kemasSorotanHtml(asal, aktiviti, jenama);
  if (baru !== asal) await writeFile(F.index, baru, 'utf8');
}
async function selarasStatistikIndex(aktiviti) {
  const aktif = aktiviti.filter((i) => i && i.status !== 'ditarik').length;
  const stat = await bacaJson(F.statistik);
  if (stat.program !== aktif) {
    stat.program = aktif;
    await tulisJson(F.statistik, stat);
  }
  const asal = await readFile(F.index, 'utf8');
  const corak = /(<(?:div|section) class="stat__value" data-bind="statistik\.program">)(\d+)(<\/(?:div|section)>)/;
  if (!corak.test(asal)) throw new Error('index.html: elemen statistik.program tidak dijumpai.');
  const baru = asal.replace(corak, `$1${aktif}$3`);
  if (baru !== asal) await writeFile(F.index, baru, 'utf8');
}
function jalankanNode(skrip, arg = []) {
  const r = spawnSync(process.execPath, [path.join(AKAR, skrip), ...arg], {
    cwd: AKAR,
    stdio: 'inherit',
  });
  if (r.error) throw new Error(`Gagal menjalankan ${skrip}: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`${skrip} gagal (kod keluar ${r.status}).`);
}
function semakCheckSite() {
  const r = spawnSync('python', ['tools/check-site.py'], { cwd: AKAR, encoding: 'utf8' });
  if (r.error) throw new Error(`Gagal menjalankan check-site.py: ${r.error.message}`);
  const keluaran = `${r.stdout || ''}\n${r.stderr || ''}`;
  const ralat = keluaran
    .split(/\r?\n/)
    .map((baris) => /^\s*x\s+(.*)$/.exec(baris)?.[1]?.trim())
    .filter(Boolean);
  const draf = /(meta robots mesti mengandungi noindex semasa draf|\.draft-banner tiada)$/;
  const lain = ralat.filter((e) => !draf.test(e));
  if (lain.length) {
    console.error(lain.map((e) => `   x ${e}`).join('\n'));
    throw new Error(`check-site.py: ${lain.length} ralat baharu.`);
  }
  if (r.status !== 0 && !ralat.length) {
    console.error(keluaran.trim());
    throw new Error(`check-site.py gagal (kod ${r.status}).`);
  }
  console.log(`check-site: ${ralat.length} ralat draf dijangka (noindex/banner), tiada ralat baharu.`);
}
function semakMotion() {
  const r = spawnSync(process.execPath, ['tools/check-motion.mjs'], { cwd: AKAR, encoding: 'utf8' });
  if (r.error) throw new Error(`Gagal menjalankan check-motion.mjs: ${r.error.message}`);
  if (r.status !== 0) {
    console.error(`${r.stdout || ''}\n${r.stderr || ''}`.trim());
    throw new Error(`check-motion.mjs gagal (kod ${r.status}).`);
  }
  console.log('check-motion: lulus.');
}
async function semakKeselarasan() {
  const aktiviti = await bacaJson(F.aktiviti);
  const stat = await bacaJson(F.statistik);
  const aktif = aktiviti.filter((i) => i && i.status !== 'ditarik').length;
  if (stat.program !== aktif) throw new Error(`data/statistik.json: program=${stat.program}, sepatutnya ${aktif}.`);
  const html = await readFile(F.index, 'utf8');
  const cocok = /<(?:div|section) class="stat__value" data-bind="statistik\.program">(\d+)<\/(?:div|section)>/.exec(html);
  if (!cocok || Number(cocok[1]) !== aktif) throw new Error('index.html: nombor statistik.program tidak selaras.');
  const jenama = namaJenama(await bacaJson(F.site));
  const norm = (s) => s.replace(/\s+/g, ' ').replace(/>\s+</g, '><').trim();
  const potong = (s) => /<section class="sorotan"[\s\S]*?<\/section>/.exec(s)?.[0] || '';
  if (norm(potong(html)) !== norm(potong(kemasSorotanHtml(html, aktiviti, jenama)))) {
    throw new Error('index.html: kandungan sorotan statik tidak selaras. Jalankan "node tools/program.mjs bina".');
  }
}
async function semakPenuh() {
  jalankanNode('tools/bina-statik.mjs', ['--semak']);
  jalankanNode('tools/bina-konteks.mjs', ['--semak']);
  await semakKeselarasan();
  semakCheckSite();
  semakMotion();
}
async function binaDanSemak({ semak = true } = {}) {
  jalankanNode('tools/bina-statik.mjs');
  jalankanNode('tools/bina-konteks.mjs');
  if (semak) await semakPenuh();
}
function gitBersih() {
  const r = spawnSync('git', ['status', '--porcelain'], { cwd: AKAR, encoding: 'utf8' });
  if (r.error) throw new Error(`Gagal menjalankan git: ${r.error.message}`);
  if (r.status !== 0) throw new Error('git status gagal.');
  return !String(r.stdout || '').trim();
}
function pushGit(mesej) {
  const r = spawnSync(process.execPath, ['push.js', mesej], { cwd: AKAR, stdio: 'inherit' });
  if (r.error) throw new Error(`Gagal menjalankan push.js: ${r.error.message}`);
  if (r.status !== 0) throw new Error(`push.js gagal (kod keluar ${r.status}).`);
}
async function tanyaTarikh(rl, soalan, lalai = '') {
  let nilai = (await tanyaRingkas(rl, soalan, lalai)).trim();
  while (!pecahTarikh(nilai)) {
    console.log('Tarikh tidak sah. Guna format YYYY-MM-DD (cth. 2027-03-01).');
    nilai = (await tanyaRingkas(rl, soalan, lalai)).trim();
  }
  return nilai;
}
async function tanyaRingkas(rl, soalan, lalai = '') {
  const jawapan = (await rl.question(`${soalan}${lalai !== '' ? ` [${lalai}]` : ''}: `)).trim();
  return jawapan || lalai;
}
async function lengkapkanSpesimenTambah(spec, pilihan) {
  const interaktif = Boolean(process.stdin.isTTY) && !pilihan['tanpa-interaktif'] && pilihan.dari === undefined;
  const adaInput = Object.keys(spec).some((k) => !k.startsWith('_') && spec[k] !== undefined);
  const wizard = interaktif && !adaInput;
  if (!interaktif) {
    const hilang = ['tajuk', 'kategori', 'tarikh', 'ringkas'].filter((k) => !String(spec[k] ?? '').trim());
    if (hilang.length) {
      throw new Error(`Medan wajib tiada: ${hilang.join(', ')}. Guna flag (--tajuk, --kategori, --tarikh, --ringkas) atau --dari fail.json.`);
    }
    return;
  }
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
  try {
    const perlu = (k) => !String(spec[k] ?? '').trim();
    if (perlu('tajuk')) spec.tajuk = await tanyaRingkas(rl, 'Tajuk program');
    const slugLalai = String(spec.slug ?? '').trim() || slugify(spec.tajuk);
    if (wizard) spec.slug = await tanyaRingkas(rl, 'Slug URL (huruf kecil, sempang)', slugLalai);
    else if (!spec.slug) spec.slug = slugLalai;
    if (perlu('kategori')) spec.kategori = await tanyaRingkas(rl, 'Kategori (Majlis/Kursus/Peperiksaan/Aktiviti/Sekolah/Murid & Ibu Bapa)', 'Majlis');
    if (perlu('tarikh')) spec.tarikh = await tanyaTarikh(rl, 'Tarikh mula (YYYY-MM-DD)');
    if (wizard && spec.tamat === undefined && spec.tarikh_tamat === undefined) {
      spec.tamat = await tanyaTarikh(rl, 'Tarikh tamat (YYYY-MM-DD)', spec.tarikh);
    }
    if (perlu('ringkas')) spec.ringkas = await tanyaRingkas(rl, 'Ringkas (satu ayat untuk kad)');
    if (wizard) {
      if (!spec.status) spec.status = await tanyaRingkas(rl, 'Status (disahkan/draf)', 'disahkan');
      if (!spec.caption) spec.caption = await tanyaRingkas(rl, 'Caption / penerangan program', spec.ringkas);
      if (!spec.pengenalan) spec.pengenalan = await tanyaRingkas(rl, 'Pengenalan program', spec.caption || spec.ringkas);
      if (spec.masa === undefined) spec.masa = await tanyaRingkas(rl, 'Masa (pilihan, Enter jika belum pasti)');
      if (spec.lokasi === undefined) spec.lokasi = await tanyaRingkas(rl, 'Lokasi (pilihan)');
      if (!spec.sumber) spec.sumber = await tanyaRingkas(rl, 'Sumber', 'Kalendar program sekolah (data awam).');
      if (spec.gambar === undefined) {
        const g = await tanyaRingkas(rl, 'Laluan gambar/poster dari akar laman (pilihan)');
        if (g) {
          spec.gambar = g;
          const alt = await tanyaRingkas(rl, 'Alt gambar', `Poster grafik ${spec.tajuk} - KAFAI As-Syariff Telok Datok.`);
          spec.alt = alt;
          spec.kapsyen = await tanyaRingkas(rl, 'Kapsyen gambar', alt);
        }
      }
      if (spec.sorotan === undefined) {
        const j = await tanyaRingkas(rl, 'Jadikan sorotan di halaman utama? (ya/tidak)', 'tidak');
        spec.sorotan = /^(y|ya|true)$/i.test(j);
      }
    }
  } finally {
    rl.close();
  }
}
async function arahanTambah(pilihan) {
  const aktiviti = await bacaJson(F.aktiviti);
  const hariIniIni = hariIni();
  const spec = await bacaSpesimen(pilihan);
  await lengkapkanSpesimenTambah(spec, pilihan);
  const rekod = siapkanRekodBaru(spec, aktiviti, hariIniIni);
  if (pilihan['dry-run']) {
    console.log('DRY RUN - tiada fail ditulis:');
    console.log(JSON.stringify({ entry: rekod.entry, program: rekod.program, semasa: rekod.semasa, laporan: rekod.laporan }, null, 2));
    return;
  }
  aktiviti.push(rekod.entry);
  const folder = path.join(F.programDir, rekod.entry.slug);
  await mkdir(folder, { recursive: true });
  await Promise.all([
    tulisJson(path.join(folder, 'program.json'), rekod.program),
    tulisJson(path.join(folder, 'semasa.json'), rekod.semasa),
    tulisJson(path.join(folder, 'laporan.json'), rekod.laporan),
    tulisJson(F.aktiviti, aktiviti),
  ]);
  await selarasStatistikIndex(aktiviti);
  await selarasSorotanIndex(aktiviti);
  await binaDanSemak({ semak: !pilihan['tanpa-semak'] });
  if (pilihan.push) pushGit(`Tambah program ${rekod.entry.tajuk} (${rekod.entry.slug})`);
  console.log(`Siap: program/${rekod.entry.slug}/ dicipta.`);
}
async function arahanKemas(pilihan, posisi) {
  const aktiviti = await bacaJson(F.aktiviti);
  const hariIniIni = hariIni();
  const spec = await bacaSpesimen(pilihan);
  const slug = String(posisi[0] || spec.slug || '').trim();
  if (!slug) throw new Error('Sebut slug program: node tools/program.mjs kemas <slug> [pilihan]');
  if (spec.slug && spec.slug !== slug) throw new Error('Slug program tidak boleh ditukar.');
  const idx = aktiviti.findIndex((i) => i && i.slug === slug);
  if (idx < 0) throw new Error(`Program tidak dijumpai: ${slug}`);
  const entry = structuredClone(aktiviti[idx]);
  const folderSlug = entry.folder || slug;
  const folder = path.join(F.programDir, folderSlug);
  const programPath = path.join(folder, 'program.json');
  if (!existsSync(programPath)) throw new Error(`Fail tiada: program/${folderSlug}/program.json`);
  const program = await bacaJson(programPath);
  const ada = (k) => Object.prototype.hasOwnProperty.call(spec, k) && spec[k] !== undefined;
  const tetapkanTeks = (k, sasaran, nama, wajib = false) => {
    if (!ada(k) && !ada(nama)) return;
    const v = String(spec[k] ?? spec[nama] ?? '').trim();
    if (!v) {
      if (wajib) throw new Error(`Medan '${k}' tidak boleh kosong.`);
      delete sasaran[nama];
    } else {
      sasaran[nama] = v;
    }
  };
  for (const [k, key, wajib] of [
    ['tajuk', 'tajuk', true], ['kategori', 'kategori', true], ['ringkas', 'ringkas', true],
    ['caption', 'caption', false], ['sumber', 'sumber', false],
  ]) tetapkanTeks(k, entry, key, wajib);
  for (const k of ['tajuk', 'kategori', 'ringkas', 'sumber']) if (entry[k] !== undefined) program[k] = entry[k];
  for (const [k, key] of [['masa', 'masa'], ['lokasi', 'lokasi']]) {
    if (!ada(k)) continue;
    const v = String(spec[k] ?? '').trim();
    if (v) { entry[key] = v; program[key] = v; } else { delete entry[key]; delete program[key]; }
  }
  if (ada('pengenalan')) {
    const v = String(spec.pengenalan ?? '').trim();
    if (v) program.pengenalan = v; else delete program.pengenalan;
  }
  for (const k of ['penganjur', 'sasaran']) {
    if (!ada(k)) continue;
    const v = String(spec[k] ?? '').trim();
    if (v) program[k] = v; else delete program[k];
  }
  if (ada('status')) {
    const status = String(spec.status).trim();
    if (!['disahkan', 'draf', 'ditarik'].includes(status)) throw new Error("status mesti 'disahkan', 'draf' atau 'ditarik'.");
    entry.status = status; program.status = status;
  }
  if (ada('laporan')) {
    const v = String(spec.laporan ?? '').trim().replace(/^\/+/, '');
    if (v) entry.laporan = v; else delete entry.laporan;
  }
  for (const k of ['kehadiran', 'petikan', 'petikan_oleh', 'anyflipUrl']) {
    if (!ada(k)) continue;
    const v = spec[k];
    if (v === null || v === '') delete entry[k];
    else entry[k] = typeof v === 'string' ? v.trim() : v;
  }
  let tarikh = entry.tarikh;
  if (ada('tarikh') || ada('tarikh_mula')) tarikh = wajibTarikh(spec.tarikh ?? spec.tarikh_mula, 'tarikh');
  let tamat = entry.tarikh_tamat || entry.tarikh;
  if (ada('tamat') || ada('tarikh_tamat')) tamat = wajibTarikh(spec.tamat ?? spec.tarikh_tamat, 'tarikh_tamat');
  if (tarikh !== entry.tarikh && !(ada('tamat') || ada('tarikh_tamat')) && tamat < tarikh) tamat = tarikh;
  if (tamat < tarikh) throw new Error('tarikh_tamat mesti sama atau selepas tarikh.');
  entry.tarikh = tarikh;
  if (tamat !== tarikh) entry.tarikh_tamat = tamat; else delete entry.tarikh_tamat;
  program.tarikh_mula = tarikh;
  program.tarikh_tamat = tamat;
  if (ada('gambar')) {
    const gambar = normalisasiGambar({ ...spec, gambar: spec.gambar }, entry.tajuk);
    if (gambar.length) { entry.gambar = gambar; program.gambar = gambar; } else { delete entry.gambar; delete program.gambar; }
  }
  const lanjutan = medanProgramLanjutan(spec);
  for (const [k, v] of Object.entries(lanjutan)) {
    if (v === undefined) continue;
    if (v === null) delete program[k]; else program[k] = structuredClone(v);
  }
  for (const k of ['tajuk', 'kategori', 'ringkas', 'pengenalan', 'tarikh_mula', 'tarikh_tamat']) {
    if (!String(program[k] ?? '').trim()) throw new Error(`program/${folderSlug}/program.json: medan '${k}' wajib diisi.`);
  }
  program.dikemaskini = hariIniIni;
  const semasaPath = path.join(folder, 'semasa.json');
  const laporanPath = path.join(folder, 'laporan.json');
  const semasaOverride = isObj(spec.semasa) ? spec.semasa : null;
  const laporanOverride = isObj(spec.laporanJson) ? spec.laporanJson : isObj(spec.laporan_json) ? spec.laporan_json : null;
  if (pilihan['dry-run']) {
    console.log('DRY RUN - tiada fail ditulis:');
    console.log(JSON.stringify({ entry, program, semasaOverride, laporanOverride }, null, 2));
    return;
  }
  aktiviti[idx] = entry;
  await tulisJson(F.aktiviti, aktiviti);
  await tulisJson(programPath, program);
  if (semasaOverride) {
    const semasa = gabung(await bacaJson(semasaPath).catch(() => semasaLalai({ tarikh, tamat }, hariIniIni)), semasaOverride);
    if (semasaOverride.dikemaskini === undefined) semasa.dikemaskini = hariIniIni;
    await tulisJson(semasaPath, semasa);
  }
  if (laporanOverride) {
    const laporan = gabung(await bacaJson(laporanPath).catch(() => laporanLalai({ tamat }, hariIniIni)), laporanOverride);
    if (laporanOverride.dikemaskini === undefined) laporan.dikemaskini = hariIniIni;
    await tulisJson(laporanPath, laporan);
  }
  await selarasStatistikIndex(aktiviti);
  await selarasSorotanIndex(aktiviti);
  await binaDanSemak({ semak: !pilihan['tanpa-semak'] });
  if (pilihan.push) pushGit(`Kemas kini program ${entry.tajuk} (${slug})`);
  console.log(`Siap: program/${slug} dikemas kini.`);
}
async function arahanBina(pilihan) {
  const aktiviti = await bacaJson(F.aktiviti);
  await selarasStatistikIndex(aktiviti);
  await selarasSorotanIndex(aktiviti);
  await binaDanSemak({ semak: !pilihan['tanpa-semak'] });
  console.log('Bina selesai.');
}
async function arahanSemak() {
  await semakPenuh();
  console.log('Semua semakan lulus.');
}
async function arahanSenarai() {
  const aktiviti = (await bacaJson(F.aktiviti)).filter((i) => i && i.status !== 'ditarik');
  const featured = new Set(senaraiSorotan(aktiviti).map((i) => i.slug));
  aktiviti.sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh)) || String(a.id).localeCompare(String(b.id)));
  console.log(`${'ID'.padStart(3)}  ${'TARIKH'.padEnd(10)}  ${'STATUS'.padEnd(8)}  S  SLUG / TAJUK`);
  for (const i of aktiviti) {
    console.log(`${String(i.id ?? '-').padStart(3)}  ${String(i.tarikh ?? '-').padEnd(10)}  ${String(i.status ?? '-').padEnd(8)}  ${featured.has(i.slug) ? '*' : ' '}  ${i.slug} - ${i.tajuk}`);
  }
  console.log(`Jumlah: ${aktiviti.length} program.`);
}

const ALIAS = {
  tambah: 'tambah', add: 'tambah', baru: 'tambah',
  kemas: 'kemas', edit: 'kemas', update: 'kemas',
  bina: 'bina', build: 'bina',
  semak: 'semak', check: 'semak',
  senarai: 'senarai', list: 'senarai', daftar: 'senarai',
};
const { posisi, pilihan } = pilihanArgv(process.argv.slice(2));
const arahan = ALIAS[String(posisi[0] ?? '').toLowerCase()] || '';
try {
  if (pilihan.bantuan || pilihan.help || !arahan) {
    console.log(BANTU);
  } else if (arahan === 'tambah') {
    if (pilihan.push && !gitBersih()) throw new Error('--push memerlukan repo git bersih sebelum arahan dijalankan.');
    await arahanTambah(pilihan);
  } else if (arahan === 'kemas') {
    if (pilihan.push && !gitBersih()) throw new Error('--push memerlukan repo git bersih sebelum arahan dijalankan.');
    await arahanKemas(pilihan, posisi.slice(1));
  } else if (arahan === 'bina') {
    await arahanBina(pilihan);
  } else if (arahan === 'semak') {
    await arahanSemak();
  } else if (arahan === 'senarai') {
    await arahanSenarai();
  }
} catch (ralat) {
  console.error(`Ralat: ${ralat.message}`);
  process.exitCode = 1;
}

