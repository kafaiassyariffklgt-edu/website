/**
 * sorotan.js — slaid gambar bertindan dan indeks sorotan program di halaman utama.
 *
 * Tiga kad kelihatan pada satu masa. Kad hadapan bergerak keluar untuk
 * mendedahkan kad di belakang; keterangan gambar dipaparkan di bawah slaid.
 * Sorotan diambil automatik daripada SEMUA program disahkan yang bertarikh
 * dalam data/aktiviti.json (tarikh mula menurun) — tiada had bilangan.
 *
 * Indeks sorotan (senarai kad berperingkat) dijana secara statik oleh
 * tools/program.mjs daripada data yang sama; modul ini hanya mengikat
 * interaksi, menyelaraskan keadaan aktif dan membina semula senarai jika
 * data berbeza. Program tanpa gambar menggunakan poster tipografi terbina.
 */

import { getJSON, formatDate } from './utils.js';
import { siteHref } from '../paths.js';
import { initAnyFlipSlider } from './anyflip.js';

const DEFAULT_INTERVAL = 7000;
const ANIMATION_MS = 560;
const POSTER_TAG = 'Sorotan program';
const SPEEDS = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3];
const DEFAULT_SPEED_INDEX = SPEEDS.indexOf(1);
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];

function formatSpeed(value) {
  return `${value}×`;
}

function pad2(value) {
  return String(value).padStart(2, '0');
}

function nomborSorotan(n, jumlah) {
  return `${pad2(n)} / ${pad2(jumlah)}`;
}

function formatProgramDate(iso, tamat) {
  if (!iso) return '';
  const date = new Date(`${iso}T00:00:00`);
  if (Number.isNaN(date.getTime())) return String(iso);
  const weekdayFmt = new Intl.DateTimeFormat('ms-MY', { weekday: 'long' });
  const weekday = weekdayFmt.format(date);
  const isoB = tamat || iso;
  const dateB = new Date(`${isoB}T00:00:00`);
  if (Number.isNaN(dateB.getTime()) || isoB === iso) {
    return `${formatDate(iso)} (${weekday})`;
  }
  const weekdayB = weekdayFmt.format(dateB);
  const [tahunA, bulanA, hariA] = iso.split('-').map(Number);
  const [tahunB, bulanB, hariB] = isoB.split('-').map(Number);
  if (tahunA === tahunB && bulanA === bulanB && hariA && hariB) {
    return `${hariA}–${formatDate(isoB)} (${weekday} & ${weekdayB})`;
  }
  return `${formatDate(iso)} – ${formatDate(isoB)} (${weekday} & ${weekdayB})`;
}

