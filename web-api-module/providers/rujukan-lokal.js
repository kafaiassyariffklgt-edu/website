/**
 * Pembaca rujukan lengkap waktu solat SGR03 yang disimpan bersama modul.
 * Fail rujukan 2027 mengandungi 365 hari fardhu, sunat, Hijrah, Masihi,
 * solat sunat khas dan snapshot papan notis urgent.
 */

import { dapatkanJSON } from '../core/api-client.js';

export const RUJUKAN_URLS = Object.freeze({
  2027: new URL('../data/rujukan-2027/sgr03_2027_data.json', import.meta.url).href,
});

function objek(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function sahkanRujukanTahun(rujukan, tahun) {
  if (!objek(rujukan) || Number(rujukan.tahun) !== Number(tahun)) {
    throw new TypeError(`Fail rujukan bukan untuk tahun ${tahun}.`);
  }
  if (!Array.isArray(rujukan.jadual) || ![365, 366].includes(rujukan.jadual.length)) {
    throw new TypeError('Fail rujukan mesti mengandungi 365 atau 366 hari.');
  }
  let sebelum = '';
  const tarikhSet = new Set();
  for (const hari of rujukan.jadual) {
    if (!objek(hari) || !/^\d{4}-\d{2}-\d{2}$/.test(String(hari.tarikh || ''))) {
      throw new TypeError('Rekod rujukan mempunyai tarikh yang tidak sah.');
    }
    if (tarikhSet.has(hari.tarikh) || (sebelum && hari.tarikh <= sebelum)) {
      throw new TypeError('Tarikh rujukan mesti unik dan tersusun.');
    }
    if (!objek(hari.waktu) || !objek(hari.waktu_sunat)) {
      throw new TypeError(`Waktu rujukan tidak lengkap bagi ${hari.tarikh}.`);
    }
    tarikhSet.add(hari.tarikh);
    sebelum = hari.tarikh;
  }
  if (rujukan.jadual[0].tarikh !== `${tahun}-01-01` || rujukan.jadual.at(-1).tarikh !== `${tahun}-12-31`) {
    throw new TypeError(`Julat rujukan tahun ${tahun} tidak lengkap.`);
  }
  return rujukan;
}

export async function muatRujukanTahun(
  tahun,
  {
    url = RUJUKAN_URLS[Number(tahun)],
    timeoutMs = 3000,
    fetchImpl = globalThis.fetch,
    signal,
  } = {}
) {
  if (!url) throw new TypeError(`Rujukan lengkap tahun ${tahun} tiada dalam modul.`);
  const payload = await dapatkanJSON(url, { timeoutMs, fetchImpl, signal });
  return { ...sahkanRujukanTahun(payload, tahun), mod: 'rujukan-lokal' };
}

export function cariHariRujukan(rujukan, tarikh) {
  return rujukan?.jadual?.find((hari) => hari.tarikh === tarikh) || null;
}

export async function dapatkanHariRujukan(tahun, tarikh, pilihan = {}) {
  const rujukan = await muatRujukanTahun(tahun, pilihan);
  return cariHariRujukan(rujukan, tarikh);
}
