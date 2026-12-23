/**
 * nav.js — menu mudah alih, submenu boleh lipat, dan pengendalian papan kekunci.
 *
 * Kontrak:
 *   - Menu mudah alih ialah lapisan modal: badan halaman di-`inert`, fokus
 *     terperangkap antara butang Menu dan pautan menu, Escape memulangkan fokus.
 *   - Drop-down Staff dan submenu ialah "disclosure": aria-expanded sentiasa
 *     sepadan dengan keadaan sebenar, dan Escape menutup lapisan teratas dahulu.
 *   - Tiada id menu di-hardcode; submenu tanpa id diberi id unik semasa init
 *     supaya aria-controls boleh dihasilkan untuk mana-mana menu.
 */

const MOBILE_QUERY = '(max-width: 880px)';
const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function initNav() {
  const toggle = document.getElementById('nav-toggle');
  const nav = document.getElementById('primary-nav');
  if (!nav) return;

  const staff = document.getElementById('nav-staff');
  const staffBtn = document.getElementById('staff-toggle');
  const media = window.matchMedia(MOBILE_QUERY);

  // Halaman di belakang menu mudah alih tidak boleh difokus atau diklik.
  const pageRegions = [
    document.querySelector('main'),
    document.getElementById('site-footer'),
    document.querySelector('.skip-link'),
  ].filter(Boolean);

  // Lengkapkan kontrak ARIA untuk setiap submenu, tanpa mengira markup asal.
  let subCounter = 0;
  nav.querySelectorAll('.has-sub').forEach((li) => {
    const sub = li.querySelector('.sub');
    const btn = li.querySelector('.nav__caret-btn');
    if (!sub || !btn) return;
    if (!sub.id) {
      subCounter += 1;
      sub.id = `nav-sub-${subCounter}`;
    }
    btn.setAttribute('aria-controls', sub.id);
  });

  const isMobile = () => media.matches;
  const focusFirst = (root) => root?.querySelector(FOCUSABLE)?.focus({ preventScroll: true });

  const closeStaff = ({ pulihFokus = false } = {}) => {
    const wasOpen = staff?.classList.contains('is-open');
    staff?.classList.remove('is-open');
    staffBtn?.setAttribute('aria-expanded', 'false');
    if (wasOpen && pulihFokus) staffBtn?.focus({ preventScroll: true });
  };

  const closeSubmenus = ({ pulihFokus = false } = {}) => {
    const open = [...nav.querySelectorAll('.has-sub.open')];
    open.forEach((li) => {
      li.classList.remove('open');
      li.querySelector('.nav__caret-btn')?.setAttribute('aria-expanded', 'false');
    });
    if (pulihFokus && open.length) {
      open[open.length - 1]
        .querySelector('.nav__caret-btn')
        ?.focus({ preventScroll: true });
    }
  };

  const setPageInert = (inert) => {
    pageRegions.forEach((region) => {
      region.inert = inert;
    });
  };

  const closeMenu = ({ pulihFokus = false } = {}) => {
    const wasOpen = nav.classList.contains('is-open');
    nav.classList.remove('is-open');
    toggle?.classList.remove('is-open');
    toggle?.setAttribute('aria-expanded', 'false');
    toggle?.setAttribute('aria-label', 'Buka menu');
    nav.style.removeProperty('top');
    nav.style.removeProperty('max-height');
    document.body.classList.remove('nav-open');
    setPageInert(false);
    if (wasOpen && pulihFokus) toggle?.focus({ preventScroll: true });
  };

  const openMenu = ({ fokus = false } = {}) => {
    // Medan carian inline dan menu mudah alih tidak pernah terbuka serentak.
    document.dispatchEvent(new CustomEvent('kafai:carian-tutup'));
    closeStaff();
    closeSubmenus();

    const bar = nav.closest('.mainnav');
    if (bar) {
      const bottom = Math.round(bar.getBoundingClientRect().bottom);
      nav.style.top = `${bottom}px`;
      nav.style.maxHeight = `calc(100dvh - ${bottom}px)`;
    }
    nav.classList.add('is-open');
    toggle?.classList.add('is-open');
    toggle?.setAttribute('aria-expanded', 'true');
    toggle?.setAttribute('aria-label', 'Tutup menu');
    document.body.classList.add('nav-open');
    setPageInert(true);
    if (fokus) {
      requestAnimationFrame(() => focusFirst(nav));
    }
  };

  toggle?.addEventListener('click', (event) => {
    if (nav.classList.contains('is-open')) closeMenu();
    else openMenu({ fokus: event.detail === 0 });
  });

  // Apabila carian navbar dibuka, tutup menu mudah alih dan submenu.
  document.addEventListener('kafai:carian-buka', () => {
    closeSubmenus();
    closeMenu();
    closeStaff();
  });

  // ---------- Drop-down Staff ----------
  const openStaff = () => {
    closeMenu();
    closeSubmenus();
    document.dispatchEvent(new CustomEvent('kafai:carian-tutup'));
    staff?.classList.add('is-open');
    staffBtn?.setAttribute('aria-expanded', 'true');
  };

  staffBtn?.addEventListener('click', (event) => {
    event.preventDefault();
    event.stopPropagation();
    if (staff?.classList.contains('is-open')) closeStaff();
    else openStaff();
  });

  staff?.addEventListener('focusout', (event) => {
    // relatedTarget null = klik pada kawasan bukan fokus; biarkan klik luar
    // atau Escape yang menutup, bukan peralihan fokus yang tidak lengkap.
    if (!event.relatedTarget || staff.contains(event.relatedTarget)) return;
    closeStaff();
  });

  staff?.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      closeStaff({ pulihFokus: true });
      return;
    }

    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = [...staff.querySelectorAll(FOCUSABLE)];
    if (!items.length) return;
    const at = items.indexOf(document.activeElement);
    event.preventDefault();
    const next =
      event.key === 'ArrowDown'
        ? items[(at + 1) % items.length]
        : items[(at - 1 + items.length) % items.length];
    next?.focus();
  });

  // ---------- Submenu ----------
  nav.querySelectorAll('.has-sub > .nav__split > .nav__caret-btn').forEach((btn) => {
    btn.addEventListener('click', (event) => {
      event.preventDefault();
      event.stopPropagation();
      const parent = btn.closest('.has-sub');
      const willOpen = !parent.classList.contains('open');

      // Tutup submenu lain supaya panel tidak berterabur.
      nav.querySelectorAll('.has-sub.open').forEach((other) => {
        if (other === parent) return;
        other.classList.remove('open');
        other.querySelector('.nav__caret-btn')?.setAttribute('aria-expanded', 'false');
      });

      parent.classList.toggle('open', willOpen);
      btn.setAttribute('aria-expanded', String(willOpen));
    });

    btn.addEventListener('keydown', (event) => {
      if (event.key !== 'ArrowDown') return;
      const parent = btn.closest('.has-sub');
      event.preventDefault();
      parent.classList.add('open');
      btn.setAttribute('aria-expanded', 'true');
      focusFirst(parent.querySelector('.sub'));
    });
  });

  nav.querySelectorAll('.has-sub').forEach((li) => {
    li.addEventListener('focusout', (event) => {
      if (!event.relatedTarget || li.contains(event.relatedTarget)) return;
      li.classList.remove('open');
      li.querySelector('.nav__caret-btn')?.setAttribute('aria-expanded', 'false');
    });

    li.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !li.classList.contains('open')) return;
      event.preventDefault();
      event.stopPropagation();
      li.classList.remove('open');
      const btn = li.querySelector('.nav__caret-btn');
      btn?.setAttribute('aria-expanded', 'false');
      btn?.focus({ preventScroll: true });
    });
  });

  // Tutup menu selepas memilih pautan (mobile).
  nav.querySelectorAll('a').forEach((link) => {
    link.addEventListener('click', () => {
      if (isMobile()) closeMenu();
    });
  });

  // Escape: tutup lapisan teratas dahulu (submenu → Staff → menu).
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape' || event.defaultPrevented) return;
    if (document.querySelector('dialog[open]')) return;

    if (nav.querySelector('.has-sub.open')) {
      event.preventDefault();
      closeSubmenus({ pulihFokus: true });
      return;
    }
    if (staff?.classList.contains('is-open')) {
      event.preventDefault();
      closeStaff({ pulihFokus: true });
      return;
    }
    if (nav.classList.contains('is-open')) {
      event.preventDefault();
      closeMenu({ pulihFokus: true });
    }
  });

  // Perangkap fokus untuk menu mudah alih.
  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Tab' || !nav.classList.contains('is-open') || !isMobile()) return;

    const focusables = [toggle, ...nav.querySelectorAll(FOCUSABLE)].filter(
      (el) => el && el.getClientRects().length > 0 && !el.closest('[inert]')
    );
    if (!focusables.length) return;

    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const active = document.activeElement;

    if (!focusables.includes(active)) {
      event.preventDefault();
      first.focus();
      return;
    }
    if (event.shiftKey && active === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && active === last) {
      event.preventDefault();
      first.focus();
    }
  });

  // Klik di luar kawasan navigasi.
  document.addEventListener('click', (event) => {
    if (staff && !staff.contains(event.target)) closeStaff();
    if (nav.contains(event.target) || toggle?.contains(event.target)) return;

    closeSubmenus();
    if (nav.classList.contains('is-open')) closeMenu();
  });

  // Perubahan saiz: bersihkan semua keadaan buka supaya ARIA dan kelas
  // tidak pernah bercanggah selepas menukar antara desktop dan mudah alih.
  media.addEventListener('change', () => {
    closeMenu();
    closeSubmenus();
    closeStaff();
  });
}