function pecahTarikh(iso) {
  const [tahun, bulan, hari] = String(iso || '').split('-').map(Number);
  if (!tahun || !bulan || !hari) return null;
  return { tahun, bulan, hari };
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

function pautanButiran(record) {
  const laporan = String(record?.laporan || '').trim().replace(/^\/+/, '');
  if (laporan) return laporan;
  const slug = String(record?.slug || record?.id || '').trim();
  return slug ? `pages/program.html?slug=${encodeURIComponent(slug)}` : 'pages/program.html';
}

function gambarSorotan(record) {
  const senarai =
    Array.isArray(record?.sorotanGambar) && record.sorotanGambar.length
      ? record.sorotanGambar
      : record?.gambar;
  return Array.isArray(senarai) ? senarai.filter((image) => image && image.src) : [];
}

function senaraiSorotan(items) {
  if (!Array.isArray(items)) return [];
  return items
    .filter(
      (item) =>
        item &&
        item.status === 'disahkan' &&
        /^\d{4}-\d{2}-\d{2}$/.test(String(item.tarikh || ''))
    )
    .sort((a, b) => {
      const tarikh = String(b.tarikh).localeCompare(String(a.tarikh));
      if (tarikh) return tarikh;
      const tamat = String(b.tarikh_tamat || b.tarikh).localeCompare(
        String(a.tarikh_tamat || a.tarikh)
      );
      if (tamat) return tamat;
      return (Number(b.id) || 0) - (Number(a.id) || 0);
    });
}

function setupSlideshow(root) {
  if (!root) return null;

  let slides = Array.from(root.querySelectorAll('[data-sorotan-slide]'));

  const stage = root.querySelector('[data-sorotan-stage]');
  const caption = root.querySelector('[data-sorotan-caption]');
  const count = root.querySelector('[data-sorotan-count]');
  const prevButton = root.querySelector('[data-sorotan-prev]');
  const nextButton = root.querySelector('[data-sorotan-next]');
  const playButton = root.querySelector('[data-sorotan-play]');
  const playIcon = root.querySelector('[data-sorotan-play-icon]');
  const speedButton = root.querySelector('[data-sorotan-speed]');
  const speedLabel = root.querySelector('[data-sorotan-speed-label]');
  const controls = root.querySelector('[data-sorotan-controls]');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const baseInterval = Number(root.dataset.interval) || DEFAULT_INTERVAL;

  let index = 0;
  let busy = false;
  let timer = 0;
  let hovered = false;
  let focused = false;
  let paused = reducedMotion.matches || root.dataset.autoplay === 'false';
  let pointer = null;
  let speedIndex = DEFAULT_SPEED_INDEX;
  let speed = SPEEDS[speedIndex];

  function currentSlide() {
    return slides[index];
  }

  function paint() {
    if (!slides.length) {
      if (caption) caption.textContent = '';
      if (count) count.textContent = '';
      return;
    }

    slides.forEach((slide, position) => {
      const offset = (position - index + slides.length) % slides.length;
      slide.classList.toggle('is-front', offset === 0);
      slide.classList.toggle('is-mid', offset === 1);
      slide.classList.toggle('is-back', offset === 2);
      slide.setAttribute('aria-hidden', offset === 0 ? 'false' : 'true');
    });

    const slide = currentSlide();
    if (caption) {
      caption.textContent =
        slide?.dataset.caption || slide?.querySelector('img')?.alt || '';
    }
    if (count) count.textContent = `${index + 1} / ${slides.length}`;
  }

  function updatePlayButton() {
    const playing = !paused;
    playButton?.setAttribute('aria-pressed', String(playing));
    playButton?.setAttribute(
      'aria-label',
      playing ? 'Hentikan slaid automatik' : 'Mulakan slaid automatik'
    );
    if (playIcon) playIcon.textContent = playing ? '❚❚' : '▶';
  }

  function updateSpeedButton() {
    const label = formatSpeed(speed);
    if (speedLabel) speedLabel.textContent = label;
    speedButton?.setAttribute(
      'aria-label',
      `Kelajuan slaid ${label}. Tekan untuk tukar kelajuan.`
    );
    speedButton?.setAttribute('title', `Kelajuan slaid: ${label}`);
  }

  function schedule() {
    window.clearTimeout(timer);
    const focusPaused =
      focused && !document.activeElement?.closest('.sorotan__controls');
    if (paused || hovered || focusPaused || document.hidden || slides.length < 2) return;
    timer = window.setTimeout(() => go(1, true), baseInterval / speed);
  }

  function go(direction, automatic = false) {
    if (busy || slides.length < 2) return;

    busy = true;
    window.clearTimeout(timer);

    const outgoing = currentSlide();
    const nextIndex = (index + direction + slides.length) % slides.length;

    document.documentElement.style.setProperty('--sorotan-dir', String(direction));

    if (direction > 0 && slides.length > 3) {
      outgoing.classList.add('is-leaving');
    }

    index = nextIndex;
    paint();

    const finish = () => {
      outgoing.classList.remove('is-leaving');
      busy = false;
      paint();
      schedule();
    };

    window.setTimeout(finish, reducedMotion.matches ? 30 : ANIMATION_MS);

    if (automatic) {
      // Memastikan pembaca skrin tidak mengganggu slaid automatik.
      caption?.setAttribute('aria-live', 'off');
    } else {
      caption?.setAttribute('aria-live', 'polite');
    }
  }

  function setSlides(nextSlides) {
    slides = Array.isArray(nextSlides) ? nextSlides : [];
    if (stage) stage.replaceChildren(...slides);
    if (controls) controls.hidden = slides.length < 2;
    index = 0;
    busy = false;
    window.clearTimeout(timer);
    paint();
    schedule();
  }

  prevButton?.addEventListener('click', () => go(-1));
  nextButton?.addEventListener('click', () => go(1));

  playButton?.addEventListener('click', () => {
    paused = !paused;
    updatePlayButton();
    schedule();
  });

  speedButton?.addEventListener('click', () => {
    speedIndex = (speedIndex + 1) % SPEEDS.length;
    speed = SPEEDS[speedIndex];
    updateSpeedButton();
    schedule();
  });

  root.addEventListener('mouseenter', () => {
    hovered = true;
    schedule();
  });

  root.addEventListener('mouseleave', () => {
    hovered = false;
    schedule();
  });

  root.addEventListener('focusin', () => {
    focused = true;
    schedule();
  });

  root.addEventListener('focusout', (event) => {
    if (!root.contains(event.relatedTarget)) {
      focused = false;
      schedule();
    }
  });

  root.addEventListener('keydown', (event) => {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      go(-1);
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      go(1);
    }
  });

  stage?.addEventListener('pointerdown', (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    pointer = { x: event.clientX, y: event.clientY, id: event.pointerId };
  });

  stage?.addEventListener('pointerup', (event) => {
    if (!pointer || pointer.id !== event.pointerId) return;
    const dx = event.clientX - pointer.x;
    const dy = event.clientY - pointer.y;
    pointer = null;

    if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
    go(dx < 0 ? 1 : -1);
  });

  stage?.addEventListener('pointercancel', () => {
    pointer = null;
  });

  stage?.addEventListener('dragstart', (event) => event.preventDefault());

  document.addEventListener('visibilitychange', schedule);

  reducedMotion.addEventListener?.('change', () => {
    if (reducedMotion.matches) {
      paused = true;
      updatePlayButton();
      schedule();
    }
  });

  updatePlayButton();
  updateSpeedButton();
  paint();
  schedule();

  return { setSlides };
}

