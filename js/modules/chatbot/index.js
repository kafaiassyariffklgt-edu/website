/**
 * index.js — widget chatbot "ASY-SYARIFF BOT".
 *
 * Modular:
 *   - api.js    : konfigurasi, endpoint dan aliran SSE
 *   - render.js : pemaparan teks jawapan dengan selamat
 *   - index.js  : antara muka, menu soalan dan keadaan perbualan
 *
 * Menu soalan diambil sepenuhnya daripada data/chatbot.json. Tambah atau buang
 * item dalam array "menu" untuk mengubah senarai tanpa menyentuh kod.
 */
import { siteHref } from '../../paths.js';
import { ChatError, hantarMesej, muatKonfigurasi, tentukanEndpoint } from './api.js';
import { el, renderRichText } from './render.js';

const LOGO = 'assets/img/kafa-3d-soft-256.webp';
const MAX_HISTORY = 8;
const MAX_INPUT = 1000;
const TIMEOUT_MS = 90_000;
const ID_DIALOG = 'asyabot-dialog';
const KUNCI_KEDUDUKAN = 'kafai:asyabot:kedudukan:v1';
const JARAK_TEPI = 12;
const JARAK_PANEL = 8;
const LAMA_TEKAN = 380;
const AMBANG_BATAL = 10;
const AMBANG_SERET = 5;
const LANGKAH_ALIH = 12;

const clamp = (nilai, min, maks) => Math.min(Math.max(nilai, min), maks);

let widget;

export async function initChatbot() {
  if (document.getElementById(ID_DIALOG)) return;

  try {
    const konfigurasi = await muatKonfigurasi();
    if (!konfigurasi || konfigurasi.aktif === false) return;

    widget = binaWidget(konfigurasi);
    document.body.append(widget.launcher, widget.dialog);
    widget.sediakan();

    const params = new URLSearchParams(location.search);
    if (params.get('chat') === '1') {
      widget.buka();
      const soalanAwal = params.get('tanya');
      if (soalanAwal) window.setTimeout(() => widget.tanya(soalanAwal), 250);
    }

    // API kecil untuk halaman lain membuka chatbot secara programatik.
    window.AsyariffBot = {
      buka: () => widget.buka(),
      tutup: () => widget.tutup(),
      tanya: (soalan) => widget.tanya(soalan),
    };
  } catch (error) {
    // Widget tidak boleh menggagalkan modul lain pada halaman.
    console.error('Chatbot: gagal dipasang.', error);
  }
}

