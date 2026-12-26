/* monitor.js — pintu halaman Monitor Sistem (staf/admin sahaja).
   Gate kandungan sehingga sesi papan disahkan melalui /api/auth/me.
   Sesi dikongsi dengan papan.html melalui localStorage 'papan_session'. */
(function () {
  var TEMPATAN = ['localhost', '127.0.0.1', '[::1]', '::1'].indexOf(location.hostname) !== -1;
  var API = TEMPATAN ? 'http://127.0.0.1:8787' : 'https://papan-worker.asyariff-kafa.workers.dev';
  var gate = document.getElementById('monitorGate');
  var status = document.getElementById('monitorStatus');
  var links = document.getElementById('monitorLinks');
  var btn = document.getElementById('monitorGateLogin');
  var userChip = document.getElementById('monitorUser');

  function setGate(open, user) {
    if (gate) gate.hidden = open;
    if (status) status.hidden = !open;
    if (links) links.hidden = !open;
    if (userChip) {
      userChip.hidden = !open;
      if (open && user) {
        userChip.textContent = '@' + user.username + (user.role === 'admin' ? ' · admin' : '');
      }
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

  if (btn) {
    btn.addEventListener('click', function () {
      location.href = 'pages/papan.html?login=1';
    });
  }

  window.addEventListener('storage', function (e) {
    if (e.key === 'papan_session') sahkan();
  });
  window.addEventListener('focus', sahkan);
})();