function createSlide(image, index) {
  const figure = document.createElement('figure');
  figure.className = 'sorotan__slide';
  if (index === 0) figure.classList.add('is-front');
  else if (index === 1) figure.classList.add('is-mid');
  else if (index === 2) figure.classList.add('is-back');
  figure.dataset.sorotanSlide = '';
  figure.dataset.caption = image.kapsyen || image.alt || '';
  figure.setAttribute('aria-hidden', index === 0 ? 'false' : 'true');

  const img = document.createElement('img');
  img.src = siteHref(image.src);
  img.alt = image.alt || '';
  img.width = 1080;
  img.height = 1350;
  img.decoding = 'async';
  img.draggable = false;
  if (index === 0) {
    img.setAttribute('fetchpriority', 'high');
  } else {
    img.loading = 'lazy';
  }

  figure.appendChild(img);
  return figure;
}

function createPoster(record, index, total, brand) {
  const figure = document.createElement('figure');
  figure.className = 'sorotan__slide';
  figure.dataset.sorotanSlide = '';
  figure.dataset.caption = record.ringkas || record.caption || record.tajuk || '';
  figure.setAttribute('aria-hidden', 'true');

  const poster = document.createElement('div');
  poster.className = 'sorotan__poster';

  const top = document.createElement('div');
  top.className = 'sorotan__poster-top';
  const brandEl = document.createElement('span');
  brandEl.className = 'sorotan__poster-brand';
  brandEl.textContent = brand || '';
  const tag = document.createElement('span');
  tag.className = 'sorotan__poster-tag';
  tag.textContent = POSTER_TAG;
  top.append(brandEl, tag);

  const main = document.createElement('div');
  main.className = 'sorotan__poster-main';
  const date = document.createElement('span');
  date.className = 'sorotan__poster-date';
  date.textContent = formatProgramDate(record.tarikh, record.tarikh_tamat);
  const title = document.createElement('strong');
  title.className = 'sorotan__poster-title';
  title.textContent = record.tajuk || '';
  main.append(date, title);

  const foot = document.createElement('div');
  foot.className = 'sorotan__poster-foot';
  const meta = document.createElement('span');
  meta.className = 'sorotan__poster-meta';
  meta.textContent = [record.kategori, record.lokasi].filter(Boolean).join(' · ');
  const no = document.createElement('span');
  no.className = 'sorotan__poster-no';
  no.setAttribute('aria-hidden', 'true');
  no.textContent = nomborSorotan(index + 1, total);
  foot.append(meta, no);

  poster.append(top, main, foot);
  figure.appendChild(poster);
  return figure;
}

