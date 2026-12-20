/**
 * Jana fallback schema 1 daripada fail rujukan SGR03 lengkap.
 *
 * Contoh:
 *   node web-api-module/scripts/jana-fallback-rujukan.mjs --tahun 2027
 *
 * Fail sumber lalai: web-api-module/data/rujukan-<tahun>/sgr03_<tahun>_data.json
 * Fail keluaran lalai: web-api-module/data/waktu-solat-fallback-<tahun>.json
 */

import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { sahkanJadualDinormalisasi } from '../core/validators.js';

const AKAR_MODUL = new URL('../', import.meta.url);

const BULAN_HIJRAH = new Map([
  ['muharram', 1],
  ['muharam', 1],
  ['safar', 2],
  ["rabi'ul awwal", 3],
  ['rabiulawal', 3],
  ["rabi'ul akhir", 4],
  ['rabiulakhir', 4],
  ['jumadal ula', 5],
  ['jamadilawal', 5],
  ['jumadal akhirah', 6],
  ['jamadilakhir', 6],
  ['rajab', 7],
  ['rejab', 7],
  ["sya'ban", 8],
  ['syaaban', 8],
  ['ramadhan', 9],
  ['ramadan', 9],
  ['syawal', 10],
  ["zulqa'dah", 11],
  ['zulkaedah', 11],
  ['zulhijjah', 12],
  ['zulhijah', 12],
]);

function nilaiArgumen(nama, nilaiLalai) {
  const index = process.argv.indexOf(nama);
  return index >= 0 && process.argv[index + 1] ? process.argv[index + 1] : nilaiLalai;
}

function waktu24(nilai, label) {
  const teks = typeof nilai === 'string' ? nilai : nilai?.['24h'];
  const padan = /^([01]\d|2[0-3]):([0-5]\d)$/.exec(String(teks || ''));
  if (!padan) throw new Error(`Waktu ${label} tidak sah: ${JSON.stringify(nilai)}`);
  return `${padan[1]}:${padan[2]}`;
}

function bulanHijrah(nama) {
  const nombor = BULAN_HIJRAH.get(String(nama || '').trim().toLowerCase());
  if (!nombor) throw new Error(`Nama bulan Hijrah tidak dikenali: ${nama}`);
  return String(nombor).padStart(2, '0');
}

function tukarRekod(item) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(item?.tarikh || ''))) {
    throw new Error('Rekod rujukan tidak mempunyai tarikh Masihi yang sah.');
  }
  const m = item.masihi || {};
  const tarikhSusun = `${String(m.tahun).padStart(4, '0')}-${String(m.bulan_ke).padStart(2, '0')}-${String(m.hari_ke).padStart(2, '0')}`;
  if (m.tarikh_penuh && m.tarikh_penuh !== item.tarikh) {
    throw new Error(`Tarikh tidak selaras: ${item.tarikh} vs ${m.tarikh_penuh}`);
  }
  if (tarikhSusun !== item.tarikh) {
    throw new Error(`Medan masihi tidak sepadan dengan tarikh ${item.tarikh}.`);
  }
  const h = item.hijriah || {};
  const tahunHijrah = Number(h.tahun);
  const hariHijrah = Number(h.hari);
  if (!Number.isInteger(tahunHijrah) || !Number.isInteger(hariHijrah) || hariHijrah < 1 || hariHijrah > 30) {
    throw new Error(`Tarikh Hijrah tidak sah bagi ${item.tarikh}.`);
  }
  const hijrah = `${String(tahunHijrah).padStart(4, '0')}-${bulanHijrah(h.bulan)}-${String(hariHijrah).padStart(2, '0')}`;
  const w = item.waktu || {};
  const sunat = item.waktu_sunat || {};

  return {
    tarikh: item.tarikh,
    hijrah,
    hari: String(item.masihi.nama_hari || '').trim(),
    waktu: {
      imsak: waktu24(w.imsak, 'imsak'),
      subuh: waktu24(w.subuh, 'subuh'),
      syuruk: waktu24(w.syuruq, 'syuruq'),
      dhuha: waktu24(sunat.dhuha, 'dhuha'),
      zohor: waktu24(w.zohor, 'zohor'),
      asar: waktu24(w.asar, 'asar'),
      maghrib: waktu24(w.maghrib, 'maghrib'),
      isyak: waktu24(w.isya, 'isyak'),
    },
  };
}

const tahun = Number(nilaiArgumen('--tahun', '2027'));
if (!Number.isInteger(tahun) || tahun < 2000 || tahun > 2100) {
  console.error('Tahun tidak sah. Guna contoh: --tahun 2027');
  process.exit(1);
}

const sumberLalai = new URL(`./data/rujukan-${tahun}/sgr03_${tahun}_data.json`, AKAR_MODUL);
const keluaranLalai = new URL(`./data/waktu-solat-fallback-${tahun}.json`, AKAR_MODUL);
const sumberPath = new URL(nilaiArgumen('--sumber', sumberLalai.href));
const keluaranPath = new URL(nilaiArgumen('--keluaran', keluaranLalai.href));

try {
  const rujukan = JSON.parse(await readFile(sumberPath, 'utf8'));
  if (Number(rujukan.tahun) !== tahun) {
    throw new Error(`Tahun fail rujukan (${rujukan.tahun}) tidak sepadan dengan --tahun ${tahun}.`);
  }
  if (!Array.isArray(rujukan.jadual) || ![365, 366].includes(rujukan.jadual.length)) {
    throw new Error(`Fail rujukan mesti mengandungi 365 atau 366 hari, bukan ${rujukan.jadual?.length}.`);
  }

  const rekod = rujukan.jadual.map(tukarRekod);
  const tarikhSet = new Set(rekod.map((item) => item.tarikh));
  if (tarikhSet.size !== rekod.length) throw new Error('Terdapat tarikh berulang dalam fail rujukan.');
  if (rekod[0].tarikh !== `${tahun}-01-01` || rekod.at(-1).tarikh !== `${tahun}-12-31`) {
    throw new Error(`Julat tarikh tidak lengkap bagi tahun ${tahun}.`);
  }

  const data = {
    pembekal: 'takwim-waktu-solat-selangor',
    sumber: String(rujukan.sumber || `Takwim Waktu Solat Negeri Selangor ${tahun}`),
    sumberUrl: null,
    zon: 'SGR03',
    tempoh: 'year',
    masaPelayan: null,
    kiblat: null,
    diperolehPada: null,
    rekod,
  };
  sahkanJadualDinormalisasi(data);

  const akarProjek = fileURLToPath(new URL('../../', import.meta.url));
  const sumberRelatif = relative(akarProjek, fileURLToPath(sumberPath)).replaceAll('\\', '/');
  const output = {
    schema: 1,
    dijanaPada: new Date().toISOString(),
    nota: `Dijana daripada rujukan lengkap ${sumberRelatif}; jangan sunting secara manual.`,
    sumberRujukan: sumberRelatif,
    data,
  };

  await mkdir(dirname(fileURLToPath(keluaranPath)), { recursive: true });
  await writeFile(keluaranPath, `${JSON.stringify(output, null, 2)}\n`, 'utf8');
  console.log(`Fallback ${tahun}: ${rekod.length} rekod -> ${fileURLToPath(keluaranPath)}`);
} catch (error) {
  console.error('Gagal menjana fallback daripada rujukan:', error.message);
  process.exitCode = 1;
}
