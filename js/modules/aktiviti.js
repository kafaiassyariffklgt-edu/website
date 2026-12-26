/**
 * aktiviti.js — program sekolah berfasa (akan datang → sedang berlangsung → selepas program).
 *
 * Sumber:
 *   data/aktiviti.json                     senarai kalendar semua program
 *   program/<slug>/program.json            identiti, tentatif, peserta, tindakan wajib
 *   program/<slug>/semasa.json             kemas kini semasa program berlangsung
 *   program/<slug>/laporan.json            laporan akhir: hasil, dokumentasi, rumusan, kelebihan, penambahbaikan
 *
 * Fasa ditentukan daripada tarikh hari ini (Asia/Kuala_Lumpur) dan julat tarikh
 * program. Tiada kandungan rekaan diisi untuk fasa yang belum berlaku; ruang
 * yang belum lengkap dipaparkan sebagai "belum tersedia".
 *
 * Modul ini digunakan oleh halaman Program (senarai + butiran) dan bahagian
 * "Program seterusnya" di halaman utama.
 */

import { siteHref } from '../paths.js';
import { esc, formatDate, getJSON } from './utils.js';

let itemsPromise;

const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];

const FASA = {
  'akan-datang': {
    label: 'Akan datang',
    keterangan: 'Persediaan & tentatif',
  },
  'sedang-berlangsung': {
    label: 'Sedang berlangsung',
    keterangan: 'Laporan semasa & ikut aturcara',
  },
  selepas: {
    label: 'Selepas program',
    keterangan: 'Laporan & penilaian',
  },
};

const URUTAN_FASA = ['akan-datang', 'sedang-berlangsung', 'selepas'];

const LABEL_SLOT = {
  dijadualkan: 'Dijadualkan',
  semasa: 'Sedang berlangsung',
  selesai: 'Selesai',
  ditunda: 'Ditunda',
};

/* --------------------------------------------------------------------------
   Tarikh & fasa
   -------------------------------------------------------------------------- */

