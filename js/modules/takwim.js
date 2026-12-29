/**
 * takwim.js - takwim persekolahan penuh KAFAI As-Syariff Telok Datok.
 *
 * Halaman: pages/takwim.html
 * Sumber :
 *   data/aktiviti.json  - semua program sekolah (status disahkan / draf)
 *   data/site.json      - jadual sesi persekolahan (hari, mula, tamat)
 *   web-api-module      - masa Malaysia (Asia/Kuala_Lumpur) untuk hari ini & kiraan detik
 *
 * Paparan:
 *   1. Kalendar bulanan (Isnin - Ahad) dengan hari persekolahan, hujung minggu,
 *      hari ini, hari dipilih dan penanda fasa setiap program.
 *   2. Panel hari dipilih + senarai program bulan yang dipaparkan.
 *   3. Jalur 12 bulan untuk melompat pantas antara bulan dalam tahun yang sama.
 *   4. Jadual penuh program ikut tahun (statik dijana tools/bina-statik.mjs; Januari hingga Disember)
 *      dengan penapis tahun, fasa dan kategori.
 *   5. Kiraan detik langsung ke program seterusnya (disahkan, belum tamat).
 *
 * Tiada data peribadi murid dipaparkan; semua tarikh program datang daripada
 * data awam sekolah.
 */

import { siteHref } from '../paths.js';
import { esc, getJSON } from './utils.js';
import { dapatkanMasaMalaysia, mulakanJamMalaysia } from '../../web-api-module/index.js';

const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];
const BULAN_PENDEK = ['Jan', 'Feb', 'Mac', 'Apr', 'Mei', 'Jun', 'Jul', 'Ogo', 'Sep', 'Okt', 'Nov', 'Dis'];
const HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const HARI_PENDEK = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];

const FASA = {
  'akan-datang': { label: 'Akan datang' },
  'sedang-berlangsung': { label: 'Sedang berlangsung' },
  selepas: { label: 'Selepas program' },
};
const URUTAN_FASA = ['akan-datang', 'sedang-berlangsung', 'selepas'];

let itemsPromise;

/* --------------------------------------------------------------------------
   Muat data
   -------------------------------------------------------------------------- */

