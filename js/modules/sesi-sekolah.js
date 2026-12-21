/**
 * sesi-sekolah.js — data dan status segmen sesi persekolahan di bar instrumen.
 *
 * Waktu sesi dibaca daripada atribut data-sesi-* yang dijana components.js
 * daripada data/site.json, jadi tiada permintaan rangkaian tambahan.
 * Modul ini hanya mengisi kandungan; buka/tutup panel dikawal instrumen-bar.js.
 *
 * Keadaan sesi (dikira setiap 20 saat, waktu Malaysia):
 *   buka    — hari sesi, masa dalam [mula, tamat)
 *   sebelum — hari sesi, masa sebelum mula
 *   tamat   — hari sesi, masa sudah melepasi tamat
 *   cuti    — hari bukan hari sesi
 */

import {
  formatMasa12Jam,
  mulakanJamMalaysia,
} from '../../web-api-module/index.js';
import { getJSON } from './utils.js';

const NAMA_HARI = ['Ahad', 'Isnin', 'Selasa', 'Rabu', 'Khamis', 'Jumaat', 'Sabtu'];
const NAMA_HARI_PENDEK = ['Ahd', 'Isn', 'Sel', 'Rab', 'Kha', 'Jum', 'Sab'];
const SUSUNAN_MINGGU = [1, 2, 3, 4, 5, 6, 0];

function masa12(nilai, sandaran = nilai) {
  try {
    return formatMasa12Jam(nilai);
  } catch {
    return sandaran;
  }
}

function minit(nilai) {
  const [jam, mnt] = String(nilai || '').split(':').map(Number);
  return Number.isFinite(jam) && Number.isFinite(mnt) ? jam * 60 + mnt : null;
}

function tempoh(minitBaki) {
  if (minitBaki <= 0) return 'kurang seminit';
  const jam = Math.floor(minitBaki / 60);
  const mnt = minitBaki % 60;
  if (jam && mnt) return `${jam} jam ${mnt} minit`;
  if (jam) return `${jam} jam`;
  return `${mnt} minit`;
}

function hariDariISO(iso) {
  return new Date(`${iso}T00:00:00Z`).getUTCDay();
}

const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

function tambahHariISO(iso, jumlah) {
  const tarikh = new Date(`${iso}T00:00:00Z`);
  tarikh.setUTCDate(tarikh.getUTCDate() + jumlah);
  return tarikh.toISOString().slice(0, 10);
}

function formatTarikh(iso) {
  const padanan = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso || ''));
  if (!padanan) return String(iso || '');
  return `${Number(padanan[3])} ${BULAN[Number(padanan[2]) - 1]} ${padanan[1]}`;
}

