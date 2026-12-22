/**
 * roda-nama.js — Roda cabutan rawak untuk sebarang senarai.
 *
 * Kontrak komponen (tanpa id atau kandungan khusus program):
 *   [data-roda-nama]              akar komponen; satu halaman boleh ada banyak
 *     data-roda-storage-key       kunci localStorage; "none" mematikan storan
 *     data-roda-min               minimum entri untuk memusing (lalai 2)
 *     data-roda-max               had entri yang dibaca (lalai 500)
 *     data-roda-spin-ms           tempoh putaran (lalai 5200)
 *     data-roda-turns             pusingan penuh (lalai 7)
 *
 * Keadaan: empty | insufficient | ready | spinning | decided.
 * Pemilihan menggunakan rawak adil pelayar + sampel penolakan (tepat 1/N), kemudian
 * roda dipusing dan berhenti di dalam sektor indeks berkenaan di bawah
 * penunjuk atas. Tiada data dihantar ke pelayan.
 */

const TAU = Math.PI * 2;
const PENUNJUK = -Math.PI / 2;
const KUNCI_LALAI = 'kafai:roda-nama:v2';
const JEDA_KOSONG = 3000;
const HAD_2_32 = 4294967296;

const LABEL_KEADAAN = {
  empty: 'Kosong',
  insufficient: 'Belum cukup',
  ready: 'Sedia',
  spinning: 'Memusing',
  decided: 'Keputusan',
};

const GEOMETRI = {
  saiz: 1000,
  pusat: 500,
  rim: 474,
  muka: 416,
  hab: 82,
  teksJari: 388,
  teksLebar: 276,
  labelMaks: 48,
};

/* --------------------------------------------------------------------------
   Utiliti tulen
   -------------------------------------------------------------------------- */

function modulo(n, m) {
  return ((n % m) + m) % m;
}

function bulatNombor(data, lalai, min, maks) {
  const nilai = Number.parseInt(data ?? '', 10);
  return Number.isFinite(nilai) ? Math.min(maks, Math.max(min, nilai)) : lalai;
}

function bacaKonfigurasi(root) {
  const d = root.dataset || {};
  const min = bulatNombor(d.rodaMin, 2, 2, 50);
  const kunciMentah = String(d.rodaStorageKey ?? '').trim();
  const storageKey = kunciMentah.toLowerCase() === 'none' ? null : kunciMentah || KUNCI_LALAI;
  return {
    storageKey,
    min,
    max: Math.max(min, bulatNombor(d.rodaMax, 500, 2, 2000)),
    spinMs: bulatNombor(d.rodaSpinMs, 5200, 1, 20000),
    turns: bulatNombor(d.rodaTurns, 7, 2, 30),
  };
}

function buatStoran(kunci) {
  if (!kunci) {
    return {
      kunci: null,
      dimatikan: true,
      ok: true,
      baca: () => null,
      tulis: () => false,
    };
  }
  let ok = true;
  return {
    kunci,
    dimatikan: false,
    get ok() {
      return ok;
    },
    baca() {
      try {
        return globalThis.localStorage.getItem(kunci);
      } catch {
        ok = false;
        return null;
      }
    },
    tulis(nilai) {
      try {
        globalThis.localStorage.setItem(kunci, String(nilai));
        ok = true;
        return true;
      } catch {
        ok = false;
        return false;
      }
    },
  };
}

function bacaEntri(teks, had) {
  return String(teks ?? '')
    .split(/\r?\n/)
    .map((baris) => baris.trim())
    .filter(Boolean)
    .slice(0, had);
}

function statusAsas(entri, min) {
  if (entri.length === 0) return 'empty';
  if (entri.length < min) return 'insufficient';
  return 'ready';
}

function gerakanDikurangkan() {
  const kelas = globalThis.document?.documentElement?.classList?.contains('reduce-motion');
  let media = false;
  try {
    const tanyaMedia = globalThis.matchMedia || globalThis.window?.matchMedia;
    media = typeof tanyaMedia === 'function'
      ? tanyaMedia('(prefers-reduced-motion: reduce)').matches
      : false;
  } catch {
    media = false;
  }
  return Boolean(kelas || media);
}

/* --------------------------------------------------------------------------
   Rawak adil — tepat 1/N melalui sampel penolakan
   -------------------------------------------------------------------------- */

function adaKripto() {
  return Boolean(globalThis.crypto && typeof globalThis.crypto.getRandomValues === 'function');
}

function raw32() {
  const buf = new Uint32Array(1);
  globalThis.crypto.getRandomValues(buf);
  return buf[0];
}

function rawIndex(n) {
  if (!Number.isInteger(n) || n < 1) throw new RangeError('Saiz mesti integer positif');
  if (n === 1) return 0;
  const had = HAD_2_32 - (HAD_2_32 % n);
  let nilai;
  do {
    nilai = raw32();
  } while (nilai >= had);
  return nilai % n;
}

function unitRaw() {
  return raw32() / HAD_2_32;
}

/* --------------------------------------------------------------------------
   Palet kanvas — dibaca daripada token CSS, bukan nilai tersembunyi
   -------------------------------------------------------------------------- */