function loadItems() {
  if (!itemsPromise) {
    itemsPromise = getJSON('data/aktiviti.json').then((data) => {
      if (!Array.isArray(data)) {
        throw new Error('data/aktiviti.json mesti mengandungi senarai JSON.');
      }
      return data
        .filter((item) => item && item.status !== 'ditarik' && item.tarikh)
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

function bacaSesi(site) {
  const sesi = site?.hubungi?.sesi || {};
  const hari = Array.isArray(sesi.hari)
    ? sesi.hari.filter((n) => Number.isInteger(n) && n >= 0 && n <= 6)
    : [];
  return {
    mula: sesi.mula || '14:30',
    tamat: sesi.tamat || '17:30',
    hari: hari.length ? hari : [1, 2, 3, 4, 5],
    nota: sesi.nota || 'Isnin - Jumaat - Sabtu dan Ahad tutup',
  };
}

/** Muat data/cuti.json: cuti penggal Kumpulan B dan tarikh mula sesi. */
function loadCuti() {
  return getJSON('data/cuti.json')
    .then((data) => {
      const senarai = Array.isArray(data?.cuti) ? data.cuti : [];
      const cuti = senarai
        .map((c) => {
          const mula = String(c?.mula || '');
          const tamat = String(c?.tamat || mula);
          if (!pecahTarikh(mula) || !pecahTarikh(tamat)) return null;
          return {
            nama: String(c?.nama || 'Cuti sekolah'),
            mula,
            tamat: tamat >= mula ? tamat : mula,
          };
        })
        .filter(Boolean)
        .sort((a, b) => a.mula.localeCompare(b.mula));
      const sesi = (Array.isArray(data?.sesi) ? data.sesi : [])
        .map((s) => ({
          tahun: Number(s?.tahun),
          mula: String(s?.mula || ''),
          tamat: String(s?.tamat || s?.mula || ''),
        }))
        .filter(
          (s) =>
            Number.isInteger(s.tahun) && pecahTarikh(s.mula) && pecahTarikh(s.tamat) && s.tamat >= s.mula
        )
        .sort((a, b) => a.mula.localeCompare(b.mula));
      return { cuti, sesi };
    })
    .catch(() => ({ cuti: [], sesi: [] }));
}

/* --------------------------------------------------------------------------
   Pembantu tarikh (semua pengiraan kalendar guna UTC, tanpa DST)
   -------------------------------------------------------------------------- */

function pad2(nilai) {
  return String(nilai).padStart(2, '0');
}

function pecahTarikh(iso) {
  const padanan = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!padanan) return null;
  const tahun = Number(padanan[1]);
  const bulan = Number(padanan[2]);
  const hari = Number(padanan[3]);
  if (bulan < 1 || bulan > 12 || hari < 1 || hari > 31) return null;
  return { tahun, bulan, hari };
}

function isoDari(tahun, bulan, hari) {
  return `${tahun}-${pad2(bulan)}-${pad2(hari)}`;
}

function hariDalamMinggu(iso) {
  const t = pecahTarikh(iso);
  if (!t) return 0;
  return new Date(Date.UTC(t.tahun, t.bulan - 1, t.hari)).getUTCDay();
}

function tambahHari(iso, jumlah) {
  const t = pecahTarikh(iso);
  if (!t) return iso;
  const tarikh = new Date(Date.UTC(t.tahun, t.bulan - 1, t.hari + jumlah));
  return isoDari(tarikh.getUTCFullYear(), tarikh.getUTCMonth() + 1, tarikh.getUTCDate());
}

function bezaHari(dariISO, keISO) {
  const a = pecahTarikh(dariISO);
  const b = pecahTarikh(keISO);
  if (!a || !b) return 0;
  const ms = Date.UTC(b.tahun, b.bulan - 1, b.hari) - Date.UTC(a.tahun, a.bulan - 1, a.hari);
  return Math.round(ms / 86400000);
}

function jumlahHariBulan(tahun, bulan) {
  return new Date(Date.UTC(tahun, bulan, 0)).getUTCDate();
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
    return `${a.hari} ${BULAN[a.bulan - 1]} - ${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
  }
  return `${a.hari} ${BULAN[a.bulan - 1]} ${a.tahun} - ${b.hari} ${BULAN[b.bulan - 1]} ${b.tahun}`;
}

function namaHari(iso) {
  return HARI[hariDalamMinggu(iso)] || '';
}

function jamBM(nilai) {
  const padanan = /^(\d{1,2}):(\d{2})/.exec(String(nilai || ''));
  if (!padanan) return String(nilai || '');
  const jam = Number(padanan[1]);
  if (!Number.isFinite(jam)) return String(nilai || '');
  const jam12 = jam % 12 || 12;
  const waktu = jam < 12 ? 'pagi' : jam < 18 ? 'petang' : 'malam';
  return `${jam12}.${padanan[2]} ${waktu}`;
}

function labelHariSesi(sesi) {
  const hari = [...sesi.hari].sort((a, b) => a - b);
  if (hari.length === 7) return 'Setiap hari';
  if (hari.length === 5 && hari.every((d, i) => d === i + 1)) return 'Isnin - Jumaat';
  return hari.map((d) => HARI_PENDEK[d] || '').join(', ');
}

/* --------------------------------------------------------------------------
   Fasa, pautan & kiraan detik
   -------------------------------------------------------------------------- */

function fasaProgram(item, today) {
  if (!item?.tarikh || !today) return null;
  if (item.status_program === 'selesai') return 'selepas';
  if (today < item.tarikh) return 'akan-datang';
  if (today <= item.tarikh_tamat) return 'sedang-berlangsung';
  return 'selepas';
}

function fasaAktif(item, today) {
  return item.status === 'disahkan' ? fasaProgram(item, today) : 'draf';
}

function labelFasa(item, today) {
  if (item.status !== 'disahkan') return 'Cadangan';
  const fasa = fasaProgram(item, today);
  return fasa ? FASA[fasa].label : 'Tarikh belum disahkan';
}

function pilFasa(item, today) {
  if (item.status !== 'disahkan') {
    return '<span class="status-pill status-pill--draf">Cadangan</span>';
  }
  const fasa = fasaProgram(item, today);
  if (!fasa) return '';
  return `<span class="phase-pill phase-pill--${fasa}">${esc(FASA[fasa].label)}</span>`;
}

function pautanProgram(item) {
  return `program.html?slug=${encodeURIComponent(item.slug || item.id || '')}`;
}

function programPadaTarikh(items, iso) {
  return items.filter((item) => item.tarikh <= iso && iso <= item.tarikh_tamat);
}

function programDalamBulan(items, tahun, bulan) {
  const awal = isoDari(tahun, bulan, 1);
  const akhir = isoDari(tahun, bulan, jumlahHariBulan(tahun, bulan));
  return items.filter((item) => item.tarikh <= akhir && item.tarikh_tamat >= awal);
}

/** Salinan senarai disusun daripada tarikh terkini hingga terkemudian. */
function susunanTerbaru(items) {
  return [...items].sort(
    (a, b) =>
      String(b.tarikh).localeCompare(String(a.tarikh)) ||
      String(b.tarikh_tamat || b.tarikh).localeCompare(String(a.tarikh_tamat || a.tarikh))
  );
}

/** Salinan senarai disusun dari Januari hingga Disember (tarikh menaik). */
function susunanMenaik(items) {
  return [...items].sort(
    (a, b) =>
      String(a.tarikh).localeCompare(String(b.tarikh)) ||
      String(a.tarikh_tamat || a.tarikh).localeCompare(String(b.tarikh_tamat || b.tarikh)) ||
      String(a.tajuk || '').localeCompare(String(b.tajuk || ''), 'ms')
  );
}

/** Tahun yang ada dalam data, disusun terkini dahulu (cth. 2027, 2026). */
function senaraiTahun(items) {
  return [...new Set(items.map((item) => String(item.tarikh || '').slice(0, 4)))]
    .filter((tahun) => /^\d{4}$/.test(tahun))
    .sort((a, b) => b.localeCompare(a));
}

function programAkanDatang(items, today) {
  return items.filter(
    (item) => item.status === 'disahkan' && item.status_program !== 'selesai' && item.tarikh_tamat >= today
  );
}

const CORAK_MASA = /^([01]\d|2[0-3]):[0-5]\d(?::[0-5]\d)?$/;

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

function kiraDetik(masa, item) {
  if (!masa || !item) return '';
  const today = masa.tarikh;
  const sasaran = sasaranMula(item);
  const sekarang = Date.parse(masa.tepatPada);
  if (Number.isFinite(sasaran) && Number.isFinite(sekarang) && sekarang < sasaran) {
    const bakiSaat = Math.max(0, Math.floor((sasaran - sekarang) / 1000));
    const hari = Math.floor(bakiSaat / 86400);
    const jam = Math.floor((bakiSaat % 86400) / 3600);
    const minit = Math.floor((bakiSaat % 3600) / 60);
    const saat = bakiSaat % 60;
    const jamTeks = `${pad2(jam)}:${pad2(minit)}:${pad2(saat)}`;
    return hari > 0 ? `${hari} hari ${jamTeks} lagi` : `${jamTeks} lagi`;
  }
  if (today <= item.tarikh_tamat) {
    const jumlah = bezaHari(item.tarikh, item.tarikh_tamat) + 1;
    const hariKe = bezaHari(item.tarikh, today) + 1;
    if (jumlah <= 1) return 'Hari ini - sedang berlangsung';
    return `Hari ke-${hariKe} daripada ${jumlah} hari - sedang berlangsung`;
  }
  return 'Telah tamat';
}

/* --------------------------------------------------------------------------
   Baris jadual penuh (sama bentuk dengan tools/bina-statik.mjs)
   -------------------------------------------------------------------------- */

function barisJadual(item, today) {
  const fasa = fasaAktif(item, today);
  const url = pautanProgram(item);
  const tarikhTeks = formatTarikhJulat(item.tarikh, item.tarikh_tamat);
  const hariTeks =
    item.tarikh === item.tarikh_tamat
      ? namaHari(item.tarikh)
      : `${namaHari(item.tarikh)} - ${namaHari(item.tarikh_tamat)}`;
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
    <td data-label="Fasa">${pilFasa(item, today)}</td>
    <td data-label="Butiran" class="takwim-table__action"><a class="card__link" href="${esc(url)}">Butiran<span class="visually-hidden"> ${esc(item.tajuk || '')}</span></a></td>
  </tr>`;
}

/* --------------------------------------------------------------------------
   Modul halaman takwim
   -------------------------------------------------------------------------- */

export async function initTakwim() {
  const app = document.querySelector('[data-takwim]');
  if (!app) return () => {};

  const els = {
    label: document.querySelector('[data-takwim-label]'),
    grid: document.querySelector('[data-takwim-grid]'),
    prev: document.querySelector('[data-takwim-prev]'),
    next: document.querySelector('[data-takwim-next]'),
    bulan: document.querySelector('[data-takwim-bulan]'),
    tahun: document.querySelector('[data-takwim-tahun]'),
    hariIni: document.querySelector('[data-takwim-hari-ini]'),
    pilBulan: document.querySelector('[data-takwim-bulan-pil]'),
    pilihanTarikh: document.querySelector('[data-takwim-pilihan-tarikh]'),
    pilihanStatus: document.querySelector('[data-takwim-pilihan-status]'),
    pilihanSenarai: document.querySelector('[data-takwim-pilihan-senarai]'),
    senaraiBulan: document.querySelector('[data-takwim-senarai-bulan]'),
    fasa: document.querySelector('[data-takwim-fasa]'),
    tahunJadual: document.querySelector('[data-takwim-tahun-jadual]'),
    kategori: document.querySelector('[data-takwim-kategori]'),
    kiraan: document.querySelector('[data-takwim-kiraan]'),
    jadual: document.querySelector('[data-takwim-jadual]'),
    heroTajuk: document.querySelector('[data-takwim-seterusnya-tajuk]'),
    heroTarikh: document.querySelector('[data-takwim-seterusnya-tarikh]'),
    heroKiraan: document.querySelector('[data-takwim-seterusnya-kiraan]'),
    statJumlah: document.querySelector('[data-takwim-stat="jumlah"]'),
    statAkan: document.querySelector('[data-takwim-stat="akan"]'),
    statSesi: document.querySelector('[data-takwim-stat="sesi"]'),
    cuti: document.querySelector('[data-takwim-cuti]'),
    sesiCuti: document.querySelector('[data-takwim-sesi-cuti]'),
  };

  if (!els.grid) return () => {};

  let items;
  let sesi;
  let dataCuti;
  try {
    const [data, site, cuti] = await Promise.all([
      loadItems(),
      getJSON('data/site.json').catch(() => null),
      loadCuti(),
    ]);
    items = data;
    sesi = bacaSesi(site);
    dataCuti = cuti;
  } catch (error) {
    console.error('Takwim: gagal memuat data -', error.message);
    els.grid.innerHTML = '<p class="takwim-kosong">Data takwim tidak dapat dimuatkan. Sila muat semula halaman.</p>';
    if (els.kiraan) els.kiraan.textContent = 'Data takwim tidak dapat dimuatkan.';
    app.setAttribute('aria-busy', 'false');
    return () => {};
  }

  const masaAwal = dapatkanMasaMalaysia();
  const [tahunAwal, bulanAwal] = masaAwal.tarikh.split('-').map(Number);
  const state = {
    items,
    sesi,
    cuti: dataCuti.cuti,
    sesiMula: dataCuti.sesi,
    today: masaAwal.tarikh,
    masa: masaAwal,
    viewYear: tahunAwal,
    viewMonth: (bulanAwal || 1) - 1,
    selectedDate: masaAwal.tarikh,
    tahunFilter: '',
    fasaFilter: 'semua',
    kategoriFilter: 'Semua',
  };

  const tokenBulan = () => `${state.viewYear}-${pad2(state.viewMonth + 1)}`;

  /* ---- Pemilih bulan / tahun ------------------------------------------- */

  if (els.bulan) {
    els.bulan.innerHTML = BULAN.map((nama, i) => `<option value="${i}">${esc(nama)}</option>`).join('');
  }

  function julatTahun() {
    const angka = [
      ...state.items.map((item) => Number(String(item.tarikh).slice(0, 4))),
      ...state.cuti.flatMap((c) => [
        Number(c.mula.slice(0, 4)),
        Number(c.tamat.slice(0, 4)),
      ]),
      Number(String(state.today).slice(0, 4)),
      state.viewYear,
    ].filter((n) => Number.isInteger(n) && n > 1900);
    const min = Math.min(...angka) - 1;
    const max = Math.max(...angka) + 1;
    const senarai = [];
    for (let y = min; y <= max; y += 1) senarai.push(y);
    return senarai;
  }

  function sediaTahunSelect() {
    if (!els.tahun) return;
    els.tahun.innerHTML = julatTahun()
      .map((tahun) => `<option value="${tahun}">${tahun}</option>`)
      .join('');
    els.tahun.value = String(state.viewYear);
  }

  /* ---- Kalendar --------------------------------------------------------- */

  function cutiPadaTarikh(iso) {
    return state.cuti.find((c) => c.mula <= iso && iso <= c.tamat) || null;
  }

  /** Hari persekolahan: hari sesi, bukan cuti, dan dalam tempoh sesi yang sah. */
  function hariSesiSekolah(iso) {
    if (!state.sesi.hari.includes(hariDalamMinggu(iso))) return false;
    if (cutiPadaTarikh(iso)) return false;
    if (!state.sesiMula.length) return true;
    return state.sesiMula.some((s) => s.mula <= iso && iso <= s.tamat);
  }

  function labelHari(iso, program) {
    const t = pecahTarikh(iso);
    const dow = hariDalamMinggu(iso);
    const cuti = cutiPadaTarikh(iso);
    const sekolah = hariSesiSekolah(iso);
    const bahagian = [`${HARI[dow]}, ${t.hari} ${BULAN[t.bulan - 1]} ${t.tahun}`];
    if (iso === state.today) bahagian.push('hari ini');
    if (cuti) bahagian.push(`cuti sekolah: ${cuti.nama}`);
    else bahagian.push(sekolah ? 'hari persekolahan' : 'bukan hari persekolahan');
    if (program.length) {
      bahagian.push(
        `${program.length} program: ${program
          .map((item) => `${item.tajuk} (${labelFasa(item, state.today)})`)
          .join(', ')}`
      );
    } else {
      bahagian.push('tiada program');
    }
    return bahagian.join(', ');
  }

  function renderKalendar() {
    const tahun = state.viewYear;
    const bulan = state.viewMonth + 1;
    const dowPertama = new Date(Date.UTC(tahun, state.viewMonth, 1)).getUTCDay();
    const offset = (dowPertama + 6) % 7;
    const jumlah = jumlahHariBulan(tahun, bulan);
    const kosong = Array.from(
      { length: offset },
      () => '<span class="takwim-day takwim-day--kosong" aria-hidden="true"></span>'
    ).join('');
    const sel = [];

    for (let h = 1; h <= jumlah; h += 1) {
      const iso = isoDari(tahun, bulan, h);
      const dow = hariDalamMinggu(iso);
      const cuti = cutiPadaTarikh(iso);
      const sekolah = hariSesiSekolah(iso);
      const program = programPadaTarikh(state.items, iso);
      const kelas = ['takwim-day', sekolah ? 'is-sekolah' : 'is-hujung'];
      if (cuti && state.sesi.hari.includes(dow)) kelas.push('is-cuti');
      if (iso === state.today) kelas.push('is-hari-ini');
      if (iso === state.selectedDate) kelas.push('is-dipilih');
      if (program.length) kelas.push('has-program');
      const tanda = program
        .slice(0, 4)
        .map((item) => `<span class="takwim-day__dot takwim-day__dot--${fasaAktif(item, state.today)}"></span>`)
        .join('');
      const tag = program.length
        ? `<span class="takwim-day__tag" aria-hidden="true">${esc(program[0].tajuk)}</span>`
        : '';
      sel.push(`<button type="button" class="${kelas.join(' ')}" data-takwim-hari="${iso}"
        aria-pressed="${iso === state.selectedDate}"${iso === state.today ? ' aria-current="date"' : ''}
        aria-label="${esc(labelHari(iso, program))}">
        <span class="takwim-day__no">${h}</span>
        <span class="takwim-day__marks" aria-hidden="true">${tanda}</span>
        ${tag}
      </button>`);
    }

    els.grid.innerHTML = kosong + sel.join('');
  }

  function renderPilBulan() {
    if (!els.pilBulan) return;
    els.pilBulan.innerHTML = BULAN_PENDEK.map((pendek, i) => {
      const jumlahProgram = programDalamBulan(state.items, state.viewYear, i + 1).length;
      const label = `${BULAN[i]} ${state.viewYear}${jumlahProgram ? `, ${jumlahProgram} program` : ', tiada program'}`;
      return `<button type="button" class="takwim-month" data-takwim-bulan-pilih="${i}"
        aria-pressed="${i === state.viewMonth}" aria-label="${esc(label)}">${esc(pendek)}${
          jumlahProgram ? `<span class="takwim-month__count" aria-hidden="true">${jumlahProgram}</span>` : ''
        }</button>`;
    }).join('');
  }

  /* ---- Panel hari dipilih & senarai bulan ------------------------------- */

  function renderPilihanHari() {
    const iso = state.selectedDate;
    const t = pecahTarikh(iso);
    if (!t) return;
    const dow = hariDalamMinggu(iso);
    const cuti = cutiPadaTarikh(iso);
    const sekolah = hariSesiSekolah(iso);
    const program = programPadaTarikh(state.items, iso);

    if (els.pilihanTarikh) {
      els.pilihanTarikh.textContent = `${HARI[dow]}, ${t.hari} ${BULAN[t.bulan - 1]} ${t.tahun}`;
    }
    if (els.pilihanStatus) {
      const status = cuti
        ? `Cuti sekolah - ${cuti.nama} (${formatTarikhJulat(cuti.mula, cuti.tamat)})`
        : sekolah
          ? `Hari persekolahan - sesi ${jamBM(state.sesi.mula)} hingga ${jamBM(state.sesi.tamat)}`
          : 'Bukan hari persekolahan - sekolah tutup';
      els.pilihanStatus.textContent = iso === state.today ? `Hari ini - ${status}` : status;
      els.pilihanStatus.dataset.status = cuti ? 'cuti' : sekolah ? 'sekolah' : 'tutup';
    }
    if (!els.pilihanSenarai) return;
    if (!program.length) {
      els.pilihanSenarai.innerHTML = '<li class="takwim-kosong">Tiada program direkodkan pada tarikh ini.</li>';
      return;
    }
    els.pilihanSenarai.innerHTML = program
      .map(
        (item) => `<li class="takwim-hari-item" data-fasa="${esc(fasaAktif(item, state.today))}">
          <span class="takwim-hari-item__top">${pilFasa(item, state.today)}${
            item.kategori ? `<span class="card__tag">${esc(item.kategori)}</span>` : ''
          }</span>
          <a class="takwim-hari-item__title" href="${esc(pautanProgram(item))}">${esc(item.tajuk || '')}</a>
          ${item.ringkas ? `<span class="takwim-hari-item__meta">${esc(item.ringkas)}</span>` : ''}
        </li>`
      )
      .join('');
  }

  function renderSenaraiBulan() {
    if (!els.senaraiBulan) return;
    const program = susunanTerbaru(programDalamBulan(state.items, state.viewYear, state.viewMonth + 1));
    if (!program.length) {
      els.senaraiBulan.innerHTML = '<li class="takwim-kosong">Tiada program direkodkan pada bulan ini.</li>';
      return;
    }
    els.senaraiBulan.innerHTML = program
      .map(
        (item) => `<li class="takwim-bulan-item" data-fasa="${esc(fasaAktif(item, state.today))}">
          <span class="takwim-bulan-item__tarikh">${esc(formatTarikhJulat(item.tarikh, item.tarikh_tamat))}</span>
          <a class="takwim-bulan-item__tajuk" href="${esc(pautanProgram(item))}">${esc(item.tajuk || '')}</a>
          <span class="takwim-bulan-item__pil">${pilFasa(item, state.today)}</span>
        </li>`
      )
      .join('');
  }

  /* ---- Cuti sekolah ----------------------------------------------------- */

  function renderCuti() {
    if (els.cuti) {
      els.cuti.innerHTML = state.cuti.length
        ? state.cuti
            .map((c) => {
              const status = state.today < c.mula ? 'akan' : state.today > c.tamat ? 'lalu' : 'kini';
              const label =
                status === 'kini' ? 'Sedang cuti' : status === 'akan' ? 'Akan datang' : 'Telah berlalu';
              const hari = bezaHari(c.mula, c.tamat) + 1;
              return `<li class="takwim-cuti-item" data-status="${status}">
                <span class="takwim-cuti-item__tarikh">${esc(formatTarikhJulat(c.mula, c.tamat))}</span>
                <strong class="takwim-cuti-item__nama">${esc(c.nama)}</strong>
                <span class="takwim-cuti-item__meta">${hari} hari · ${label}</span>
              </li>`;
            })
            .join('')
        : '<li class="takwim-kosong">Tarikh cuti sekolah belum disahkan dalam data awam.</li>';
    }

    if (els.sesiCuti) {
      const bahagian = [];
      const cutiKini = cutiPadaTarikh(state.today);
      if (cutiKini) bahagian.push(`Hari ini cuti sekolah: ${cutiKini.nama}.`);
      const akan = state.cuti.find((c) => c.mula > state.today);
      if (akan) {
        bahagian.push(`Cuti seterusnya: ${akan.nama}, ${formatTarikhJulat(akan.mula, akan.tamat)}.`);
      }
      const sesiAkan = state.sesiMula.find((s) => s.mula >= state.today);
      if (sesiAkan) bahagian.push(`Sesi ${sesiAkan.tahun} bermula ${formatTarikhJulat(sesiAkan.mula)}.`);
      els.sesiCuti.textContent =
        bahagian.join(' ') ||
        'Tarikh sesi dan cuti diambil daripada Kalendar Akademik KPM (Kumpulan B).';
    }
  }

  /* ---- Jadual penuh ----------------------------------------------------- */

  function sediaTahunJadual() {
    const tahun = senaraiTahun(state.items);
    if (!tahun.length) {
      state.tahunFilter = '';
      if (els.tahunJadual) els.tahunJadual.innerHTML = '';
      return;
    }
    if (!tahun.includes(state.tahunFilter)) state.tahunFilter = tahun[0];
    if (!els.tahunJadual) return;
    els.tahunJadual.innerHTML = tahun
      .map((nilai) => {
        const jumlah = state.items.filter((item) => String(item.tarikh).slice(0, 4) === nilai).length;
        return `<button type="button" class="chip" data-takwim-tahun-pilih="${nilai}"
          aria-pressed="${nilai === state.tahunFilter}" aria-label="Tahun ${nilai}, ${jumlah} program">${nilai}</button>`;
      })
      .join('');
    els.tahunJadual.addEventListener('click', (event) => {
      const btn = event.target.closest('[data-takwim-tahun-pilih]');
      if (!btn) return;
      state.tahunFilter = btn.dataset.takwimTahunPilih || '';
      els.tahunJadual
        .querySelectorAll('[data-takwim-tahun-pilih]')
        .forEach((entry) => entry.setAttribute('aria-pressed', String(entry === btn)));
      renderJadual();
    });
  }

  function sediaPenapis() {
    sediaTahunJadual();

    if (els.fasa) {
      const pilihan = [
        { kunci: 'semua', label: 'Semua fasa' },
        ...URUTAN_FASA.map((kunci) => ({ kunci, label: FASA[kunci].label })),
      ];
      els.fasa.innerHTML = pilihan
        .map(
          (p) => `<button type="button" class="chip" data-takwim-fasa-pilih="${p.kunci}"
            aria-pressed="${p.kunci === state.fasaFilter}">${esc(p.label)}</button>`
        )
        .join('');
      els.fasa.addEventListener('click', (event) => {
        const btn = event.target.closest('[data-takwim-fasa-pilih]');
        if (!btn) return;
        state.fasaFilter = btn.dataset.takwimFasaPilih || 'semua';
        els.fasa
          .querySelectorAll('[data-takwim-fasa-pilih]')
          .forEach((entry) => entry.setAttribute('aria-pressed', String(entry === btn)));
        renderJadual();
      });
    }

    if (els.kategori) {
      const kategori = [...new Set(state.items.map((item) => item.kategori).filter(Boolean))].sort((a, b) =>
        a.localeCompare(b, 'ms')
      );
      els.kategori.innerHTML = [
        '<option value="Semua">Semua kategori</option>',
        ...kategori.map((nama) => `<option value="${esc(nama)}">${esc(nama)}</option>`),
      ].join('');
      els.kategori.addEventListener('change', () => {
        state.kategoriFilter = els.kategori.value || 'Semua';
        renderJadual();
      });
    }
  }

  function renderJadual() {
    if (!els.jadual) return;
    const tahun = state.tahunFilter;
    const dalamTahun = tahun
      ? state.items.filter((item) => String(item.tarikh).slice(0, 4) === tahun)
      : state.items;
    const tersaring = dalamTahun.filter((item) => {
      const fasa = fasaProgram(item, state.today);
      const cocokFasa =
        state.fasaFilter === 'semua' ||
        (item.status === 'disahkan' && fasa === state.fasaFilter);
      const cocokKategori =
        state.kategoriFilter === 'Semua' || item.kategori === state.kategoriFilter;
      return cocokFasa && cocokKategori;
    });

    els.jadual.innerHTML = tersaring.length
      ? susunanMenaik(tersaring).map((item) => barisJadual(item, state.today)).join('\n')
      : `<tr class="takwim-table__kosong"><td colspan="7">Tiada program sepadan dengan penapis yang dipilih${tahun ? ` bagi tahun ${esc(tahun)}` : ''}.</td></tr>`;

    if (els.kiraan) {
      els.kiraan.textContent = tahun
        ? `${tersaring.length} daripada ${dalamTahun.length} program tahun ${tahun} dipaparkan · susunan Januari–Disember.`
        : `${tersaring.length} daripada ${state.items.length} program dipaparkan.`;
    }
  }

  /* ---- Hero & kiraan detik --------------------------------------------- */

  function renderHero() {
    const akan = programAkanDatang(state.items, state.today);
    if (els.statJumlah) els.statJumlah.textContent = String(state.items.length);
    if (els.statAkan) els.statAkan.textContent = String(akan.length);
    if (els.statSesi) els.statSesi.textContent = labelHariSesi(state.sesi);

    if (!els.heroTajuk) return;
    const terdekat = akan[0];
    if (!terdekat) {
      els.heroTajuk.textContent = 'Tiada program akan datang direkodkan';
      els.heroTajuk.href = siteHref('pages/program.html');
      if (els.heroTarikh) els.heroTarikh.textContent = 'Semak halaman Program untuk kemas kini';
      if (els.heroKiraan) els.heroKiraan.textContent = '';
      return;
    }
    els.heroTajuk.textContent = terdekat.tajuk || '';
    els.heroTajuk.href = pautanProgram(terdekat);
    if (els.heroTarikh) {
      els.heroTarikh.textContent = formatTarikhJulat(terdekat.tarikh, terdekat.tarikh_tamat);
    }
    if (els.heroKiraan) els.heroKiraan.textContent = kiraDetik(state.masa, terdekat);
  }

  function kemasKiniKiraanHero() {
    const terdekat = programAkanDatang(state.items, state.today)[0];
    if (els.heroKiraan && terdekat) {
      els.heroKiraan.textContent = kiraDetik(state.masa, terdekat);
    }
  }

  /* ---- Navigasi & interaksi --------------------------------------------- */

  function tarikhLalaiBulan(tahun, bulan) {
    const awal = isoDari(tahun, bulan, 1);
    const akhir = isoDari(tahun, bulan, jumlahHariBulan(tahun, bulan));
    if (state.today >= awal && state.today <= akhir) return state.today;
    const dalam = programDalamBulan(state.items, tahun, bulan);
    return dalam.length ? dalam[0].tarikh : awal;
  }

  function renderSemuaKalendar() {
    if (els.label) els.label.textContent = `${BULAN[state.viewMonth]} ${state.viewYear}`;
    if (els.bulan) els.bulan.value = String(state.viewMonth);
    sediaTahunSelect();
    renderKalendar();
    renderPilBulan();
    renderPilihanHari();
    renderSenaraiBulan();
    renderCuti();
  }

  function tukarBulan(tahun, bulan) {
    state.viewYear = tahun;
    state.viewMonth = ((bulan % 12) + 12) % 12;
    state.selectedDate = tarikhLalaiBulan(state.viewYear, state.viewMonth + 1);
    renderSemuaKalendar();
  }

  function langkahBulan(delta) {
    let bulan = state.viewMonth + delta;
    let tahun = state.viewYear;
    if (bulan < 0) {
      bulan = 11;
      tahun -= 1;
    } else if (bulan > 11) {
      bulan = 0;
      tahun += 1;
    }
    tukarBulan(tahun, bulan);
  }

  function pilihHari(iso, { fokus = false } = {}) {
    const t = pecahTarikh(iso);
    if (!t) return;
    state.selectedDate = iso;
    renderKalendar();
    renderPilihanHari();
    if (fokus) {
      els.grid.querySelector(`[data-takwim-hari="${iso}"]`)?.focus({ preventScroll: true });
    }
  }

  els.prev?.addEventListener('click', () => langkahBulan(-1));
  els.next?.addEventListener('click', () => langkahBulan(1));
  els.bulan?.addEventListener('change', () => tukarBulan(state.viewYear, Number(els.bulan.value)));
  els.tahun?.addEventListener('change', () => tukarBulan(Number(els.tahun.value), state.viewMonth));
  els.hariIni?.addEventListener('click', () => {
    const [tahun, bulan] = state.today.split('-').map(Number);
    tukarBulan(tahun, (bulan || 1) - 1);
    state.selectedDate = state.today;
    renderSemuaKalendar();
    els.grid.querySelector(`[data-takwim-hari="${state.today}"]`)?.focus({ preventScroll: true });
  });

  els.pilBulan?.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-takwim-bulan-pilih]');
    if (!btn) return;
    tukarBulan(state.viewYear, Number(btn.dataset.takwimBulanPilih));
    els.pilBulan
      .querySelector(`[data-takwim-bulan-pilih="${state.viewMonth}"]`)
      ?.focus({ preventScroll: true });
  });

  els.grid.addEventListener('click', (event) => {
    const btn = event.target.closest('[data-takwim-hari]');
    if (!btn || !els.grid.contains(btn)) return;
    pilihHari(btn.dataset.takwimHari, { fokus: true });
  });

  els.grid.addEventListener('keydown', (event) => {
    const btn = event.target.closest('[data-takwim-hari]');
    if (!btn) return;
    const iso = btn.dataset.takwimHari;
    let sasaran = '';
    if (event.key === 'ArrowLeft') sasaran = tambahHari(iso, -1);
    else if (event.key === 'ArrowRight') sasaran = tambahHari(iso, 1);
    else if (event.key === 'ArrowUp') sasaran = tambahHari(iso, -7);
    else if (event.key === 'ArrowDown') sasaran = tambahHari(iso, 7);
    else if (event.key === 'Home') sasaran = isoDari(state.viewYear, state.viewMonth + 1, 1);
    else if (event.key === 'End') {
      sasaran = isoDari(
        state.viewYear,
        state.viewMonth + 1,
        jumlahHariBulan(state.viewYear, state.viewMonth + 1)
      );
    } else {
      return;
    }
    event.preventDefault();
    if (sasaran.slice(0, 7) === tokenBulan()) pilihHari(sasaran, { fokus: true });
  });

  /* ---- Jam & kitaran hayat ---------------------------------------------- */

  const hentikan = mulakanJamMalaysia(
    (masa) => {
      state.masa = masa;
      if (masa.tarikh !== state.today) {
        const tarikhLama = state.today;
        state.today = masa.tarikh;
        if (state.selectedDate === tarikhLama) {
          const [tahun, bulan] = masa.tarikh.split('-').map(Number);
          state.selectedDate = masa.tarikh;
          state.viewYear = tahun;
          state.viewMonth = (bulan || 1) - 1;
        }
        renderSemuaKalendar();
        renderJadual();
        renderHero();
      } else {
        kemasKiniKiraanHero();
      }
    },
    { selangMs: 1000 }
  );

  sediaPenapis();
  renderSemuaKalendar();
  renderJadual();
  renderHero();
  app.setAttribute('aria-busy', 'false');

  const bersihkan = () => hentikan();
  window.addEventListener('pagehide', bersihkan, { once: true });
  return bersihkan;
}