/** Senarai cuti penggal daripada data/cuti.json, dibersihkan dan diisih. */
function bacaCuti(data) {
  const senarai = Array.isArray(data?.cuti) ? data.cuti : [];
  return senarai
    .map((c) => {
      const mula = String(c?.mula || '');
      const tamat = String(c?.tamat || mula);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(mula) || !/^\d{4}-\d{2}-\d{2}$/.test(tamat)) return null;
      return {
        nama: String(c?.nama || 'Cuti sekolah'),
        mula,
        tamat: tamat >= mula ? tamat : mula,
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.mula.localeCompare(b.mula));
}

function cutiPada(cuti, iso) {
  return cuti.find((c) => c.mula <= iso && iso <= c.tamat) || null;
}

/** Senarai sesi persekolahan (mula/tamat) daripada data/cuti.json. */
function bacaSesiMula(data) {
  return (Array.isArray(data?.sesi) ? data.sesi : [])
    .map((s) => ({ mula: String(s?.mula || ''), tamat: String(s?.tamat || s?.mula || '') }))
    .filter((s) => /^\d{4}-\d{2}-\d{2}$/.test(s.mula) && s.tamat >= s.mula)
    .sort((a, b) => a.mula.localeCompare(b.mula));
}

/** Hari sesi pertama selepas tarikh tertentu, melangkau hujung minggu dan cuti. */
function hariSesiSeterusnya(cfg, cuti, dariISO, sesi = []) {
  for (let i = 1; i <= 90; i += 1) {
    const iso = tambahHariISO(dariISO, i);
    if (sesi.length && !sesi.some((s) => s.mula <= iso && iso <= s.tamat)) continue;
    if (cfg.hari.includes(hariDariISO(iso)) && !cutiPada(cuti, iso)) return iso;
  }
  return '';
}

function bacaKonfigurasi(bar) {
  const hari = String(bar.dataset.sesiHari || '1,2,3,4,5')
    .split(',')
    .map(Number)
    .filter((n) => Number.isInteger(n) && n >= 0 && n <= 6);
  return {
    mula: bar.dataset.sesiMula || '14:30',
    tamat: bar.dataset.sesiTamat || '17:30',
    hari: hari.length ? hari : [1, 2, 3, 4, 5],
  };
}

function kiraStatus(masa, cfg, cuti = [], sesiMula = []) {
  const hari = hariDariISO(masa.tarikh);
  const sekarang = minit(masa.masa.slice(0, 5));
  const mula = minit(cfg.mula) ?? 870;
  const tamat = minit(cfg.tamat) ?? 1050;
  const hariIniSesi = cfg.hari.includes(hari);
  const jamMula = masa12(cfg.mula);
  const jamTamat = masa12(cfg.tamat);

  const cutiHariIni = cutiPada(cuti, masa.tarikh);
  if (cutiHariIni) {
    const buka = hariSesiSeterusnya(cfg, cuti, cutiHariIni.tamat, sesiMula);
    return {
      negeri: 'cuti',
      hari,
      headline: 'Cuti sekolah',
      ringkas: cutiHariIni.nama,
      panjang: `${cutiHariIni.nama} · sekolah dibuka ${buka ? formatTarikh(buka) : 'selepas cuti'}`,
      kiraan: buka ? `Sekolah dibuka ${formatTarikh(buka)}` : 'Sekolah ditutup',
    };
  }

  if (hariIniSesi && sekarang >= mula && sekarang < tamat) {
    return {
      negeri: 'buka',
      hari,
      headline: 'Sesi sedang berlangsung',
      ringkas: `Tamat ${jamTamat}`,
      panjang: `Berlangsung · tamat ${jamTamat}`,
      kiraan: `Tamat dalam ${tempoh(tamat - sekarang)}`,
    };
  }

  if (hariIniSesi && sekarang < mula) {
    return {
      negeri: 'sebelum',
      hari,
      headline: 'Sesi belum bermula',
      ringkas: `Bermula ${jamMula}`,
      panjang: `Bermula ${jamMula} · lagi ${tempoh(mula - sekarang)}`,
      kiraan: `Bermula dalam ${tempoh(mula - sekarang)}`,
    };
  }

  const seterusnya = hariSesiSeterusnya(cfg, cuti, masa.tarikh, sesiMula);
  const offset = seterusnya
    ? Math.round((Date.parse(seterusnya) - Date.parse(masa.tarikh)) / 86400000)
    : 1;
  const hariSeterusnya = seterusnya ? hariDariISO(seterusnya) : hari;

  const bila = `${offset === 1 ? 'esok' : NAMA_HARI[hariSeterusnya]} ${jamMula}`;
  const bilaRingkas =
    offset === 1 ? `Esok ${jamMula}` : `${NAMA_HARI[hariSeterusnya]} ${jamMula}`;
  const negeri = hariIniSesi ? 'tamat' : 'cuti';

  return {
    negeri,
    hari,
    headline: hariIniSesi ? 'Sesi hari ini telah tamat' : 'Hari ini tiada sesi',
    ringkas: bilaRingkas,
    panjang: `Seterusnya ${bila}`,
    kiraan: `Sesi seterusnya ${bila}`,
  };
}

function binaMinggu(bar, cfg) {
  const senarai = bar.querySelector('[data-session-week]');
  if (!senarai || senarai.childElementCount) return;

  const jamMula = masa12(cfg.mula);
  const jamTamat = masa12(cfg.tamat);

  for (const hari of SUSUNAN_MINGGU) {
    const buka = cfg.hari.includes(hari);
    const item = document.createElement('li');
    item.className = 'prayerbar__time sessionbar__day';
    item.dataset.sessionHari = String(hari);
    item.dataset.buka = String(buka);

    const nama = document.createElement('span');
    nama.className = 'sessionbar__day-name';
    const namaPenuh = document.createElement('span');
    namaPenuh.className = 'sessionbar__day-name-full';
    namaPenuh.textContent = NAMA_HARI[hari];
    const namaPendek = document.createElement('span');
    namaPendek.className = 'sessionbar__day-name-short';
    namaPendek.textContent = NAMA_HARI_PENDEK[hari];
    nama.append(namaPenuh, namaPendek);

    const waktu = document.createElement('span');
    waktu.className = 'sessionbar__day-time';
    if (buka) {
      const mula = document.createElement('span');
      mula.textContent = jamMula;
      const pisah = document.createElement('span');
      pisah.className = 'sessionbar__day-sep';
      pisah.textContent = '–';
      const tamat = document.createElement('span');
      tamat.textContent = jamTamat;
      waktu.append(mula, pisah, tamat);
    } else {
      waktu.textContent = 'Tutup';
    }

    const cutiTeks = document.createElement('span');
    cutiTeks.className = 'sessionbar__day-cuti';
    cutiTeks.textContent = 'Cuti';

    item.setAttribute(
      'aria-label',
      buka
        ? `${NAMA_HARI[hari]}: sesi ${jamMula} hingga ${jamTamat}`
        : `${NAMA_HARI[hari]}: tiada sesi`
    );
    item.append(nama, waktu, cutiTeks);
    senarai.append(item);
  }
}

function setTeks(elemen, teks) {
  if (elemen && elemen.textContent !== teks) elemen.textContent = teks;
}

/** Tarikh bagi hari tertentu dalam minggu (Isnin - Ahad) yang mengandungi iso. */
function tarikhHariMingguIni(iso, dow) {
  const isnin = tambahHariISO(iso, -((hariDariISO(iso) + 6) % 7));
  return tambahHariISO(isnin, (dow + 6) % 7);
}

function render(host, bar, status, tarikh, cuti = []) {
  if (host.dataset.state !== status.negeri) host.dataset.state = status.negeri;

  const kotakStatus = bar.querySelector('[data-session-state]');
  if (kotakStatus && kotakStatus.dataset.state !== status.negeri) {
    kotakStatus.dataset.state = status.negeri;
  }

  setTeks(host.querySelector('[data-session-status]'), status.panjang);
  setTeks(host.querySelector('[data-session-status-short]'), status.ringkas);
  setTeks(bar.querySelector('[data-session-headline]'), status.headline);
  setTeks(bar.querySelector('[data-session-countdown]'), status.kiraan);

  for (const item of bar.querySelectorAll('[data-session-hari]')) {
    const hari = Number(item.dataset.sessionHari);
    const hariIni = hari === status.hari;
    item.classList.toggle('is-today', hariIni);
    if (hariIni) item.setAttribute('aria-current', 'date');
    else item.removeAttribute('aria-current');

    const cutiHari = tarikh ? cutiPada(cuti, tarikhHariMingguIni(tarikh, hari)) : null;
    const tandaCuti = cutiHari && item.dataset.buka === 'true' ? 'true' : 'false';
    item.dataset.cuti = tandaCuti;
    if (tandaCuti === 'true') item.title = cutiHari.nama;
    else item.removeAttribute('title');
  }
}

export function initSesiSekolah() {
  const bar = document.querySelector('[data-prayerbar]');
  const host = bar?.querySelector('[data-sessionbar]');
  if (!bar || !host) return () => {};

  const cfg = bacaKonfigurasi(bar);
  binaMinggu(bar, cfg);

  let cuti = [];
  let sesiMula = [];
  let masaTerkini = null;
  const kemasKini = (masa) => {
    masaTerkini = masa;
    render(host, bar, kiraStatus(masa, cfg, cuti, sesiMula), masa.tarikh, cuti);
  };
  const hentikan = mulakanJamMalaysia(kemasKini, { selangMs: 20000 });

  getJSON('data/cuti.json')
    .then((data) => {
      cuti = bacaCuti(data);
      sesiMula = bacaSesiMula(data);
      if (masaTerkini) kemasKini(masaTerkini);
    })
    .catch(() => {});

  const bersihkan = () => hentikan();
  window.addEventListener('pagehide', bersihkan, { once: true });
  return bersihkan;
}