function binaKadRel(record, index) {
  const li = document.createElement('li');
  const card = document.createElement('a');
  card.className = 'sorotan__card';
  card.href = siteHref(pautanButiran(record));
  card.dataset.sorotanItem = String(record.slug || record.id || '');
  if (index === 0) card.setAttribute('aria-current', 'true');

  const stub = stubTarikh(record.tarikh, record.tarikh_tamat);
  const stubEl = document.createElement('span');
  stubEl.className = 'sorotan__card-stub';
  stubEl.setAttribute('aria-hidden', 'true');
  const day = document.createElement('span');
  day.className = 'sorotan__card-day';
  day.textContent = stub.hari;
  const month = document.createElement('span');
  month.className = 'sorotan__card-month';
  month.textContent = stub.bulan;
  const year = document.createElement('span');
  year.className = 'sorotan__card-year';
  year.textContent = stub.tahun;
  stubEl.append(day, month, year);

  const body = document.createElement('span');
  body.className = 'sorotan__card-body';
  const head = document.createElement('span');
  head.className = 'sorotan__card-head';
  const tag = document.createElement('span');
  tag.className = 'sorotan__card-tag';
  tag.textContent = record.kategori || '';
  const num = document.createElement('span');
  num.className = 'sorotan__card-num';
  num.setAttribute('aria-hidden', 'true');
  num.textContent = pad2(index + 1);
  head.append(tag, num);
  const title = document.createElement('span');
  title.className = 'sorotan__card-title';
  title.textContent = record.tajuk || '';
  body.append(head, title);

  card.append(stubEl, body);
  li.append(card);
  return li;
}

function applyProgram(section, slideshow, panel, record, index, total, brand) {
  const setText = (selector, value) => {
    const element = section.querySelector(selector);
    if (element) element.textContent = value || '';
  };

  setText('[data-sorotan-seq]', nomborSorotan(index + 1, total));
  setText('[data-sorotan-title]', record.tajuk);

  const date = section.querySelector('[data-sorotan-date]');
  if (date) {
    date.textContent = formatProgramDate(record.tarikh, record.tarikh_tamat);
    if (record.tarikh) date.setAttribute('datetime', record.tarikh);
    else date.removeAttribute('datetime');
  }
  const dateFact = section.querySelector('[data-sorotan-fact="tarikh"]');
  if (dateFact) dateFact.hidden = !record.tarikh;

  const factValues = {
    masa: record.masa,
    tempat: record.lokasi,
    kehadiran: record.kehadiran,
  };
  const factSelectors = {
    masa: '[data-sorotan-time]',
    tempat: '[data-sorotan-place]',
    kehadiran: '[data-sorotan-attendance]',
  };

  Object.entries(factValues).forEach(([key, value]) => {
    setText(factSelectors[key], value);
    const fact = section.querySelector(`[data-sorotan-fact="${key}"]`);
    if (fact) fact.hidden = !value;
  });

  const captionText = String(record.caption || '').trim();
  const paragraphs = captionText
    ? captionText.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean)
    : [];

  setText('[data-sorotan-lead]', record.ringkas || paragraphs[0] || '');
  const detailsText = paragraphs.slice(1, 3).join('\n\n');
  const details = section.querySelector('[data-sorotan-text]');
  if (details) {
    details.textContent = detailsText;
    details.hidden = !detailsText;
  }

  const quote = section.querySelector('[data-sorotan-quote]');
  if (quote) {
    quote.hidden = !record.petikan;
    setText('[data-sorotan-quote-text]', record.petikan);
    setText('[data-sorotan-quote-cite]', record.petikan_oleh);
  }

  const reportRow = section.querySelector('[data-sorotan-report-row]');
  const reportLink = section.querySelector('[data-sorotan-report]');
  if (reportRow && reportLink) {
    reportLink.href = siteHref(pautanButiran(record));
    reportRow.hidden = false;
  }

  const gallery = gambarSorotan(record);
  slideshow.setSlides(
    gallery.length ? gallery.map(createSlide) : [createPoster(record, index, total, brand)]
  );

  const region = section.querySelector('[data-sorotan-slideshow]');
  if (region) region.setAttribute('aria-label', `Galeri gambar ${record.tajuk || ''}`);

  panel.setOpen(false);
}