function bacaPalet(el) {
  const gaya = typeof globalThis.getComputedStyle === 'function'
    ? globalThis.getComputedStyle(el)
    : null;
  const ambil = (nama, sandaran) => (gaya?.getPropertyValue(nama).trim() || sandaran);
  const zamrud = ambil('--wheel-emerald', ambil('--c-primary', '#0f7a4a'));
  const emas = ambil('--wheel-gold', ambil('--c-gold', '#f4c400'));
  const merah = ambil('--wheel-red', ambil('--c-red', '#e5301f'));
  return {
    slices: [
      { fill: zamrud, ink: ambil('--wheel-emerald-ink', '#ffffff') },
      { fill: emas, ink: ambil('--wheel-gold-ink', '#06291a') },
      { fill: merah, ink: ambil('--wheel-red-ink', '#ffffff') },
    ],
    empty: ambil('--wheel-empty', '#e2e7e4'),
    emptyInk: ambil('--wheel-empty-ink', '#1c2a22'),
    emptySoft: ambil('--wheel-empty-soft', '#4f5d55'),
    rimHi: ambil('--wheel-rim-hi', '#ffffff'),
    rim: ambil('--wheel-rim', '#e9edeb'),
    rimMid: ambil('--wheel-rim-mid', '#c7cfca'),
    rimLo: ambil('--wheel-rim-lo', '#96a19b'),
    rimEdge: ambil('--wheel-rim-edge', 'rgba(6, 41, 26, 0.34)'),
    groove: ambil('--wheel-groove', 'rgba(6, 41, 26, 0.24)'),
    divider: ambil('--wheel-divider', 'rgba(6, 41, 26, 0.2)'),
    sheen: ambil('--wheel-face-sheen', 'rgba(255, 255, 255, 0.2)'),
    shade: ambil('--wheel-face-shade', 'rgba(6, 41, 26, 0.22)'),
    hubHi: ambil('--wheel-hub-hi', '#ffffff'),
    hub: ambil('--wheel-hub', '#eef2ef'),
    hubLo: ambil('--wheel-hub-lo', '#a7b2ac'),
    pointer: ambil('--wheel-pointer', '#17231c'),
    pointerHi: ambil('--wheel-pointer-hi', '#3a4a40'),
    pointerEdge: ambil('--wheel-pointer-edge', 'rgba(255, 255, 255, 0.92)'),
    shadow: ambil('--wheel-shadow', 'rgba(6, 41, 26, 0.3)'),
    fontHead: ambil('--font-head', 'system-ui, sans-serif'),
  };
}

function warnaSektor(i, jumlah, palet) {
  let k = i % 3;
  // Elak sektor pertama dan terakhir berkongsi warna zamrud.
  if (i === jumlah - 1 && jumlah > 1 && k === 0) k = 1;
  return palet.slices[k];
}

/* --------------------------------------------------------------------------
   Lukisan roda — koordinat maya 1000 × 1000, diskalakan ke saiz piksel
   -------------------------------------------------------------------------- */

function potongTeks(ctx, teks, lebarMaks) {
  if (ctx.measureText(teks).width <= lebarMaks) return teks;
  let rendah = 1;
  let tinggi = teks.length;
  while (rendah < tinggi) {
    const tengah = Math.ceil((rendah + tinggi) / 2);
    const calon = `${teks.slice(0, tengah).trimEnd()}…`;
    if (ctx.measureText(calon).width <= lebarMaks) rendah = tengah;
    else tinggi = tengah - 1;
  }
  return `${teks.slice(0, rendah).trimEnd()}…`;
}

function lukisBingkai(ctx, palet) {
  const { pusat: c, rim: R } = GEOMETRI;

  ctx.beginPath();
  ctx.arc(c, c, R, 0, TAU);
  const gradien = ctx.createLinearGradient(c - R, c - R, c + R, c + R);
  gradien.addColorStop(0, palet.rimHi);
  gradien.addColorStop(0.34, palet.rim);
  gradien.addColorStop(0.68, palet.rimMid);
  gradien.addColorStop(1, palet.rimLo);
  ctx.fillStyle = gradien;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = palet.rimEdge;
  ctx.stroke();

  // Takik dial pada bezel; ruang bawah dikosongkan untuk tiga titik lencana.
  ctx.save();
  ctx.lineCap = 'butt';
  for (let i = 0; i < 72; i += 1) {
    const sudut = (i / 72) * TAU;
    const sisih = Math.atan2(
      Math.sin(sudut - Math.PI / 2),
      Math.cos(sudut - Math.PI / 2)
    );
    if (Math.abs(sisih) < 0.34) continue;
    const major = i % 6 === 0;
    const rLuar = R - 16;
    const rDalam = major ? R - 44 : R - 30;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(sudut) * rLuar, c + Math.sin(sudut) * rLuar);
    ctx.lineTo(c + Math.cos(sudut) * rDalam, c + Math.sin(sudut) * rDalam);
    ctx.globalAlpha = major ? 0.8 : 0.4;
    ctx.strokeStyle = palet.groove;
    ctx.lineWidth = major ? 3 : 2;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  ctx.restore();

  // Alur gelap di antara bezel dan muka roda.
  ctx.beginPath();
  ctx.arc(c, c, GEOMETRI.muka + 10, 0, TAU);
  ctx.strokeStyle = palet.groove;
  ctx.lineWidth = 9;
  ctx.stroke();

  // Kilau lengkung di bahagian atas kiri bezel.
  ctx.beginPath();
  ctx.arc(c, c, R - 7, Math.PI * 1.08, Math.PI * 1.52);
  ctx.strokeStyle = palet.sheen;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.lineCap = 'butt';

  // Tiga titik lencana pada dasar bezel.
  const jariTitik = R - 29;
  [-0.135, 0, 0.135].forEach((sisihan, i) => {
    const sudut = Math.PI / 2 + sisihan;
    ctx.beginPath();
    ctx.arc(c + Math.cos(sudut) * jariTitik, c + Math.sin(sudut) * jariTitik, 5.5, 0, TAU);
    ctx.fillStyle = palet.slices[i].fill;
    ctx.fill();
  });
}

