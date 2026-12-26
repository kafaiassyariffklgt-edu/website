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

function itemMON(date, title, meta, extra = '') {
  const label = /^<(a|strong)\b/.test(title) ? title : '<strong>' + title + '</strong>';
  return '<li class="mon-item">' +
    (date ? '<span class="mon-item__date">' + escapeHtml(date) + '</span>' : '') +
    label +
    (meta ? '<span class="mon-item__meta">' + escapeHtml(meta) + '</span>' : '') +
    extra + '</li>';
}

function senaraiProgram(aktiviti) {
  if (!aktiviti) return '<li class="mon-item">Data aktiviti tidak dapat dimuatkan.</li>';
  const hariIni = new Date().toISOString().slice(0, 10);
  const susun = [...aktiviti].sort((a, b) => String(a.tarikh).localeCompare(String(b.tarikh)));
  const seterusnya = susun.find((x) => String(x.tarikh) >= hariIni);
  const baris = susun.slice().reverse().map((x) => {
    const meta = [x.kategori, x.kumpulan, x.status].filter(Boolean).join(' · ');
    const pautan = x.laporan
      ? ' · <a href="' + SITE + '/' + escapeHtml(x.laporan) + '">laporan</a>'
      : '';
    return itemMON(x.tarikh, escapeHtml(x.tajuk), meta, pautan);
  }).join('\n          ');
  return itemMON('', '<strong>Seterusnya</strong>', seterusnya
    ? seterusnya.tarikh + ' — ' + seterusnya.tajuk
    : 'tiada program akan datang dalam data') + '\n          ' + baris;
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
      <a class="btn btn--ghost" href="${SITE}/kemas-kini-program.html">Kemas kini program</a>
      <a class="btn btn--ghost" href="${SITE}/pages/papan.html">Papan KAFA</a>
      <a class="btn btn--ghost" href="${SITE}/index.html">Laman utama</a>
    </div>
  </header>

  <div class="papan-layout">
    <aside class="papan-side" id="papanSide" aria-label="Navigasi monitor">
      <button id="sideToggle" class="btn btn--ghost side-toggle" type="button" aria-expanded="false" aria-controls="sideNav">Menu monitor</button>
      <nav id="sideNav" class="papan-nav">
        <section class="side-group">
          <h2 class="side-title">Bahagian</h2>
          <a class="side-item" href="#monitorStatus">Status sistem</a>
          <a class="side-item" href="#monitorProgram">Program / Takwim</a>
          <a class="side-item" href="#monitorLinks">Pautan fail</a>
        </section>
        <section class="side-group">
          <h2 class="side-title">Pintasan</h2>
          <a class="side-item" href="${SITE}/kemas-kini-program.html">Kemas kini program</a>
          <a class="side-item" href="${SITE}/pages/papan.html">Papan KAFA</a>
          <a class="side-item" href="${SITE}/pages/program.html">Halaman Program</a>
          <a class="side-item" href="${SITE}/pages/takwim.html">Halaman Takwim</a>
          <a class="side-item" href="${SITE}/index.html#sorotan">Sorotan</a>
        </section>
      </nav>
    </aside>
    <div class="papan-main">
      <header class="papan-hero">
        <p class="papan-kicker">Staf${isAdmin ? ' · admin' : ''}</p>
        <h1>Monitor Sistem</h1>
        <p class="papan-sub">Status sistem, program/takwim/sorotan dan fail luar sistem. Akses terhad kepada staf/admin yang disahkan.</p>
      </header>
      <section id="monitorStatus" class="dash-program" aria-labelledby="monitorStatusTitle">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Status</p>
            <h2 class="dash-program__title" id="monitorStatusTitle">Status sistem</h2>
          </div>
        </header>
        <ul class="mon-list">
          ${itemMON('', 'Pelayan tempatan', 'http://127.0.0.1:6573 (lokal)')}
          ${itemMON('', 'Worker chatbot (asyariff-bot)', '', ' · <a href="https://asyariff-bot.asyariff-kafa.workers.dev/health">kesihatan</a>')}
          ${itemMON('', 'Worker papan (papan-worker)', '', ' · <a href="https://papan-worker.asyariff-kafa.workers.dev/api/auth/config">konfigurasi</a>')}
          ${itemMON('', 'GitHub Pages', '', ' · <a href="' + SITE + '/">laman terkini</a>')}
        </ul>
      </section>
      <section id="monitorProgram" class="dash-program" aria-labelledby="monitorProgramTitle">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Kalendar &amp; sorotan</p>
            <h2 class="dash-program__title" id="monitorProgramTitle">Program / Takwim / Sorotan</h2>
          </div>
        </header>
        <p class="mon-note">Sumber data awam: <code>aktiviti.json</code> (${aktiviti ? aktiviti.length : '—'} rekod) · <code>program.json</code> (${program ? program.length : '—'} rekod).</p>
        <ul class="mon-list">
          ${senaraiProgram(aktiviti)}
        </ul>
      </section>
      <section id="monitorLinks" class="dash-program" aria-labelledby="monitorLinksTitle">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Fail luar sistem</p>
            <h2 class="dash-program__title" id="monitorLinksTitle">Pautan fail</h2>
          </div>
        </header>
        <ul class="mon-list">
          ${itemMON('', '<a href="' + SITE + '/dev/motion-lab.html">dev/motion-lab.html</a>')}
          ${itemMON('', '<a href="' + SITE + '/gas-portal/index.html">gas-portal/index.html</a>')}
          ${itemMON('', '<a href="' + SITE + '/gas-portal/akses.html">gas-portal/akses.html</a>')}
          ${itemMON('', '<a href="' + SITE + '/tools/galeri-bahagian.html">tools/galeri-bahagian.html</a>')}
          ${itemMON('', '<a href="' + SITE + '/kafai_as_syariff_studio_vektor_kesan_css_profesional.html">kafai_as_syariff_studio_vektor_kesan_css_profesional.html</a>')}
        </ul>
      </section>
    </div>
  </div>
  <p id="msg" role="status" aria-live="polite"></p>
  <div id="toastHost" class="toast-host" aria-live="polite" aria-atomic="false"></div>
<script>
(function () {
  var b = document.getElementById('sideToggle');
  var s = document.getElementById('papanSide');
  if (b && s) b.addEventListener('click', function () {
    var open = s.classList.toggle('is-open');
    b.setAttribute('aria-expanded', String(open));
  });
})();
</script>
</body>
</html>`;
}