function binaWidget(konfigurasi) {
  // ==============================================================
  // KEMASKINI DI SINI: Kita tetapkan URL Worker secara terus (hardcode)
  // Ini bagi memastikan ia tidak gagal mencari endpoint dari fail konfigurasi.
  // ==============================================================
  const endpoint = "https://asyariff-bot.asyariff-kafa.workers.dev/api/chat"; 
  
  const state = {
    endpoint,
    history: [],
    sibuk: false,
    pengawal: null,
    disambut: false,
    menuTerbuka: true,
  };

  const nama = String(konfigurasi.nama || 'ASY-SYARIFF BOT');
  const whatsapp = String(konfigurasi.whatsapp || '');
  const pautanHubungi = whatsapp || siteHref('pages/hubungi.html');
  const menu = Array.isArray(konfigurasi.menu) ? konfigurasi.menu.filter((i) => i?.soalan) : [];

  // Kedudukan pelancar disimpan sebagai pecahan ruang bebas (0-1) supaya
  // kekal di sudut yang sama selepas putaran skrin atau saiz tetingkap berubah.
  const kedudukan = { rx: null, ry: null };
  let posPanel = null;
  let abaikanKlik = false;
  let pemasaKlik = 0;
  let abaikanLatar = false;
  let inset = { atas: 0, kanan: 0, bawah: 0, kiri: 0 };

  // ---------- Butang terapung ----------
  const launcher = el('button', 'asyabot-launcher');
  launcher.type = 'button';
  launcher.setAttribute('aria-haspopup', 'dialog');
  launcher.setAttribute('aria-controls', ID_DIALOG);
  launcher.setAttribute('aria-expanded', 'false');
  launcher.setAttribute(
    'aria-label',
    `Buka ${nama}. Tekan dan tahan untuk menyeret, atau guna kekunci anak panah untuk mengalih.`
  );
  if (!endpoint) launcher.classList.add('is-offline');

  const launcherLogo = el('span', 'logo-plaque asyabot-launcher__logo');
  const launcherImg = document.createElement('img');
  launcherImg.src = siteHref(LOGO);
  launcherImg.alt = '';
  launcherImg.width = 42;
  launcherImg.height = 42;
  launcherImg.decoding = 'async';
  launcherImg.draggable = false;
  launcherLogo.append(launcherImg);

  const launcherStatus = el('span', 'asyabot-launcher__status');
  launcherStatus.setAttribute('aria-hidden', 'true');

  const launcherTip = el('span', 'asyabot-launcher__tip');
  launcherTip.setAttribute('aria-hidden', 'true');
  launcherTip.append(
    el('strong', '', 'Tanya KAFAI'),
    el('span', '', 'Klik untuk buka · Tekan & tahan untuk seret')
  );

  launcher.append(launcherLogo, launcherStatus, launcherTip);

  // ---------- Dialog ----------
  const dialog = document.createElement('dialog');
  dialog.className = 'asyabot';
  dialog.id = ID_DIALOG;
  dialog.setAttribute('aria-labelledby', 'asyabot-title');

  const head = el('header', 'asyabot__head');

  const headLogo = el('span', 'logo-plaque asyabot__logo');
  const headImg = document.createElement('img');
  headImg.src = siteHref(LOGO);
  headImg.alt = '';
  headImg.width = 40;
  headImg.height = 40;
  headImg.decoding = 'async';
  headLogo.append(headImg);

  const ident = el('span', 'asyabot__ident');
  const title = el('span', 'asyabot__title', nama);
  title.id = 'asyabot-title';
  const status = el('span', 'asyabot__status');
  const statusDot = el('span', 'asyabot__status-dot');
  statusDot.setAttribute('aria-hidden', 'true');
  status.append(statusDot, document.createTextNode(endpoint ? 'Pembantu maya AI' : 'Mod AI belum disambung'));
  if (!endpoint) status.classList.add('is-offline');
  ident.append(title, status);

  const menuToggle = el('button', 'asyabot__menu-toggle');
  menuToggle.type = 'button';
  menuToggle.title = konfigurasi.menu_tajuk || 'Menu soalan';
  menuToggle.setAttribute('aria-label', `Tunjuk atau sembunyi ${konfigurasi.menu_tajuk || 'menu soalan'}`);
  menuToggle.setAttribute('aria-expanded', 'true');
  menuToggle.setAttribute('aria-controls', 'asyabot-menu');
  menuToggle.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<path d="M5 7h14M5 12h9M5 17h11" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>';

  const closeButton = el('button', 'asyabot__close');
  closeButton.type = 'button';
  closeButton.setAttribute('aria-label', 'Tutup chatbot');
  closeButton.innerHTML =
    '<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">' +
    '<path d="M6 6l12 12M18 6L6 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>' +
    '</svg>';

  const grip = el('span', 'asyabot__grip');
  grip.setAttribute('aria-hidden', 'true');

  head.append(grip, headLogo, ident, menuToggle, closeButton);

  // ---------- Log perbualan ----------
  const log = el('div', 'asyabot__log');
  log.id = 'asyabot-log';
  log.setAttribute('role', 'log');
  log.setAttribute('aria-live', 'polite');
  log.setAttribute('aria-relevant', 'additions text');

  // ---------- Jalur atas: butang hubungi ----------
  const topbar = el('div', 'asyabot__top');
  const hubungi = document.createElement('a');
  hubungi.className = 'asyabot__hubungi';
  hubungi.href = pautanHubungi;
  if (whatsapp) {
    hubungi.target = '_blank';
    hubungi.rel = 'noopener noreferrer';
  }
  hubungi.innerHTML =
    '<svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" focusable="false">' +
    '<path d="M20 11.5a7.5 7.5 0 0 1-11.2 6.5L4 19.5l1.5-4.5A7.5 7.5 0 1 1 20 11.5Z" ' +
    'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>' +
    '</svg><span>Hubungi Kami</span>';
  topbar.append(hubungi);

  const body = el('div', 'asyabot__body');
  body.append(topbar, log);

  // ---------- Menu soalan ----------
  const menuSection = el('section', 'asyabot__menu');
  menuSection.id = 'asyabot-menu';
  menuSection.setAttribute('aria-label', konfigurasi.menu_tajuk || 'Menu soalan');
  const menuTitle = el('p', 'asyabot__menu-title', konfigurasi.menu_tajuk || 'Menu soalan');
  const menuList = el('div', 'asyabot__menu-list');
  menuList.setAttribute('role', 'group');

  if (!menu.length) {
    menuSection.hidden = true;
    menuToggle.hidden = true;
  }

  for (const item of menu) {
    const butang = el('button', 'asyabot__menu-item');
    butang.type = 'button';
    butang.dataset.soalan = String(item.soalan);
    butang.append(el('span', 'asyabot__menu-label', String(item.label || item.soalan)));
    butang.addEventListener('click', () => tanya(item.soalan));
    menuList.append(butang);
  }

  menuSection.append(menuTitle, menuList);

  // ---------- Borang input ----------
  const form = el('form', 'asyabot__form');
  form.setAttribute('novalidate', '');

  const input = document.createElement('textarea');
  input.id = 'asyabot-input';
  input.className = 'asyabot__input';
  input.rows = 1;
  input.maxLength = MAX_INPUT;
  input.autocomplete = 'off';
  input.placeholder = konfigurasi.placeholder || 'Taip soalan anda…';
  input.setAttribute('aria-label', 'Soalan untuk chatbot');

  const sendButton = el('button', 'asyabot__send');
  sendButton.type = 'submit';
  sendButton.setAttribute('aria-label', 'Hantar soalan');
  sendButton.innerHTML =
    '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" focusable="false">' +
    '<path d="M4 12l16-8-5.5 16-3.2-6.3L4 12z" fill="none" stroke="currentColor" ' +
    'stroke-width="1.8" stroke-linejoin="round"/></svg>';

  form.append(input, sendButton);

  // ---------- Susun panel ----------
  dialog.append(head, body, menuSection, form);

  // ---------- Kedudukan: pelancar boleh diseret + panel menghampiri pelancar ----------
  function ukurInset() {
    const probe = document.createElement('div');
    probe.style.cssText =
      'position:fixed;inset:0;visibility:hidden;pointer-events:none;' +
      'padding:env(safe-area-inset-top,0px) env(safe-area-inset-right,0px) ' +
      'env(safe-area-inset-bottom,0px) env(safe-area-inset-left,0px);';
    document.body.append(probe);
    const gaya = getComputedStyle(probe);
    inset = {
      atas: parseFloat(gaya.paddingTop) || 0,
      kanan: parseFloat(gaya.paddingRight) || 0,
      bawah: parseFloat(gaya.paddingBottom) || 0,
      kiri: parseFloat(gaya.paddingLeft) || 0,
    };
    probe.remove();
  }

  function skrinPenuhChat() {
    return (
      window.matchMedia('(max-width: 520px)').matches &&
      !window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches
    );
  }

  function ukuranLauncher() {
    const w = launcher.offsetWidth;
    if (w) return { w, h: launcher.offsetHeight || w };
    let saiz = 56;
    if (window.matchMedia('(max-width: 520px)').matches) saiz = 52;
    if (window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches) saiz = 48;
    return { w: saiz, h: saiz };
  }

  function sempadanLauncher() {
    const { w, h } = ukuranLauncher();
    const minX = JARAK_TEPI + inset.kiri;
    const minY = JARAK_TEPI + inset.atas;
    const maxX = Math.max(minX, window.innerWidth - w - JARAK_TEPI - inset.kanan);
    const maxY = Math.max(minY, window.innerHeight - h - JARAK_TEPI - inset.bawah);
    return { minX, minY, maxX, maxY };
  }

  function gunaKedudukan(x, y, { simpan = false, tip = true } = {}) {
    const s = sempadanLauncher();
    const px = clamp(x, s.minX, s.maxX);
    const py = clamp(y, s.minY, s.maxY);
    launcher.style.left = `${px}px`;
    launcher.style.top = `${py}px`;
    launcher.style.right = 'auto';
    launcher.style.bottom = 'auto';
    const julatX = s.maxX - s.minX;
    const julatY = s.maxY - s.minY;
    kedudukan.rx = julatX > 0 ? clamp((px - s.minX) / julatX, 0, 1) : 0;
    kedudukan.ry = julatY > 0 ? clamp((py - s.minY) / julatY, 0, 1) : 0;
    if (tip) kemasTip();
    if (simpan) simpanKedudukan();
    return { x: px, y: py };
  }

  function dariPecahan() {
    const s = sempadanLauncher();
    return {
      x: s.minX + (kedudukan.rx ?? 1) * (s.maxX - s.minX),
      y: s.minY + (kedudukan.ry ?? 1) * (s.maxY - s.minY),
    };
  }

  function bacaKedudukan() {
    try {
      const mentah = localStorage.getItem(KUNCI_KEDUDUKAN);
      if (!mentah) return null;
      const data = JSON.parse(mentah);
      if (!data || !Number.isFinite(data.rx) || !Number.isFinite(data.ry)) return null;
      return { rx: clamp(data.rx, 0, 1), ry: clamp(data.ry, 0, 1) };
    } catch {
      return null;
    }
  }

  function simpanKedudukan() {
    if (kedudukan.rx === null || kedudukan.ry === null) return;
    try {
      localStorage.setItem(
        KUNCI_KEDUDUKAN,
        JSON.stringify({
          rx: Number(kedudukan.rx.toFixed(4)),
          ry: Number(kedudukan.ry.toFixed(4)),
        })
      );
    } catch {
      // Storan boleh disekat (mod peribadi); widget tetap boleh diseret.
    }
  }

  function kemasTip() {
    if (launcher.hidden) return;
    const lebarTip = launcherTip.offsetWidth;
    const tinggiTip = launcherTip.offsetHeight;
    if (!lebarTip) return;
    const rect = launcher.getBoundingClientRect();
    const tepi = 8;
    const tengahKiri = rect.left + rect.width / 2 - lebarTip / 2;
    let x = '';
    if (tengahKiri < tepi) x = 'kiri';
    else if (tengahKiri + lebarTip > window.innerWidth - tepi) x = 'kanan';
    if (x === 'kiri' && rect.left + lebarTip > window.innerWidth - tepi) x = 'kanan';
    if (x === 'kanan' && rect.right - lebarTip < tepi) x = '';
    if (x) launcher.dataset.tipX = x;
    else delete launcher.dataset.tipX;
    if (rect.top < tinggiTip + 20) launcher.dataset.tipY = 'bawah';
    else delete launcher.dataset.tipY;
  }

  function rectLauncher() {
    if (!launcher.hidden) {
      const r = launcher.getBoundingClientRect();
      if (r.width && r.height) {
        return { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height };
      }
    }
    const { w, h } = ukuranLauncher();
    let kiri;
    let atas;
    if (kedudukan.rx !== null && kedudukan.ry !== null) {
      const p = dariPecahan();
      kiri = p.x;
      atas = p.y;
    } else {
      kiri = window.innerWidth - inset.kanan - JARAK_TEPI - w;
      atas = window.innerHeight - inset.bawah - JARAK_TEPI - h;
    }
    return { left: kiri, top: atas, right: kiri + w, bottom: atas + h, width: w, height: h };
  }

  function kosongkanGayaPanel() {
    for (const prop of ['left', 'top', 'right', 'bottom']) dialog.style.removeProperty(prop);
  }

  function letakPanel(kiri, atas) {
    const w = dialog.offsetWidth || 388;
    const h = dialog.offsetHeight || 560;
    const padKiri = JARAK_PANEL + inset.kiri;
    const padKanan = JARAK_PANEL + inset.kanan;
    const padAtas = JARAK_PANEL + inset.atas;
    const padBawah = JARAK_PANEL + inset.bawah;
    const x = clamp(kiri, padKiri, Math.max(padKiri, window.innerWidth - w - padKanan));
    const y = clamp(atas, padAtas, Math.max(padAtas, window.innerHeight - h - padBawah));
    dialog.style.left = `${x}px`;
    dialog.style.top = `${y}px`;
    dialog.style.right = 'auto';
    dialog.style.bottom = 'auto';
    posPanel = { left: x, top: y };
    return { x, y };
  }

  function tempatkanPanel() {
    if (skrinPenuhChat()) {
      kosongkanGayaPanel();
      posPanel = null;
      return;
    }
    const w = dialog.offsetWidth || Math.min(388, window.innerWidth - JARAK_TEPI * 2);
    const h = dialog.offsetHeight || Math.min(560, window.innerHeight - 44);
    const r = rectLauncher();
    const sela = 10;
    const padKiri = JARAK_PANEL + inset.kiri;
    const padKanan = JARAK_PANEL + inset.kanan;
    const padAtas = JARAK_PANEL + inset.atas;
    const padBawah = JARAK_PANEL + inset.bawah;
    const maksKiri = Math.max(padKiri, window.innerWidth - w - padKanan);
    const maksAtas = Math.max(padAtas, window.innerHeight - h - padBawah);
    let kiri = r.left + r.width / 2 <= window.innerWidth / 2 ? r.left : r.right - w;
    kiri = clamp(kiri, padKiri, maksKiri);
    const ruangAtas = r.top - sela - padAtas;
    const ruangBawah = window.innerHeight - r.bottom - sela - padBawah;
    let atas = h <= ruangAtas || ruangAtas >= ruangBawah ? r.top - sela - h : r.bottom + sela;
    atas = clamp(atas, padAtas, maksAtas);
    letakPanel(kiri, atas);
  }

  function padaUbahSaiz() {
    ukurInset();
    if (kedudukan.rx !== null && kedudukan.ry !== null) {
      const p = dariPecahan();
      gunaKedudukan(p.x, p.y);
    } else if (!launcher.hidden) {
      kemasTip();
    }
    if (dialog.open) {
      if (skrinPenuhChat()) {
        kosongkanGayaPanel();
        posPanel = null;
      } else if (posPanel) {
        letakPanel(posPanel.left, posPanel.top);
      } else {
        tempatkanPanel();
      }
    }
  }

  function bolehSeretPanel() {
    return dialog.open && !skrinPenuhChat() && window.innerWidth > 520;
  }

  function pasangSeretPanel() {
    let seret = null;

    const tamat = (event) => {
      if (!seret || event.pointerId !== seret.id) return;
      const bergerak = seret.bergerak;
      const id = seret.id;
      seret = null;
      dialog.classList.remove('is-dragging');
      try {
        if (head.hasPointerCapture(id)) head.releasePointerCapture(id);
      } catch {}
      if (bergerak) {
        abaikanLatar = true;
        window.setTimeout(() => {
          abaikanLatar = false;
        }, 350);
      }
    };

    head.addEventListener('pointerdown', (event) => {
      if (seret || !bolehSeretPanel()) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      if (event.target.closest('button, a, input, textarea, select')) return;
      const rect = dialog.getBoundingClientRect();
      let kiri0 = parseFloat(dialog.style.left);
      let atas0 = parseFloat(dialog.style.top);
      if (!Number.isFinite(kiri0)) kiri0 = rect.left;
      if (!Number.isFinite(atas0)) atas0 = rect.top;
      seret = {
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        kiri0,
        atas0,
        bergerak: false,
      };
      try {
        head.setPointerCapture(event.pointerId);
      } catch {}
    });

    head.addEventListener('pointermove', (event) => {
      if (!seret || event.pointerId !== seret.id) return;
      const dx = event.clientX - seret.x0;
      const dy = event.clientY - seret.y0;
      if (!seret.bergerak) {
        if (Math.hypot(dx, dy) < AMBANG_SERET) return;
        seret.bergerak = true;
        dialog.classList.add('is-dragging');
      }
      event.preventDefault();
      letakPanel(seret.kiri0 + dx, seret.atas0 + dy);
    });

    head.addEventListener('pointerup', tamat);
    head.addEventListener('pointercancel', tamat);
    head.addEventListener('lostpointercapture', tamat);
    head.addEventListener('dragstart', (event) => event.preventDefault());
  }

  function pasangSeretPelancar() {
    let tekan = null;

    const hentikanPemasa = (t) => {
      if (t?.pemasa) {
        window.clearTimeout(t.pemasa);
        t.pemasa = 0;
      }
    };

    const abaikanKlikSementara = () => {
      abaikanKlik = true;
      window.clearTimeout(pemasaKlik);
      pemasaKlik = window.setTimeout(() => {
        abaikanKlik = false;
      }, 350);
    };

    const aktifkanSeret = () => {
      if (!tekan) return;
      tekan.pemasa = 0;
      tekan.sedia = true;
      launcher.classList.remove('is-menekan');
      launcher.classList.add('is-sedia-seret');
      try {
        navigator.vibrate?.(12);
      } catch {
        // Peranti tanpa sokongan getaran — abaikan.
      }
    };

    const tamatTekan = (event) => {
      if (!tekan || event.pointerId !== tekan.id) return;
      const t = tekan;
      tekan = null;
      hentikanPemasa(t);
      try {
        if (launcher.hasPointerCapture(t.id)) launcher.releasePointerCapture(t.id);
      } catch {}
      launcher.classList.remove('is-menekan', 'is-sedia-seret', 'is-dragging');
      if (t.sedia || t.batal || t.bergerak) {
        abaikanKlikSementara();
      }
      if (t.bergerak && kedudukan.rx !== null) {
        simpanKedudukan();
        kemasTip();
      } else if (t.sedia) {
        kemasTip();
      }
    };

    launcher.addEventListener('pointerdown', (event) => {
      if (tekan) return;
      if (event.pointerType === 'mouse' && event.button !== 0) return;
      window.clearTimeout(pemasaKlik);
      abaikanKlik = false;
      const gaya = getComputedStyle(launcher);
      const rect = launcher.getBoundingClientRect();
      let kiri0 = parseFloat(gaya.left);
      let atas0 = parseFloat(gaya.top);
      if (!Number.isFinite(kiri0)) kiri0 = rect.left;
      if (!Number.isFinite(atas0)) atas0 = rect.top;
      tekan = {
        id: event.pointerId,
        x0: event.clientX,
        y0: event.clientY,
        kiri0,
        atas0,
        pemasa: window.setTimeout(aktifkanSeret, LAMA_TEKAN),
        sedia: false,
        bergerak: false,
        batal: false,
      };
      launcher.classList.add('is-menekan');
      try {
        launcher.setPointerCapture(event.pointerId);
      } catch {}
    });

    launcher.addEventListener('pointermove', (event) => {
      if (!tekan || event.pointerId !== tekan.id) return;
      const dx = event.clientX - tekan.x0;
      const dy = event.clientY - tekan.y0;
      if (!tekan.sedia) {
        if (Math.hypot(dx, dy) > AMBANG_BATAL) {
          hentikanPemasa(tekan);
          tekan.batal = true;
          launcher.classList.remove('is-menekan');
        }
        return;
      }
      if (!tekan.bergerak) {
        tekan.bergerak = true;
        launcher.classList.remove('is-sedia-seret');
        launcher.classList.add('is-dragging');
      }
      event.preventDefault();
      gunaKedudukan(tekan.kiri0 + dx, tekan.atas0 + dy, { tip: false });
    });

    launcher.addEventListener('pointerup', tamatTekan);
    launcher.addEventListener('pointercancel', tamatTekan);
    launcher.addEventListener('lostpointercapture', tamatTekan);
    launcher.addEventListener('contextmenu', (event) => event.preventDefault());
    launcher.addEventListener('dragstart', (event) => event.preventDefault());

    launcher.addEventListener('click', (event) => {
      if (abaikanKlik) {
        abaikanKlik = false;
        window.clearTimeout(pemasaKlik);
        event.preventDefault();
        return;
      }
      buka();
    });

    launcher.addEventListener('keydown', (event) => {
      const arah = {
        ArrowLeft: [-1, 0],
        ArrowRight: [1, 0],
        ArrowUp: [0, -1],
        ArrowDown: [0, 1],
      }[event.key];
      if (!arah || event.altKey || event.ctrlKey || event.metaKey) return;
      event.preventDefault();
      const gaya = getComputedStyle(launcher);
      let kiri = parseFloat(gaya.left);
      let atas = parseFloat(gaya.top);
      if (!Number.isFinite(kiri) || !Number.isFinite(atas)) {
        const rect = launcher.getBoundingClientRect();
        kiri = rect.left;
        atas = rect.top;
      }
      gunaKedudukan(kiri + arah[0] * LANGKAH_ALIH, atas + arah[1] * LANGKAH_ALIH, {
        simpan: true,
      });
    });
  }

  function sediakan() {
    ukurInset();
    const awal = bacaKedudukan();
    if (awal) {
      kedudukan.rx = awal.rx;
      kedudukan.ry = awal.ry;
      const p = dariPecahan();
      gunaKedudukan(p.x, p.y);
    } else {
      kemasTip();
    }
    pasangSeretPelancar();
    pasangSeretPanel();
    window.addEventListener('resize', padaUbahSaiz, { passive: true });
    window.addEventListener('orientationchange', padaUbahSaiz);
    if (window.visualViewport) {
      window.visualViewport.addEventListener('resize', padaUbahSaiz, { passive: true });
    }
  }

  // ---------- Bantuan ----------
  function skrol(paksa = false) {
    const dekatBawah = log.scrollHeight - log.scrollTop - log.clientHeight < 90;
    if (paksa || dekatBawah) log.scrollTop = log.scrollHeight;
  }

  function tambahMesej(peranan, teks = '') {
    const kelas =
      peranan === 'user' ? 'asyabot-msg asyabot-msg--user' : 'asyabot-msg asyabot-msg--bot';
    const baris = el('div', kelas);
    const buih = el('div', 'asyabot-msg__bubble');
    if (teks) renderRichText(buih, teks);
    baris.append(buih);
    log.append(baris);
    skrol(true);
    return buih;
  }

  function tambahMenaip() {
    const buih = tambahMesej('bot');
    const penunjuk = el('span', 'asyabot-typing');
    penunjuk.setAttribute('aria-label', 'Sedang menaip');
    penunjuk.append(el('span'), el('span'), el('span'));
    buih.append(penunjuk);
    return buih;
  }

  function tambahRalat(mesej) {
    const pautanRalat = whatsapp ? `\n\n[Hubungi Kami](${whatsapp})` : '';
    tambahMesej('bot', `${mesej}${pautanRalat}`);
  }

  function setSibuk(nilai) {
    state.sibuk = nilai;
    dialog.setAttribute('aria-busy', nilai ? 'true' : 'false');
    form.classList.toggle('is-busy', nilai);
    sendButton.disabled = nilai;
    for (const butang of menuList.querySelectorAll('button')) butang.disabled = nilai;
  }

  function autoTinggi() {
    input.style.height = 'auto';
    input.style.height = `${Math.min(input.scrollHeight, 132)}px`;
  }

  async function tanya(soalan) {
    const teks = String(soalan || '').trim().slice(0, MAX_INPUT);
    if (!teks || state.sibuk) return;

    if (!state.endpoint) {
      tambahMesej(
        'bot',
        `Mod AI belum disambungkan pada laman ini. Untuk pertanyaan rasmi, sila hubungi sekolah${
          whatsapp ? ` melalui [Hubungi Kami](${whatsapp})` : ''
        } atau e-mel kafaiassyariff.klgt@gmail.com.`
      );
      menuSection.hidden = true;
      menuToggle.setAttribute('aria-expanded', 'false');
      state.menuTerbuka = false;
      return;
    }

    setSibuk(true);
    tambahMesej('user', teks);
    state.history.push({ role: 'user', content: teks });
    if (state.history.length > MAX_HISTORY) state.history = state.history.slice(-MAX_HISTORY);

    const buih = tambahMenaip();
    const pengawal = new AbortController();
    state.pengawal = pengawal;
    const pemasa = setTimeout(() => pengawal.abort('tamat-masa'), TIMEOUT_MS);
    let penuh = '';
    let mula = false;

    try {
      const jawapan = await hantarMesej({
        endpoint: state.endpoint,
        messages: state.history,
        signal: pengawal.signal,
        onDelta: (delta) => {
          if (!mula) {
            mula = true;
            buih.replaceChildren();
          }
          penuh += delta;
          buih.textContent = penuh;
          skrol();
        },
      });

      const akhir = jawapan || penuh;
      if (!akhir.trim()) throw new ChatError('Jawapan AI kosong. Cuba lagi.', { kod: 'KOSONG' });

      renderRichText(buih, akhir);
      state.history.push({ role: 'assistant', content: akhir });
      if (state.history.length > MAX_HISTORY) state.history = state.history.slice(-MAX_HISTORY);
      skrol(true);
    } catch (error) {
      if (error.name === 'AbortError') {
        const baris = buih.closest('.asyabot-msg');
        if (baris) baris.remove();
        if (state.pengawal === pengawal) {
          tambahMesej('bot', 'Permintaan dihentikan. Anda boleh cuba soalan lain.');
        }
      } else if (penuh.trim()) {
        renderRichText(buih, penuh);
        tambahMesej('bot', 'Jawapan terhenti sebelum selesai. Cuba lagi atau hubungi sekolah.');
      } else {
        const baris = buih.closest('.asyabot-msg');
        if (baris) baris.remove();
        tambahRalat(error.message || 'Ralat tidak dijangka. Cuba lagi.');
        console.error('Chatbot:', error);
      }
    } finally {
      clearTimeout(pemasa);
      state.pengawal = null;
      setSibuk(false);
      autoTinggi();
    }
  }

  function buka() {
    if (!dialog.open) {
      posPanel = null;
      if (typeof dialog.showModal === 'function') dialog.showModal();
      else dialog.setAttribute('open', '');
      tempatkanPanel();
    }
    launcher.hidden = true;
    launcher.setAttribute('aria-expanded', 'true');
    document.body.classList.add('asyabot-open');

    if (!state.disambut) {
      state.disambut = true;
      tambahMesej('bot', konfigurasi.salam || 'Assalamualaikum! Ada yang boleh saya bantu?');
    }

    window.setTimeout(() => input.focus(), 40);
  }

  function tutup() {
    state.pengawal?.abort('ditutup');
    if (typeof dialog.close === 'function' && dialog.open) dialog.close();
    else dialog.removeAttribute('open');
    document.body.classList.remove('asyabot-open');
    launcher.hidden = false;
    launcher.setAttribute('aria-expanded', 'false');
    posPanel = null;
    dialog.classList.remove('is-dragging');
    kemasTip();
    launcher.focus();
  }

  // ---------- Peristiwa ----------
  closeButton.addEventListener('click', tutup);

  dialog.addEventListener('click', (event) => {
    if (event.target !== dialog) return;
    if (abaikanLatar) {
      abaikanLatar = false;
      return;
    }
    tutup();
  });

  dialog.addEventListener('cancel', (event) => {
    event.preventDefault();
    tutup();
  });

  dialog.addEventListener('close', () => {
    state.pengawal?.abort('ditutup');
    document.body.classList.remove('asyabot-open');
    launcher.hidden = false;
    launcher.setAttribute('aria-expanded', 'false');
    posPanel = null;
    dialog.classList.remove('is-dragging');
    kemasTip();
    launcher.focus();
  });

  menuToggle.addEventListener('click', () => {
    state.menuTerbuka = !state.menuTerbuka;
    menuSection.hidden = !state.menuTerbuka;
    menuToggle.setAttribute('aria-expanded', state.menuTerbuka ? 'true' : 'false');
  });

  // Roda tetikus menegak -> jalur cadangan melintang.
  menuList.addEventListener(
    'wheel',
    (event) => {
      if (menuList.scrollWidth <= menuList.clientWidth) return;
      if (Math.abs(event.deltaY) <= Math.abs(event.deltaX)) return;
      event.preventDefault();
      menuList.scrollLeft += event.deltaY;
    },
    { passive: false }
  );

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    const teks = input.value;
    input.value = '';
    autoTinggi();
    tanya(teks);
  });

  input.addEventListener('input', autoTinggi);

  input.addEventListener('keydown', (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
      event.preventDefault();
      form.requestSubmit();
    }
  });

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && dialog.open) {
      event.preventDefault();
      tutup();
    }
  });

  // Jangan biarkan papan kekunci maya menutup ruang input pada telefon.
  input.addEventListener('focus', () => window.setTimeout(() => skrol(true), 250));

  return { launcher, dialog, buka, tutup, tanya, sediakan, state, endpoint };
}