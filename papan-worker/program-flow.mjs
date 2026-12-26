/* Aliran Kemas Kini Program (Sebelum -> Semasa -> Selepas)
   Dihidangkan oleh papan-worker pada /program-flow selepas semakan sesi. */

const SITE = 'https://kafaiassyariffklgt-edu.github.io/website';

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[c]);
}

export function htmlProgramFlow(user, isAdmin) {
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
  <meta name="description" content="Aliran kemas kini program KAFAI: Sebelum (input laporan), Semasa (semak & jana), Selepas (terbit & sahkan). Halaman staf.">
  <title>Kemas Kini Program</title>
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
      <span><small>KAFAI As-Syariff</small><strong>Kemas Kini Program</strong></span>
    </a>
    <div class="papan-tools">
      <span class="user-chip">${escapeHtml(who)}</span>
      <a class="btn btn--ghost" href="https://papan-worker.asyariff-kafa.workers.dev/monitor">Monitor</a>
      <a class="btn btn--ghost" href="${SITE}/pages/papan.html">Papan KAFA</a>
    </div>
  </header>

  <div class="papan-layout">
    <aside class="papan-side" id="papanSide" aria-label="Navigasi aliran">
      <button id="sideToggle" class="btn btn--ghost side-toggle" type="button" aria-expanded="false" aria-controls="sideNav">Menu aliran</button>
      <nav id="sideNav" class="papan-nav">
        <section class="side-group">
          <h2 class="side-title">Fasa</h2>
          <a class="side-item" href="#sebelum">1 · Sebelum (input)</a>
          <a class="side-item" href="#semasa">2 · Semasa (semak &amp; jana)</a>
          <a class="side-item" href="#selepas">3 · Selepas (terbit)</a>
        </section>
        <section class="side-group">
          <h2 class="side-title">Rujukan</h2>
          <a class="side-item" href="${SITE}/pages/program.html">Halaman Program</a>
          <a class="side-item" href="${SITE}/pages/takwim.html">Halaman Takwim</a>
          <a class="side-item" href="${SITE}/index.html#sorotan">Sorotan</a>
          <a class="side-item" href="https://github.com/kafaiassyariffklgt-edu/website/actions">GitHub Actions</a>
        </section>
      </nav>
    </aside>

    <div class="papan-main">
      <header class="papan-hero">
        <p class="papan-kicker">Staf${isAdmin ? ' · admin' : ''} · aliran kerja</p>
        <h1>Kemas Kini Program</h1>
        <p class="papan-sub">Satu halaman untuk tempatkan keseluruhan aliran: <strong>Sebelum</strong> (input laporan/pengesahan) → <strong>Semasa</strong> (semak &amp; jana data) → <strong>Selepas</strong> (terbit &amp; sahkan).</p>
      </header>

      <section id="sebelum" class="dash-program" aria-labelledby="fasaSebelum">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Fasa 1 · Sebelum</p>
            <h2 class="dash-program__title" id="fasaSebelum">Input laporan / pengesahan</h2>
          </div>
        </header>
        <p class="mon-note">Paste teks laporan, notis atau pengesahan program (satu program per baris: <code>tarikh · tajuk · kategori · kumpulan · status</code>), atau muat fail <code>.txt</code> / <code>.md</code> / <code>.json</code>. Format tarikh: <code>YYYY-MM-DD</code>, <code>DD/MM/YYYY</code>, atau <code>16 November 2026</code>.</p>
        <label class="mon-field" for="pfInput">Bahan mentah
          <textarea id="pfInput" rows="8" placeholder="2027-01-04 · Taklimat Yuran 2027 &amp; Pendaftaran · Mesyuarat · ibu-bapa · disahkan&#10;2027-01-09 · Hari Pertama Persekolahan 2027 · Persekolahan · murid · disahkan"></textarea>
        </label>
        <div class="mon-actions">
          <input id="pfFile" type="file" accept=".txt,.md,.json">
          <button id="pfMuatFail" class="btn btn--ghost" type="button">Muat fail</button>
          <button id="pfEkstrak" class="btn btn--primary" type="button">Ekstrak draf</button>
          <button id="pfMuatSedia" class="btn btn--ghost" type="button">Muat aktiviti.json sedia ada</button>
          <button id="pfTambah" class="btn btn--ghost" type="button">Tambah baris</button>
        </div>
        <div id="pfDraft" class="mon-table-wrap"></div>
      </section>

      <section id="semasa" class="dash-program" aria-labelledby="fasaSemasa">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Fasa 2 · Semasa</p>
            <h2 class="dash-program__title" id="fasaSemasa">Semak, banding &amp; jana data</h2>
          </div>
        </header>
        <p class="mon-note">Banding draf dengan <code>data/aktiviti.json</code> yang sedang hidup, semak tarikh/slug, kemudian jana fail siap untuk disimpan ke repo.</p>
        <div class="mon-actions">
          <button id="pfBanding" class="btn btn--primary" type="button">Banding &amp; semak</button>
          <button id="pfJanaAktiviti" class="btn btn--ghost" type="button">Jana aktiviti.json</button>
          <button id="pfJanaProgram" class="btn btn--ghost" type="button">Jana program.json</button>
        </div>
        <p id="pfRingkasan" class="mon-note" role="status" aria-live="polite">Belum ada semakan.</p>
        <textarea id="pfOutput" class="mon-field" rows="12" readonly placeholder="Fail janaan akan muncul di sini..."></textarea>
        <div class="mon-actions">
          <button id="pfMuatTurun" class="btn btn--ghost" type="button">Muat turun fail</button>
          <button id="pfSalin" class="btn btn--ghost" type="button">Salin JSON</button>
          <button id="pfSalinArahan" class="btn btn--ghost" type="button">Salin arahan penjana</button>
        </div>
        <pre id="pfArahan" class="mon-code"># Selepas gantikan data/aktiviti.json (dan data/program.json):
node tools/bina-statik.mjs
node tools/bina-pangkalan-data.mjs
node tools/bina-konteks.mjs
node tools/bina-sitemap.mjs
python tools/check-site.py</pre>
      </section>

      <section id="selepas" class="dash-program" aria-labelledby="fasaSelepas">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Fasa 3 · Selepas</p>
            <h2 class="dash-program__title" id="fasaSelepas">Terbit &amp; sahkan</h2>
          </div>
        </header>
        <p class="mon-note">Turuti senarai semak ini selepas fail janaan disimpan. <code>bina-statik.mjs</code> wajib dijalankan semula kerana “program seterusnya” bergantung pada tarikh hari ini.</p>
        <label class="mon-check"><input type="checkbox" id="pfC1"> Simpan <code>data/aktiviti.json</code> (sumber kebenaran) dan kemas kini <code>data/program.json</code> (tarikh, tajuk, kategori).</label>
        <label class="mon-check"><input type="checkbox" id="pfC2"> Jalankan 4 penjana + <code>python tools/check-site.py</code> → mesti <strong>0 ralat</strong>.</label>
        <label class="mon-check"><input type="checkbox" id="pfC3"> <code>push.bat "Kemas kini program &lt;tarikh&gt;"</code> → tunggu workflow Pages <em>success</em>.</label>
        <label class="mon-check"><input type="checkbox" id="pfC4"> Sahkan di GitHub Pages: <a href="${SITE}/pages/program.html">Program</a> · <a href="${SITE}/pages/takwim.html">Takwim</a> · <a href="${SITE}/index.html#sorotan">Sorotan</a>.</label>
        <label class="mon-check"><input type="checkbox" id="pfC5"> Sahkan <a href="https://papan-worker.asyariff-kafa.workers.dev/monitor">Monitor Sistem</a> (panel Program) dan data chatbot (terbit semula ~5 minit).</label>
        <div class="mon-actions">
          <a class="btn btn--ghost" href="https://github.com/kafaiassyariffklgt-edu/website/actions">GitHub Actions</a>
          <a class="btn btn--ghost" href="${SITE}/pages/program.html">Program</a>
          <a class="btn btn--ghost" href="https://papan-worker.asyariff-kafa.workers.dev/monitor">Monitor</a>
        </div>
      </section>
    </div>
  </div>
  <p id="msg" role="status" aria-live="polite"></p>
  <div id="toastHost" class="toast-host" aria-live="polite" aria-atomic="false"></div>
<script>
(function () {
  var SITE = '${SITE}';
  var draft = [];
  var failNama = 'aktiviti.json';
  var sedia = [];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function slug(tajuk, tarikh) {
    var s = String(tajuk || '').toLowerCase()
      .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    var y = String(tarikh || '').slice(0, 4);
    if (y && s.indexOf(y) === -1) s += '-' + y;
    return s || 'program-' + y;
  }
  function tukarTarikh(teks) {
    var t = String(teks || '').trim();
    var m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(t);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(t);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    var bulan = { januari: 1, februari: 2, mac: 3, april: 4, mei: 5, jun: 6, julai: 7, ogos: 8, september: 9, oktober: 10, november: 11, disember: 12, january: 1, february: 2, march: 3, may: 5, june: 6, july: 7, august: 8, october: 10, december: 12 };
    m = /^(\d{1,2})\s+([a-zA-Z]+)\s+(\d{4})/.exec(t);
    if (m && bulan[m[2].toLowerCase()]) return m[3] + '-' + ('0' + bulan[m[2].toLowerCase()]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return '';
  }
  function parseBaris(baris) {
    var tarikh = tukarTarikh(baris);
    if (!tarikh) return null;
    var baki = baris.replace(/^\s*\d{1,2}[\/-]\d{1,2}[\/-]\d{2,4}\s*/, '')
      .replace(/^\s*\d{1,2}\s+[A-Za-z]+\s+\d{4}\s*/, '')
      .replace(/^\s*\d{4}-\d{1,2}-\d{1,2}\s*/, '').trim();
    var bahagian = baki.split(/\s*[·|]\s*|\s+-\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var tajuk = bahagian.shift() || '';
    if (!tajuk) return null;
    return {
      tarikh: tarikh, tajuk: tajuk,
      kategori: bahagian[0] || '', kumpulan: bahagian[1] || '',
      status: bahagian[2] || 'disahkan', ringkas: bahagian[3] || '',
      sumber: 'Input staf (laporan/pengesahan).'
    };
  }
  function ekstrak(teks) {
    var t = String(teks || '').trim();
    if (!t) return [];
    if (t.charAt(0) === '[') {
      try {
        var arr = JSON.parse(t);
        if (Array.isArray(arr)) return arr.map(function (x) {
          return {
            tarikh: x.tarikh || '', tajuk: x.tajuk || '', kategori: x.kategori || '',
            kumpulan: x.kumpulan || '', status: x.status || 'disahkan',
            ringkas: x.ringkas || '', sumber: x.sumber || 'Input staf (laporan/pengesahan).'
          };
        });
      } catch (e) {}
    }
    return t.split(/\r?\n/).map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.charAt(0) !== '#'; })
      .map(parseBaris).filter(Boolean);
  }
  function render() {
    var html = '<table class="mon-table"><thead><tr>' +
      '<th>Tarikh</th><th>Tajuk</th><th>Kategori</th><th>Kumpulan</th><th>Status</th><th>Ringkas</th><th></th>' +
      '</tr></thead><tbody>';
    draft.forEach(function (r, i) {
      html += '<tr class="mon-cell">' +
        ['tarikh', 'tajuk', 'kategori', 'kumpulan', 'status', 'ringkas'].map(function (k) {
          return '<td><input data-i="' + i + '" data-k="' + k + '" value="' + esc(r[k]) + '"></td>';
        }).join('') +
        '<td><button class="btn btn--ghost" type="button" data-padam="' + i + '">Padam</button></td></tr>';
    });
    html += '</tbody></table>';
    if (!draft.length) html = '<p class="mon-note">Tiada draf. Paste laporan di atas atau tekan “Muat aktiviti.json sedia ada”.</p>';
    $('pfDraft').innerHTML = html;
  }
  function setRingkasan(t) { $('pfRingkasan').textContent = t; }
  function muatTurun(nama, isi) {
    var blob = new Blob([isi], { type: 'application/json;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob); a.download = nama;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(a.href); }, 1000);
  }
  function salin(teks) {
    if (navigator.clipboard) navigator.clipboard.writeText(teks).then(function () { setRingkasan('Disalin ke papan keratan.'); });
    else setRingkasan('Clipboard tidak tersedia; guna butang Muat turun.');
  }
  function binaAktiviti() {
    var asas = sedia.length ? sedia : [];
    var mengikutSlug = {};
    asas.forEach(function (x) { if (x.slug) mengikutSlug[x.slug] = x; });
    var n = Math.max.apply(null, [0].concat(asas.map(function (x) { return Number(x.id) || 0; })));
    var keluar = draft.map(function (r) {
      var sl = r.slug || slug(r.tajuk, r.tarikh);
      var lama = mengikutSlug[sl] || {};
      n += 1;
      var o = {
        id: lama.id || n, slug: sl, tarikh: r.tarikh, tajuk: r.tajuk,
        kategori: r.kategori || lama.kategori || '',
        kumpulan: r.kumpulan || lama.kumpulan || '',
        status: r.status || lama.status || 'disahkan',
        ringkas: r.ringkas || lama.ringkas || '',
        caption: lama.caption || '',
        sumber: r.sumber || lama.sumber || 'Input staf (laporan/pengesahan).',
        folder: lama.folder || sl
      };
      if (lama.laporan) o.laporan = lama.laporan;
      if (lama.gambar) o.gambar = lama.gambar;
      return o;
    });
    return JSON.stringify(keluar, null, 2);
  }
  function binaProgram() {
    return JSON.stringify(draft.map(function (r, i) {
      return { id: i + 1, tarikh: r.tarikh, tajuk: r.tajuk, kategori: r.kategori || '' };
    }), null, 2);
  }
  $('pfDraft').addEventListener('input', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.i != null) draft[Number(el.dataset.i)][el.dataset.k] = el.value;
  });
  $('pfDraft').addEventListener('click', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.padam != null) {
      draft.splice(Number(el.dataset.padam), 1); render();
    }
  });
  $('pfMuatFail').addEventListener('click', function () {
    var f = $('pfFile').files[0];
    if (!f) { setRingkasan('Pilih fail dahulu.'); return; }
    var rd = new FileReader();
    rd.onload = function () { $('pfInput').value = String(rd.result || ''); setRingkasan('Fail dimuat: ' + f.name); };
    rd.readAsText(f);
  });
  $('pfEkstrak').addEventListener('click', function () {
    draft = ekstrak($('pfInput').value); render();
    setRingkasan('Diekstrak: ' + draft.length + ' baris draf. Semak sebelum jana.');
  });
  $('pfMuatSedia').addEventListener('click', function () {
    fetch(SITE + '/data/aktiviti.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (arr) {
        sedia = arr;
        draft = arr.map(function (x) {
          return { tarikh: x.tarikh || '', tajuk: x.tajuk || '', kategori: x.kategori || '',
            kumpulan: x.kumpulan || '', status: x.status || '', ringkas: x.ringkas || '',
            sumber: x.sumber || '', slug: x.slug || '' };
        });
        render(); setRingkasan('Dimuat ' + arr.length + ' rekod sedia ada dari aktiviti.json.');
      })
      .catch(function () { setRingkasan('Gagal memuat aktiviti.json dari laman.'); });
  });
  $('pfTambah').addEventListener('click', function () {
    draft.push({ tarikh: '', tajuk: '', kategori: '', kumpulan: '', status: 'disahkan', ringkas: '', sumber: '' });
    render();
  });
  $('pfBanding').addEventListener('click', function () {
    fetch(SITE + '/data/aktiviti.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (arr) {
        sedia = arr;
        var lama = {}, dup = {}, ralat = 0;
        arr.forEach(function (x) { lama[x.slug] = x; });
        draft.forEach(function (r) {
          var sl = r.slug || slug(r.tajuk, r.tarikh);
          if (!/^\d{4}-\d{2}-\d{2}$/.test(r.tarikh) || !r.tajuk) ralat += 1;
          if (dup[sl]) ralat += 1; dup[sl] = true;
        });
        var baru = draft.filter(function (r) { return !lama[r.slug || slug(r.tajuk, r.tarikh)]; }).length;
        setRingkasan('Sedia ada: ' + arr.length + ' · Draf: ' + draft.length + ' · Baharu: ' + baru +
          ' · Kemas kini: ' + (draft.length - baru) + ' · Ralat tarikh/tajuk/slug: ' + ralat);
      })
      .catch(function () { setRingkasan('Gagal memuat aktiviti.json untuk perbandingan.'); });
  });
  $('pfJanaAktiviti').addEventListener('click', function () {
    if (!draft.length) { setRingkasan('Tiada draf untuk dijana.'); return; }
    failNama = 'aktiviti.json'; $('pfOutput').value = binaAktiviti();
    setRingkasan('aktiviti.json dijana (' + draft.length + ' rekod). Muat turun / salin, kemudian ikut Fasa 3.');
  });
  $('pfJanaProgram').addEventListener('click', function () {
    if (!draft.length) { setRingkasan('Tiada draf untuk dijana.'); return; }
    failNama = 'program.json'; $('pfOutput').value = binaProgram();
    setRingkasan('program.json dijana (' + draft.length + ' rekod ringkas).');
  });
  $('pfMuatTurun').addEventListener('click', function () {
    var isi = $('pfOutput').value;
    if (!isi) { setRingkasan('Jana fail dahulu.'); return; }
    muatTurun(failNama, isi);
  });
  $('pfSalin').addEventListener('click', function () { salin($('pfOutput').value); });
  $('pfSalinArahan').addEventListener('click', function () { salin($('pfArahan').textContent); });
  var b = $('sideToggle'), s = $('papanSide');
  if (b && s) b.addEventListener('click', function () {
    b.setAttribute('aria-expanded', String(s.classList.toggle('is-open')));
  });
})();
</script>
</body>
</html>`;
}