function lukisMuka(ctx, palet, entri, putaran, indeksMenang, cacheLabel) {
  const { pusat: c, muka: R } = GEOMETRI;

  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c, R, 0, TAU);
  ctx.clip();

  if (entri.length === 0) {
    ctx.fillStyle = palet.empty;
    ctx.fillRect(c - R, c - R, R * 2, R * 2);
    ctx.beginPath();
    ctx.arc(c, c, R - 38, 0, TAU);
    ctx.setLineDash([12, 14]);
    ctx.strokeStyle = palet.groove;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = palet.emptyInk;
    ctx.font = `700 34px ${palet.fontHead}`;
    ctx.fillText('Roda kosong', c, c - 178);
    ctx.fillStyle = palet.emptySoft;
    ctx.font = `500 22px ${palet.fontHead}`;
    ctx.fillText('Tambah entri untuk mula', c, c - 132);
    ctx.restore();
    return;
  }

  const jumlah = entri.length;
  const lebar = TAU / jumlah;

  // 1. Sektor berwarna
  for (let i = 0; i < jumlah; i += 1) {
    const mula = putaran + i * lebar;
    const warna = warnaSektor(i, jumlah, palet);
    ctx.beginPath();
    ctx.moveTo(c, c);
    ctx.arc(c, c, R, mula, mula + lebar);
    ctx.closePath();
    ctx.fillStyle = warna.fill;
    ctx.fill();
    if (i === indeksMenang) {
      ctx.fillStyle = palet.sheen;
      ctx.fill();
    }
  }

  // 2. Garis pemisah sektor
  ctx.strokeStyle = palet.divider;
  ctx.lineWidth = jumlah > 40 ? 1.5 : 2.5;
  for (let i = 0; i < jumlah; i += 1) {
    const sudut = putaran + i * lebar;
    ctx.beginPath();
    ctx.moveTo(c + Math.cos(sudut) * (GEOMETRI.hab + 6), c + Math.sin(sudut) * (GEOMETRI.hab + 6));
    ctx.lineTo(c + Math.cos(sudut) * R, c + Math.sin(sudut) * R);
    ctx.stroke();
  }

  // 3. Pencahayaan fizikal: bayang tepi + kilau atas kiri
  const bayang = ctx.createRadialGradient(c - 70, c - 90, 60, c, c, R);
  bayang.addColorStop(0, 'rgba(255, 255, 255, 0)');
  bayang.addColorStop(0.55, 'rgba(255, 255, 255, 0)');
  bayang.addColorStop(1, palet.shade);
  ctx.fillStyle = bayang;
  ctx.fillRect(c - R, c - R, R * 2, R * 2);

  const kilau = ctx.createLinearGradient(c - 300, c - R, c + 200, c + 100);
  kilau.addColorStop(0, palet.sheen);
  kilau.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
  kilau.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = kilau;
  ctx.fillRect(c - R, c - R, R * 2, R * 2);

  // 4. Label sektor — dicache sehingga senarai berubah
  if (cacheLabel.tunjuk && cacheLabel.label.length === jumlah) {
    ctx.save();
    ctx.translate(c, c);
    ctx.font = `700 ${cacheLabel.font}px ${palet.fontHead}`;
    ctx.textAlign = 'right';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < jumlah; i += 1) {
      ctx.save();
      ctx.rotate(putaran + (i + 0.5) * lebar);
      ctx.fillStyle = warnaSektor(i, jumlah, palet).ink;
      ctx.fillText(cacheLabel.label[i], GEOMETRI.teksJari, 0);
      ctx.restore();
    }
    ctx.restore();
  }

  // 5. Gerbang pemenang pada rim
  if (indeksMenang >= 0 && indeksMenang < jumlah) {
    const mula = putaran + indeksMenang * lebar;
    ctx.beginPath();
    ctx.arc(c, c, R - 3, mula + 0.012, mula + lebar - 0.012);
    ctx.strokeStyle = palet.pointerEdge;
    ctx.lineWidth = 5;
    ctx.stroke();
  }

  ctx.restore();
}

