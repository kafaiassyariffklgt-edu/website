/**
 * tetapan.js — Pusat Tetapan Paparan.
 *
 * Pilihan disimpan dalam localStorage pelayar sahaja (kunci kafai:pilihan:v1).
 * Tiada data dihantar ke pelayan dan tiada maklumat peribadi dikumpul.
 *
 * Pilihan yang disokong:
 *   tema              auto | cerah | gelap        → <html data-tema>
 *   teks              biasa | besar | besaran     → html.teks-besar / .teks-besaran
 *   kurangkanGerakan  boolean                     → html.reduce-motion
 *   kontrasTinggi     boolean                     → <html data-kontras="tinggi">
 *   padat             boolean                     → <html data-padat="ya">
 *
 * Skrip kecil dalam <head> (lihat tools/tema-awal.js) menggunakan pilihan yang
 * sama sebelum CSS dilukis supaya tiada kelipan tema. Modul ini mengekalkan
 * logik yang sama dan menyegerakkan kawalan pada halaman Tetapan.
 */

export const STORAGE_KEY = 'kafai:pilihan:v1';

const DEFAULT_STATE = Object.freeze({
  tema: 'auto',
  teks: 'biasa',
  kurangkanGerakan: false,
  kontrasTinggi: false,
  padat: false,
});

const LABELS = {
  tema: { auto: 'Ikut sistem', cerah: 'Cerah', gelap: 'Gelap' },
  teks: { biasa: 'Biasa', besar: 'Besar', besaran: 'Besaran' },
};

const BOOLEAN_KEYS = ['kurangkanGerakan', 'kontrasTinggi', 'padat'];

let state = { ...DEFAULT_STATE };
let storage = null;
let el = {};

function getStorage() {
  if (storage) return storage;
  try {
    const candidate = globalThis.localStorage;
    const probe = `${STORAGE_KEY}:probe`;
    candidate.setItem(probe, '1');
    candidate.removeItem(probe);
    storage = candidate;
  } catch {
    storage = null;
  }
  return storage;
}

function normalize(raw) {
  const value = raw && typeof raw === 'object' ? raw : {};
  const out = {
    tema: Object.hasOwn(LABELS.tema, value.tema) ? value.tema : DEFAULT_STATE.tema,
    teks: Object.hasOwn(LABELS.teks, value.teks) ? value.teks : DEFAULT_STATE.teks,
  };
  for (const key of BOOLEAN_KEYS) {
    out[key] = typeof value[key] === 'boolean' ? value[key] : DEFAULT_STATE[key];
  }
  return out;
}

function load() {
  const store = getStorage();
  if (!store) return { ...DEFAULT_STATE };
  try {
    return normalize(JSON.parse(store.getItem(STORAGE_KEY) || '{}'));
  } catch {
    return { ...DEFAULT_STATE };
  }
}

function save() {
  const store = getStorage();
  if (!store) return false;
  try {
    store.setItem(STORAGE_KEY, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

/** Terapkan keadaan pada <html>. Selamat dipanggil berulang kali. */
function apply() {
  const root = document.documentElement;
  root.classList.toggle('teks-besar', state.teks === 'besar');
  root.classList.toggle('teks-besaran', state.teks === 'besaran');
  root.classList.toggle('reduce-motion', state.kurangkanGerakan);

  if (state.tema === 'auto') root.removeAttribute('data-tema');
  else root.setAttribute('data-tema', state.tema);

  if (state.kontrasTinggi) root.setAttribute('data-kontras', 'tinggi');
  else root.removeAttribute('data-kontras');

  if (state.padat) root.setAttribute('data-padat', 'ya');
  else root.removeAttribute('data-padat');

  // Warna bar alamat peranti mudah alih mengikut tema
  const dark =
    state.tema === 'gelap' ||
    (state.tema === 'auto' && window.matchMedia('(prefers-color-scheme: dark)').matches);
  document
    .querySelector('meta[name="theme-color"]')
    ?.setAttribute('content', dark ? '#0a0f0c' : '#f5f5f7');

  window.dispatchEvent(new CustomEvent('kafai:pilihan', { detail: { ...state } }));
}

function announcement(message) {
  if (el.status) el.status.textContent = message;
}

function ringkasan() {
  return {
    tema: LABELS.tema[state.tema],
    teks: LABELS.teks[state.teks],
    gerakan: state.kurangkanGerakan ? 'Dikurangkan' : 'Biasa',
    kontras: state.kontrasTinggi ? 'Tinggi' : 'Biasa',
    padat: state.padat ? 'Padat' : 'Selesa',
  };
}

function paint() {
  el.temaButtons?.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.tema === state.tema));
  });
  el.teksButtons?.forEach((button) => {
    button.setAttribute('aria-pressed', String(button.dataset.teks === state.teks));
  });
  el.switches?.forEach((button) => {
    button.setAttribute('aria-checked', String(Boolean(state[button.dataset.switch])));
  });

  const r = ringkasan();
  el.semasa?.forEach((cell) => {
    const value = r[cell.dataset.semasa];
    if (value) cell.textContent = value;
  });

  const changed = JSON.stringify(state) !== JSON.stringify(DEFAULT_STATE);
  if (el.reset) el.reset.disabled = !changed;
}

