/* Kandungan halaman Monitor Sistem — hanya dipulangkan oleh papan-worker
   selepas semakan sesi/admin di peringkat server. */

export function htmlMonitor(user, isAdmin) {
  const who = user
    ? '@' + user.username + (user.role === 'admin' ? ' · admin' : ' · guru')
    : 'admin-key';
  return `<!doctype html>
<html lang="ms">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="https://kafaiassyariffklgt-edu.github.io/website/assets/img/favicon-kafa.png" sizes="64x64" type="image/png">
  <meta name="robots" content="noindex">
  <meta name="description" content="Monitor sistem KAFAI: status pelayan, worker dan pautan fail luar sistem. Halaman staf.">
  <title>Monitor Sistem</title>
  <link rel="stylesheet" href="https://kafaiassyariffklgt-edu.github.io/website/css/papan.css">
  <link rel="manifest" href="https://kafaiassyariffklgt-edu.github.io/website/manifest.webmanifest">
  <link rel="apple-touch-icon" href="https://kafaiassyariffklgt-edu.github.io/website/assets/img/pwa/papan-180.png">
  <meta name="theme-color" content="#0f7a4a">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="KAFAI"></head>
<body>
  <header class="papan-top">
    <a class="papan-brand" href="https://kafaiassyariffklgt-edu.github.io/website/index.html" aria-label="Kembali ke laman utama">
      <img src="https://kafaiassyariffklgt-edu.github.io/website/assets/img/logo-kafa-180.png" alt="" width="38" height="38">
      <span><small>KAFAI As-Syariff</small><strong>Monitor Sistem</strong></span>
    </a>
    <div class="papan-tools">
      <span class="user-chip">${escapeHtml(who)}</span>
      <a class="btn btn--ghost" href="https://kafaiassyariffklgt-edu.github.io/website/pages/papan.html">Papan KAFA</a>
      <a class="btn btn--ghost" href="https://kafaiassyariffklgt-edu.github.io/website/index.html">Laman utama</a>
    </div>
  </header>

  <div class="papan-layout">
    <div class="papan-main">
      <header class="papan-hero">
        <p class="papan-kicker">Staf${isAdmin ? ' · admin' : ''}</p>
        <h1>Monitor Sistem</h1>
        <p class="papan-sub">Status sistem KAFAI dan fail luar sistem. Akses terhad kepada staf/admin yang disahkan.</p>
      </header>
      <section class="dash-program" aria-labelledby="monitorStatusTitle">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Status</p>
            <h2 class="dash-program__title" id="monitorStatusTitle">Status sistem</h2>
          </div>
        </header>
        <ul>
          <li><strong>Pelayan tempatan</strong> : <code>http://127.0.0.1:6573</code> (lokal)</li>
          <li><strong>Worker chatbot (asyariff-bot)</strong> : <a href="https://asyariff-bot.asyariff-kafa.workers.dev/health">kesihatan</a></li>
          <li><strong>Worker papan (papan-worker)</strong> : <a href="https://papan-worker.asyariff-kafa.workers.dev/api/auth/config">konfigurasi</a></li>
          <li><strong>GitHub Pages</strong> : <a href="https://kafaiassyariffklgt-edu.github.io/website/">laman terkini</a></li>
        </ul>
      </section>
      <section class="dash-program" aria-labelledby="monitorLinksTitle">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Fail luar sistem</p>
            <h2 class="dash-program__title" id="monitorLinksTitle">Pautan fail</h2>
          </div>
        </header>
        <ul>
          <li><a href="https://kafaiassyariffklgt-edu.github.io/website/dev/motion-lab.html">dev/motion-lab.html</a></li>
          <li><a href="https://kafaiassyariffklgt-edu.github.io/website/gas-portal/index.html">gas-portal/index.html</a></li>
          <li><a href="https://kafaiassyariffklgt-edu.github.io/website/gas-portal/akses.html">gas-portal/akses.html</a></li>
          <li><a href="https://kafaiassyariffklgt-edu.github.io/website/tools/galeri-bahagian.html">tools/galeri-bahagian.html</a></li>
          <li><a href="https://kafaiassyariffklgt-edu.github.io/website/kafai_as_syariff_studio_vektor_kesan_css_profesional.html">kafai_as_syariff_studio_vektor_kesan_css_profesional.html</a></li>
        </ul>
      </section>
    </div>
  </div>
  <p id="msg" role="status" aria-live="polite"></p>
  <div id="toastHost" class="toast-host" aria-live="polite" aria-atomic="false"></div>
</body>
</html>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}
