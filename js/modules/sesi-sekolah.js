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

function kiraStatus(masa, cfg) {
  const hari = hariDariISO(masa.tarikh);
  const sekarang = minit(masa.masa.slice(0, 5));
  const mula = minit(cfg.mula) ?? 870;
  const tamat = minit(cfg.tamat) ?? 1050;
  const hariIniSesi = cfg.hari.includes(hari);
  const jamMula = masa12(cfg.mula);
  const jamTamat = masa12(cfg.tamat);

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

  let offset = 0;
  let hariSeterusnya = hari;
  for (let i = 1; i <= 7; i += 1) {
    const calon = (hari + i) % 7;
    if (cfg.hari.includes(calon)) {
      offset = i;
      hariSeterusnya = calon;
      break;
    }
  }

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

    item.setAttribute(
      'aria-label',
      buka
        ? `${NAMA_HARI[hari]}: sesi ${jamMula} hingga ${jamTamat}`
        : `${NAMA_HARI[hari]}: tiada sesi`
    );
    item.append(nama, waktu);
    senarai.append(item);
  }
}

function setTeks(elemen, teks) {
  if (elemen && elemen.textContent !== teks) elemen.textContent = teks;
}

function render(host, bar, status) {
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
    const hariIni = Number(item.dataset.sessionHari) === status.hari;
    item.classList.toggle('is-today', hariIni);
    if (hariIni) item.setAttribute('aria-current', 'date');
    else item.removeAttribute('aria-current');
  }
}

export function initSesiSekolah() {
  const bar = document.querySelector('[data-prayerbar]');
  const host = bar?.querySelector('[data-sessionbar]');
  if (!bar || !host) return () => {};

  const cfg = bacaKonfigurasi(bar);
  binaMinggu(bar, cfg);

  const kemasKini = (masa) => render(host, bar, kiraStatus(masa, cfg));
  const hentikan = mulakanJamMalaysia(kemasKini, { selangMs: 20000 });

  const bersihkan = () => hentikan();
  window.addEventListener('pagehide', bersihkan, { once: true });
  return bersihkan;
}