function siapkanLabel(ctx, entri, palet, cache) {
  const kunci = `${entri.length}\u0001${entri.join('\u0001')}`;
  if (cache.kunci === kunci && cache.fontHead === palet.fontHead) return cache;

  const jumlah = entri.length;
  let font = 44;
  let label = [];
  let tunjuk = false;

  if (jumlah > 0 && jumlah <= GEOMETRI.labelMaks) {
    const lebarSudut = TAU / jumlah;
    font = Math.max(12, Math.min(44, 0.62 * lebarSudut * 250));
    ctx.save();
    ctx.font = `700 ${font}px ${palet.fontHead}`;
    label = entri.map((teks) => potongTeks(ctx, teks, GEOMETRI.teksLebar));
    ctx.restore();
    tunjuk = true;
  }

  cache.kunci = kunci;
  cache.fontHead = palet.fontHead;
  cache.font = font;
  cache.label = label;
  cache.tunjuk = tunjuk;
  return cache;
}

function lukisHab(ctx, palet) {
  const { pusat: c, hab: H } = GEOMETRI;

  ctx.save();
  ctx.beginPath();
  ctx.arc(c, c + 4, H + 3, 0, TAU);
  ctx.fillStyle = palet.divider;
  ctx.fill();

  ctx.beginPath();
  ctx.arc(c, c, H, 0, TAU);
  const gradien = ctx.createLinearGradient(c - H, c - H, c + H, c + H);
  gradien.addColorStop(0, palet.hubHi);
  gradien.addColorStop(0.55, palet.hub);
  gradien.addColorStop(1, palet.hubLo);
  ctx.fillStyle = gradien;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = palet.rimEdge;
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(c, c, H - 15, 0, TAU);
  ctx.strokeStyle = palet.groove;
  ctx.lineWidth = 2;
  ctx.stroke();

  // Ikon putaran pada hab
  const jejari = 30;
  const mula = -Math.PI * 0.35;
  const tamat = Math.PI * 1.05;
  ctx.beginPath();
  ctx.arc(c, c, jejari, mula, tamat);
  ctx.strokeStyle = palet.pointer;
  ctx.lineWidth = 7;
  ctx.lineCap = 'round';
  ctx.stroke();

  const tx = -Math.sin(tamat);
  const ty = Math.cos(tamat);
  const nx = Math.cos(tamat);
  const ny = Math.sin(tamat);
  const ex = c + nx * jejari;
  const ey = c + ny * jejari;
  ctx.beginPath();
  ctx.moveTo(ex + tx * 14, ey + ty * 14);
  ctx.lineTo(ex - tx * 7 + nx * 12, ey - ty * 7 + ny * 12);
  ctx.lineTo(ex - tx * 7 - nx * 12, ey - ty * 7 - ny * 12);
  ctx.closePath();
  ctx.fillStyle = palet.pointer;
  ctx.fill();
  ctx.restore();
}

function laluanPenunjuk(ctx) {
  ctx.beginPath();
  ctx.moveTo(500, 134);
  ctx.lineTo(462, 26);
  ctx.quadraticCurveTo(500, 10, 538, 26);
  ctx.closePath();
}

function lukisPenunjuk(ctx, palet) {
  ctx.save();
  laluanPenunjuk(ctx);
  ctx.shadowColor = palet.shadow;
  ctx.shadowBlur = 18;
  ctx.shadowOffsetY = 8;
  const gradien = ctx.createLinearGradient(462, 20, 538, 120);
  gradien.addColorStop(0, palet.pointerHi);
  gradien.addColorStop(1, palet.pointer);
  ctx.fillStyle = gradien;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.lineJoin = 'round';
  ctx.lineWidth = 5;
  ctx.strokeStyle = palet.pointerEdge;
  ctx.stroke();
  ctx.restore();
}

/* --------------------------------------------------------------------------
   Pemasangan satu instance
   -------------------------------------------------------------------------- */

