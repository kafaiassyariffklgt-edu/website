/**
 * program-countdown.js - segmen "Program seterusnya" pada rel instrumen.
 *
 * Sumber : data/aktiviti.json (program berstatus "disahkan", bukan "ditarik",
 *          dan belum tamat pada tarikh hari ini waktu Malaysia).
 * Paparan:
 *   - Segmen rel: label + status ringkas + kiraan detik hidup ke program terdekat.
 *   - Panel: program terdekat (tajuk, tarikh, kategori, kiraan detik penuh) dan
 *     senarai program akan datang (tajuk, ringkas, kategori, tarikh).
 *
 * Buka/tutup panel dikawal oleh instrumen-bar.js melalui data-panel-toggle="program".
 * Kiraan detik dikemas kini setiap saat; senarai hanya dilukis semula apabila
 * tarikh Malaysia bertukar supaya fokus papan kekunci di dalam panel tidak hilang.
 */

import { siteHref } from '../paths.js';
import { esc, getJSON } from './utils.js';
import { mulakanJamMalaysia } from '../../web-api-module/index.js';

const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

let itemsPromise;

/* --------------------------------------------------------------------------
   Data
   -------------------------------------------------------------------------- */

function loadItems() {
  if (!itemsPromise) {
    itemsPromise = getJSON('data/aktiviti.json').then((data) => {
      if (!Array.isArray(data)) {
        throw new Error('data/aktiviti.json mesti mengandungi senarai JSON.');
      }
      return data
        .filter(
          (item) =>
            item &&
            item.status === 'disahkan' &&
            item.status !== 'ditarik' &&
            item.tarikh
        )
        .map((item) => {
          const tarikh = String(item.tarikh);
          const tamatMentah = String(item.tarikh_tamat || '');
          return {
            ...item,
            tarikh,
            tarikh_tamat: tamatMentah && tamatMentah >= tarikh ? tamatMentah : tarikh,
          };
        })
        .sort((a, b) => a.tarikh.localeCompare(b.tarikh));
    });
  }
  return itemsPromise;
}

function programAkanDatang(items, today) {
  return items.filter((item) => item.status_program !== 'selesai' && item.tarikh_tamat >= today);
}

function pautanProgram(item) {
  const url = new URL(siteHref('pages/program.html'));
  url.searchParams.set('slug', item.slug || item.id || '');
  return url.href;
}

/* --------------------------------------------------------------------------
   Tarikh & kiraan detik
   -------------------------------------------------------------------------- */

function pad2(nilai) {
  return String(nilai).padStart(2, '0');
}

function pecahTarikh(iso) {
  const padanan = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!padanan) return null;
  return {
    tahun: Number(padanan[1]),
    bulan: Number(padanan[2]),
    hari: Number(padanan[3]),
  };
}

