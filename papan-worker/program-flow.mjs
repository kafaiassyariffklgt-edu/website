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
    ? '@' + user.username + (user.role === 'admin' ? ' · admin' : ' · GPK')
    : 'admin-key';
  return `<!doctype html>
<html lang="ms">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <link rel="icon" href="${SITE}/assets/img/favicon-kafa.png" sizes="64x64" type="image/png">
  <meta name="robots" content="noindex">
  <meta name="description" content="Aliran kemas kini program KAFAI: Sebelum (isi borang/paste laporan), Semasa (semak &amp; jana), Selepas (terbit &amp; sahkan). Halaman staf.">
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
          <a class="side-item" href="#sebelum">1 · Sebelum (isi / paste)</a>
          <a class="side-item" href="#semasa">2 · Semasa (semak &amp; terbit)</a>
          <a class="side-item" href="#selepas">3 · Selepas (sahkan)</a>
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
        <p class="papan-kicker">Staf${isAdmin ? ' · GPK/admin' : ''} · aliran kerja</p>
        <h1>Kemas Kini Program</h1>
        <p class="papan-sub">Satu halaman untuk <strong>Sebelum</strong> (isi borang / paste laporan) → <strong>Semasa</strong> (semak, hantar draf, terbit) → <strong>Selepas</strong> (sahkan di laman). Tak perlu coding.</p>
      </header>

      <section id="sebelum" class="dash-program" aria-labelledby="fasaSebelum">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Fasa 1 · Sebelum</p>
            <h2 class="dash-program__title" id="fasaSebelum">Isi program atau paste laporan</h2>
          </div>
        </header>
        <p class="mon-note"><strong>Cara A — Program baharu:</strong> tekan <em>+ Tambah program</em> dan isi ruang yang disediakan. <strong>Cara B — Kemas kini program sedia ada:</strong> pilih program daripada senarai, ubah medan yang perlu. <strong>Cara C — Tampal laporan:</strong> paste laporan/pengesahan satu program per baris, atau muat fail <code>.txt</code> / <code>.md</code> / <code>.json</code>, kemudian tekan <em>Ekstrak draf</em>.</p>
        <div class="mon-actions">
          <button id="pfTambahBorang" class="btn btn--primary" type="button">+ Tambah program</button>
          <label class="mon-field" for="pfPilihSedia" style="margin:0;flex:1;min-width:240px">Kemas kini program sedia ada
            <select id="pfPilihSedia"><option value="">— Pilih program —</option></select>
          </label>
          <button id="pfMuatSedia" class="btn btn--ghost" type="button">Muat semula senarai</button>
        </div>
        <div id="pfDraft" class="mon-list" style="margin-top:0.65rem"></div>
        <label class="mon-field" for="pfInput">Atau paste laporan / pengesahan di sini
          <textarea id="pfInput" rows="6" placeholder="2027-01-04 · Taklimat Yuran 2027 &amp; Pendaftaran · Mesyuarat · ibu-bapa · disahkan&#10;2027-01-09 · Hari Pertama Persekolahan 2027 · Persekolahan · murid · disahkan"></textarea>
        </label>
        <div class="mon-actions">
          <input id="pfFile" type="file" accept=".txt,.md,.json">
          <button id="pfMuatFail" class="btn btn--ghost" type="button">Muat fail</button>
          <button id="pfEkstrak" class="btn btn--ghost" type="button">Ekstrak draf</button>
        </div>
        <label class="mon-field" for="pfNota">Nota ringkas untuk draf
          <input id="pfNota" maxlength="300" placeholder="cth. Kemas kini takwim Januari 2027">
        </label>
        <div class="mon-actions">
          <button id="pfHantarDraf" class="btn btn--primary" type="button">Hantar draf untuk semakan</button>
        </div>
      </section>

      <section id="semasa" class="dash-program" aria-labelledby="fasaSemasa">
        <header class="dash-program__head">
          <div>
            <p class="dash-program__kicker">Fasa 2 · Semasa</p>
            <h2 class="dash-program__title" id="fasaSemasa">Semak draf &amp; terbit</h2>
          </div>
        </header>
        <p class="mon-note">Semak draf yang dihantar, banding dengan data sedia ada, kemudian ${isAdmin ? '<strong>tekan “Terbit satu klik”</strong> — sistem akan gabung dengan data sedia ada (program baharu dicipta foldernya, program sedia ada dikemas kini), jana fail, semak &amp; push sendiri.' : 'minta GPK/admin menekan “Terbit satu klik”.'}</p>
        <div class="mon-actions">
          <button id="pfMuatDraf" class="btn btn--ghost" type="button">Muat senarai draf</button>
          <button id="pfBanding" class="btn btn--ghost" type="button">Banding &amp; semak draf ini</button>
          <button id="pfJanaAktiviti" class="btn btn--ghost" type="button">Jana aktiviti.json</button>
          <button id="pfJanaProgram" class="btn btn--ghost" type="button">Jana program.json</button>
        </div>
        <p id="pfRingkasan" class="mon-note" role="status" aria-live="polite">Belum ada semakan.</p>
        <p id="pfStatusActions" class="mon-note" role="status" aria-live="polite"></p>
        <div id="pfDrafList" class="mon-list"></div>
        ${isAdmin ? '<div class="mon-actions"><button id="pfTerbit" class="btn btn--primary" type="button">Terbit satu klik (GPK/admin)</button></div>' : ''}
        <textarea id="pfOutput" class="mon-field" rows="10" readonly placeholder="Pratonton draf yang dihantar (sistem akan gabung dengan data sedia ada semasa terbit)..."></textarea>
        <div class="mon-actions">
          <button id="pfMuatTurun" class="btn btn--ghost" type="button">Muat turun fail</button>
          <button id="pfSalin" class="btn btn--ghost" type="button">Salin JSON</button>
        </div>
        <pre id="pfArahan" class="mon-code"># Jika terbit satu klik digunakan, langkah ini automatik oleh GitHub Actions:
node tools/terbit-program.mjs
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
            <h2 class="dash-program__title" id="fasaSelepas">Sahkan di laman</h2>
          </div>
        </header>
        <p class="mon-note">Selepas <em>Terbit satu klik</em>, GitHub Actions menjana semua fail, semak laman (<code>0 ralat</code>), commit &amp; push, kemudian GitHub Pages membina semula secara automatik.</p>
        <label class="mon-check"><input type="checkbox" id="pfC1"> Workflow <em>Terbit Program</em> &amp; <em>pages build and deployment</em> → <strong>success</strong>.</label>
        <label class="mon-check"><input type="checkbox" id="pfC2"> Sahkan <a href="${SITE}/pages/program.html">Program</a> · <a href="${SITE}/pages/takwim.html">Takwim</a> · <a href="${SITE}/index.html#sorotan">Sorotan</a> di GitHub Pages.</label>
        <label class="mon-check"><input type="checkbox" id="pfC3"> Sahkan <a href="https://papan-worker.asyariff-kafa.workers.dev/monitor">Monitor Sistem</a> (panel Program) memaparkan data baharu.</label>
        <label class="mon-check"><input type="checkbox" id="pfC4"> Chatbot &amp; carian mengambil data baharu (~5 minit).</label>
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
  var API = 'https://papan-worker.asyariff-kafa.workers.dev';
  var ADMIN = ${isAdmin ? 'true' : 'false'};
  var draft = [];
  var senaraiDraf = [];
  var draftId = '';
  var failNama = 'aktiviti.json';
  var sedia = [];
  var KATEGORI = ['Majlis', 'Mesyuarat', 'Persekolahan', 'Kokurikulum', 'Latihan', 'Lawatan', 'Sambutan', 'Lain-lain'];
  var KUMPULAN = ['murid', 'guru-kakitangan', 'ibu-bapa', 'jemaah', 'umum'];
  var STATUS = ['disahkan', 'cadangan', 'dibatalkan'];

  function $(id) { return document.getElementById(id); }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function token() { try { return localStorage.getItem('papan_session') || ''; } catch (e) { return ''; } }
  function pilihan(senarai, nilai) {
    return senarai.map(function (v) {
      return '<option value="' + esc(v) + '"' + (String(nilai || '') === v ? ' selected' : '') + '>' + esc(v) + '</option>';
    }).join('');
  }
  function slug(tajuk, tarikh) {
    var s = String(tajuk || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);
    var y = String(tarikh || '').slice(0, 4);
    if (y && s.indexOf(y) === -1) s += '-' + y;
    return s || 'program-' + y;
  }
  function tukarTarikh(teks) {
    var t = String(teks || '').trim();
    var m = /^(\\d{4})-(\\d{1,2})-(\\d{1,2})/.exec(t);
    if (m) return m[1] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[3]).slice(-2);
    m = /^(\\d{1,2})\\/(\\d{1,2})\\/(\\d{4})/.exec(t);
    if (m) return m[3] + '-' + ('0' + m[2]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    var bulan = { januari: 1, februari: 2, mac: 3, april: 4, mei: 5, jun: 6, julai: 7, ogos: 8, september: 9, oktober: 10, november: 11, disember: 12, january: 1, february: 2, march: 3, may: 5, june: 6, july: 7, august: 8, october: 10, december: 12 };
    m = /^(\\d{1,2})\\s+([a-zA-Z]+)\\s+(\\d{4})/.exec(t);
    if (m && bulan[m[2].toLowerCase()]) return m[3] + '-' + ('0' + bulan[m[2].toLowerCase()]).slice(-2) + '-' + ('0' + m[1]).slice(-2);
    return '';
  }
  function parseBaris(baris) {
    var tarikh = tukarTarikh(baris);
    if (!tarikh) return null;
    var baki = baris.replace(/^\\s*\\d{1,2}[\\/-]\\d{1,2}[\\/-]\\d{2,4}\\s*/, '')
      .replace(/^\\s*\\d{1,2}\\s+[A-Za-z]+\\s+\\d{4}\\s*/, '')
      .replace(/^\\s*\\d{4}-\\d{1,2}-\\d{1,2}\\s*/, '').trim();
    var bahagian = baki.split(/\\s*[·|]\\s*|\\s+-\\s+/).map(function (x) { return x.trim(); }).filter(Boolean);
    var tajuk = bahagian.shift() || '';
    if (!tajuk) return null;
    return {
      tarikh: tarikh, tajuk: tajuk,
      kategori: bahagian[0] || 'Lain-lain', kumpulan: bahagian[1] || 'murid',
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
          return { tarikh: x.tarikh || '', tajuk: x.tajuk || '', kategori: x.kategori || 'Lain-lain',
            kumpulan: x.kumpulan || 'murid', status: x.status || 'disahkan',
            ringkas: x.ringkas || '', sumber: x.sumber || 'Input staf (laporan/pengesahan).' };
        });
      } catch (e) {}
    }
    return t.split(/\\r?\\n/).map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.charAt(0) !== '#'; })
      .map(parseBaris).filter(Boolean);
  }
  function slugBaris(r) { return r.slug || slug(r.tajuk, r.tarikh); }
  function adalahSedia(r) {
    var sl = slugBaris(r);
    return sedia.some(function (x) { return x && x.slug === sl; });
  }
  function tarikhSah(s) {
    if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(String(s || ''))) return false;
    var a = String(s).split('-').map(Number);
    var dt = new Date(Date.UTC(a[0], a[1] - 1, a[2]));
    return dt.getUTCFullYear() === a[0] && dt.getUTCMonth() === a[1] - 1 && dt.getUTCDate() === a[2];
  }
  function ralatDraf() {
    if (!draft.length) return 'Tiada program dalam draf.';
    var wujudSedia = {};
    sedia.forEach(function (x) { if (x && x.slug) wujudSedia[x.slug] = true; });
    var dilihat = {};
    for (var i = 0; i < draft.length; i += 1) {
      var r = draft[i] || {};
      if (!tarikhSah(r.tarikh) || !String(r.tajuk || '').trim()) {
        return 'Baris ' + (i + 1) + ': tarikh (YYYY-MM-DD yang sah) dan tajuk wajib diisi.';
      }
      var sl = slugBaris(r);
      if (dilihat[sl]) return 'Baris ' + (i + 1) + ': slug sama dengan baris ' + dilihat[sl] + ' (' + sl + ').';
      dilihat[sl] = i + 1;
      if (!r.slug && wujudSedia[sl]) {
        return 'Baris ' + (i + 1) + ': program ini sudah wujud (' + sl + '). Guna senarai "Kemas kini program sedia ada".';
      }
    }
    return '';
  }
  function render() {
    var html = '';
    draft.forEach(function (r, i) {
      html += '<div class="mon-item" style="display:grid;gap:0.45rem">' +
        '<div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center">' +
        '<strong>Program ' + (i + 1) + '</strong>' +
        '<span class="mon-item__meta">' + (adalahSedia(r) ? 'Kemas kini sedia ada · ' + esc(slugBaris(r)) : 'Program baharu') + '</span>' +
        '<button class="btn btn--ghost" type="button" data-padam="' + i + '">Padam</button></div>' +
        '<div style="display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:0.45rem">' +
        '<label class="mon-field" style="margin:0">Tarikh<input type="date" data-i="' + i + '" data-k="tarikh" value="' + esc(r.tarikh || '') + '"></label>' +
        '<label class="mon-field" style="margin:0">Tajuk<input type="text" data-i="' + i + '" data-k="tajuk" value="' + esc(r.tajuk || '') + '" placeholder="Nama program"></label>' +
        '<label class="mon-field" style="margin:0">Kategori<select data-i="' + i + '" data-k="kategori">' + pilihan(KATEGORI.concat(r.kategori && KATEGORI.indexOf(r.kategori) === -1 ? [r.kategori] : []), r.kategori) + '</select></label>' +
        '<label class="mon-field" style="margin:0">Kumpulan<select data-i="' + i + '" data-k="kumpulan">' + pilihan(KUMPULAN.concat(r.kumpulan && KUMPULAN.indexOf(r.kumpulan) === -1 ? [r.kumpulan] : []), r.kumpulan) + '</select></label>' +
        '<label class="mon-field" style="margin:0">Status<select data-i="' + i + '" data-k="status">' + pilihan(STATUS.concat(r.status && STATUS.indexOf(r.status) === -1 ? [r.status] : []), r.status) + '</select></label>' +
        '<label class="mon-field" style="margin:0">Ringkas<input type="text" data-i="' + i + '" data-k="ringkas" value="' + esc(r.ringkas || '') + '" placeholder="Nota ringkas"></label>' +
        '</div></div>';
    });
    if (!draft.length) html = '<p class="mon-note">Tiada draf. Tekan “+ Tambah program”, atau paste laporan / muat data sedia ada.</p>';
    $('pfDraft').innerHTML = html;
  }
  function setRingkasan(t) { $('pfRingkasan').textContent = t; }
  function api(path, kaedah, body) {
    var h = { Authorization: 'Bearer ' + token(), 'Content-Type': 'application/json' };
    return fetch(API + path, { method: kaedah, headers: h, body: body ? JSON.stringify(body) : undefined })
      .then(function (r) { return r.json().then(function (j) { return { status: r.status, data: j }; }); });
  }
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
      for (var k in lama) if (['laporan', 'gambar', 'masa', 'lokasi'].indexOf(k) !== -1) o[k] = lama[k];
      return o;
    });
    return JSON.stringify(keluar, null, 2);
  }
  function binaProgram() {
    return JSON.stringify(draft.map(function (r, i) {
      return { id: i + 1, tarikh: r.tarikh, tajuk: r.tajuk, kategori: r.kategori || '' };
    }), null, 2);
  }
  function isiPilihanSedia() {
    var sel = $('pfPilihSedia');
    if (!sel) return;
    var dipilih = sel.value;
    var html = '<option value="">— Pilih program —</option>';
    sedia.slice().sort(function (a, b) {
      return String((b && b.tarikh) || '').localeCompare(String((a && a.tarikh) || ''));
    }).forEach(function (x) {
      if (!x || !x.slug) return;
      html += '<option value="' + esc(x.slug) + '">' + esc((x.tarikh || '') + ' · ' + (x.tajuk || x.slug)) + '</option>';
    });
    sel.innerHTML = html;
    if (dipilih) sel.value = dipilih;
  }
  function muatSedia() {
    return fetch(SITE + '/data/aktiviti.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (arr) {
        sedia = Array.isArray(arr) ? arr : [];
        isiPilihanSedia();
        render();
        return sedia;
      });
  }
  function paparDraf() {
    var box = $('pfDrafList');
    if (!senaraiDraf.length) { box.innerHTML = '<p class="mon-note">Tiada draf disimpan lagi.</p>'; return; }
    box.innerHTML = senaraiDraf.map(function (d) {
      return '<div class="mon-item"><span class="mon-item__date">' + esc(String(d.created_at || '').slice(0, 10)) + '</span>' +
        '<strong>' + esc(d.status) + ' · ' + esc(d.nota || 'Draf program') + '</strong>' +
        '<span class="mon-item__meta">' + esc(d.created_by) + ' · ' + (d.payload || []).length + ' program</span>' +
        '<button class="btn btn--ghost" type="button" data-muatdraf="' + esc(d.id) + '">Muat</button>' +
        (ADMIN && d.status !== 'diterbitkan' ? '<button class="btn btn--primary" type="button" data-terbitdraf="' + esc(d.id) + '">Terbit draf ini</button>' : '') +
        '</div>';
    }).join('');
  }
  function kemasKiniMedan(e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.i != null) draft[Number(el.dataset.i)][el.dataset.k] = el.value;
  }
  $('pfDraft').addEventListener('input', kemasKiniMedan);
  $('pfDraft').addEventListener('change', kemasKiniMedan);
  $('pfDraft').addEventListener('click', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.padam != null) { draft.splice(Number(el.dataset.padam), 1); render(); }
  });
  function sahkanStatusActions() {
    var box = $('pfStatusActions');
    var cubaan = 0;
    function semak() {
      cubaan += 1;
      api('/api/program/status', 'GET')
        .then(function (res) {
          if (!res.data.run) { box.textContent = 'Status Actions: belum ada larian.'; return; }
          var r = res.data.run;
          var mesej = 'GitHub Actions · ' + r.status + (r.conclusion ? ' (' + r.conclusion + ')' : '');
          var a = document.createElement('a');
          a.href = r.html_url; a.target = '_blank'; a.rel = 'noopener noreferrer';
          a.textContent = 'Lihat larian';
          box.textContent = mesej + ' · ';
          box.appendChild(a);
          if ((r.status === 'in_progress' || r.status === 'queued') && cubaan < 18) setTimeout(semak, 10000);
        })
        .catch(function () { box.textContent = 'Tidak dapat menyemak status Actions.'; });
    }
    semak();
  }
  function terbitSekarang(payload, idDraf) {
    api('/api/program/terbit', 'POST', { draft_id: idDraf || '', payload: payload, nota: $('pfNota').value.trim() })
      .then(function (res) {
        if (!res.data.ok) { setRingkasan('Ralat: ' + (res.data.error || res.status)); return; }
        setRingkasan(res.data.mesej);
        sahkanStatusActions();
      })
      .catch(function () { setRingkasan('Gagal menghantar terbitan.'); });
  }
  $('pfDrafList').addEventListener('click', function (e) {
    var el = e.target;
    if (el && el.dataset && el.dataset.terbitdraf) {
      var pilih = senaraiDraf.filter(function (x) { return x.id === el.dataset.terbitdraf; })[0];
      if (!pilih) return;
      draft = (pilih.payload || []).map(function (x) {
        return { tarikh: x.tarikh || '', tajuk: x.tajuk || '', kategori: x.kategori || 'Lain-lain',
          kumpulan: x.kumpulan || 'murid', status: x.status || 'disahkan', ringkas: x.ringkas || '',
          sumber: x.sumber || '', slug: x.slug || '' };
      });
      draftId = pilih.id;
      render();
      var ralat = ralatDraf();
      if (ralat) { setRingkasan(ralat); return; }
      var payload = null;
      try { payload = JSON.parse(binaAktiviti()); } catch (err) {}
      if (payload && payload.length) terbitSekarang(payload, pilih.id);
      return;
    }
    if (el && el.dataset && el.dataset.muatdraf) {
      var d = senaraiDraf.filter(function (x) { return x.id === el.dataset.muatdraf; })[0];
      if (d) {
        draft = (d.payload || []).map(function (x) {
          return { tarikh: x.tarikh || '', tajuk: x.tajuk || '', kategori: x.kategori || 'Lain-lain',
            kumpulan: x.kumpulan || 'murid', status: x.status || 'disahkan', ringkas: x.ringkas || '',
            sumber: x.sumber || '', slug: x.slug || '' };
        });
        draftId = d.id;
        render(); setRingkasan('Draf dimuat: ' + draft.length + ' program. Semak sebelum terbit.');
      }
    }
  });
  $('pfTambahBorang').addEventListener('click', function () {
    draft.push({ tarikh: '', tajuk: '', kategori: 'Majlis', kumpulan: 'murid', status: 'disahkan', ringkas: '', sumber: 'Input staf (laporan/pengesahan).' });
    draftId = ''; render();
  });
  $('pfMuatFail').addEventListener('click', function () {
    var f = $('pfFile').files[0];
    if (!f) { setRingkasan('Pilih fail dahulu.'); return; }
    var rd = new FileReader();
    rd.onload = function () { $('pfInput').value = String(rd.result || ''); setRingkasan('Fail dimuat: ' + f.name); };
    rd.readAsText(f);
  });
  $('pfEkstrak').addEventListener('click', function () {
    draft = draft.concat(ekstrak($('pfInput').value)); render();
    setRingkasan('Diekstrak: ' + draft.length + ' program keseluruhan. Semak sebelum hantar/terbit.');
  });
  $('pfMuatSedia').addEventListener('click', function () {
    muatSedia()
      .then(function () { setRingkasan('Senarai ' + sedia.length + ' program sedia ada dimuat semula.'); })
      .catch(function () { setRingkasan('Gagal memuat aktiviti.json dari laman.'); });
  });
  $('pfPilihSedia').addEventListener('change', function () {
    var slugDipilih = this.value;
    if (!slugDipilih) return;
    var x = sedia.filter(function (i) { return i && i.slug === slugDipilih; })[0];
    this.value = '';
    if (!x) return;
    var wujud = draft.some(function (r) { return slugBaris(r) === x.slug; });
    if (wujud) {
      setRingkasan('Program "' + (x.tajuk || x.slug) + '" sudah ada dalam senarai draf di bawah.');
      return;
    }
    draftId = '';
    draft.push({
      tarikh: x.tarikh || '', tajuk: x.tajuk || '', kategori: x.kategori || 'Lain-lain',
      kumpulan: x.kumpulan || 'murid', status: x.status || 'disahkan',
      ringkas: x.ringkas || '', sumber: x.sumber || '', slug: x.slug || ''
    });
    render();
    setRingkasan('Program sedia ada dimuatkan ke draf: ' + (x.tajuk || x.slug) + '. Ubah medan, kemudian Hantar draf atau Terbit.');
  });
  $('pfHantarDraf').addEventListener('click', function () {
    var ralat = ralatDraf();
    if (ralat) { setRingkasan(ralat); return; }
    api('/api/program/draft', 'POST', { payload: draft, nota: $('pfNota').value.trim() })
      .then(function (res) {
        if (!res.data.ok) { setRingkasan('Ralat: ' + (res.data.error || res.status)); return; }
        draftId = res.data.id;
        setRingkasan('Draf dihantar (' + res.data.bilangan + ' program). GPK/admin boleh semak & terbit di Fasa 2.');
      })
      .catch(function () { setRingkasan('Gagal menghantar draf. Semak sesi log masuk.'); });
  });
  $('pfMuatDraf').addEventListener('click', function () {
    api('/api/program/draft', 'GET')
      .then(function (res) {
        if (!res.data.drafts) { setRingkasan('Ralat: ' + (res.data.error || res.status)); return; }
        senaraiDraf = res.data.drafts; paparDraf();
        setRingkasan('Dimuat ' + senaraiDraf.length + ' draf dari papan-db.');
      })
      .catch(function () { setRingkasan('Gagal memuat draf.'); });
  });
  $('pfBanding').addEventListener('click', function () {
    fetch(SITE + '/data/aktiviti.json', { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (arr) {
        sedia = arr;
        isiPilihanSedia();
        render();
        var lama = {}, dup = {}, ralat = 0;
        arr.forEach(function (x) { lama[x.slug] = x; });
        draft.forEach(function (r) {
          var sl = r.slug || slug(r.tajuk, r.tarikh);
          if (!/^\\d{4}-\\d{2}-\\d{2}$/.test(r.tarikh) || !r.tajuk) ralat += 1;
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
    setRingkasan('aktiviti.json dijana (' + draft.length + ' rekod).');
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
  var btnTerbit = $('pfTerbit');
  if (btnTerbit) btnTerbit.addEventListener('click', function () {
    var ralat = ralatDraf();
    if (ralat) { setRingkasan(ralat); return; }
    var payload = null;
    try { payload = JSON.parse(binaAktiviti()); } catch (e) {}
    if (!payload || !payload.length) { setRingkasan('Tiada program untuk diterbitkan.'); return; }
    terbitSekarang(payload, draftId);
  });
  var b = $('sideToggle'), s = $('papanSide');
  if (b && s) b.addEventListener('click', function () {
    b.setAttribute('aria-expanded', String(s.classList.toggle('is-open')));
  });
  muatSedia().catch(function () {
    setRingkasan('Senarai program sedia ada tidak dapat dimuatkan. Cuban tekan "Muat semula senarai".');
  });
})();
</script>
</body>
</html>`;
}
