/**
 * instrumen-bar.js — pengawal buka/tutup panel bar waktu solat + sesi.
 *
 * Model keadaan (satu sumber kebenaran pada [data-prayerbar]):
 *   (tiada data-open)   → semua panel tertutup
 *   data-open="solat"   → panel waktu solat sahaja
 *   data-open="sesi"    → panel sesi persekolahan sahaja
 *
 * Modul data (masa-solat-ui.js, sesi-sekolah.js) hanya mengisi kandungan.
 * Peralihan visual dikawal CSS melalui [data-open], jadi tiada timer atau
 * kelas buka/tutup berganda antara dua modul. Panel tertutup memakai `inert`
 * dan visibility:hidden supaya tidak boleh difokus atau diklik.
 */

export function initInstrumenBar() {
  const bar = document.querySelector('[data-prayerbar]');
  if (!bar) return () => {};

  const toggles = [...bar.querySelectorAll('[data-panel-toggle]')];
  const panels = new Map(
    [...bar.querySelectorAll('[data-panel]')].map((panel) => [panel.dataset.panel, panel])
  );
  let aktif = null;

  const toggleUntuk = (id) =>
    toggles.find((tombol) => tombol.dataset.panelToggle === id) || null;

  function selaraskan() {
    if (aktif) bar.dataset.open = aktif;
    else delete bar.dataset.open;

    for (const tombol of toggles) {
      const terbuka = tombol.dataset.panelToggle === aktif;
      tombol.setAttribute('aria-expanded', String(terbuka));
      const label = tombol.querySelector('[data-toggle-action]');
      if (label) {
        label.textContent = terbuka
          ? tombol.dataset.labelClose || 'Tutup butiran'
          : tombol.dataset.labelOpen || 'Buka butiran';
      }
    }

    for (const [id, panel] of panels) {
      panel.toggleAttribute('inert', id !== aktif);
    }
  }

  function buka(id) {
    if (!panels.has(id) || aktif === id) return;
    aktif = id;
    selaraskan();
    pastikanPanelNampak(panels.get(id));
  }

  function tutup({ pulihFokus = false } = {}) {
    if (!aktif) return;
    const panel = panels.get(aktif);
    const tombol = toggleUntuk(aktif);
    const fokusDalamPanel = Boolean(panel && panel.contains(document.activeElement));
    aktif = null;
    selaraskan();
    if ((pulihFokus || fokusDalamPanel) && tombol) {
      tombol.focus({ preventScroll: true });
    }
  }

  function tukar(id) {
    if (aktif === id) tutup();
    else buka(id);
  }

  /**
   * Skrin pendek (landskap telefon, 320px): panel yang dibuka boleh melepasi
   * bawah tetingkap kerana rel belum melekat di bawah nav pada scroll 0.
   * Gulir sedikit supaya seluruh panel kelihatan; rel melekat semasa gulir.
   * Tinggi dikira daripada offsetHeight (tidak terjejas oleh transform animasi)
   * dan kedudukan bar, bukan kotak panel yang masih dianimasikan.
   */
  function pastikanPanelNampak(panel) {
    if (!panel) return;
    const margin = 12;
    const rel = panel.closest('[data-prayerbar]');
    const bawahRel = rel
      ? rel.getBoundingClientRect().bottom
      : panel.getBoundingClientRect().top;
    const tinggi = panel.offsetHeight || panel.getBoundingClientRect().height;
    const lebih = bawahRel + tinggi - (window.innerHeight - margin);
    if (lebih <= 0) return;
    const kurangGerak =
      document.documentElement.classList.contains('reduce-motion') ||
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    window.scrollBy({ top: lebih, behavior: kurangGerak ? 'auto' : 'smooth' });
  }

  const onClick = (event) => tukar(event.currentTarget.dataset.panelToggle);
  for (const tombol of toggles) tombol.addEventListener('click', onClick);

  const onPointerDown = (event) => {
    if (!aktif) return;
    const path = typeof event.composedPath === 'function' ? event.composedPath() : [];
    if (!path.includes(bar)) tutup();
  };
  document.addEventListener('pointerdown', onPointerDown, true);

  const onKeyDown = (event) => {
    if (event.key !== 'Escape' || !aktif) return;
    if (document.querySelector('dialog[open]')) return;
    event.preventDefault();
    tutup({ pulihFokus: true });
  };
  document.addEventListener('keydown', onKeyDown);

  selaraskan();

  return () => {
    for (const tombol of toggles) tombol.removeEventListener('click', onClick);
    document.removeEventListener('pointerdown', onPointerDown, true);
    document.removeEventListener('keydown', onKeyDown);
    aktif = null;
    delete bar.dataset.open;
  };
}