function setupProgramPanel(section) {
  const toggle = section.querySelector('[data-sorotan-toggle]');
  const details = section.querySelector('[data-sorotan-details]');
  const label = section.querySelector('[data-sorotan-toggle-label]');
  if (!toggle || !details) return { setOpen() {} };

  function setOpen(open) {
    section.classList.toggle('is-open', open);
    toggle.setAttribute('aria-expanded', String(open));
    details.toggleAttribute('inert', !open);
    details.setAttribute('aria-hidden', String(!open));
    if (label) label.textContent = open ? 'Sembunyikan butiran' : 'Butiran program';
  }

  toggle.addEventListener('click', () => {
    setOpen(!section.classList.contains('is-open'));
  });

  section.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && section.classList.contains('is-open')) {
      setOpen(false);
      toggle.focus();
    }
  });

  setOpen(section.classList.contains('is-open'));

  return { setOpen };
}

function setupFeatured(section, slideshow, panel) {
  const rail = section.querySelector('[data-sorotan-rail]');
  const pager = section.querySelector('[data-sorotan-pager]');
  const prevProgram = section.querySelector('[data-sorotan-program-prev]');
  const nextProgram = section.querySelector('[data-sorotan-program-next]');
  const totalEl = section.querySelector('[data-sorotan-total]');
  const brand = section.dataset.sorotanBrand || '';
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  let featured = [];
  let cards = [];
  let currentIndex = 0;

  getJSON('/data/aktiviti.json')
    .then((items) => {
      if (!Array.isArray(items)) return;

      featured = senaraiSorotan(items);
      if (!featured.length) return;

      if (totalEl) totalEl.textContent = String(featured.length);

      if (rail) {
        const sedia = Array.from(rail.querySelectorAll('[data-sorotan-item]'));
        const sepadan =
          sedia.length === featured.length &&
          sedia.every(
            (el, i) =>
              el.dataset.sorotanItem === String(featured[i].slug || featured[i].id || '')
          );
        if (!sepadan) {
          rail.replaceChildren(...featured.map((record, index) => binaKadRel(record, index)));
        }

        cards = Array.from(rail.querySelectorAll('[data-sorotan-item]'));
        cards.forEach((card, index) => {
          card.addEventListener('click', (event) => {
            if (
              event.defaultPrevented ||
              event.button !== 0 ||
              event.metaKey ||
              event.ctrlKey ||
              event.shiftKey ||
              event.altKey
            ) {
              return;
            }
            event.preventDefault();
            activate(index);
          });
        });
      }

      function scrollRailTo(card) {
        if (!rail || !card) return;
        const cardRect = card.getBoundingClientRect();
        const railRect = rail.getBoundingClientRect();
        const left = rail.scrollLeft + (cardRect.left - railRect.left);
        rail.scrollTo({
          left: Math.max(0, left),
          behavior: reducedMotion.matches ? 'auto' : 'smooth',
        });
      }

      function activate(index, { scroll = false } = {}) {
        if (!featured.length) return;
        currentIndex = ((index % featured.length) + featured.length) % featured.length;

        cards.forEach((card, i) => {
          if (i === currentIndex) card.setAttribute('aria-current', 'true');
          else card.removeAttribute('aria-current');
        });

        applyProgram(
          section,
          slideshow,
          panel,
          featured[currentIndex],
          currentIndex,
          featured.length,
          brand
        );

        if (scroll) scrollRailTo(cards[currentIndex]);
      }

      function step(direction) {
        activate(currentIndex + direction, { scroll: true });
      }

      if (featured.length > 1) {
        pager?.removeAttribute('hidden');
        prevProgram?.addEventListener('click', () => step(-1));
        nextProgram?.addEventListener('click', () => step(1));
      } else {
        pager?.setAttribute('hidden', '');
      }

      activate(0);
    })
    .catch((error) => {
      console.error('Sorotan: gagal memuat data -', error.message);
    });
}

export function initSorotan() {
  const section = document.querySelector('[data-sorotan]');
  if (!section) return;

  const slideshow = setupSlideshow(section.querySelector('[data-sorotan-slideshow]'));
  const panel = setupProgramPanel(section);
  if (!slideshow) return;

  setupFeatured(section, slideshow, panel);

  // Load AnyFlip slides after initial setup
  initAnyFlipSlider('[data-sorotan-stage]');
}