function setState(patch, message) {
  state = { ...state, ...patch };
  apply();
  const stored = save();
  paint();
  announcement(
    stored
      ? message
      : `${message} Pilihan ini hanya kekal untuk sesi semasa kerana storan pelayar tidak tersedia.`
  );
}

/** Penanda bahagian aktif pada bar sisi (scroll-spy ringan). */
function initScrollSpy(root) {
  const links = [...root.querySelectorAll('[data-set-link]')];
  if (!links.length || !('IntersectionObserver' in window)) return;

  const map = new Map();
  links.forEach((link) => {
    const target = root.querySelector(link.getAttribute('href'));
    if (target) map.set(target, link);
  });

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        links.forEach((l) => l.removeAttribute('aria-current'));
        map.get(entry.target)?.setAttribute('aria-current', 'location');
      });
    },
    { rootMargin: '-25% 0px -65% 0px' }
  );
  map.forEach((_, target) => observer.observe(target));
}

export function initTetapan() {
  const controls = document.querySelector('[data-tetapan]');
  if (!controls) return;

  el = {
    status: controls.querySelector('[data-tetapan-status]'),
    temaButtons: [...controls.querySelectorAll('[data-tema]')],
    teksButtons: [...controls.querySelectorAll('[data-teks]')],
    switches: [...controls.querySelectorAll('[data-switch]')],
    semasa: [...controls.querySelectorAll('[data-semasa]')],
    reset: controls.querySelector('[data-tetapan-reset]'),
  };

  el.temaButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const tema = button.dataset.tema;
      if (!Object.hasOwn(LABELS.tema, tema)) return;
      setState({ tema }, `Tema ditukar kepada ${LABELS.tema[tema].toLowerCase()}.`);
    });
  });

  el.teksButtons.forEach((button) => {
    button.addEventListener('click', () => {
      const teks = button.dataset.teks;
      if (!Object.hasOwn(LABELS.teks, teks)) return;
      setState({ teks }, `Saiz teks ditukar kepada ${LABELS.teks[teks].toLowerCase()}.`);
    });
  });

  const switchMessages = {
    kurangkanGerakan: ['Gerakan dikurangkan.', 'Gerakan biasa dipulihkan.'],
    kontrasTinggi: ['Kontras tinggi diaktifkan.', 'Kontras biasa dipulihkan.'],
    padat: ['Susun atur padat diaktifkan.', 'Susun atur selesa dipulihkan.'],
  };

  el.switches.forEach((button) => {
    button.addEventListener('click', () => {
      const key = button.dataset.switch;
      if (!BOOLEAN_KEYS.includes(key)) return;
      const next = !state[key];
      setState({ [key]: next }, switchMessages[key][next ? 0 : 1]);
    });
  });

  el.reset?.addEventListener('click', () => {
    state = { ...DEFAULT_STATE };
    try {
      getStorage()?.removeItem(STORAGE_KEY);
    } catch {
      // Abaikan storan yang disekat.
    }
    apply();
    paint();
    announcement('Semua pilihan paparan telah ditetapkan semula kepada tetapan asal.');
  });

  window.addEventListener('storage', (event) => {
    if (event.key !== STORAGE_KEY) return;
    state = load();
    apply();
    paint();
    announcement('Pilihan paparan dikemas kini daripada tab lain.');
  });

  // Ikut sistem: segerakkan warna meta apabila OS menukar tema
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => {
    if (state.tema === 'auto') apply();
  });

  initScrollSpy(controls);
  paint();

  if (!getStorage()) {
    announcement('Storan pelayar tidak tersedia. Pilihan akan digunakan untuk halaman ini sahaja.');
  }
}

// Terapkan pilihan sebaik sahaja modul dimuatkan (selepas skrip <head>
// yang sudah menetapkan atribut awal) supaya keadaan sentiasa konsisten.
state = load();
apply();
