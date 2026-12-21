/**
 * alat-data.mjs — alat carian dan bacaan pangkalan data untuk chatbot.
 *
 * Modul ini tidak menyentuh sistem fail atau rangkaian; ia menerima peta
 * pangkalan data yang sudah dimuatkan. Oleh itu ia boleh dikongsi oleh:
 *   - tools/chat-proxy.mjs        (membaca fail tempatan)
 *   - worker/nvidia-chat-worker.js (membaca data/pangkalan-data.json + ADMIN_KV)
 *
 * Pangkalan awam mengandungi semua JSON di bawah data/ (kecuali fail gabungan
 * data/pangkalan-data.json) dan program/<slug>/{program,laporan,semasa}.json.
 * Pangkalan pentadbir hanya ditambah apabila toolkit dicipta untuk mod
 * pentadbir yang disahkan.
 */

export const TAJUK_DATA = {
  'data/aktiviti.json': 'Kalendar aktiviti dan program sekolah',
  'data/anyflip.json': 'Koleksi buku digital AnyFlip',
  'data/berita.json': 'Berita dan pengumuman sekolah',
  'data/books.json': 'Rak buku PDF sekolah',
  'data/chatbot.json': 'Konfigurasi widget chatbot',
  'data/chatbot-kontekst.json': 'Pangkalan pengetahuan chatbot',
  'data/cuti.json': 'Takwim cuti sekolah dan sesi persekolahan',
  'data/kepimpinan.json': 'Kepimpinan sekolah sesi semasa',
  'data/kurikulum.json': 'Kurikulum dan mata pelajaran',
  'data/motion.json': 'Token reka bentuk gerakan laman',
  'data/program.json': 'Senarai ringkas program sekolah',
  'data/search-index.json': 'Indeks carian halaman laman',
  'data/sekolah.json': 'Profil sekolah',
  'data/site.json': 'Maklumat laman, hubungan dan pautan',
  'data/sitemap.json': 'Sitemap halaman laman',
  'data/statistik.json': 'Statistik agregat sekolah',
};

const TAJUK_JENIS_PROGRAM = {
  'program.json': 'butiran program',
  'laporan.json': 'laporan program',
  'semasa.json': 'status semasa program',
};

const KATA_HENTI = new Set([
  'yang', 'dan', 'di', 'ke', 'dari', 'untuk', 'pada', 'dalam', 'dengan',
  'atau', 'ini', 'itu', 'apa', 'apakah', 'adakah', 'bila', 'bilakah',
  'bagaimana', 'siapa', 'siapakah', 'mana', 'manakah', 'berapa', 'berapakah',
  'boleh', 'kah', 'adalah', 'ialah', 'oleh', 'sebagai', 'secara', 'saya',
  'anda', 'kami', 'kita', 'the', 'of', 'and', 'is', 'are', 'a', 'an', 'to',
  'in', 'on', 'for',
]);

const HAD_PETIKAN = 5;
const HAD_KARAKTER_HASIL = 4800;
const HAD_KARAKTER_FAIL = 6000;

/** Jana tajuk ringkas yang konsisten untuk setiap fail pangkalan data. */
export function tajukUntukFail(laluan, data) {
  if (TAJUK_DATA[laluan]) return TAJUK_DATA[laluan];

  if (laluan.startsWith('program/')) {
    const bahagian = laluan.split('/');
    const slug = bahagian[1] || 'program';
    const jenis = bahagian[2] || '';
    const nama =
      typeof data?.tajuk === 'string' && data.tajuk.trim()
        ? data.tajuk.trim()
        : slug;
    const label = TAJUK_JENIS_PROGRAM[jenis] || jenis || 'fail program';
    return `${nama} — ${label}`;
  }

  if (laluan.startsWith('private/')) {
    return `Data pentadbir: ${laluan.slice('private/'.length)}`;
  }

  return laluan;
}

