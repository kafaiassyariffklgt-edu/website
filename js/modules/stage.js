/**
 * stage.js — pentas 3D pada hero: condong mengikut penuding (rasa fizikal),
 * butang jeda video, dan menghormati "kurangkan gerakan".
 *
 * Prestasi: video 3D (608 KB) tidak dimuatkan pada telefon, mod jimat data
 * atau rangkaian perlahan — poster ringan (23 KB) kekal sebagai paparan dan
 * pengguna boleh menekan butang main. Pada desktop, video dimainkan selepas
 * halaman selesai dimuatkan supaya tidak bersaing dengan kandungan kritikal.
 *
 * Tiada kebergantungan. Jika pelayar menyekat autoplay, poster kekal kelihatan.
 */

const MAX_TILT = 5; // darjah

function motionReduced() {
  return (
    document.documentElement.classList.contains('reduce-motion') ||
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

export function initStage() {
  const stage = document.querySelector('[data-stage]');
  if (!stage) return;

  const video = stage.querySelector('[data-hero-video]');
  const toggle = stage.querySelector('[data-hero-play]');
  const connection =
    navigator.connection || navigator.mozConnection || navigator.webkitConnection || {};
  const desktop = window.matchMedia('(min-width: 900px)');

  // Video 3D hanya dimainkan automatik pada skrin desktop dengan rangkaian
  // normal. Pada telefon, mod jimat data atau rangkaian perlahan, poster
  // kekal sebagai paparan sehingga pengguna menekan butang main.
  const bolehAutoplay = () =>
    desktop.matches &&
    !connection.saveData &&
    !/(^|-)2g$/.test(String(connection.effectiveType || ''));

  // paused = true bermaksud video tidak dimainkan (padan dengan aria-pressed="true").
  let paused = !bolehAutoplay();
  let dimulakan = false; // sekurang-kurangnya satu percubaan main telah dibuat
  let dalamPaparan = true;

  const mula = () => {
    if (!video || paused || motionReduced() || !dalamPaparan) return;
    dimulakan = true;
    video.play().catch(() => {});
  };

  const syncVideo = () => {
    if (!video) return;
    if (motionReduced()) {
      video.pause();
      toggle?.setAttribute('hidden', '');
      return;
    }
    toggle?.removeAttribute('hidden');
    toggle?.setAttribute('aria-pressed', String(paused));
    toggle?.setAttribute('aria-label', paused ? 'Mainkan animasi lencana' : 'Jeda animasi lencana');
    if (paused) video.pause();
  };

  toggle?.addEventListener('click', () => {
    if (!video) return;
    paused = !paused;
    dimulakan = true;
    syncVideo();
    if (!paused) mula();
  });

  // Jeda bila di luar skrin (jimat bateri / CPU)
  if (video && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        dalamPaparan = entry.isIntersecting;
        if (!dimulakan) return;
        if (motionReduced() || paused) return;
        dalamPaparan ? video.play().catch(() => {}) : video.pause();
      },
      { threshold: 0.15 }
    ).observe(stage);
  }

  // Mulakan autoplay selepas halaman siap dimuatkan (tidak menyekat FCP/LCP).
  const jadualAutoplay = () => {
    if (motionReduced() || paused) return;
    if ('requestIdleCallback' in window) {
      window.requestIdleCallback(() => mula(), { timeout: 1500 });
    } else {
      window.setTimeout(mula, 600);
    }
  };
  if (document.readyState === 'complete') jadualAutoplay();
  else window.addEventListener('load', jadualAutoplay, { once: true });

  window.addEventListener('kafai:pilihan', syncVideo);
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', syncVideo);
  syncVideo();
}
