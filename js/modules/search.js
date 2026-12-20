/**
 * search.js - carian ringkas merentas halaman dan program sekolah.
 * Indeks asas statik digabungkan dengan data/aktiviti.json semasa dimuat.
 *
 * Antara muka: medan carian yang mengembang di dalam bar navigasi
 * (.nav-cari). Item menu lain disembunyikan sementara oleh CSS + `inert`,
 * dan panel cadangan/hasil jatuh terus di bawah medan tanpa lapisan gelap.
 */

import { siteHref, siteUrl } from '../paths.js';

let indexPromise;

function loadIndex() {
  if (!indexPromise) {
    const fetchList = (path) =>
      fetch(siteUrl(path), { cache: 'no-store' }).then((response) => {
        if (!response.ok) throw new Error(`${path} ${response.status}`);
        return response.json();
      });

    indexPromise = Promise.all([
      fetchList('data/search-index.json').catch((error) => {
        console.error('Gagal memuatkan indeks carian:', error);
        return [];
      }),
      fetchList('data/aktiviti.json').catch((error) => {
        console.error('Gagal memuatkan indeks program:', error);
        return [];
      }),
    ]).then(([base, programs]) => {
      const programItems = Array.isArray(programs)
        ? programs
            .filter((item) => item?.status !== 'ditarik' && (item?.slug || item?.id))
            .map((item) => ({
              tajuk: item.tajuk,
              url: `pages/program.html?slug=${encodeURIComponent(item.slug || item.id)}`,
              jenis: item.status === 'disahkan' ? 'Program' : 'Program (cadangan)',
              keterangan: item.ringkas,
              kata_kunci: [
                item.kategori,
                item.lokasi,
                item.caption,
                'program aktiviti kalendar sekolah',
              ]
                .filter(Boolean)
                .join(' '),
            }))
        : [];
      return [...(Array.isArray(base) ? base : []), ...programItems];
    });
  }
  return indexPromise;
}

function esc(value = '') {
  return String(value).replace(/[&<>"']/g, (char) => {
    return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char];
  });
}

function score(item, terms) {
  const title = (item.tajuk || '').toLowerCase();
  const keywords = (item.kata_kunci || '').toLowerCase();
  const description = (item.keterangan || '').toLowerCase();
  let total = 0;

  for (const term of terms) {
    if (!title.includes(term) && !keywords.includes(term) && !description.includes(term)) {
      return 0;
    }
    if (title.includes(term)) total += 6;
    if (keywords.includes(term)) total += 3;
    if (description.includes(term)) total += 1;
  }

  return total;
}

const MAX_HASIL = 8;
const MEDIA_MUDAH = '(max-width: 880px)';