function normalisasiToken(kata) {
  return String(kata || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .split(/\s+/)
    .filter((token) => token.length >= 2 && !KATA_HENTI.has(token));
}

function kumpulNilai(nilai, keluaran, kedalaman = 0) {
  if (kedalaman > 8 || nilai == null) return;
  if (typeof nilai === 'string') {
    const teks = nilai.trim();
    if (teks) keluaran.push(teks);
    return;
  }
  if (typeof nilai === 'number' || typeof nilai === 'boolean') {
    keluaran.push(String(nilai));
    return;
  }
  if (Array.isArray(nilai)) {
    for (const item of nilai) kumpulNilai(item, keluaran, kedalaman + 1);
    return;
  }
  if (typeof nilai === 'object') {
    for (const item of Object.values(nilai)) {
      kumpulNilai(item, keluaran, kedalaman + 1);
    }
  }
}

function teksCarian(laluan, tajuk, data) {
  const nilai = [];
  kumpulNilai(data, nilai);
  return {
    tajuk: `${tajuk} ${laluan}`,
    isi: nilai.join(' | '),
  };
}

function petikanSekitar(teks, token, had = 280) {
  if (!teks) return '';
  const kecil = teks.toLowerCase();
  let indeks = -1;
  for (const t of token) {
    const cari = kecil.indexOf(t);
    if (cari !== -1 && (indeks === -1 || cari < indeks)) indeks = cari;
  }
  if (indeks === -1) indeks = 0;
  const mula = Math.max(0, indeks - Math.floor(had / 3));
  const potong = teks.slice(mula, mula + had).replace(/\s+/g, ' ').trim();
  return `${mula > 0 ? '…' : ''}${potong}${mula + had < teks.length ? '…' : ''}`;
}

function potongTeks(teks, had) {
  if (teks.length <= had) return teks;
  return `${teks.slice(0, had)}\n\n...[dipotong pada ${had} aksara]`;
}

function normalisasiLaluan(laluan) {
  return String(laluan || '')
    .trim()
    .replace(/\\/g, '/')
    .replace(/^\.?\//, '');
}

/**
 * Cipta toolkit alat data daripada peta pangkalan data.
 *
 * @param {Record<string, {data: unknown, tajuk?: string, pentadbir?: boolean}>} pangkalan
 * @returns {{
 *   definisi: Array<object>,
 *   laksana: (nama: string, argumen?: Record<string, unknown> | string) => Promise<string>,
 *   adaData: () => boolean
 * }}
 */
export function ciptaAlatData(pangkalan = {}) {
  const entri = new Map();

  for (const [laluanMentah, nilai] of Object.entries(pangkalan || {})) {
    const laluan = normalisasiLaluan(laluanMentah);
    if (!laluan || !nilai || typeof nilai !== 'object' || !('data' in nilai)) continue;
    const data = nilai.data;
    const tajuk =
      typeof nilai.tajuk === 'string' && nilai.tajuk.trim()
        ? nilai.tajuk.trim()
        : tajukUntukFail(laluan, data);
    entri.set(laluan, { laluan, tajuk, data, pentadbir: Boolean(nilai.pentadbir) });
  }

  let indeksCari = null;

  function binaIndeks() {
    if (indeksCari) return indeksCari;
    indeksCari = [];
    for (const item of entri.values()) {
      const teks = teksCarian(item.laluan, item.tajuk, item.data);
      const digabung = `${teks.tajuk} | ${teks.isi}`;
      indeksCari.push({
        ...item,
        teksCari: digabung.toLowerCase(),
        teksIsi: teks.isi,
      });
    }
    return indeksCari;
  }

  function cariData(kata) {
    const token = [...new Set(normalisasiToken(kata))];
    if (!token.length) {
      return 'Sila berikan kata kunci carian yang lebih spesifik (sekurang-kurangnya dua huruf).';
    }

    const indeks = binaIndeks();
    const padanan = [];

    for (const item of indeks) {
      let skor = 0;
      let semuaAda = true;
      for (const t of token) {
        let bilangan = 0;
        let pos = 0;
        while (bilangan < 12) {
          const jumpa = item.teksCari.indexOf(t, pos);
          if (jumpa === -1) break;
          bilangan += 1;
          pos = jumpa + t.length;
        }
        if (!bilangan) semuaAda = false;
        skor += Math.min(bilangan, 12);
        if (item.tajuk.toLowerCase().includes(t)) skor += 4;
        if (item.laluan.toLowerCase().includes(t)) skor += 3;
      }
      if (semuaAda) skor += 5;
      if (skor > 0) padanan.push({ item, skor });
    }

    padanan.sort((a, b) => b.skor - a.skor || a.item.laluan.localeCompare(b.item.laluan));

    if (!padanan.length) {
      return (
        `Tiada padanan untuk "${String(kata).trim()}" dalam pangkalan data yang dibenarkan. ` +
        'Cuba kata kunci lain atau guna alat senarai_data untuk melihat fail yang tersedia.'
      );
    }

    const baris = [`Hasil carian data untuk "${String(kata).trim()}" (${Math.min(padanan.length, HAD_PETIKAN)} padanan teratas):`];
    for (const { item } of padanan.slice(0, HAD_PETIKAN)) {
      const petikan = petikanSekitar(item.teksIsi, token);
      baris.push('', `${item.laluan} — ${item.tajuk}`);
      if (petikan) baris.push(`Petikan: "${petikan}"`);
    }
    baris.push('', 'Guna alat baca_data dengan laluan fail untuk membaca kandungan penuh.');

    return potongTeks(baris.join('\n'), HAD_KARAKTER_HASIL);
  }

  function senaraiData() {
    const dataAwam = [];
    const program = new Map();
    const lain = [];

    for (const item of entri.values()) {
      if (item.laluan.startsWith('data/')) {
        dataAwam.push(item);
      } else if (item.laluan.startsWith('program/')) {
        const bahagian = item.laluan.split('/');
        const folder = bahagian[1] || '';
        if (!folder) continue;
        let kumpulan = program.get(folder);
        if (!kumpulan) {
          kumpulan = { folder, tajuk: folder, jenis: [] };
          program.set(folder, kumpulan);
        }
        kumpulan.jenis.push(bahagian[2] || '');
        if (bahagian[2] === 'program.json' && !kumpulan.tajukDitetapkan) {
          kumpulan.tajuk = item.tajuk.replace(/\s+—\s+butiran program$/i, '');
          kumpulan.tajukDitetapkan = true;
        }
      } else {
        lain.push(item);
      }
    }

    const baris = [];
    if (dataAwam.length) {
      baris.push(`PANGKALAN DATA AWAM (${dataAwam.length} fail):`);
      for (const item of dataAwam.sort((a, b) => a.laluan.localeCompare(b.laluan))) {
        baris.push(`- ${item.laluan} — ${item.tajuk}`);
      }
    }

    if (program.size) {
      baris.push('', `PROGRAM SEKOLAH (${program.size} folder):`);
      for (const kumpulan of [...program.values()].sort((a, b) => a.folder.localeCompare(b.folder))) {
        const fail = kumpulan.jenis.filter(Boolean).sort().join(', ');
        baris.push(`- program/${kumpulan.folder}/ — ${kumpulan.tajuk} (fail: ${fail})`);
      }
    }

    if (lain.length) {
      baris.push('', `PANGKALAN DATA PENTADBIR (${lain.length} fail):`);
      for (const item of lain.sort((a, b) => a.laluan.localeCompare(b.laluan))) {
        baris.push(`- ${item.laluan} — ${item.tajuk}`);
      }
    }

    if (!baris.length) return 'Tiada pangkalan data tersedia.';
    baris.push('', 'Gunakan alat baca_data dengan laluan penuh untuk membaca kandungan fail.');
    return potongTeks(baris.join('\n'), HAD_KARAKTER_HASIL);
  }

  function bacaData(laluanMentah) {
    const laluan = normalisasiLaluan(laluanMentah);
    if (!laluan || laluan.includes('..')) {
      return 'Laluan fail tidak sah.';
    }

    let item = entri.get(laluan);
    if (!item) {
      const kecil = laluan.toLowerCase();
      item = [...entri.values()].find((calon) => calon.laluan.toLowerCase() === kecil);
    }
    if (!item) {
      return (
        `Fail "${laluan}" tiada dalam pangkalan data yang dibenarkan. ` +
        'Guna alat senarai_data untuk melihat laluan yang tersedia.'
      );
    }

    const isi =
      typeof item.data === 'string'
        ? item.data
        : JSON.stringify(item.data, null, 2);
    const teks = potongTeks(String(isi || '').trim(), HAD_KARAKTER_FAIL);
    return `Fail: ${item.laluan}\nTajuk: ${item.tajuk}\n\n${teks}`;
  }

  const definisi =
    entri.size === 0
      ? []
      : [
          {
            type: 'function',
            function: {
              name: 'senarai_data',
              description:
                'Senaraikan semua fail pangkalan data sekolah yang boleh dibaca dalam mod ini, termasuk data awam dan program.',
              parameters: {
                type: 'object',
                properties: {},
                additionalProperties: false,
              },
            },
          },
          {
            type: 'function',
            function: {
              name: 'cari_data',
              description:
                'Cari kata kunci merentas semua pangkalan data sekolah dan pulangkan petikan terbaik. Guna ini dahulu untuk soalan fakta khusus.',
              parameters: {
                type: 'object',
                properties: {
                  kata: {
                    type: 'string',
                    description: 'Kata kunci atau frasa carian dalam Bahasa Melayu.',
                  },
                },
                required: ['kata'],
                additionalProperties: false,
              },
            },
          },
          {
            type: 'function',
            function: {
              name: 'baca_data',
              description:
                'Baca kandungan penuh satu fail pangkalan data menggunakan laluan daripada senarai_data atau cari_data.',
              parameters: {
                type: 'object',
                properties: {
                  laluan: {
                    type: 'string',
                    description:
                      'Laluan fail, contohnya data/sekolah.json atau program/hkm-2026/program.json.',
                  },
                },
                required: ['laluan'],
                additionalProperties: false,
              },
            },
          },
        ];

  async function laksana(nama, argumen) {
    let args = argumen;
    if (typeof args === 'string') {
      try {
        args = args.trim() ? JSON.parse(args) : {};
      } catch {
        return 'Ralat: argumen alat bukan JSON yang sah.';
      }
    }
    if (!args || typeof args !== 'object' || Array.isArray(args)) args = {};

    if (nama === 'senarai_data') return senaraiData();
    if (nama === 'cari_data') {
      const kata = args.kata ?? args.query ?? args.carian ?? '';
      return cariData(kata);
    }
    if (nama === 'baca_data') {
      const laluan = args.laluan ?? args.path ?? args.fail ?? '';
      return bacaData(laluan);
    }
    return `Alat "${String(nama || '')}" tidak dikenali. Alat tersedia: senarai_data, cari_data, baca_data.`;
  }

  return {
    definisi,
    laksana,
    adaData: () => entri.size > 0,
  };
}