function todayISO() {
  try {
    const parts = new Intl.DateTimeFormat('en', {
      timeZone: 'Asia/Kuala_Lumpur',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const values = Object.fromEntries(
      parts.filter((part) => part.type !== 'literal').map((part) => [part.type, part.value])
    );
    return `${values.year}-${values.month}-${values.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function pecahTarikh(iso) {
  const [tahun, bulan, hari] = String(iso || '').split('-').map(Number);
  if (!tahun || !bulan || !hari) return null;
  return { tahun, bulan, hari };
}

function bezaHari(dariISO, keISO) {
  const a = pecahTarikh(dariISO);
  const b = pecahTarikh(keISO);
  if (!a || !b) return 0;
  const ms = Date.UTC(b.tahun, b.bulan - 1, b.hari) - Date.UTC(a.tahun, a.bulan - 1, a.hari);
  return Math.round(ms / 86400000);
}

function namaHari(iso) {
  const t = pecahTarikh(iso);
  if (!t) return '';
  return HARI[new Date(t.tahun, t.bulan - 1, t.hari).getDay()];
}

function formatTarikhJulat(mula, tamat) {
  if (!mula) return 'Tarikh belum disahkan';
  const a = pecahTarikh(mula);
  const b = pecahTarikh(tamat || mula);
  if (!a) return esc(mula);
  if (!b || (a.tahun === b.tahun && a.bulan === b.bulan && a.hari === b.hari)) {
    return formatDate(mula);
  }
  if (a.tahun === b.tahun && a.bulan === b.bulan) {
    return `${a.hari}–${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
  }
  if (a.tahun === b.tahun) {
    return `${a.hari} ${BULAN[a.bulan - 1]} – ${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
  }
  return `${a.hari} ${BULAN[a.bulan - 1]} ${a.tahun} – ${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
}

function hariJulat(mula, tamat) {
  if (!mula) return '';
  const h1 = namaHari(mula);
  const h2 = namaHari(tamat || mula);
  if (!h1) return '';
  return h1 === h2 ? h1 : `${h1} & ${h2}`;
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

function ringkasModel(item) {
  const tarikh = String(item?.tarikh || item?.tarikh_mula || '');
  const mentahTamat = String(item?.tarikh_tamat || item?.tarikh_mula || tarikh || '');
  const tamat = mentahTamat && tarikh && mentahTamat >= tarikh ? mentahTamat : tarikh;
  return { ...item, tarikh, tarikh_tamat: tamat };
}

function fasaProgram(item, today = todayISO()) {
  if (!item?.tarikh) return null;
  if (item.status_program === 'selesai') return 'selepas';
  if (today < item.tarikh) return 'akan-datang';
  if (today <= (item.tarikh_tamat || item.tarikh)) return 'sedang-berlangsung';
  return 'selepas';
}

function notaFasa(item, today = todayISO()) {
  const fasa = fasaProgram(item, today);
  if (!fasa) return 'Tarikh program belum disahkan.';
  if (fasa === 'akan-datang') {
    const hari = bezaHari(today, item.tarikh);
    if (hari === 1) return `Program bermula esok, ${formatDate(item.tarikh)}.`;
    return `Program bermula dalam ${hari} hari (${formatDate(item.tarikh)}).`;
  }
  if (fasa === 'sedang-berlangsung') {
    const hariKe = bezaHari(item.tarikh, today) + 1;
    const jumlah = bezaHari(item.tarikh, item.tarikh_tamat || item.tarikh) + 1;
    return `Hari ke-${hariKe} daripada ${jumlah} hari program.`;
  }
  return `Program telah tamat pada ${formatDate(item.tarikh_tamat || item.tarikh)}.`;
}

/* --------------------------------------------------------------------------
   Muat data
   -------------------------------------------------------------------------- */

function loadItems() {
  if (!itemsPromise) {
    itemsPromise = getJSON('/data/aktiviti.json').then((data) => {
      if (!Array.isArray(data)) {
        throw new Error('data/aktiviti.json mesti mengandungi senarai JSON.');
      }
      return data.filter((item) => item && item.status !== 'ditarik').map(ringkasModel);
    });
  }
  return itemsPromise;
}

function slugFolderSelamat(folder) {
  return typeof folder === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(folder) ? folder : '';
}

async function loadFolderProgram(folder) {
  const slug = slugFolderSelamat(folder);
  if (!slug) return null;
  const base = `program/${slug}`;
  try {
    const program = await getJSON(`${base}/program.json`);
    if (!program || typeof program !== 'object' || Array.isArray(program)) return null;
    const [semasa, laporan] = await Promise.all([
      getJSON(`${base}/semasa.json`).catch(() => null),
      getJSON(`${base}/laporan.json`).catch(() => null),
    ]);
    return {
      program,
      semasa: semasa && typeof semasa === 'object' && !Array.isArray(semasa) ? semasa : null,
      laporan: laporan && typeof laporan === 'object' && !Array.isArray(laporan) ? laporan : null,
    };
  } catch (error) {
    console.warn(`Program: folder "${slug}" tidak dapat dimuatkan -`, error.message);
    return null;
  }
}

function binaModel(item, folder) {
  const p = folder?.program && typeof folder.program === 'object' ? folder.program : {};
  const tarikh = String(p.tarikh_mula || item.tarikh || '');
  const mentahTamat = String(p.tarikh_tamat || item.tarikh_tamat || tarikh);
  const tarikh_tamat = mentahTamat && tarikh && mentahTamat >= tarikh ? mentahTamat : tarikh;
  const gambarItem = Array.isArray(item.gambar) ? item.gambar : [];

  return {
    item,
    adaFolder: Boolean(folder?.program),
    slug: item.slug || p.slug || item.id || '',
    tajuk: p.tajuk || item.tajuk || '',
    tema: p.tema || '',
    kategori: p.kategori || item.kategori || '',
    status: item.status || p.status || '',
    status_program: p.status_program || item.status_program || '',
    sorotan: item.sorotan,
    ringkas: p.ringkas || item.ringkas || '',
    pengenalan: p.pengenalan || (typeof item.caption === 'string' ? item.caption.trim() : '') || item.ringkas || '',
    tarikh,
    tarikh_tamat,
    masa: p.masa || item.masa || '',
    lokasi: p.lokasi || item.lokasi || '',
    penganjur: p.penganjur || '',
    sasaran: p.sasaran || '',
    peserta: p.peserta && typeof p.peserta === 'object' ? p.peserta : null,
    slot: Array.isArray(p.slot) ? p.slot.filter((s) => s && s.tajuk) : [],
    tindakan: Array.isArray(p.tindakan) ? p.tindakan.filter((t) => typeof t === 'string' && t.trim()) : [],
    tentatif: Array.isArray(p.tentatif) ? p.tentatif.filter((d) => d && Array.isArray(d.item)) : [],
    tentatifNota: p.tentatif_nota || '',
    nota: p.nota || '',
    sumber: p.sumber || item.sumber || 'Kalendar program sekolah (data awam).',
    caption: typeof item.caption === 'string' ? item.caption.trim() : '',
    gambar: gambarItem,
    pautan: Array.isArray(p.pautan)
      ? p.pautan.filter(
          (x) =>
            x &&
            typeof x.url === 'string' &&
            /^https?:\/\//i.test(x.url.trim()) &&
            typeof x.label === 'string' &&
            x.label.trim()
        )
      : [],
    anyflipUrl: item.anyflipUrl || '',
    anyflipKapsyen: item.anyflipKapsyen || '',
    anyflipQr: item.anyflipQr && typeof item.anyflipQr === 'object' && typeof item.anyflipQr.src === 'string' && typeof item.anyflipQr.alt === 'string' ? item.anyflipQr : null,
    semasa: folder?.semasa || null,
    laporan: folder?.laporan || null,
    dikemaskini: p.dikemaskini || '',
  };
}

/* --------------------------------------------------------------------------
   Kad program (senarai & program seterusnya)
   -------------------------------------------------------------------------- */

function detailUrl(item) {
  const url = new URL(siteHref('pages/program.html'));
  url.searchParams.set('slug', item.slug || item.id || '');
  return url.href;
}

function sorted(items) {
  return [...items].sort((a, b) => String(b.tarikh || '').localeCompare(String(a.tarikh || '')));
}

function sortedAscending(items) {
  return [...items].sort((a, b) => String(a.tarikh || '').localeCompare(String(b.tarikh || '')));
}

/** Program disahkan, bukan sorotan, belum tamat (termasuk yang sedang berlangsung) — terdekat dahulu. */
function akanDatangItems(items, today = todayISO(), termasukSorotan = false) {
  return sortedAscending(
    items.filter(
      (item) =>
        item.status === 'disahkan' &&
        item.status_program !== 'selesai' &&
        (termasukSorotan || !item.sorotan) &&
        item.tarikh &&
        (item.tarikh_tamat || item.tarikh) >= today
    )
  );
}

function imageItems(item) {
  return Array.isArray(item.gambar)
    ? item.gambar.filter(
        (image) => image && typeof image.src === 'string' && typeof image.alt === 'string'
      )
    : [];
}

function localImageUrl(value) {
  const path = String(value || '').replaceAll('\\', '/');
  if (!path || path.startsWith('//') || /^[a-z][a-z0-9+.-]*:/i.test(path)) return '';
  if (path.split('/').includes('..')) return '';
  return siteHref(path);
}

function pillFasa(item, today = todayISO()) {
  if (item.status !== 'disahkan') {
    return '<span class="status-pill status-pill--draf">Cadangan</span>';
  }
  const fasa = fasaProgram(item, today);
  if (!fasa) return '';
  return `<span class="phase-pill phase-pill--${fasa}">${esc(FASA[fasa].label)}</span>`;
}

function cardMedia(item) {
  const image = imageItems(item)[0];
  const src = image ? localImageUrl(image.src) : '';
  if (!image || !src) return '';
  return `<section class="card__media program-card__media">
      <img src="${esc(src)}" alt="${esc(image.alt)}" loading="lazy" decoding="async">
    </section>`;
}

function renderCard(item, options = {}) {
  const today = options.today || todayISO();
  const url = detailUrl(item);
  const fasa = fasaProgram(item, today);
  const fasaAktif = item.status === 'disahkan' && fasa ? fasa : '';
  const stub = stubTarikh(item.tarikh, item.tarikh_tamat);
  const tarikhTeks = formatTarikhJulat(item.tarikh, item.tarikh_tamat);
  const nearest = options.nearest ? ' is-nearest' : '';
  const flag = options.nearest ? '<span class="program-card__flag">Terdekat</span>' : '';

  const tarikhHtml = item.tarikh
    ? `<time datetime="${esc(item.tarikh)}">${esc(tarikhTeks)}</time>`
    : '<span>Tarikh belum disahkan</span>';

  const stubHtml = `<section class="program-card__stub" aria-hidden="true">
        <span class="program-card__day">${esc(stub.hari)}</span>
        <span class="program-card__month">${esc(stub.bulan)}</span>
        <span class="program-card__year">${esc(stub.tahun)}</span>
      </section>`;

  return `<article class="card program-card${nearest}" data-tarikh="${esc(item.tarikh || '')}" data-tamat="${esc(item.tarikh_tamat || '')}"${fasaAktif ? ` data-fasa="${esc(fasaAktif)}"` : ''}>
    ${flag}${cardMedia(item)}
    <section class="program-card__row">
      ${stubHtml}
      <section class="card__body program-card__body">
        <section class="program-card__meta">
          ${tarikhHtml}
          ${item.kategori ? `<span class="card__tag">${esc(item.kategori)}</span>` : ''}
        </section>
        <h3 class="program-card__title"><a href="${esc(url)}">${esc(item.tajuk || '')}</a></h3>
        <p class="program-card__summary">${esc(item.ringkas || '')}</p>
        ${item.lokasi ? `<p class="program-card__place"><span class="visually-hidden">Lokasi: </span>${esc(item.lokasi)}</p>` : ''}
        <section class="program-card__foot">
          ${pillFasa(item, today)}
          <a class="card__link" href="${esc(url)}">Lihat butiran</a>
        </section>
      </section>
    </section>
  </article>`;
}

function paintLifecycleCounts(items, today = todayISO()) {
  const counts = { 'akan-datang': 0, 'sedang-berlangsung': 0, selepas: 0 };
  items.forEach((item) => {
    const fasa = fasaProgram(item, today);
    if (fasa) counts[fasa] += 1;
  });
  document.querySelectorAll('[data-fasa-count]').forEach((el) => {
    const kunci = el.dataset.fasaCount || '';
    if (kunci in counts) el.textContent = `${counts[kunci]} program`;
  });
}

/* --------------------------------------------------------------------------
   Butiran program — bahagian kitaran hayat
   -------------------------------------------------------------------------- */

function stateChip(text, tone = 'pending') {
  return `<span class="section-state section-state--${esc(tone)}">${esc(text)}</span>`;
}

function phaseHead(no, label, title, lead, extra = '') {
  return `<header class="program-phase__head">
    <p class="program-phase__eyebrow">${esc(no)} · ${esc(label)}</p>
    <section class="program-phase__title-row">
      <h2 class="program-phase__title">${esc(title)}</h2>
      ${extra}
    </section>
    ${lead ? `<p class="program-phase__lead">${esc(lead)}</p>` : ''}
  </header>`;
}

function renderPhaseRail(model, today) {
  const fasa = fasaProgram(model, today) || 'akan-datang';
  const indeks = Math.max(URUTAN_FASA.indexOf(fasa), 0);
  const anchor = {
    'akan-datang': 'fasa-persediaan',
    'sedang-berlangsung': 'fasa-semasa',
    selepas: 'fasa-selepas',
  };

  const senarai = URUTAN_FASA.map((kunci, i) => {
    const status = i < indeks ? 'is-past' : i === indeks ? 'is-current' : 'is-next';
    const tag = i < indeks ? 'Selesai' : i === indeks ? 'Fasa semasa' : 'Seterusnya';
    const current = i === indeks ? ' aria-current="step"' : '';
    return `<li class="phase-rail__item ${status}" data-fasa="${kunci}">
      <a href="#${anchor[kunci]}"${current}>
        <span class="phase-rail__no">0${i + 1} · ${tag}</span>
        <span class="phase-rail__label">${esc(FASA[kunci].label)}</span>
        <span class="phase-rail__sub">${esc(FASA[kunci].keterangan)}</span>
      </a>
    </li>`;
  }).join('');

  return `<nav class="phase-rail" aria-label="Kitaran hayat program">
    <ol class="phase-rail__list">${senarai}</ol>
    <p class="phase-rail__note"><strong>Fasa semasa:</strong> ${esc(FASA[fasa].label)} · ${esc(notaFasa(model, today))}</p>
  </nav>`;
}

function pillsDetail(model, today) {
  const keluar = [];
  if (model.kategori) keluar.push(`<span class="card__tag">${esc(model.kategori)}</span>`);
  keluar.push(
    model.status === 'disahkan'
      ? '<span class="status-pill status-pill--disahkan">Disahkan</span>'
      : '<span class="status-pill status-pill--draf">Cadangan</span>'
  );
  const fasa = fasaProgram(model, today);
  if (fasa) {
    keluar.push(`<span class="phase-pill phase-pill--${fasa}">${esc(FASA[fasa].label)}</span>`);
    if (fasa === 'akan-datang') {
      const hari = bezaHari(today, model.tarikh);
      keluar.push(`<span class="countdown-chip">${hari <= 1 ? 'Esok' : `${hari} hari lagi`}</span>`);
    } else if (fasa === 'sedang-berlangsung') {
      const hariKe = bezaHari(model.tarikh, today) + 1;
      const jumlah = bezaHari(model.tarikh, model.tarikh_tamat) + 1;
      keluar.push(`<span class="countdown-chip countdown-chip--aktif">Hari ke-${hariKe} / ${jumlah}</span>`);
    }
  }
  return keluar.join('');
}

function renderFacts(model, today) {
  const stub = stubTarikh(model.tarikh, model.tarikh_tamat);
  const tarikhTeks = formatTarikhJulat(model.tarikh, model.tarikh_tamat);
  const hariTeks = hariJulat(model.tarikh, model.tarikh_tamat);
  const pesertaTeks =
    (model.peserta && typeof model.peserta.ringkas === 'string' && model.peserta.ringkas.trim()) ||
    (model.peserta && Number(model.peserta.jumlah) > 0 ? `${model.peserta.jumlah} orang peserta` : '') ||
    model.sasaran ||
    '';

  const fakta = [];
  fakta.push(`<section class="program-facts__item program-facts__item--wide">
      <dt>Tarikh</dt>
      <dd>${model.tarikh ? `<time datetime="${esc(model.tarikh)}">${esc(tarikhTeks)}</time>${hariTeks ? ` · ${esc(hariTeks)}` : ''}` : 'Belum disahkan'}</dd>
    </section>`);
  if (model.lokasi) {
    fakta.push(`<section class="program-facts__item"><dt>Lokasi</dt><dd>${esc(model.lokasi)}</dd></section>`);
  }
  if (model.penganjur) {
    fakta.push(`<section class="program-facts__item"><dt>Penganjur</dt><dd>${esc(model.penganjur)}</dd></section>`);
  }
  if (pesertaTeks) {
    fakta.push(`<section class="program-facts__item"><dt>Peserta</dt><dd>${esc(pesertaTeks)}</dd></section>`);
  }
  if (model.tema) {
    fakta.push(`<section class="program-facts__item program-facts__item--wide"><dt>Tema</dt><dd>${esc(model.tema)}</dd></section>`);
  }

  return `<section class="program-facts" aria-label="Fakta program">
    <section class="program-facts__date" aria-hidden="true">
      <span class="program-facts__day">${esc(stub.hari)}</span>
      <span class="program-facts__month">${esc(stub.bulan)}</span>
      <span class="program-facts__year">${esc(stub.tahun)}</span>
    </section>
    <section class="program-facts__main">
      <section class="program-facts__pills">${pillsDetail(model, today)}</section>
      <dl class="program-facts__grid">${fakta.join('')}</dl>
    </section>
  </section>`;
}

function renderAgenda(tentatif) {
  const hari = tentatif
    .map((day, index) => {
      const tarikh = typeof day.tarikh === 'string' ? day.tarikh : '';
      const nama = tarikh ? namaHari(tarikh) : '';
      const tarikhPenuh = tarikh ? formatDate(tarikh) : '';
      const item = Array.isArray(day.item) ? day.item : [];
      const baris = item
        .map((row) => {
          if (!row || typeof row.tajuk !== 'string' || !row.tajuk.trim()) return '';
          const adaMasa = typeof row.masa === 'string' && row.masa.trim();
          const slotNo = Number.isInteger(row.slot) ? String(row.slot).padStart(2, '0') : '';
          const butiran = Array.isArray(row.butiran)
            ? row.butiran.filter((b) => typeof b === 'string' && b.trim())
            : [];
          const jenis = typeof row.jenis === 'string' && row.jenis.trim() ? row.jenis : 'rutin';
          return `<li class="agenda__row" data-jenis="${esc(jenis)}">
            ${
              adaMasa
                ? `<span class="agenda__time">${esc(row.masa)}</span>`
                : '<span class="agenda__time agenda__time--kosong" aria-hidden="true"></span>'
            }
            <section class="agenda__body">
              <p class="agenda__title">${slotNo ? `<span class="agenda__slot">Slot ${esc(slotNo)}</span>` : ''}<span>${esc(row.tajuk)}</span></p>
              ${
                butiran.length
                  ? `<ul class="agenda__notes">${butiran.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
                  : ''
              }
            </section>
          </li>`;
        })
        .filter(Boolean)
        .join('');

      const labelHari = [nama, tarikhPenuh].filter(Boolean).join(', ');
      return `<section class="agenda-day" aria-label="${esc(day.tajuk || `Hari ${index + 1}`)}">
        <header class="agenda-day__head">
          <span class="agenda-day__no">Hari ${esc(String(day.hari || index + 1))}</span>
          ${labelHari ? `<span class="agenda-day__date">${esc(labelHari)}</span>` : ''}
        </header>
        <ol class="agenda">${
          baris ||
          '<li class="agenda__row"><span class="agenda__time agenda__time--kosong" aria-hidden="true"></span><section class="agenda__body"><p class="agenda__title">Tentatif belum disahkan.</p></section></li>'
        }</ol>
      </section>`;
    })
    .join('');

  return `<section class="agenda-days">${hari}</section>`;
}

function detailGallery(gambar) {
  const images = (Array.isArray(gambar) ? gambar : [])
    .map((image) =>
      image && typeof image.src === 'string' && typeof image.alt === 'string'
        ? { ...image, url: localImageUrl(image.src) }
        : null
    )
    .filter((image) => image && image.url);
  if (!images.length) return '';

  return `<section class="activity-gallery">
    ${images
      .map(
        (image, index) => `<figure>
          <img src="${esc(image.url)}" alt="${esc(image.alt)}"
            loading="${index === 0 ? 'eager' : 'lazy'}" decoding="async">
          ${image.kapsyen ? `<figcaption>${esc(image.kapsyen)}</figcaption>` : ''}
        </figure>`
      )
      .join('')}
  </section>`;
}

function slaidIalahVideo(g) {
  return Boolean(g && (g.jenis === 'video' || /\.(mp4|webm|mov)(?:[?#].*)?$/i.test(g.src || g.url || '')));
}

function mimeVideo(url) {
  const laluan = String(url || '').split(/[?#]/)[0];
  if (/\.webm$/i.test(laluan)) return 'video/webm';
  if (/\.mov$/i.test(laluan)) return 'video/quicktime';
  return 'video/mp4';
}

function slaidMedia(g, index) {
  if (!slaidIalahVideo(g)) {
    return `<img src="${esc(g.url)}" alt="${esc(g.alt)}" loading="${index === 0 ? 'eager' : 'lazy'}" decoding="async">`;
  }
  const poster = g.posterUrl || localImageUrl(g.poster || '');
  return `<video controls preload="metadata" playsinline${poster ? ` poster="${esc(poster)}"` : ''} aria-label="${esc(g.alt || 'Video dokumentasi program')}">
        <source src="${esc(g.url)}" type="${mimeVideo(g.url)}">
        Pelayar anda tidak menyokong video. <a href="${esc(g.url)}">Muat turun video</a>.
      </video>`;
}

function galeriSlaid(imej) {
  const senarai = Array.isArray(imej) ? imej : [];
  if (!senarai.length) return '';
  if (senarai.length === 1) {
    const satu = senarai[0];
    const video = slaidIalahVideo(satu);
    return `<section class="activity-gallery report-gallery"><figure${video ? ' class="slaid-galeri__slaid--video"' : ''}>
      ${slaidMedia(satu, 0)}
      ${satu.kapsyen ? `<figcaption>${esc(satu.kapsyen)}</figcaption>` : ''}
    </figure></section>`;
  }

  const jumlah = senarai.length;
  const slaid = senarai
    .map(
      (g, index) => `<figure class="slaid-galeri__slaid${slaidIalahVideo(g) ? ' slaid-galeri__slaid--video' : ''}" role="group" aria-roledescription="slaid" aria-label="${index + 1} daripada ${jumlah}">
        ${slaidMedia(g, index)}
        ${g.kapsyen ? `<figcaption>${esc(g.kapsyen)}</figcaption>` : ''}
      </figure>`
    )
    .join('');

  return `<section class="slaid-galeri" data-slaid>
    <section class="slaid-galeri__frame">
      <section class="slaid-galeri__track" tabindex="0" aria-label="Slaid dokumentasi program (${jumlah} item)">${slaid}</section>
      <button type="button" class="slaid-galeri__nav slaid-galeri__nav--prev" data-slaid-prev aria-label="Slaid sebelumnya">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M15 5l-7 7 7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
      <button type="button" class="slaid-galeri__nav slaid-galeri__nav--next" data-slaid-next aria-label="Slaid seterusnya">
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>
      </button>
    </section>
    <section class="slaid-galeri__bar">
      <span class="slaid-galeri__kira" aria-live="polite" data-slaid-kira>1 / ${jumlah}</span>
    </section>
  </section>`;
}

function initSlaidGaleri(akar) {
  if (!akar) return;
  akar.querySelectorAll('[data-slaid]').forEach((hos) => {
    if (hos.dataset.siap === 'true') return;
    hos.dataset.siap = 'true';

    const trek = hos.querySelector('.slaid-galeri__track');
    const slaid = trek ? Array.from(trek.children) : [];
    if (!trek || slaid.length < 2) return;

    const kira = hos.querySelector('[data-slaid-kira]');
    const sebelum = hos.querySelector('[data-slaid-prev]');
    const selepas = hos.querySelector('[data-slaid-next]');
    const kurangGerak = window.matchMedia('(prefers-reduced-motion: reduce)');
    let indeks = 0;
    let rafMenunggu = false;

    const kemasKini = () => {
      if (kira) kira.textContent = `${indeks + 1} / ${slaid.length}`;
      if (sebelum) sebelum.disabled = indeks <= 0;
      if (selepas) selepas.disabled = indeks >= slaid.length - 1;
    };

    const jedaVideo = (kecuali) => {
      trek.querySelectorAll('video').forEach((video) => {
        if (video !== kecuali && !video.paused) video.pause();
      });
    };

    const pergiKe = (n) => {
      indeks = Math.max(0, Math.min(slaid.length - 1, n));
      jedaVideo(slaid[indeks]?.querySelector('video') || null);
      trek.scrollTo({
        left: indeks * trek.clientWidth,
        behavior: kurangGerak.matches ? 'auto' : 'smooth',
      });
      kemasKini();
    };

    trek.addEventListener(
      'scroll',
      () => {
        if (rafMenunggu) return;
        rafMenunggu = true;
        requestAnimationFrame(() => {
          rafMenunggu = false;
          const baru = Math.round(trek.scrollLeft / Math.max(trek.clientWidth, 1));
          if (baru !== indeks && baru >= 0 && baru < slaid.length) {
            indeks = baru;
            jedaVideo(slaid[baru]?.querySelector('video') || null);
            kemasKini();
          }
        });
      },
      { passive: true }
    );

    sebelum?.addEventListener('click', () => pergiKe(indeks - 1));
    selepas?.addEventListener('click', () => pergiKe(indeks + 1));
    trek.addEventListener('keydown', (event) => {
      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        pergiKe(indeks - 1);
      } else if (event.key === 'ArrowRight') {
        event.preventDefault();
        pergiKe(indeks + 1);
      }
    });
    window.addEventListener('resize', () => {
      trek.scrollTo({ left: indeks * trek.clientWidth, behavior: 'auto' });
    });

    kemasKini();
  });
}

function anyflipButton(model) {
  if (!model.anyflipUrl) return '';
  const kapsyen = model.anyflipKapsyen || 'Buku program dalam pembaca AnyFlip.';
  const qr = model.anyflipQr;
  const qrUrl = qr && typeof qr.src === 'string' ? localImageUrl(qr.src) : '';
  const qrHtml = qrUrl
    ? `<figure class="anyflip-qr">
        <img src="${esc(qrUrl)}" alt="${esc(qr.alt || 'Kod QR buku program')}" width="180" height="264" loading="lazy" decoding="async">
        ${typeof qr.kapsyen === 'string' && qr.kapsyen.trim() ? `<figcaption>${esc(qr.kapsyen)}</figcaption>` : ''}
      </figure>`
    : '';
  return `<section class="activity-detail__anyflip${qrHtml ? ' activity-detail__anyflip--qr' : ''}">
    <section class="activity-detail__anyflip-body">
      <a class="btn btn--gold btn--icon" href="${esc(model.anyflipUrl)}" target="_blank" rel="noopener noreferrer">
        <span aria-hidden="true">📖</span>
        <span>Buka Buku AnyFlip</span>
      </a>
      <p class="activity-detail__anyflip-hint">${esc(kapsyen)}</p>
    </section>
    ${qrHtml}
  </section>`;
}

function pautanProgram(model) {
  const pautan = Array.isArray(model.pautan) ? model.pautan : [];
  if (!pautan.length) return '';
  return `<section class="program-links">${pautan
    .map(
      (p) => `<a class="program-link" href="${esc(p.url.trim())}" target="_blank" rel="noopener noreferrer">
        <span class="program-link__label">${esc(p.label.trim())}</span>
        ${typeof p.keterangan === 'string' && p.keterangan.trim() ? `<span class="program-link__desc">${esc(p.keterangan.trim())}</span>` : ''}
        <span class="program-link__cta">Buka pautan <span aria-hidden="true">↗</span></span>
      </a>`
    )
    .join('')}</section>`;
}

const NOTA_SALURAN =
  'Maklumat masa dan dewan akan dimaklumkan menerusi saluran rasmi ' +
  '<a href="https://linktr.ee/KAFAIASTD" target="_blank" rel="noopener noreferrer">Linktree</a> ' +
  'dan <a href="https://www.facebook.com/kafai.assyariff/" target="_blank" rel="noopener noreferrer">Facebook</a> sekolah.';

function statusNote(model, today) {
  const fasa = fasaProgram(model, today);
  if (fasa !== 'akan-datang' || (model.masa && model.lokasi)) return '';
  return `<p class="activity-note">${NOTA_SALURAN}</p>`;
}

/* ---------- 01 · Persediaan ---------- */

function renderPersediaan(model, today) {
  const fasa = fasaProgram(model, today);
  let chip = '';
  if (fasa === 'akan-datang') chip = stateChip('Fasa semasa', 'current');
  else if (fasa === 'sedang-berlangsung' || fasa === 'selepas') chip = stateChip('Selesai', 'done');

  const bahagian = [];

  if (!model.adaFolder) {
    const ringkas = model.ringkas || model.pengenalan;
    bahagian.push(phaseHead('01', 'Maklumat program', 'Maklumat program', ringkas, chip));
    if (model.lokasi) {
      bahagian.push(`<p class="program-inline-fact"><strong>Lokasi:</strong> ${esc(model.lokasi)}</p>`);
    }
    bahagian.push(statusNote(model, today));
    if (model.caption) {
      bahagian.push(`<section class="activity-caption">${esc(model.caption)}</section>`);
    }
    if (model.gambar.length) {
      bahagian.push(`<h3 class="program-subhead">Gambar program</h3>${detailGallery(model.gambar)}`);
    }
    if (model.pautan.length) {
      bahagian.push(`<h3 class="program-subhead">Bahan &amp; pautan program</h3>${pautanProgram(model)}`);
    }
    bahagian.push(anyflipButton(model));
    return `<section class="program-phase" id="fasa-persediaan" aria-label="Maklumat dan persediaan program">${bahagian.join('')}</section>`;
  }

  bahagian.push(phaseHead('01', 'Akan datang', 'Persediaan & tentatif', model.pengenalan, chip));

  if (model.pautan.length) {
    bahagian.push(`<h3 class="program-subhead">Bahan &amp; pautan program</h3>${pautanProgram(model)}`);
  }

  if (model.tindakan.length) {
    bahagian.push(`<h3 class="program-subhead">Tindakan wajib &amp; makluman penting</h3>
      <section class="brief-panel">
        <ol class="brief-list">${model.tindakan.map((t) => `<li>${esc(t)}</li>`).join('')}</ol>
      </section>`);
  }

  if (model.slot.length) {
    bahagian.push(`<h3 class="program-subhead">Slot utama</h3>
      <ol class="slot-grid">
        ${model.slot
          .map(
            (s) => `<li class="slot-card">
              <span class="slot-card__no">${esc(String(s.no ?? '').padStart(2, '0'))}</span>
              <section>
                <p class="slot-card__title">${esc(s.tajuk || '')}</p>
                ${s.catatan ? `<p class="slot-card__note">${esc(s.catatan)}</p>` : ''}
              </section>
            </li>`
          )
          .join('')}
      </ol>`);
  }

  if (model.tentatif.length) {
    bahagian.push(`<h3 class="program-subhead">Tentatif program</h3>
      ${renderAgenda(model.tentatif)}
      ${model.tentatifNota ? `<p class="program-note">${esc(model.tentatifNota)}</p>` : ''}`);
  }

  const peserta = model.peserta;
  if (peserta) {
    const senarai = Array.isArray(peserta.senarai)
      ? peserta.senarai.filter((p) => p && typeof p.nama === 'string' && p.nama.trim())
      : [];
    bahagian.push(`<h3 class="program-subhead">Peserta</h3>
      ${peserta.ringkas ? `<p class="program-subsection-lead">${esc(peserta.ringkas)}</p>` : ''}
      ${
        senarai.length
          ? `<ul class="people-grid">${senarai
              .map(
                (p) => `<li class="person">
                  <span class="person__name">${esc(p.nama)}</span>
                  ${p.jawatan ? `<span class="person__role">${esc(p.jawatan)}</span>` : ''}
                </li>`
              )
              .join('')}</ul>`
          : ''
      }
      ${model.nota ? `<p class="note-small">${esc(model.nota)}</p>` : ''}`);
  } else if (model.nota) {
    bahagian.push(`<p class="note-small">${esc(model.nota)}</p>`);
  }

  if (model.gambar.length) {
    bahagian.push(`<h3 class="program-subhead">Gambar program</h3>${detailGallery(model.gambar)}`);
  }
  bahagian.push(anyflipButton(model));

  return `<section class="program-phase" id="fasa-persediaan" aria-label="Persediaan dan tentatif program">${bahagian.join('')}</section>`;
}

/* ---------- 02 · Sedang berlangsung ---------- */

function renderSemasa(model, today) {
  const fasa = fasaProgram(model, today);
  const semasa = model.semasa || {};
  const status = typeof semasa.status === 'string' ? semasa.status : 'belum_mula';
  const updates = Array.isArray(semasa.kemas_kini)
    ? semasa.kemas_kini.filter((u) => u && typeof u.tajuk === 'string' && u.tajuk.trim())
    : [];

  let chip;
  if (fasa === 'sedang-berlangsung') chip = stateChip('Fasa semasa', 'current');
  else if (fasa === 'selepas') chip = stateChip('Selesai', 'done');
  else if (status === 'aktif') chip = stateChip('Aktif', 'current');
  else chip = stateChip('Belum bermula', 'pending');

  const lead =
    fasa === 'akan-datang'
      ? 'Ruang laporan semasa dan status slot sepanjang program berlangsung. Kemas kini diterbitkan oleh urus setia.'
      : fasa === 'sedang-berlangsung'
        ? 'Kemas kini terkini dan status pelaksanaan slot sepanjang program berlangsung.'
        : 'Rekod laporan semasa dan status slot sepanjang program.';

  const bahagian = [phaseHead('02', 'Sedang berlangsung', 'Laporan semasa & ikut aturcara', lead, chip)];

  if (typeof semasa.ringkasan === 'string' && semasa.ringkasan.trim()) {
    bahagian.push(`<p class="program-subsection-lead">${esc(semasa.ringkasan)}</p>`);
  }

  if (updates.length) {
    bahagian.push(`<h3 class="program-subhead">Kemas kini semasa</h3>
      <ol class="live-feed">
        ${updates
          .map(
            (u) => `<li class="live-feed__item">
              ${u.masa ? `<span class="live-feed__time">${esc(u.masa)}</span>` : '<span class="live-feed__time" aria-hidden="true"></span>'}
              <section class="live-feed__body">
                <p class="live-feed__title">${
                  u.slot ? `<span class="agenda__slot">Slot ${esc(String(u.slot).padStart(2, '0'))}</span>` : ''
                }<span>${esc(u.tajuk)}</span></p>
                ${u.teks ? `<p class="live-feed__text">${esc(u.teks)}</p>` : ''}
              </section>
            </li>`
          )
          .join('')}
      </ol>`);
  } else {
    let tajuk = 'Belum bermula';
    let teks = semasa.catatan || '';
    if (fasa === 'sedang-berlangsung') {
      tajuk = 'Menunggu kemas kini';
      teks =
        (status === 'aktif' && semasa.catatan) ||
        'Program sedang berlangsung. Kemas kini pertama belum dimuat naik.';
    } else if (fasa === 'selepas') {
      tajuk = 'Tiada kemas kini direkodkan';
      teks = teks || 'Tiada kemas kini semasa disimpan untuk program ini.';
    } else if (!teks) {
      teks = model.tarikh
        ? `Kemas kini semasa akan diterbitkan mulai ${formatDate(model.tarikh)}.`
        : 'Kemas kini semasa akan diterbitkan semasa program berlangsung.';
    }
    const setem = fasa === 'akan-datang' ? 'Belum mula' : 'Tiada';
    bahagian.push(`<section class="pending-panel">
      <span class="pending-stamp">${esc(setem)}</span>
      <section><strong>${esc(tajuk)}</strong><p>${esc(teks)}</p></section>
    </section>`);
  }

  if (model.slot.length) {
    const statusSlot = Array.isArray(semasa.slot) ? semasa.slot : [];
    const baris = model.slot
      .map((s) => {
        const jumpa = statusSlot.find((x) => x && Number(x.no) === Number(s.no));
        const st = jumpa && LABEL_SLOT[jumpa.status] ? jumpa.status : 'dijadualkan';
        return `<li class="slot-progress__row" data-status="${esc(st)}">
          <span class="slot-progress__no">${esc(String(s.no ?? '').padStart(2, '0'))}</span>
          <span class="slot-progress__title">${esc(s.tajuk || '')}${
            jumpa && typeof jumpa.catatan === 'string' && jumpa.catatan.trim()
              ? ` <span class="slot-progress__catatan">· ${esc(jumpa.catatan)}</span>`
              : ''
          }</span>
          <span class="slot-progress__state">${esc(LABEL_SLOT[st])}</span>
        </li>`;
      })
      .join('');
    bahagian.push(`<h3 class="program-subhead">Status slot</h3><ol class="slot-progress">${baris}</ol>`);
  }

  return `<section class="program-phase" id="fasa-semasa" aria-label="Laporan semasa dan ikut aturcara">${bahagian.join('')}</section>`;
}

/* ---------- 03 · Selepas program ---------- */

function adaIsi(nilai) {
  return nilai !== undefined && nilai !== null && String(nilai).trim() !== '';
}

function senaraiTeks(nilai) {
  if (!Array.isArray(nilai)) return [];
  return nilai.filter(
    (v) =>
      (typeof v === 'string' && v.trim()) ||
      (v && typeof v === 'object' && ((typeof v.tajuk === 'string' && v.tajuk.trim()) || (typeof v.huraian === 'string' && v.huraian.trim())))
  );
}

function renderItemSenarai(v, jenis = 'arrow') {
  if (typeof v === 'string') {
    return `<li class="report-list__item report-list__item--${jenis}">${esc(v)}</li>`;
  }
  if (v && typeof v === 'object') {
    const tajuk = typeof v.tajuk === 'string' && v.tajuk.trim() ? `<strong>${esc(v.tajuk)}</strong>` : '';
    const huraian = typeof v.huraian === 'string' && v.huraian.trim() ? esc(v.huraian) : '';
    return `<li class="report-list__item report-list__item--${jenis}">${tajuk}${
      tajuk && huraian ? '<span class="report-list__sep"> — </span>' : ''
    }${huraian}</li>`;
  }
  return '';
}

function laporanKosong(laporan) {
  if (!laporan || typeof laporan !== 'object') return true;
  const lap = laporan.laporan && typeof laporan.laporan === 'object' ? laporan.laporan : {};
  const dok = laporan.dokumentasi && typeof laporan.dokumentasi === 'object' ? laporan.dokumentasi : {};
  const rum = laporan.rumusan && typeof laporan.rumusan === 'object' ? laporan.rumusan : {};
  const petikan = rum.petikan && typeof rum.petikan === 'object' ? rum.petikan : {};
  return !(
    (typeof lap.ringkasan === 'string' && lap.ringkasan.trim()) ||
    (Array.isArray(lap.metrik) && lap.metrik.some((m) => m && (adaIsi(m.label) || adaIsi(m.nilai)))) ||
    senaraiTeks(lap.hasil).length ||
    senaraiTeks(lap.dapatan).length ||
    (typeof dok.ringkasan === 'string' && dok.ringkasan.trim()) ||
    (Array.isArray(dok.gambar) && dok.gambar.some((g) => g && typeof g.src === 'string' && typeof g.alt === 'string')) ||
    (Array.isArray(rum.perenggan) && rum.perenggan.some((p) => typeof p === 'string' && p.trim())) ||
    (typeof petikan.teks === 'string' && petikan.teks.trim()) ||
    senaraiTeks(laporan.kelebihan).length ||
    senaraiTeks(laporan.penambahbaikan).length ||
    senaraiTeks(laporan.tindakan_susulan).length
  );
}

function renderSelepas(model, today) {
  const fasa = fasaProgram(model, today);
  const laporan = model.laporan && typeof model.laporan === 'object' ? model.laporan : {};
  const statusLaporan = ['belum', 'draf', 'disahkan'].includes(laporan.status) ? laporan.status : 'belum';
  const kosong = laporanKosong(laporan);

  let chip;
  if (!model.adaFolder) chip = stateChip('Tiada laporan terperinci', 'pending');
  else if (statusLaporan === 'disahkan' && !kosong) chip = stateChip('Disahkan', 'done');
  else if (statusLaporan === 'draf' && !kosong) chip = stateChip('Draf', 'draft');
  else if (fasa === 'selepas') chip = stateChip('Belum diterbitkan', 'pending');
  else if (fasa === 'sedang-berlangsung') chip = stateChip('Dalam pelaksanaan', 'pending');
  else chip = stateChip('Selepas program', 'pending');

  const lead =
    'Laporan penutup program merangkumi hasil dan dapatan, dokumentasi, rumusan, kelebihan serta cadangan penambahbaikan.';

  const bahagian = [phaseHead('03', 'Selepas program', 'Laporan, penilaian & penambahbaikan', lead, chip)];

  if (!model.adaFolder) {
    const teks =
      fasa === 'selepas'
        ? 'Program ini tiada laporan terperinci dalam data awam. Hanya maklumat asas kalendar dipaparkan.'
        : fasa === 'sedang-berlangsung'
          ? 'Program sedang berlangsung. Laporan terperinci tidak tersedia untuk rekod ini.'
          : 'Program ini belum mempunyai folder laporan terperinci.';
    bahagian.push(`<section class="pending-panel">
      <span class="pending-stamp">Tiada laporan</span>
      <section><strong>Laporan &amp; penilaian belum tersedia</strong><p>${esc(teks)}</p></section>
    </section>`);
    return `<section class="program-phase" id="fasa-selepas" aria-label="Laporan dan penilaian selepas program">${bahagian.join('')}</section>`;
  }

  const lap = laporan.laporan && typeof laporan.laporan === 'object' ? laporan.laporan : {};
  const dok = laporan.dokumentasi && typeof laporan.dokumentasi === 'object' ? laporan.dokumentasi : {};
  const rum = laporan.rumusan && typeof laporan.rumusan === 'object' ? laporan.rumusan : {};
  const petikan = rum.petikan && typeof rum.petikan === 'object' ? rum.petikan : {};

  /* 01 Laporan & hasil / dapatan */
  const metrik = Array.isArray(lap.metrik)
    ? lap.metrik.filter((m) => m && (adaIsi(m.label) || adaIsi(m.nilai)))
    : [];
  const hasil = senaraiTeks(lap.hasil);
  const dapatan = senaraiTeks(lap.dapatan);
  const adaHasil = Boolean(
    (typeof lap.ringkasan === 'string' && lap.ringkasan.trim()) ||
      metrik.length ||
      hasil.length ||
      dapatan.length
  );
  const badanHasil = [
    metrik.length
      ? `<section class="report-metrics">${metrik
          .map(
            (m) => `<section class="report-metric">
              <section class="report-metric__value">${esc(String(m.nilai ?? ''))}</section>
              <section class="report-metric__label">${esc(String(m.label ?? ''))}</section>
            </section>`
          )
          .join('')}</section>`
      : '',
    typeof lap.ringkasan === 'string' && lap.ringkasan.trim()
      ? `<p class="report-text">${esc(lap.ringkasan)}</p>`
      : '',
    hasil.length
      ? `<h4 class="report-subtitle">Hasil</h4><ul class="report-list">${hasil
          .map((h) => renderItemSenarai(h, 'tick'))
          .join('')}</ul>`
      : '',
    dapatan.length
      ? `<h4 class="report-subtitle">Dapatan</h4><ul class="report-list">${dapatan
          .map((d) => renderItemSenarai(d, 'tick'))
          .join('')}</ul>`
      : '',
  ].join('');

  /* 02 Dokumentasi */
  const gambar = (Array.isArray(dok.gambar) ? dok.gambar : [])
    .map((g) =>
      g && typeof g.src === 'string' && typeof g.alt === 'string'
        ? { ...g, url: localImageUrl(g.src), posterUrl: g.poster ? localImageUrl(g.poster) : '' }
        : null
    )
    .filter((g) => g && g.url);
  const adaDok = Boolean(
    (typeof dok.ringkasan === 'string' && dok.ringkasan.trim()) || gambar.length
  );
  const badanDok = [
    typeof dok.ringkasan === 'string' && dok.ringkasan.trim()
      ? `<p class="report-text">${esc(dok.ringkasan)}</p>`
      : '',
    gambar.length
      ? galeriSlaid(gambar)
      : '',
    model.pautan.length
      ? `<h4 class="report-subtitle">Bahan &amp; pautan program</h4>${pautanProgram(model)}`
      : '',
  ].join('');

  /* 03 Rumusan */
  const perenggan = Array.isArray(rum.perenggan)
    ? rum.perenggan.filter((p) => typeof p === 'string' && p.trim())
    : [];
  const adaPetikan = typeof petikan.teks === 'string' && petikan.teks.trim();
  const adaRumusan = Boolean(perenggan.length || adaPetikan);
  const badanRumusan = [
    ...perenggan.map((p) => `<p class="report-text">${esc(p)}</p>`),
    adaPetikan
      ? `<blockquote class="report-quote"><p>${esc(petikan.teks)}</p>${
          typeof petikan.oleh === 'string' && petikan.oleh.trim()
            ? `<cite>${esc(petikan.oleh)}</cite>`
            : ''
        }</blockquote>`
      : '',
  ].join('');

  /* 04 Kelebihan */
  const kelebihan = senaraiTeks(laporan.kelebihan);
  const badanKelebihan = kelebihan.length
    ? `<ul class="report-list">${kelebihan.map((k) => renderItemSenarai(k, 'tick')).join('')}</ul>`
    : '';

  /* 05 Penambahbaikan */
  const penambahbaikan = senaraiTeks(laporan.penambahbaikan);
  const badanPenambahbaikan = penambahbaikan.length
    ? `<ul class="report-list">${penambahbaikan.map((p) => renderItemSenarai(p, 'arrow')).join('')}</ul>`
    : '';

  const seksyen = [
    {
      no: '01',
      tajuk: 'Laporan & hasil / dapatan',
      ringkas: 'Ringkasan pelaksanaan, hasil yang dicapai dan dapatan utama program.',
      ada: adaHasil,
      badan: badanHasil,
    },
    {
      no: '02',
      tajuk: 'Dokumentasi',
      ringkas: 'Galeri gambar dan bahan dokumentasi sepanjang program.',
      ada: adaDok,
      badan: badanDok,
    },
    {
      no: '03',
      tajuk: 'Rumusan',
      ringkas: 'Rumusan keseluruhan program dan pengajaran utama.',
      ada: adaRumusan,
      badan: badanRumusan,
    },
    {
      no: '04',
      tajuk: 'Kelebihan',
      ringkas: 'Kekuatan dan perkara yang berjalan dengan baik.',
      ada: kelebihan.length > 0,
      badan: badanKelebihan,
    },
    {
      no: '05',
      tajuk: 'Penambahbaikan',
      ringkas: 'Cadangan penambahbaikan untuk program akan datang.',
      ada: penambahbaikan.length > 0,
      badan: badanPenambahbaikan,
    },
  ];

  const statusDraf = statusLaporan === 'draf' && !kosong;
  const semuaKosong = seksyen.every((s) => !s.ada);

  if (semuaKosong) {
    const tamatTeks = model.tarikh_tamat ? ` pada ${formatDate(model.tarikh_tamat)}` : '';
    let teks;
    if (statusLaporan === 'draf') {
      teks = 'Laporan masih dalam draf dan belum mempunyai kandungan yang lengkap.';
    } else if (fasa === 'sedang-berlangsung') {
      teks =
        (typeof laporan.catatan === 'string' && laporan.catatan.trim()) ||
        `Program sedang berlangsung. Laporan akhir akan diterbitkan selepas program tamat${tamatTeks}.`;
    } else if (fasa === 'selepas') {
      teks =
        (typeof laporan.catatan === 'string' && laporan.catatan.trim()) ||
        'Program telah tamat. Laporan akhir belum diterbitkan oleh urus setia.';
    } else {
      teks =
        (typeof laporan.catatan === 'string' && laporan.catatan.trim()) ||
        `Laporan akhir, dokumentasi dan penilaian akan diisi selepas program tamat${tamatTeks}.`;
    }
    const setem = fasa === 'akan-datang' ? 'Belum mula' : 'Belum lengkap';
    bahagian.push(`<section class="pending-panel">
      <span class="pending-stamp">${esc(setem)}</span>
      <section><strong>Laporan akhir belum diterbitkan</strong><p>${esc(teks)}</p></section>
    </section>`);
  } else if (statusDraf) {
    bahagian.push(`<p class="report-meta">Laporan masih dalam <strong>draf</strong> dan belum disahkan untuk penerbitan akhir.${
      laporan.dikemaskini ? ` Dikemas kini ${esc(formatDate(laporan.dikemaskini))}.` : ''
    }</p>`);
  } else if (laporan.dikemaskini) {
    bahagian.push(`<p class="report-meta">Laporan disahkan · Dikemas kini ${esc(formatDate(laporan.dikemaskini))}.</p>`);
  }

  const kad = seksyen
    .map((s) => {
      const stateKey = s.ada ? (statusDraf ? 'draf' : 'ada') : 'kosong';
      const stateLabel = s.ada ? (statusDraf ? 'Draf' : 'Tersedia') : 'Belum tersedia';
      return `<section class="dossier-card${s.ada ? ' dossier-card--ada' : ''}" data-state="${stateKey}">
        <section class="dossier-card__top">
          <span class="dossier-card__no">${s.no}</span>
          <span class="dossier-card__state" data-state="${stateKey}">${stateLabel}</span>
        </section>
        <h3>${esc(s.tajuk)}</h3>
        ${s.ada ? `<section class="dossier-card__content">${s.badan}</section>` : `<p>${esc(s.ringkas)}</p>`}
      </section>`;
    })
    .join('');

  bahagian.push(`<section class="dossier-grid">${kad}</section>`);

  const susulan = senaraiTeks(laporan.tindakan_susulan);
  if (susulan.length) {
    bahagian.push(`<section class="dossier-card dossier-card--ada dossier-card--susulan" data-state="ada">
      <section class="dossier-card__top">
        <span class="dossier-card__no">06</span>
        <span class="dossier-card__state" data-state="ada">Tindakan susulan</span>
      </section>
      <h3>Tindakan susulan</h3>
      <section class="dossier-card__content">
        <ul class="report-list">${susulan.map((s) => renderItemSenarai(s, 'arrow')).join('')}</ul>
      </section>
    </section>`);
  }

  return `<section class="program-phase" id="fasa-selepas" aria-label="Laporan dan penilaian selepas program">${bahagian.join('')}</section>`;
}

function tarikhKemaskini(model) {
  const calon = [
    model.dikemaskini,
    model.laporan?.dikemaskini,
    model.semasa?.dikemaskini,
  ].filter((v) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v));
  if (!calon.length) return '';
  return calon.sort().at(-1);
}

function renderDetail(model) {
  const today = todayISO();
  const dikemaskini = tarikhKemaskini(model);
  const sumber = model.sumber || 'Kalendar program sekolah (data awam).';

  return `<article class="program-detail">
    <p class="program-detail__back"><a href="${esc(siteHref('pages/program.html'))}">Kembali ke semua program</a></p>
    ${renderPhaseRail(model, today)}
    ${renderFacts(model, today)}
    ${renderPersediaan(model, today)}
    ${renderSemasa(model, today)}
    ${renderSelepas(model, today)}
    <section class="source-note">
      <p><strong>Sumber:</strong> ${esc(sumber)}${dikemaskini ? ` Kemas kini terakhir: ${esc(formatDate(dikemaskini))}.` : ''} Program yang belum disahkan tidak dianggap sebagai kenyataan rasmi.</p>
    </section>
  </article>`;
}

function kemasKiniHero(model) {
  const hero = document.querySelector('.page-hero');
  document.title = `${model.tajuk} | Program | KAFAI As-Syariff Telok Datok (BYT1005)`;

  const description = document.querySelector('meta[name="description"]');
  if (description && model.ringkas) {
    description.setAttribute('content', `${model.tajuk} — ${model.ringkas}`);
  }

  const eyebrow = hero?.querySelector('.program-hero__eyebrow');
  if (eyebrow) {
    eyebrow.textContent = model.kategori ? `Butiran program · ${model.kategori}` : 'Butiran program';
  }
  const h1 = hero?.querySelector('h1');
  if (h1) h1.textContent = model.tajuk;
  const lead = hero?.querySelector('.program-hero__lead');
  if (lead) lead.textContent = model.ringkas || model.pengenalan || '';
  const strip = hero?.querySelector('.lifecycle-strip');
  if (strip) strip.hidden = true;

  const crumb = hero?.querySelector('.breadcrumb ol');
  if (crumb) {
    crumb.querySelectorAll('li[data-dinamik]').forEach((li) => li.remove());
    const semasa = crumb.querySelector('[aria-current="page"]');
    if (semasa) {
      semasa.removeAttribute('aria-current');
      semasa.innerHTML = `<a href="${esc(siteHref('pages/program.html'))}">Program</a>`;
    }
    const li = document.createElement('li');
    li.dataset.dinamik = 'true';
    li.innerHTML = `<span aria-current="page">${esc(model.tajuk)}</span>`;
    crumb.appendChild(li);
  }
}

/* --------------------------------------------------------------------------
   Senarai program
   -------------------------------------------------------------------------- */

function renderList(items, list, filter, count) {
  const today = todayISO();
  const categories = ['Semua', ...new Set(items.map((item) => item.kategori).filter(Boolean))];
  let active = 'Semua';
  const nearestId = akanDatangItems(items, today, true)[0]?.id;

  const paint = () => {
    const shown = sorted(
      items.filter((item) => active === 'Semua' || item.kategori === active)
    );

    list.innerHTML = shown.length
      ? shown
          .map((item) => renderCard(item, { today, nearest: item.id === nearestId }))
          .join('')
      : '<p class="empty">Belum ada program untuk dipaparkan.</p>';

    if (count) {
      count.textContent = `${shown.length} daripada ${items.length} program dipaparkan.`;
    }
  };

  if (filter && items.length) {
    filter.innerHTML = categories
      .map(
        (category) => `<button type="button" class="chip" data-category="${esc(category)}"
          aria-pressed="${category === active}">${esc(category)}</button>`
      )
      .join('');

    filter.querySelectorAll('.chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        active = chip.dataset.category || 'Semua';
        filter.querySelectorAll('.chip').forEach((entry) => {
          entry.setAttribute('aria-pressed', String(entry === chip));
        });
        paint();
      });
    });
  }

  paint();
}

export async function initAktiviti() {
  const list = document.querySelector('#aktiviti-list');
  const index = document.querySelector('#aktiviti-index');
  const detail = document.querySelector('#aktiviti-detail');
  if (!list || !index || !detail) return;

  let items;
  try {
    items = await loadItems();
  } catch (error) {
    console.error('Program: gagal memuat data -', error.message);
    // Senarai statik daripada HTML kekal jika ada; mesej ralat hanya jika kosong.
    if (!list.children.length) {
      list.innerHTML = '<p class="empty">Data program tidak dapat dimuatkan.</p>';
    }
    list.setAttribute('aria-busy', 'false');
    return;
  }

  paintLifecycleCounts(items);

  const requestedSlug = new URLSearchParams(location.search).get('slug');
  if (requestedSlug) {
    const item = items.find(
      (entry) => entry.slug === requestedSlug || String(entry.id) === requestedSlug
    );
    index.hidden = true;
    detail.hidden = false;

    if (!item) {
      detail.setAttribute('aria-busy', 'false');
      detail.innerHTML = `<section class="empty">
        <p>Program yang diminta tidak ditemui.</p>
        <p><a href="${esc(siteHref('pages/program.html'))}">Kembali ke semua program</a></p>
      </section>`;
      return;
    }

    detail.setAttribute('aria-busy', 'true');
    detail.innerHTML = '<p class="program-loading" role="status">Memuatkan butiran program…</p>';
    const folder = item.folder ? await loadFolderProgram(item.folder) : null;
    const model = binaModel(item, folder);
    detail.innerHTML = renderDetail(model);
    initSlaidGaleri(detail);
    kemasKiniHero(model);
    detail.setAttribute('aria-busy', 'false');
    return;
  }

  renderList(
    items,
    list,
    document.querySelector('#aktiviti-filter'),
    document.querySelector('[data-aktiviti-count]')
  );
}

/**
 * Senarai program akan datang untuk halaman utama.
 * Senarai statik dalam HTML (dijana oleh tools/bina-statik.mjs) dipaparkan
 * dahulu supaya pelayar tanpa JavaScript dan enjin carian boleh membacanya.
 * Modul ini hanya menapis program yang sudah tamat dan menyerlahkan yang
 * terdekat. Program sorotan dikecualikan kerana ia sudah ada dalam bahagian
 * Sorotan, dan program yang belum disahkan tidak dimasukkan.
 */
export async function initProgramSeterusnya() {
  const host = document.querySelector('#program-seterusnya-list');
  if (!host) return;

  const count = document.querySelector('[data-program-count]');

  try {
    host.setAttribute('aria-busy', 'true');
    const items = await loadItems();
    const upcoming = akanDatangItems(items).slice(0, 4);

    if (!upcoming.length) {
      host.innerHTML =
        '<p class="empty">Tiada program akan datang dalam data awam buat masa ini. ' +
        'Sila semak halaman <a href="' +
        esc(siteHref('pages/program.html')) +
        '">Program</a> untuk kalendar penuh.</p>';
      if (count) count.textContent = 'Tiada program akan datang.';
      return;
    }

    host.innerHTML = upcoming
      .map((item, index) => renderCard(item, { nearest: index === 0 }))
      .join('');
    if (count) {
      count.textContent = `${upcoming.length} program dipaparkan.`;
    }
  } catch (error) {
    // Senarai statik daripada HTML dikekalkan apabila data gagal dimuat.
    console.error('Program seterusnya: gagal memuat data -', error.message);
  } finally {
    host.setAttribute('aria-busy', 'false');
  }
}
