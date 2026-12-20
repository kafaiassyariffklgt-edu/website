/**
 * Konfigurasi pusat untuk modul masa, kalendar dan waktu solat.
 *
 * Fail ini tidak mengandungi token atau rahsia. Semua nilai dihantar kepada
 * pelayar dan oleh itu mestilah selamat untuk diterbitkan di GitHub Pages.
 */

export const MODUL_VERSION = '1.3.0';
export const ZON_MASA_MALAYSIA = 'Asia/Kuala_Lumpur';
export const ZON_ESOLAT_KUALA_LANGAT = 'SGR03';

const FALLBACK_URL = new URL('./data/waktu-solat-fallback.json', import.meta.url).href;
const FALLBACK_URL_2027 = new URL('./data/waktu-solat-fallback-2027.json', import.meta.url).href;

/** Peta fail fallback setempat mengikut tahun takwim Masihi. */
export const FALLBACK_URLS = Object.freeze({
  2026: FALLBACK_URL,
  2027: FALLBACK_URL_2027,
});

/**
 * Pilih URL fallback bagi tahun tarikh yang diminta.
 * Peta tahun diutamakan; `fallbackUrl` berfungsi sebagai override lama.
 */
export function urlFallbackTahun(
  tahun,
  { fallbackUrls = FALLBACK_URLS, fallbackUrl = null } = {}
) {
  const kunci = String(tahun ?? '');
  if (fallbackUrls && Object.hasOwn(fallbackUrls, kunci)) return fallbackUrls[kunci];
  return fallbackUrl || null;
}

export const DEFAULT_CONFIG = Object.freeze({
  locale: 'ms-MY',
  zonMasa: ZON_MASA_MALAYSIA,
  fallbackUrl: FALLBACK_URL,
  fallbackUrls: FALLBACK_URLS,
  eSolat: Object.freeze({
    endpoint: 'https://www.e-solat.gov.my/index.php',
    zon: ZON_ESOLAT_KUALA_LANGAT,
    tempoh: 'today',
    timeoutMs: 5000,
    percubaanSemula: 0,
    cacheMs: 6 * 60 * 60 * 1000,
  }),
});

function nomborBukanNegatif(value, label) {
  if (!Number.isFinite(value) || value < 0) {
    throw new TypeError(`${label} mesti nombor bukan negatif.`);
  }
  return value;
}

/**
 * Gabungkan konfigurasi pengguna tanpa mengubah objek lalai.
 *
 * @param {object} [pilihan]
 * @returns {Readonly<object>}
 */
export function binaKonfigurasi(pilihan = {}) {
  const eSolat = {
    ...DEFAULT_CONFIG.eSolat,
    ...(pilihan.eSolat || {}),
  };

  if (!/^[A-Z]{3}\d{2}$/.test(eSolat.zon)) {
    throw new TypeError('Kod zon e-Solat mesti dalam format seperti SGR03.');
  }

  nomborBukanNegatif(eSolat.timeoutMs, 'timeoutMs');
  nomborBukanNegatif(eSolat.percubaanSemula, 'percubaanSemula');
  nomborBukanNegatif(eSolat.cacheMs, 'cacheMs');

  const fallbackUrl =
    pilihan.fallbackUrl !== undefined ? pilihan.fallbackUrl : DEFAULT_CONFIG.fallbackUrl;
  let fallbackUrls = DEFAULT_CONFIG.fallbackUrls;
  if (pilihan.fallbackUrls !== undefined) {
    fallbackUrls = Object.freeze({ ...(pilihan.fallbackUrls || {}) });
  } else if (pilihan.fallbackUrl !== undefined) {
    fallbackUrls = Object.freeze({});
  }

  const config = {
    ...DEFAULT_CONFIG,
    ...pilihan,
    fallbackUrl,
    fallbackUrls,
    eSolat: Object.freeze(eSolat),
  };

  // Uji nama zon lebih awal supaya kesilapan konfigurasi mudah dikesan.
  new Intl.DateTimeFormat(config.locale, { timeZone: config.zonMasa }).format(new Date());

  return Object.freeze(config);
}