export function initSearch() {
  const root = document.getElementById('nav-cari');
  const mainnav = root?.closest('.mainnav') || null;
  const nav = document.getElementById('primary-nav');
  const brand = mainnav?.querySelector('.mainnav__brand') || null;
  const openButton = document.getElementById('search-open');
  const toggle = document.getElementById('nav-toggle');
  const form = document.getElementById('nav-cari-form');
  const input = document.getElementById('search-input');
  const closeButton = document.getElementById('search-close');
  const panel = document.getElementById('nav-cari-panel');
  const results = document.getElementById('search-results');
  const status = document.getElementById('search-status');

  if (!root || !mainnav || !openButton || !form || !input || !results || !status) return;

  let items = null;
  let memuatkan = null;
  let terbuka = false;

  const mediaMudah = window.matchMedia(MEDIA_MUDAH);

  const selaraskanInert = () => {
    // Di telefon, jenama & toggle ditutup oleh medan carian; di desktop jenama kekal.
    const mudah = terbuka && mediaMudah.matches;
    if (brand) brand.inert = mudah;
    if (toggle) toggle.inert = mudah;
  };

  const pastikanIndeks = () => {
    if (!memuatkan) {
      memuatkan = loadIndex()
        .then((senarai) => {
          items = Array.isArray(senarai) ? senarai : [];
          return items;
        })
        .catch((error) => {
          console.error('Gagal memuatkan indeks carian:', error);
          items = [];
          return items;
        });
    }
    return memuatkan;
  };

  const muatUntukCarian = () => {
    if (items) return;
    pastikanIndeks().then(() => {
      if (terbuka) render(input.value);
    });
  };

  const render = (query) => {
    const value = query.trim();
    const lower = value.toLowerCase();
    results.innerHTML = '';

    if (!lower) {
      status.textContent = 'Taip kata kunci untuk mula mencari.';
      return;
    }

    if (!items) {
      status.textContent = 'Menyediakan indeks carian…';
      return;
    }

    const terms = lower.split(/\s+/).filter(Boolean);
    const matches = items
      .map((item) => ({ item, value: score(item, terms) }))
      .filter((entry) => entry.value > 0)
      .sort((a, b) => b.value - a.value)
      .slice(0, MAX_HASIL);

    if (!matches.length) {
      status.textContent = `Tiada hasil untuk "${value}". Cuba kata kunci lain.`;
      return;
    }

    status.textContent = `${matches.length} hasil ditemui.`;
    results.innerHTML = matches
      .map(
        ({ item }, index) => `<li style="--i:${index}">
          <a class="search-result" href="${siteHref(item.url)}">
            <span class="search-result__type">${esc(item.jenis || 'Halaman')}</span>
            <strong>${esc(item.tajuk || '')}</strong>
            <span>${esc(item.keterangan || '')}</span>
          </a>
        </li>`
      )
      .join('');
  };

  const bukaCarian = () => {
    if (terbuka) {
      input.focus({ preventScroll: true });
      input.select();
      return;
    }

    // Beritahu modul lain (contoh: menu mudah alih) supaya menutup dahulu.
    document.dispatchEvent(new CustomEvent('kafai:carian-buka'));

    terbuka = true;
    mainnav.classList.add('is-carian');
    root.classList.add('is-buka');
    openButton.setAttribute('aria-expanded', 'true');
    openButton.inert = true;
    if (nav) nav.inert = true;
    form.inert = false;
    panel.inert = false;
    selaraskanInert();

    input.focus({ preventScroll: true });
    render(input.value);
    muatUntukCarian();
  };

  const tutupCarian = ({ pulihFokus = true } = {}) => {
    if (!terbuka) return;

    terbuka = false;
    mainnav.classList.remove('is-carian');
    root.classList.remove('is-buka');
    openButton.setAttribute('aria-expanded', 'false');
    form.inert = true;
    panel.inert = true;
    openButton.inert = false;
    if (nav) nav.inert = false;
    if (brand) brand.inert = false;
    if (toggle) toggle.inert = false;

    input.value = '';
    results.innerHTML = '';
    status.textContent = '';

    if (pulihFokus) openButton.focus({ preventScroll: true });
  };

  // ---------- Peristiwa ----------
  openButton.addEventListener('click', bukaCarian);

  closeButton?.addEventListener('click', () => tutupCarian());

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    render(input.value);
  });

  input.addEventListener('input', () => {
    render(input.value);
    muatUntukCarian();
  });

  // Cadangan pantas: isi medan dan papar hasil serta-merta.
  panel.addEventListener('click', (event) => {
    const chip = event.target.closest?.('[data-cari]');
    if (!chip) return;
    input.value = chip.dataset.cari || '';
    input.focus({ preventScroll: true });
    render(input.value);
    muatUntukCarian();
  });

  root.addEventListener('keydown', (event) => {
    if (!terbuka) return;

    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      tutupCarian();
      return;
    }

    if (event.key === 'ArrowDown' && event.target === input) {
      const first = results.querySelector('.search-result');
      if (first) {
        event.preventDefault();
        first.focus();
      }
      return;
    }

    if (event.key === 'ArrowUp' && event.target.closest?.('.search-result')) {
      const semua = [...results.querySelectorAll('.search-result')];
      if (semua.indexOf(event.target.closest('.search-result')) === 0) {
        event.preventDefault();
        input.focus({ preventScroll: true });
      }
    }
  });

  // Klik di luar kawasan carian menutup medan tanpa merampas fokus.
  document.addEventListener('pointerdown', (event) => {
    if (!terbuka || root.contains(event.target)) return;
    tutupCarian({ pulihFokus: false });
  });

  // Menu mudah alih / modul lain meminta carian ditutup.
  document.addEventListener('kafai:carian-tutup', () => {
    tutupCarian({ pulihFokus: false });
  });

  // Pintasan papan kekunci: "/" atau Ctrl/⌘ + K.
  document.addEventListener('keydown', (event) => {
    if (event.defaultPrevented) return;

    const target = event.target;
    const menaip =
      target instanceof HTMLElement &&
      (target.closest('input, textarea, select, [contenteditable="true"]') ||
        target.isContentEditable);
    const cmdK =
      (event.ctrlKey || event.metaKey) &&
      !event.altKey &&
      !event.shiftKey &&
      event.key.toLowerCase() === 'k';
    const slash =
      event.key === '/' && !event.ctrlKey && !event.metaKey && !event.altKey && !menaip;

    if (!cmdK && !slash) return;
    // Jangan ganggu dialog modal lain (contoh: chatbot).
    if (document.querySelector('dialog[open]')) return;

    event.preventDefault();
    bukaCarian();
  });

  // Ikut perubahan saiz: pastikan `inert` jenama sepadan dengan mod mudah alih.
  mediaMudah.addEventListener?.('change', selaraskanInert);
}
