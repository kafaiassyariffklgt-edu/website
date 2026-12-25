/**
 * yuran.js — butang salin nombor akaun bank di halaman Yuran.
 *
 * Menggunakan Clipboard API apabila tersedia, dengan sandaran execCommand
 * untuk pelayar lama. Status dibaca oleh pembaca skrin melalui [data-yuran-status].
 */

async function salin(teks) {
  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(teks);
      return;
    } catch {
      /* jatuh ke sandaran di bawah */
    }
  }
  const medan = document.createElement('textarea');
  medan.value = teks;
  medan.setAttribute('readonly', '');
  medan.style.position = 'fixed';
  medan.style.opacity = '0';
  document.body.appendChild(medan);
  medan.select();
  const berjaya = document.execCommand('copy');
  medan.remove();
  if (!berjaya) throw new Error('Salin tidak disokong');
}

export function initYuran() {
  const butang = Array.from(document.querySelectorAll('[data-yuran-salin]'));
  if (!butang.length) return;

  const status = document.querySelector('[data-yuran-status]');
  let pemasa;

  for (const btn of butang) {
    btn.addEventListener('click', async () => {
      const teks = btn.dataset.yuranSalin || '';
      try {
        await salin(teks);
        btn.textContent = 'Disalin';
        btn.classList.add('is-disalin');
        if (status) status.textContent = `Nombor akaun ${teks} telah disalin.`;
      } catch {
        btn.textContent = 'Salin semula';
        if (status) status.textContent = `Salin gagal. Nombor akaun ialah ${teks}.`;
      }
      window.clearTimeout(pemasa);
      pemasa = window.setTimeout(() => {
        btn.textContent = 'Salin';
        btn.classList.remove('is-disalin');
      }, 2400);
    });
  }
}