function bezaHari(dariISO, keISO) {
  const a = pecahTarikh(dariISO);
  const b = pecahTarikh(keISO);
  if (!a || !b) return 0;
  const ms =
    Date.UTC(b.tahun, b.bulan - 1, b.hari) - Date.UTC(a.tahun, a.bulan - 1, a.hari);
  return Math.round(ms / 86400000);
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
    return `${a.hari}-${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
  }
  if (a.tahun === b.tahun) {
    return `${a.hari} ${BULAN[a.bulan - 1]} - ${b.hari} ${BULAN[b.bulan - 1]} ${a.tahun}`;
  }
  return `${a.hari} ${BULAN[a.bulan - 1]} ${a.tahun} - ${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
}

const CORAK_MASA = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

/**
 * Waktu mula program dalam milisaat (waktu Malaysia).
 * Guna medan pilihan `masa_mula` (HH:mm); jika tiada, jatuh pada 00:00.
 */
function sasaranMula(item) {
  const tarikh = String(item?.tarikh || '');
  if (!pecahTarikh(tarikh)) return NaN;
  const masa =
    typeof item.masa_mula === 'string' && CORAK_MASA.test(item.masa_mula)
      ? item.masa_mula
      : '00:00';
  const masaPenuh = masa.length === 5 ? `${masa}:00` : masa;
  return Date.parse(`${tarikh}T${masaPenuh}+08:00`);
}

function fasaPada(masa, item) {
  if (!masa || !item) return 'akan-datang';
  if (item.status_program === 'selesai') return 'selepas';
  const sasaran = sasaranMula(item);
  const sekarang = Date.parse(masa.tepatPada);
  if (Number.isFinite(sasaran) && Number.isFinite(sekarang) && sekarang < sasaran) {
    return 'akan-datang';
  }
  if (masa.tarikh <= item.tarikh_tamat) return 'sedang-berlangsung';
  return 'selepas';
}

/**
 * Kiraan detik kepada program.
 * @returns {{penuh: string, ringkas: string, fasa: 'akan-datang'|'sedang-berlangsung'|'selepas'}}
 */
function kiraDetik(masa, item) {
  const today = masa.tarikh;
  if (!today || !item) {
    return { penuh: '', ringkas: '', fasa: 'akan-datang' };
  }
  if (item.status_program === 'selesai') {
    return { penuh: 'Telah tamat', ringkas: 'Tamat', fasa: 'selepas' };
  }

  const sasaran = sasaranMula(item);
  const sekarang = Date.parse(masa.tepatPada);
  if (Number.isFinite(sasaran) && Number.isFinite(sekarang) && sekarang < sasaran) {
    const sisa = Math.max(0, Math.floor((sasaran - sekarang) / 1000));
    const hari = Math.floor(sisa / 86400);
    const jam = Math.floor((sisa % 86400) / 3600);
    const minit = Math.floor((sisa % 3600) / 60);
    const saat = sisa % 60;
    const jamTeks = `${pad2(jam)}:${pad2(minit)}:${pad2(saat)}`;
    const penuh = hari > 0 ? `${hari} hari ${jamTeks} lagi` : `${jamTeks} lagi`;
    let ringkas;
    if (hari > 0) ringkas = `${hari} hari lagi`;
    else if (jam > 0) ringkas = `${jam} jam lagi`;
    else if (minit > 0) ringkas = `${minit} minit lagi`;
    else ringkas = `${saat} saat lagi`;
    return { penuh, ringkas, fasa: 'akan-datang' };
  }

  if (today <= item.tarikh_tamat) {
    const jumlah = bezaHari(item.tarikh, item.tarikh_tamat) + 1;
    const hariKe = bezaHari(item.tarikh, today) + 1;
    if (jumlah <= 1) {
      return {
        penuh: 'Hari ini - sedang berlangsung',
        ringkas: 'Hari ini',
        fasa: 'sedang-berlangsung',
      };
    }
    return {
      penuh: `Hari ke-${hariKe} daripada ${jumlah} hari - sedang berlangsung`,
      ringkas: `Hari ke-${hariKe}`,
      fasa: 'sedang-berlangsung',
    };
  }

  return { penuh: 'Telah tamat', ringkas: 'Tamat', fasa: 'selepas' };
}

/* --------------------------------------------------------------------------
   Modul rel
   -------------------------------------------------------------------------- */

export async function initProgramCountdown() {
  const bar = document.querySelector('[data-prayerbar]');
  const host = bar?.querySelector('[data-programbar]');
  if (!bar || !host) return () => {};

  const els = {
    statusFull: host.querySelector('[data-program-status]'),
    statusShort: host.querySelector('[data-program-status-short]'),
    box: bar.querySelector('[data-program-state]'),
    headline: bar.querySelector('[data-program-headline]'),
    countdown: bar.querySelector('[data-program-countdown]'),
    when: bar.querySelector('[data-program-when]'),
    link: bar.querySelector('[data-program-link]'),
    announce: bar.querySelector('[data-program-announce]'),
    list: bar.querySelector('[data-program-list]'),
  };

  const setTeks = (elemen, teks) => {
    if (elemen && elemen.textContent !== teks) elemen.textContent = teks;
  };

  let items;
  try {
    items = await loadItems();
  } catch (error) {
    console.error('Program seterusnya: gagal memuatkan data -', error.message);
    host.dataset.state = 'ralat';
    setTeks(els.statusFull, 'Data tidak dapat dimuatkan');
    setTeks(els.statusShort, 'Tiada data');
    if (els.box) els.box.dataset.state = 'ralat';
    setTeks(els.headline, 'Senarai program tidak dapat dimuatkan');
    setTeks(els.countdown, 'Cuba muat semula halaman.');
    setTeks(els.when, '');
    if (els.link) els.link.hidden = true;
    if (els.list) {
      els.list.innerHTML =
        '<li class="programbar__empty">Data program tidak dapat dimuatkan buat masa ini.</li>';
    }
    return () => {};
  }

  let hariDipapar = '';
  let kunciTerdekat = '';

  function renderSenarai(akan, masa) {
    if (!els.list) return;
    if (!akan.length) {
      els.list.innerHTML =
        '<li class="programbar__empty">Tiada program akan datang direkodkan dalam data awam.</li>';
      return;
    }

    const dipapar = akan.slice(0, 5);
    const lebihan = akan.length - dipapar.length;
    els.list.innerHTML =
      dipapar
        .map((item, index) => {
          const url = pautanProgram(item);
          const fasa = fasaPada(masa, item);
          return `<li class="programbar__item" data-fasa="${fasa}">
          <span class="programbar__item-top">
            <time class="programbar__item-date" datetime="${esc(item.tarikh)}">${esc(
              formatTarikhJulat(item.tarikh, item.tarikh_tamat)
            )}</time>
            ${item.kategori ? `<span class="card__tag">${esc(item.kategori)}</span>` : ''}
            ${index === 0 ? '<span class="programbar__item-flag">Terdekat</span>' : ''}
          </span>
          <a class="programbar__item-title m-focus" href="${esc(url)}">${esc(item.tajuk || '')}</a>
          ${item.ringkas ? `<span class="programbar__item-ringkas">${esc(item.ringkas)}</span>` : ''}
        </li>`;
        })
        .join('') +
      (lebihan > 0
        ? `<li class="programbar__empty">+${lebihan} program lain di <a href="${esc(
            siteHref('pages/takwim.html')
          )}">halaman Takwim</a>.</li>`
        : '');
  }

  function kemasKini(masa) {
    const today = masa.tarikh;
    const akan = programAkanDatang(items, today);
    const terdekat = akan[0] || null;
    const kira = terdekat ? kiraDetik(masa, terdekat) : null;

    if (today !== hariDipapar) {
      hariDipapar = today;
      renderSenarai(akan, masa);
    }
    if (els.list) {
      els.list.querySelectorAll('.programbar__item').forEach((li, index) => {
        const item = akan[index];
        if (!item) return;
        const fasa = fasaPada(masa, item);
        if (li.dataset.fasa !== fasa) li.dataset.fasa = fasa;
      });
    }

    if (terdekat) {
      const negeri = kira.fasa === 'sedang-berlangsung' ? 'semasa' : 'akan';
      host.dataset.state = negeri;
      if (els.box) els.box.dataset.state = negeri;
      setTeks(els.statusFull, `${kira.penuh} · ${terdekat.tajuk || 'Program'}`);
      setTeks(els.statusShort, kira.ringkas);
      setTeks(els.headline, terdekat.tajuk || 'Program');
      setTeks(els.countdown, kira.penuh);
      setTeks(
        els.when,
        [formatTarikhJulat(terdekat.tarikh, terdekat.tarikh_tamat), terdekat.kategori]
          .filter(Boolean)
          .join(' · ')
      );
      if (els.link) {
        const url = pautanProgram(terdekat);
        if (els.link.href !== url) els.link.href = url;
        els.link.hidden = false;
      }
    } else {
      host.dataset.state = 'tiada';
      if (els.box) els.box.dataset.state = 'tiada';
      setTeks(els.statusFull, 'Tiada program akan datang');
      setTeks(els.statusShort, 'Tiada');
      setTeks(els.headline, 'Tiada program akan datang');
      setTeks(els.countdown, 'Sila semak halaman Program untuk kemas kini.');
      setTeks(els.when, '');
      if (els.link) els.link.hidden = true;
    }

    const kunci = terdekat
      ? `${terdekat.slug || terdekat.id || terdekat.tajuk}|${kira.fasa}`
      : 'tiada';
    if (kunci !== kunciTerdekat) {
      kunciTerdekat = kunci;
      if (els.announce) {
        els.announce.textContent = terdekat
          ? `Program seterusnya: ${terdekat.tajuk}, ${formatTarikhJulat(
              terdekat.tarikh,
              terdekat.tarikh_tamat
            )}. ${kira.penuh}.`
          : 'Tiada program akan datang direkodkan.';
      }
    }
  }

  const hentikan = mulakanJamMalaysia(kemasKini, { selangMs: 1000 });
  const bersihkan = () => hentikan();
  window.addEventListener('pagehide', bersihkan, { once: true });
  return bersihkan;
}
