/* Kandungan halaman Monitor Sistem — hanya dipulangkan oleh papan-worker
   selepas semakan sesi/admin di peringkat server. */

const SITE = 'https://kafaiassyariffklgt-edu.github.io/website';

async function muatJson(path) {
  try {
    const r = await fetch(SITE + path, { cf: { cacheTtl: 60, cacheEverything: true } });
    if (!r.ok) return null;
    const d = await r.json();
    return Array.isArray(d) ? d : null;
  } catch {
    return null;
  }
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

function senaraiProgram(aktiviti) {
  if (!aktiviti) return '<li>Data aktiviti tidak dapat dimuatkan.</li>';
  const hariIni = new Date().toISOString().slice(0, 10);
  const susun = [...aktiviti].sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh)));
  const seterusnya = susun.find((x) => String(x.tarikh) >= hariIni);
  const baris = susun.slice().reverse().map((x) => {
    const pautan = x.laporan
      ? ' · <a href="' + SITE + '/' + escapeHtml(x.laporan) + '">laporan</a>'
      : '';
    return '<li><code>' + escapeHtml(x.tarikh) + '</code> <strong>' + escapeHtml(x.tajuk) +
      '</strong> — ' + escapeHtml(x.kategori || '') +
      (x.kumpulan ? ' · ' + escapeHtml(x.kumpulan) : '') +
      (x.status ? ' · ' + escapeHtml(x.status) : '') + pautan + '</li>';
  }).join('\n          ');
  return '<li><strong>Seterusnya:</strong> ' +
    (seterusnya ? escapeHtml(seterusnya.tarikh) + ' — ' + escapeHtml(seterusnya.tajuk) : 'tiada program akan datang dalam data') +
    '</li>\n          ' + baris;
}

export async function htmlMonitor(user, isAdmin) {
  const [aktiviti, program] = await Promise.all([
    muatJson('/data/aktiviti.json'),
    muatJson('/data/program.json')
  ]);
  const who = user
    ? '@' + user.username + (user.role === 'admin' ? ' · admin' : ' · guru')
    : 'admin-key';
  return `<!doctype html>
<html lang="ms">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="${SITE}/assets/img/favicon-kafa.png" sizes="64x64" type="image/png">
  <meta name="robots" content="noindex">
  <meta name="description" content="Monitor sistem KAFAI: status pelayan, worker, program/takwim/sorotan dan pautan fail luar sistem. Halaman staf.">
  <title>Monitor Sistem</title>
  <link rel="stylesheet" href="${SITE}/css/papan.css">
  <link rel="manifest" href="${SITE}/manifest.webmanifest">
  <link rel="apple-touch-icon" href="${SITE}/assets/img/pwa/papan-180.png">
  <meta name="theme-color" content="#0f7a4a">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="KAFAI"></head>
<body>
  <header class="papan-top">
    <a class="papan-brand" href="${SITE}/index.html" aria-label="Kembali ke laman utama">
      <img src="${SITE}/assets/img/logo-kafa-180.png" alt="" width="38" height="38">
      <span><small>KAFAI As-Syariff</small><strong>Monitor Sistem</strong></span>
    </a>
    <div class="papan-tools">
      <span class="user-chip">${escapeHtml(who)}</span>
      <a class="btn btn--ghost" href="${SITE}/pages/papan.html">Papan KAFA</a>
      <a class="btn btn--ghost" href="${SITE}/pages/program.html">Program</a>
      <a class="btn btn--ghost" href="${SITE}/pages/takwim.html">Takwim</a>
    </div>
  </header>

  <div class="papan-layout">
    <div class="papan-main">
      <header class="papan-hero">
        <p class="papan-kicker">Staf${isAdmin ? ' · admin' : ''}</p>
        <h1>Monitor Sistem</h1>
        <p class="papan-sub">Status sistem, program/takwim/sorotan dan fail luar sistem. Akses terhad kepada staf/admin yang disahkan.</p>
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
          <li><strong>GitHub Pages</strong> : <a href="${SITE}/">laman terkini</a></li>
        </ul>
      </section>
      <section class="dash-program" aria-labelledby="monitorProgramTitle">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Kalendar &amp; sorotan</p>
            <h2 class="dash-program__title" id="monitorProgramTitle">Program / Takwim / Sorotan</h2>
          </div>
        </header>
        <p>Sumber data awam: <code>aktiviti.json</code> (${aktiviti ? aktiviti.length : '—'} rekod) · <code>program.json</code> (${program ? program.length : '—'} rekod). Halaman: <a href="${SITE}/pages/program.html">Program</a> · <a href="${SITE}/pages/takwim.html">Takwim</a> · <a href="${SITE}/index.html#sorotan">Sorotan</a>.</p>
        <ul>
          ${senaraiProgram(aktiviti)}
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
          <li><a href="${SITE}/dev/motion-lab.html">dev/motion-lab.html</a></li>
          <li><a href="${SITE}/gas-portal/index.html">gas-portal/index.html</a></li>
          <li><a href="${SITE}/gas-portal/akses.html">gas-portal/akses.html</a></li>
          <li><a href="${SITE}/tools/galeri-bahagian.html">tools/galeri-bahagian.html</a></li>
          <li><a href="${SITE}/kafai_as_syariff_studio_vektor_kesan_css_profesional.html">kafai_as_syariff_studio_vektor_kesan_css_profesional.html</a></li>
        </ul>
      </section>
    </div>
  </div>
  <p id="msg" role="status" aria-live="polite"></p>
  <div id="toastHost" class="toast-host" aria-live="polite" aria-atomic="false"></div>
</body>
</html>`;
}
