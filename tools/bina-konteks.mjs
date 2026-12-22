#!/usr/bin/env node
/**
 * bina-konteks.mjs - kemas kini fakta automatik dalam data/chatbot-kontekst.json
 * daripada data/sekolah.json, data/statistik.json dan data/aktiviti.json.
 *
 * Mengapa: nombor dan alamat dahulu ditaip dua kali (laman dan konteks bot) dan
 * mudah tidak selaras. Kini fakta bertanda id di bawah dijana semula daripada
 * sumber data yang sama dengan laman. Fakta lain kekal disunting dengan tangan.
 *
 * Fakta yang dijana (ikut medan "id" dalam chatbot-kontekst.json):
 *   identiti   <- sekolah.json
 *   hubungan   <- sekolah.json
 *   statistik  <- statistik.json
 *   program    <- aktiviti.json
 *   cuti       <- cuti.json
 *
 * Penggunaan:
 *   node tools/bina-konteks.mjs           tulis perubahan ke fail
 *   node tools/bina-konteks.mjs --semak   hanya semak; keluar dengan kod 1 jika
 *                                         konteks tidak selaras (sesuai untuk CI)
 */
import { readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FAIL = {
  sekolah: path.join(AKAR, 'data', 'sekolah.json'),
  statistik: path.join(AKAR, 'data', 'statistik.json'),
  aktiviti: path.join(AKAR, 'data', 'aktiviti.json'),
  cuti: path.join(AKAR, 'data', 'cuti.json'),
  konteks: path.join(AKAR, 'data', 'chatbot-kontekst.json'),
};

const SEMAK_SAHAJA = process.argv.includes('--semak');

const KATA_BILANGAN = { 1: 'satu', 2: 'dua', 3: 'tiga', 4: 'empat', 5: 'lima' };
const BULAN = [
  'Januari', 'Februari', 'Mac', 'April', 'Mei', 'Jun',
  'Julai', 'Ogos', 'September', 'Oktober', 'November', 'Disember',
];

async function bacaJson(laluan) {
  return JSON.parse(await readFile(laluan, 'utf8'));
}

function ringkasBeza(murid) {
  const beza = Math.abs(murid.jumlah - murid.catatanHarian);
  if (beza === 0) return ` dan sepadan dengan enrolmen`;
  const kata = KATA_BILANGAN[beza] || String(beza);
  return ` dan perbezaan ${kata} murid belum diselesaikan`;
}

/** Setiap fungsi memulangkan teks fakta berdasarkan data semasa. */
const PENJANA = {
  identiti: ({ sekolah: s }) => {
    const cawangan = `${s.lokasi.replace(/,\s*Selangor$/i, '')}, ${s.daerah}`;
    return (
      `Nama rasmi: ${s.namaPaparan} (singkatan ${s.singkatan}). ` +
      `Nama penuh: ${s.namaPenuh}. ` +
      `Motto: '${s.mottoRumi}' (${s.motto}). ` +
      `Cawangan: ${cawangan}. ` +
      `Sesi persekolahan: ${s.sesi.toLowerCase()}. ` +
      `Kod JAKIM: ${s.kod}. ` +
      `Status pendaftaran: ${s.status}. ` +
      `Sekolah ini berada di bawah seliaan JAIS Selangor dan menggunakan kurikulum KAFA JAKIM.`
    );
  },

  hubungan: ({ sekolah: s }) =>
    `Alamat: ${s.alamat}. ` +
    `Telefon pejabat: ${s.telefonPejabat}. ` +
    `Telefon dan WhatsApp pentadbiran: ${s.telefon}. ` +
    `E-mel pentadbiran: ${s.emel}. ` +
    `E-mel JAIS: ${s.emelJais}. ` +
    `Facebook rasmi: ${s.facebookRasmi}. ` +
    `Facebook pentadbiran: ${s.facebook}. ` +
    `Linktree: ${s.linktree}. ` +
    `Lokasi bersebelahan ${s.lokasiBersebelahan}. ` +
    `Peta: ${s.peta}`,

  statistik: ({ statistik: t }) => {
    const m = t.murid;
    const penubuhan = String(t.tahunDitubuhkan).replace(/^sekitar\s+/i, 'sekitar tahun ');
    const asrama = String(t.asrama).toLowerCase() === 'tiada' ? 'Tiada asrama.' : `Asrama: ${t.asrama}.`;
    return (
      `${t.kelas} kelas (Tahun 1 hingga Tahun ${t.kelas}), ` +
      `${m.jumlah} murid berdaftar (${m.lelaki} lelaki dan ${m.perempuan} perempuan; ` +
      `papan catatan harian mencatat ${m.catatanHarian}${ringkasBeza(m)}), ` +
      `${t.guru} guru, ${t.mataPelajaran} mata pelajaran dan ${t.program} program dalam kalendar. ` +
      `Bangunan sendiri sejak ${t.bangunanSendiri}. ` +
      `Tarikh penubuhan ${penubuhan} masih memerlukan pengesahan. ` +
      asrama
    );
  },

  program: ({ aktiviti }) => {
    const rows = (Array.isArray(aktiviti) ? aktiviti : [])
      .filter((i) => i && i.status === 'disahkan' && typeof i.tarikh === 'string' && i.tarikh)
      .sort((a, b) => a.tarikh.localeCompare(b.tarikh) || String(a.id ?? '').localeCompare(String(b.id ?? '')));
    const semuaTahun = [...new Set(rows.map((r) => r.tarikh.slice(0, 4)))].sort();
    const tajuk = rows.length ? `Program ${semuaTahun.join('-')}` : 'Program sekolah';
    if (!rows.length) {
      return {
        tajuk,
        teks: 'Tiada program disahkan direkodkan dalam kalendar sekolah buat masa ini. Rujuk halaman Program untuk kemas kini.',
      };
    }
    const kumpulan = [];
    for (const row of rows) {
      const akhir = kumpulan[kumpulan.length - 1];
      if (akhir && akhir.tarikh === row.tarikh) {
        akhir.tajuk.push(row.tajuk || row.slug || 'Program');
      } else {
        kumpulan.push({ tarikh: row.tarikh, tajuk: [row.tajuk || row.slug || 'Program'] });
      }
    }
    const teksTarikh = (iso, denganTahun) => {
      const [tahun, bulan, hari] = iso.split('-');
      return `${Number(hari)} ${BULAN[Number(bulan) - 1] || bulan}${denganTahun ? ` ${tahun}` : ''}`;
    };
    const senarai = kumpulan
      .map((k, idx) => {
        const tajukBersih = k.tajuk.map((t) => String(t).replace(/\.+$/, ''));
        return `${teksTarikh(k.tarikh, semuaTahun.length > 1 || idx === 0)} ${tajukBersih.join(' dan ')}`;
      })
      .join('; ');
    return {
      tajuk,
      teks:
        `Program yang disahkan dalam kalendar sekolah: ${senarai}. ` +
        'Masa, tempat dan kehadiran yang tiada dalam data awam hendaklah dirujuk kepada pihak sekolah ' +
        '(Linktree dan Facebook). Rujuk tarikh hari ini sebelum menyatakan sesuatu program sebagai akan datang atau sudah berlalu.',
    };
  },

  cuti: ({ cuti }) => {
    const teksTarikh = (iso) => {
      const [tahun, bulan, hari] = String(iso).split('-');
      return `${Number(hari)} ${BULAN[Number(bulan) - 1] || bulan} ${tahun}`;
    };
    const julat = (c) =>
      c.mula === c.tamat ? teksTarikh(c.mula) : `${teksTarikh(c.mula)} hingga ${teksTarikh(c.tamat)}`;
    const senarai = (Array.isArray(cuti?.cuti) ? cuti.cuti : [])
      .map((c) => `${c.nama}: ${julat(c)}`)
      .join('; ');
    const sesi = (Array.isArray(cuti?.sesi) ? cuti.sesi : [])
      .map((s) =>
        s.tamat
          ? `Sesi ${s.tahun}: ${teksTarikh(s.mula)} hingga ${teksTarikh(s.tamat)}`
          : `Sesi ${s.tahun} bermula ${teksTarikh(s.mula)}`
      )
      .join('; ');
    const kumpulan = cuti?.kumpulan ? `Kumpulan ${cuti.kumpulan}${cuti?.negeri ? ` (${cuti.negeri})` : ''}` : 'sekolah';
    return {
      tajuk: 'Cuti Sekolah',
      teks:
        (senarai ? `Cuti penggal ${kumpulan}: ${senarai}. ` : `Tarikh cuti penggal ${kumpulan} belum disahkan dalam data awam. `) +
        (sesi ? `${sesi}. ` : '') +
        'Cuti perayaan dan cuti umum adalah berasingan daripada cuti penggal. Rujuk tarikh hari ini sebelum menyatakan sesuatu cuti sebagai akan datang atau sudah berlalu.',
    };
  },
};

function tarikhHariIni() {
  // Format YYYY-MM-DD mengikut waktu Malaysia.
  return new Date().toLocaleDateString('sv-SE', { timeZone: 'Asia/Kuala_Lumpur' });
}

async function utama() {
  const [sekolah, statistik, aktiviti, cuti, konteks] = await Promise.all([
    bacaJson(FAIL.sekolah),
    bacaJson(FAIL.statistik),
    bacaJson(FAIL.aktiviti),
    bacaJson(FAIL.cuti),
    bacaJson(FAIL.konteks),
  ]);
  const sumber = { sekolah, statistik, aktiviti, cuti };

  const fakta = Array.isArray(konteks.fakta) ? konteks.fakta : [];
  const berubah = [];
  const hilang = [];

  for (const [id, jana] of Object.entries(PENJANA)) {
    const item = fakta.find((f) => f?.id === id);
    if (!item) {
      hilang.push(id);
      continue;
    }
    const nilai = jana(sumber);
    const hasil = typeof nilai === 'string' ? { teks: nilai } : nilai;
    let tukar = false;
    if (item.teks !== hasil.teks) {
      item.teks = hasil.teks;
      tukar = true;
    }
    if (hasil.tajuk && item.tajuk !== hasil.tajuk) {
      item.tajuk = hasil.tajuk;
      tukar = true;
    }
    if (tukar) berubah.push(id);
  }

  if (hilang.length) {
    console.error(`RALAT: fakta dengan id berikut tiada dalam chatbot-kontekst.json: ${hilang.join(', ')}`);
    process.exitCode = 1;
    return;
  }

  if (!berubah.length) {
    console.log('Konteks bot sudah selaras dengan data laman. Tiada perubahan.');
    return;
  }

  if (SEMAK_SAHAJA) {
    console.error(`TIDAK SELARAS: ${berubah.join(', ')}. Jalankan "node tools/bina-konteks.mjs".`);
    process.exitCode = 1;
    return;
  }

  konteks.dikemaskini = tarikhHariIni();
  await writeFile(FAIL.konteks, `${JSON.stringify(konteks, null, 2)}\n`, 'utf8');
  console.log(`Dikemas kini: ${berubah.join(', ')} (dikemaskini ${konteks.dikemaskini}).`);
}

utama().catch((ralat) => {
  console.error('Gagal:', ralat.message);
  process.exitCode = 1;
});