function pasang(root) {
  if (root.rodaNama) return root.rodaNama;

  const el = {
    canvas: root.querySelector('[data-roda-canvas]'),
    input: root.querySelector('[data-roda-input]'),
    count: root.querySelector('[data-roda-count]'),
    stateLabel: root.querySelector('[data-roda-state-label]'),
    resultLabel: root.querySelector('[data-roda-result-label]'),
    result: root.querySelector('[data-roda-result]'),
    resultMeta: root.querySelector('[data-roda-result-meta]'),
    save: root.querySelector('[data-roda-save-state]'),
    saveLabel: root.querySelector('[data-roda-save-label]'),
    spin: root.querySelector('[data-roda-action="spin"]'),
    remove: root.querySelector('[data-roda-action="remove"]'),
    shuffle: root.querySelector('[data-roda-action="shuffle"]'),
    sort: root.querySelector('[data-roda-action="sort"]'),
    clear: root.querySelector('[data-roda-action="clear"]'),
    fullscreen: root.querySelector('[data-roda-action="fullscreen"]'),
  };

  if (!el.canvas || !el.input) return null;

  const cfg = bacaKonfigurasi(root);
  const storan = buatStoran(cfg.storageKey);
  const ctx = typeof el.canvas.getContext === 'function' ? el.canvas.getContext('2d') : null;
  const labelKosong = el.clear ? el.clear.querySelector('span') || el.clear : null;
  const teksKosongAsal = labelKosong ? labelKosong.textContent.trim() : 'Kosongkan';

  const state = {
    status: 'empty',
    entries: [],
    winner: null,
    rotation: 0,
    clearArmed: false,
    fullscreen: false,
  };

  let palet = bacaPalet(el.canvas);
  let animasi = null;
  let timerKosong = null;
  let pemerhati = null;
  let musnah = false;
  const cacheLabel = { kunci: '', fontHead: '', font: 0, label: [], tunjuk: false };
  const pembersih = [];

  function dengar(sasaran, jenis, fn, opsyen) {
    if (!sasaran || typeof sasaran.addEventListener !== 'function') return;
    sasaran.addEventListener(jenis, fn, opsyen);
    pembersih.push(() => sasaran.removeEventListener?.(jenis, fn, opsyen));
  }

  function emit(nama, detail) {
    if (typeof root.dispatchEvent !== 'function' || typeof globalThis.CustomEvent !== 'function') return;
    root.dispatchEvent(new CustomEvent(nama, { detail, bubbles: true }));
  }

  function masa() {
    return globalThis.performance?.now?.() ?? Date.now();
  }

  function mintaRaf(fn) {
    const rAF = globalThis.requestAnimationFrame || globalThis.window?.requestAnimationFrame;
    return typeof rAF === 'function' ? rAF(fn) : globalThis.setTimeout(() => fn(masa()), 16);
  }

  function batalRaf(id) {
    if (!id) return;
    const cAF = globalThis.cancelAnimationFrame || globalThis.window?.cancelAnimationFrame;
    if (typeof cAF === 'function') cAF(id);
    else globalThis.clearTimeout?.(id);
  }

  function selaraskanKanvas() {
    const rect = typeof el.canvas.getBoundingClientRect === 'function'
      ? el.canvas.getBoundingClientRect()
      : null;
    const lebarCss = rect && rect.width > 0 ? rect.width : 560;
    const dpr = Math.min(globalThis.devicePixelRatio || 1, 2);
    const piksel = Math.max(480, Math.min(1400, Math.round(lebarCss * dpr)));
    if (el.canvas.width !== piksel) {
      el.canvas.width = piksel;
      el.canvas.height = piksel;
    }
  }

  function lukis() {
    if (!ctx) return;
    const saiz = el.canvas.width || 800;
    if (typeof ctx.setTransform === 'function') ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, saiz, saiz);
    ctx.save?.();
    ctx.scale(saiz / GEOMETRI.saiz, saiz / GEOMETRI.saiz);
    siapkanLabel(ctx, state.entries, palet, cacheLabel);
    lukisBingkai(ctx, palet);
    lukisMuka(
      ctx,
      palet,
      state.entries,
      state.rotation,
      state.winner ? state.winner.index : -1,
      cacheLabel
    );
    lukisHab(ctx, palet);
    lukisPenunjuk(ctx, palet);
    ctx.restore?.();
  }

  /* ---- paparan & simpanan ------------------------------------------------ */

  function kemasSimpan(ok) {
    const berfungsi = !storan.dimatikan && ok;
    if (el.save) el.save.dataset.state = berfungsi ? 'on' : 'off';
    if (el.saveLabel) {
      el.saveLabel.textContent = storan.dimatikan
        ? 'Storan dimatikan'
        : ok
          ? 'Disimpan di peranti'
          : 'Sesi ini sahaja';
    }
  }

  function simpan(nilai) {
    const ok = storan.tulis(nilai);
    kemasSimpan(ok);
    return ok;
  }

  function labelKanvas() {
    const jumlah = state.entries.length;
    if (jumlah === 0) return 'Roda cabutan kosong. Tambah entri untuk mula.';
    const sebahagian = state.entries.slice(0, 6).join(', ');
    const senarai = jumlah > 6 ? `${sebahagian}, dan ${jumlah - 6} lagi` : sebahagian;
    if (state.winner) {
      return `Roda cabutan dengan ${jumlah} entri: ${senarai}. Pemenang semasa: ${state.winner.value}.`;
    }
    if (state.status === 'spinning') return `Roda cabutan sedang berputar dengan ${jumlah} entri.`;
    return `Roda cabutan dengan ${jumlah} entri: ${senarai}.`;
  }

  function perbarui() {
    const status = state.status;
    const jumlah = state.entries.length;
    const sedang = status === 'spinning';
    const cukup = jumlah >= cfg.min;

    root.dataset.rodaState = status;
    if (typeof root.setAttribute === 'function') {
      root.setAttribute('aria-busy', sedang ? 'true' : 'false');
    }
    if (el.stateLabel) el.stateLabel.textContent = LABEL_KEADAAN[status] || status;
    if (el.count) el.count.textContent = String(jumlah);

    if (el.spin) el.spin.disabled = sedang || !cukup;
    if (el.remove) {
      el.remove.hidden = !state.winner || sedang;
      el.remove.disabled = sedang;
    }
    if (el.shuffle) el.shuffle.disabled = sedang || jumlah < 2;
    if (el.sort) el.sort.disabled = sedang || jumlah < 2;
    if (el.clear) el.clear.disabled = sedang || jumlah === 0;
    if (el.input) el.input.readOnly = sedang;

    if (el.fullscreen) {
      const labelPenuh = state.fullscreen ? 'Keluar skrin penuh' : 'Skrin penuh';
      el.fullscreen.setAttribute('aria-pressed', state.fullscreen ? 'true' : 'false');
      el.fullscreen.setAttribute('aria-label', labelPenuh);
      el.fullscreen.title = labelPenuh;
    }

    let label = 'Sedia untuk cabutan';
    let nilai = `${jumlah} entri`;
    let meta = jumlah ? `Setiap entri mempunyai peluang 1/${jumlah}.` : `Sekurang-kurangnya ${cfg.min} entri diperlukan.`;

    if (status === 'empty') {
      label = 'Roda kosong';
      nilai = 'Tambah entri untuk mula';
      meta = `Sekurang-kurangnya ${cfg.min} entri diperlukan.`;
    } else if (status === 'insufficient') {
      const kurang = cfg.min - jumlah;
      label = 'Belum cukup entri';
      nilai = `${jumlah} / ${cfg.min} entri`;
      meta = `Tambah ${kurang} entri lagi untuk memusing roda.`;
    } else if (status === 'spinning') {
      label = 'Cabutan berjalan';
      nilai = 'Memusing…';
      meta = `Memilih satu daripada ${jumlah} entri.`;
    } else if (status === 'decided' && state.winner) {
      label = `Pemenang · Slot ${state.winner.index + 1} / ${state.winner.total}`;
      nilai = state.winner.value;
      meta = `Dipilih secara rawak adil · peluang 1/${state.winner.total}.`;
    }

    if (el.resultLabel) el.resultLabel.textContent = label;
    if (el.result) el.result.textContent = nilai;
    if (el.resultMeta) el.resultMeta.textContent = meta;
    if (el.canvas) el.canvas.setAttribute('aria-label', labelKanvas());
  }

  /* ---- pengosongan dua langkah ------------------------------------------- */

  function lepasKosong() {
    if (timerKosong !== null) {
      globalThis.clearTimeout?.(timerKosong);
      timerKosong = null;
    }
    if (!state.clearArmed) return;
    state.clearArmed = false;
    if (el.clear) {
      el.clear.classList?.remove('is-armed');
      el.clear.removeAttribute?.('aria-label');
    }
    if (labelKosong) labelKosong.textContent = teksKosongAsal;
  }

  function mintaKosong() {
    if (state.status === 'spinning' || state.entries.length === 0) return false;
    if (state.clearArmed) {
      lepasKosong();
      tulisSenarai([]);
      return true;
    }
    lepasKosong();
    state.clearArmed = true;
    el.clear?.classList?.add('is-armed');
    el.clear?.setAttribute?.('aria-label', 'Tekan sekali lagi untuk mengosongkan senarai');
    if (labelKosong) labelKosong.textContent = 'Tekan sekali lagi';
    timerKosong = globalThis.setTimeout(() => {
      timerKosong = null;
      if (state.clearArmed) lepasKosong();
    }, JEDA_KOSONG);
    return false;
  }

  /* ---- perubahan senarai ------------------------------------------------- */

  function batalkanPutaran() {
    if (animasi) {
      animasi.batal = true;
      batalRaf(animasi.id);
      animasi = null;
    }
    if (state.status === 'spinning') {
      state.status = statusAsas(state.entries, cfg.min);
    }
  }

  function tulisSenarai(entri, opsi = {}) {
    batalkanPutaran();
    lepasKosong();
    state.entries = entri.slice(0, cfg.max);
    state.winner = null;
    state.status = statusAsas(state.entries, cfg.min);
    const teks = state.entries.join('\n');
    el.input.value = teks;
    if (opsi.simpan !== false) simpan(teks);
    palet = bacaPalet(el.canvas);
    perbarui();
    lukis();
    emit('roda:change', { entries: [...state.entries], count: state.entries.length });
    if (opsi.fokus && typeof el.input.focus === 'function') el.input.focus();
    return state.entries.length;
  }

  function bilaInput() {
    if (state.status === 'spinning') return;
    lepasKosong();
    state.entries = bacaEntri(el.input.value, cfg.max);
    state.winner = null;
    state.status = statusAsas(state.entries, cfg.min);
    simpan(el.input.value);
    perbarui();
    lukis();
    emit('roda:change', { entries: [...state.entries], count: state.entries.length });
  }

  function acak() {
    if (state.status === 'spinning' || state.entries.length < 2) return false;
    if (!adaKripto()) {
      if (el.resultMeta) el.resultMeta.textContent = 'Pemilihan rawak adil tidak tersedia dalam pelayar ini.';
      return false;
    }
    const senarai = state.entries.slice();
    try {
      for (let i = senarai.length - 1; i > 0; i -= 1) {
        const j = rawIndex(i + 1);
        [senarai[i], senarai[j]] = [senarai[j], senarai[i]];
      }
    } catch {
      if (el.resultMeta) el.resultMeta.textContent = 'Pemilihan rawak adil tidak tersedia dalam pelayar ini.';
      return false;
    }
    tulisSenarai(senarai);
    return true;
  }

  function susun() {
    if (state.status === 'spinning' || state.entries.length < 2) return false;
    const senarai = state.entries
      .slice()
      .sort((a, b) => a.localeCompare(b, 'ms', { numeric: true, sensitivity: 'base' }));
    tulisSenarai(senarai);
    return true;
  }

  /* ---- putaran & pemenang ------------------------------------------------ */

  function pusing() {
    if (state.status === 'spinning' || state.entries.length < cfg.min) return false;
    if (!adaKripto()) {
      if (el.resultMeta) el.resultMeta.textContent = 'Pemilihan rawak adil tidak tersedia dalam pelayar ini.';
      return false;
    }

    lepasKosong();
    const snapshot = state.entries.slice();
    const jumlah = snapshot.length;
    let indeks;
    let jitter;
    try {
      indeks = rawIndex(jumlah);
      jitter = (unitRaw() - 0.5) * (TAU / jumlah) * 0.64;
    } catch {
      if (el.resultMeta) el.resultMeta.textContent = 'Pemilihan rawak adil tidak tersedia dalam pelayar ini.';
      return false;
    }

    const lebar = TAU / jumlah;
    const sasaran = modulo(PENUNJUK - (indeks + 0.5) * lebar + jitter, TAU);
    const mula = state.rotation;
    const delta = cfg.turns * TAU + modulo(sasaran - mula, TAU);
    const tempoh = gerakanDikurangkan() ? 1 : cfg.spinMs;
    const fokusAsal = globalThis.document?.activeElement === el.spin ? el.spin : null;

    batalkanPutaran();
    state.winner = null;
    state.status = 'spinning';
    perbarui();
    emit('roda:spinstart', { entries: [...snapshot], count: jumlah });

    const anim = { id: 0, batal: false };
    animasi = anim;
    const t0 = masa();

    const langkah = (t) => {
      if (anim.batal || musnah) return;
      const p = Math.max(0, Math.min(1, (t - t0) / tempoh));
      const ease = 1 - Math.pow(1 - p, 4);
      state.rotation = modulo(mula + delta * ease, TAU);
      lukis();
      if (p < 1) {
        anim.id = mintaRaf(langkah);
        return;
      }
      animasi = null;
      state.rotation = modulo(mula + delta, TAU);
      state.winner = { index: indeks, value: snapshot[indeks], total: jumlah };
      state.status = 'decided';
      perbarui();
      lukis();
      emit('roda:result', {
        winner: state.winner.value,
        index: indeks,
        total: jumlah,
        chance: `1/${jumlah}`,
        entries: [...snapshot],
      });
      if (fokusAsal && el.spin && !el.spin.disabled && typeof el.spin.focus === 'function') {
        el.spin.focus({ preventScroll: true });
      }
    };

    anim.id = mintaRaf(langkah);
    return true;
  }

  function buangPemenang() {
    if (!state.winner || state.status !== 'decided') return false;
    const fokusRemove = globalThis.document?.activeElement === el.remove;
    const senarai = state.entries.slice();
    const indeks = state.winner.index;
    if (indeks < 0 || indeks >= senarai.length) {
      state.winner = null;
      state.status = statusAsas(senarai, cfg.min);
      perbarui();
      lukis();
      return false;
    }
    senarai.splice(indeks, 1);
    tulisSenarai(senarai);
    if (fokusRemove && el.spin && !el.spin.disabled && typeof el.spin.focus === 'function') {
      el.spin.focus({ preventScroll: true });
    }
    return true;
  }

  /* ---- skrin penuh ------------------------------------------------------- */

  function elemenPenuh() {
    return globalThis.document?.fullscreenElement
      || globalThis.document?.webkitFullscreenElement
      || null;
  }

  function sinkronPenuh() {
    root.classList?.toggle('is-fullscreen', state.fullscreen);
    globalThis.document?.body?.classList?.toggle('roda-fullscreen-lock', state.fullscreen);
    perbarui();
    mintaRaf(() => {
      if (musnah) return;
      selaraskanKanvas();
      palet = bacaPalet(el.canvas);
      lukis();
    });
  }

  function togolSkrinPenuh() {
    if (state.fullscreen) {
      const keluar = globalThis.document?.exitFullscreen || globalThis.document?.webkitExitFullscreen;
      if (elemenPenuh() === root && typeof keluar === 'function') {
        try {
          const hasil = keluar.call(globalThis.document);
          if (hasil && typeof hasil.catch === 'function') hasil.catch(() => {});
        } catch {
          // Keluar native gagal; keadaan pseudo tetap ditutup di bawah.
        }
      }
      state.fullscreen = false;
      sinkronPenuh();
      return;
    }

    const minta = root.requestFullscreen || root.webkitRequestFullscreen;
    const pseudo = () => {
      state.fullscreen = true;
      sinkronPenuh();
    };

    if (typeof minta !== 'function') {
      pseudo();
      return;
    }

    try {
      const hasil = minta.call(root);
      if (hasil && typeof hasil.then === 'function') {
        hasil
          .then(() => {
            if (elemenPenuh() === root) {
              state.fullscreen = true;
              sinkronPenuh();
            }
          })
          .catch(pseudo);
      } else {
        pseudo();
      }
    } catch {
      pseudo();
    }
  }

  function bilaTukarPenuh() {
    const aktif = elemenPenuh() === root;
    if (state.fullscreen !== aktif) {
      state.fullscreen = aktif;
      sinkronPenuh();
    }
  }

  /* ---- peristiwa --------------------------------------------------------- */

  dengar(el.input, 'input', bilaInput);
  dengar(el.spin, 'click', () => pusing());
  dengar(el.remove, 'click', () => buangPemenang());
  dengar(el.shuffle, 'click', () => acak());
  dengar(el.sort, 'click', () => susun());
  dengar(el.clear, 'click', () => mintaKosong());
  dengar(el.fullscreen, 'click', () => togolSkrinPenuh());
  dengar(el.canvas, 'click', () => {
    if (state.status === 'ready' || state.status === 'decided') pusing();
  });

  dengar(globalThis.window, 'keydown', (e) => {
    if (e.repeat) return;
    if (e.key === 'Escape' && state.fullscreen && elemenPenuh() !== root) {
      state.fullscreen = false;
      sinkronPenuh();
      return;
    }
    if (!(e.ctrlKey || e.metaKey) || e.key !== 'Enter') return;
    const semua = typeof globalThis.document?.querySelectorAll === 'function'
      ? globalThis.document.querySelectorAll('[data-roda-nama]')
      : [root];
    const dalam = Boolean(root.contains?.(globalThis.document?.activeElement));
    if (semua.length > 1 && !dalam) return;
    e.preventDefault?.();
    pusing();
  });

  dengar(globalThis.document, 'fullscreenchange', bilaTukarPenuh);
  dengar(globalThis.document, 'webkitfullscreenchange', bilaTukarPenuh);

  if (typeof globalThis.ResizeObserver === 'function') {
    pemerhati = new globalThis.ResizeObserver(() => {
      selaraskanKanvas();
      palet = bacaPalet(el.canvas);
      lukis();
    });
    pemerhati.observe(el.canvas);
  }

  /* ---- API awam & hayat -------------------------------------------------- */

  function destroy() {
    if (musnah) return;
    musnah = true;
    batalkanPutaran();
    lepasKosong();
    for (const lepas of pembersih.splice(0)) lepas();
    pemerhati?.disconnect?.();
    pemerhati = null;
    if (state.fullscreen) {
      if (elemenPenuh() === root) {
        const keluar = globalThis.document?.exitFullscreen || globalThis.document?.webkitExitFullscreen;
        if (typeof keluar === 'function') {
          try {
            const hasil = keluar.call(globalThis.document);
            if (hasil && typeof hasil.catch === 'function') hasil.catch(() => {});
          } catch {
            // Abaikan kegagalan keluar skrin penuh semasa pembongkaran.
          }
        }
      }
      state.fullscreen = false;
      root.classList?.remove('is-fullscreen');
      globalThis.document?.body?.classList?.remove('roda-fullscreen-lock');
    }
    delete root.rodaNama;
  }

  const pengawal = {
    element: root,
    config: Object.freeze({ ...cfg }),
    getState() {
      return {
        status: state.status,
        entries: [...state.entries],
        count: state.entries.length,
        winner: state.winner ? { ...state.winner } : null,
        rotation: state.rotation,
        fullscreen: state.fullscreen,
        min: cfg.min,
        max: cfg.max,
      };
    },
    setItems(items, opsi = {}) {
      const mentah = Array.isArray(items) ? items.join('\n') : String(items ?? '');
      return tulisSenarai(bacaEntri(mentah, cfg.max), { simpan: opsi.simpan !== false });
    },
    addItems(items, opsi = {}) {
      const tambahan = (Array.isArray(items) ? items : [items])
        .flatMap((item) => String(item ?? '').split(/\r?\n/))
        .map((baris) => baris.trim())
        .filter(Boolean);
      return tulisSenarai([...state.entries, ...tambahan], { simpan: opsi.simpan !== false });
    },
    spin: pusing,
    removeWinner: buangPemenang,
    shuffle: acak,
    sort: susun,
    clear() {
      lepasKosong();
      tulisSenarai([]);
      return true;
    },
    toggleFullscreen: togolSkrinPenuh,
    destroy,
  };

  Object.defineProperty(root, 'rodaNama', {
    value: pengawal,
    configurable: true,
  });

  /* ---- keadaan awal ------------------------------------------------------ */

  const tersimpan = storan.baca();
  if (tersimpan !== null) {
    el.input.value = tersimpan;
    kemasSimpan(storan.ok);
  } else {
    simpan(el.input.value);
  }
  if (storan.dimatikan) kemasSimpan(true);

  state.entries = bacaEntri(el.input.value, cfg.max);
  state.status = statusAsas(state.entries, cfg.min);
  selaraskanKanvas();
  palet = bacaPalet(el.canvas);
  perbarui();
  lukis();

  return pengawal;
}

/**
 * Mulakan setiap [data-roda-nama] dalam skop. Mengembalikan senarai pengawal.
 * @param {Document|Element} [skop=document]
 */
export function initRodaNama(skop = globalThis.document) {
  if (!skop) return [];
  const akar = typeof skop.matches === 'function' && skop.matches('[data-roda-nama]')
    ? [skop]
    : Array.from(skop.querySelectorAll?.('[data-roda-nama]') || []);
  return akar.map(pasang).filter(Boolean);
}
