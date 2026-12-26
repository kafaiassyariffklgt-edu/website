/* monitor-web — halaman Monitor Sistem (staf/admin) di sebalik Cloudflare Access.
   Akses hanya dibenarkan jika Cloudflare Access telah mengesahkan permintaan
   (header Cf-Access-Jwt-Assertion hadir). Tanpa Access, worker memulangkan 403. */

const SITE = 'https://kafaiassyariffklgt-edu.github.io/website';

const HTML = `<!doctype html>
<html lang="ms">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="${SITE}/assets/img/favicon-kafa.png" sizes="64x64" type="image/png">
  <meta name="robots" content="noindex">
  <meta name="description" content="Monitor sistem KAFAI: status pelayan tempatan, worker Cloudflare dan GitHub Pages, serta pautan ke fail luar sistem. Halaman staf.">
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
      <span id="monitorUser" class="user-chip" hidden></span>
      <a class="btn btn--ghost" href="${SITE}/pages/papan.html">Papan KAFA</a>
      <a class="btn btn--ghost" href="${SITE}/index.html">Laman utama</a>
    </div>
  </header>

  <div class="papan-layout">
    <div class="papan-main">
      <header class="papan-hero">
        <p class="papan-kicker">Staf</p>
        <h1 id="monitorTitle">Monitor Sistem</h1>
        <p class="papan-sub">Status sistem KAFAI dan fail luar sistem. Kandungan ini hanya dipaparkan selepas log masuk.</p>
      </header>
      <section id="monitorGate" class="gate" hidden>
        <p class="gate__title">Kandungan staf</p>
        <p class="gate__text">Halaman ini untuk staf dan admin yang dilantik. Sila log masuk melalui Papan KAFA untuk melihat status sistem dan pautan fail.</p>
        <a id="monitorGateLogin" class="btn btn--primary" href="${SITE}/pages/papan.html?login=1">Log masuk</a>
      </section>
      <section id="monitorStatus" class="dash-program" aria-labelledby="monitorStatusTitle">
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
      <section id="monitorLinks" class="dash-program" aria-labelledby="monitorLinksTitle">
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

<script>
(function () {
  var TEMPATAN = ['localhost', '127.0.0.1', '[::1]', '::1'].indexOf(location.hostname) !== -1;
  var API = TEMPATAN ? 'http://127.0.0.1:8787' : 'https://papan-worker.asyariff-kafa.workers.dev';
  var gate = document.getElementById('monitorGate');
  var status = document.getElementById('monitorStatus');
  var links = document.getElementById('monitorLinks');
  var userChip = document.getElementById('monitorUser');
  function setGate(open, user) {
    if (gate) gate.hidden = open;
    if (status) status.hidden = !open;
    if (links) links.hidden = !open;
    if (userChip) {
      userChip.hidden = !open;
      if (open && user) userChip.textContent = '@' + user.username + (user.role === 'admin' ? ' · admin' : '');
    }
  }
  function token() {
    try { return localStorage.getItem('papan_session') || ''; } catch (e) { return ''; }
  }
  function sahkan() {
    var t = token();
    if (!t) { setGate(false); return; }
    fetch(API + '/api/auth/me', { headers: { Authorization: 'Bearer ' + t } })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (d) { setGate(Boolean(d && d.user), d && d.user); })
      .catch(function () { setGate(false); });
  }
  setGate(false);
  sahkan();
  window.addEventListener('storage', function (e) { if (e.key === 'papan_session') sahkan(); });
  window.addEventListener('focus', sahkan);
})();
</script>
</body>
</html>`;

const HEADERS = {
  'content-type': 'text/html; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
  'x-frame-options': 'DENY',
  'referrer-policy': 'no-referrer',
  'content-security-policy':
    "default-src 'self' https://kafaiassyariffklgt-edu.github.io https://papan-worker.asyariff-kafa.workers.dev http://127.0.0.1:8787; " +
    "style-src 'self' https://kafaiassyariffklgt-edu.github.io 'unsafe-inline'; " +
    "script-src 'unsafe-inline'; " +
    "img-src 'self' https://kafaiassyariffklgt-edu.github.io data:; " +
    "frame-ancestors 'none'"
};

export default {
  async fetch(request) {
    const url = new URL(request.url);
    if (url.pathname === '/health') {
      return new Response(JSON.stringify({ ok: true, access: Boolean(request.headers.get('Cf-Access-Jwt-Assertion')) }), {
        headers: { 'content-type': 'application/json', 'cache-control': 'no-store' }
      });
    }
    // Cloudflare Access menyuntik header ini selepas polisi dibenarkan.
    if (!request.headers.get('Cf-Access-Jwt-Assertion')) {
      return new Response('Akses ditolak. Halaman ini dilindungi Cloudflare Access.', {
        status: 403,
        headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' }
      });
    }
    return new Response(HTML, { headers: HEADERS });
  }
};
