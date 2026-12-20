/**
 * stage.js — pentas 3D pada hero: condong mengikut penuding (rasa fizikal),
 * butang jeda video, dan menghormati "kurangkan gerakan".
 *
 * Tiada kebergantungan. Jika pelayar menyekat autoplay, gambar pegun
 * (poster) kekal kelihatan di bawah video.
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

  // ── Video: jeda automatik jika gerakan dikurangkan ─────────────────────
  const syncVideo = () => {
    if (!video) return;
    if (motionReduced()) {
      video.pause();
      toggle?.setAttribute('hidden', '');
    } else {
      toggle?.removeAttribute('hidden');
      if (toggle?.getAttribute('aria-pressed') !== 'true') {
        video.play().catch(() => {});
      }
    }
  };

  toggle?.addEventListener('click', () => {
    if (!video) return;
    const paused = toggle.getAttribute('aria-pressed') === 'true';
    if (paused) {
      video.play().catch(() => {});
    } else {
      video.pause();
    }
    toggle.setAttribute('aria-pressed', String(!paused));
    toggle.setAttribute('aria-label', paused ? 'Jeda animasi lencana' : 'Mainkan animasi lencana');
  });

  // Jeda bila di luar skrin (jimat bateri)
  if (video && 'IntersectionObserver' in window) {
    new IntersectionObserver(
      ([entry]) => {
        if (motionReduced() || toggle?.getAttribute('aria-pressed') === 'true') return;
        entry.isIntersecting ? video.play().catch(() => {}) : video.pause();
      },
      { threshold: 0.15 }
    ).observe(stage);
  }

  window.addEventListener('kafai:pilihan', syncVideo);
  window.matchMedia('(prefers-reduced-motion: reduce)').addEventListener?.('change', syncVideo);
  syncVideo();

  // ── Condong 3D ─────────────────────────────────────────────────────────
  const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if (!finePointer) return;

  let frame = 0;
  stage.addEventListener('pointermove', (event) => {
    if (motionReduced()) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      const box = stage.getBoundingClientRect();
      const x = (event.clientX - box.left) / box.width - 0.5;
      const y = (event.clientY - box.top) / box.height - 0.5;
      stage.style.setProperty('--tilt-y', `${(x * MAX_TILT * 2).toFixed(2)}deg`);
      stage.style.setProperty('--tilt-x', `${(-y * MAX_TILT * 2).toFixed(2)}deg`);
    });
  });

  stage.addEventListener('pointerleave', () => {
    cancelAnimationFrame(frame);
    stage.style.setProperty('--tilt-x', '0deg');
    stage.style.setProperty('--tilt-y', '0deg');
  });
}
