#!/usr/bin/env node
/**
 * bina-pangkalan-data.mjs - gabungkan data awam untuk alat carian chatbot.
 *
 * Menghasilkan data/pangkalan-data.json yang mengandungi semua fail JSON awam
 * di bawah data/ (kecuali fail gabungan itu sendiri) dan program/<slug>/
 * {program,laporan,semasa}.json. Folder templat (_templat) dilangkau.
 *
 * Guna:
 *   node tools/bina-pangkalan-data.mjs
 *   node tools/bina-pangkalan-data.mjs --semak   (gagal jika fail lapuk)
 *
 * Fail gabungan ini dibaca oleh:
 *   - tools/chat-proxy.mjs          (proksi tempatan)
 *   - worker/nvidia-chat-worker.js  (Cloudflare Worker)
 */

import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEMAK_SAHAJA = process.argv.includes('--semak');
const FAIL = path.join(AKAR, 'data', 'pangkalan-data.json');
const JENIS_PROGRAM = ['program.json', 'laporan.json', 'semasa.json'];

async function bacaJson(laluanPenuh) {
  const mentah = await readFile(laluanPenuh, 'utf8');
  return JSON.parse(mentah);
}

async function kumpulPangkalan() {
  const pangkalan = {};

  const dataDir = path.join(AKAR, 'data');
  for (const fail of (await readdir(dataDir, { withFileTypes: true }))
    .filter((f) => f.isFile() && f.name.endsWith('.json') && f.name !== 'pangkalan-data.json')
    .sort((a, b) => a.name.localeCompare(b.name))) {
    const kunci = `data/${fail.name}`;
    pangkalan[kunci] = { data: await bacaJson(path.join(dataDir, fail.name)) };
  }

  const programDir = path.join(AKAR, 'program');
  const folderProgram = (await readdir(programDir, { withFileTypes: true }))
    .filter((f) => f.isDirectory() && !f.name.startsWith('_'))
    .sort((a, b) => a.name.localeCompare(b.name));

  for (const folder of folderProgram) {
    for (const jenis of JENIS_PROGRAM) {
      const penuh = path.join(programDir, folder.name, jenis);
      try {
        const data = await bacaJson(penuh);
        pangkalan[`program/${folder.name}/${jenis}`] = { data };
      } catch (error) {
        if (error.code !== 'ENOENT') {
          throw new Error(`Gagal membaca program/${folder.name}/${jenis}: ${error.message}`);
        }
      }
    }
  }

  return pangkalan;
}

function susunTeks(pangkalan) {
  const objek = {
    sumber: 'Dijana oleh tools/bina-pangkalan-data.mjs daripada data awam laman.',
    pangkalan,
  };
  return `${JSON.stringify(objek, null, 2)}\n`;
}

async function utama() {
  const pangkalan = await kumpulPangkalan();
  const baharu = susunTeks(pangkalan);

  let semasa = '';
  try {
    semasa = await readFile(FAIL, 'utf8');
  } catch {
    semasa = '';
  }

  if (semasa === baharu) {
    console.log(`Pangkalan data sudah terkini (${Object.keys(pangkalan).length} fail).`);
    return;
  }

  if (SEMAK_SAHAJA) {
    console.error('LAPUK: data/pangkalan-data.json tidak selaras dengan data awam. Jalankan "node tools/bina-pangkalan-data.mjs".');
    process.exitCode = 1;
    return;
  }

  await writeFile(FAIL, baharu, 'utf8');
  console.log(`Dikemas kini: data/pangkalan-data.json (${Object.keys(pangkalan).length} fail).`);
}

utama().catch((ralat) => {
  console.error('Gagal:', ralat.message);
  process.exitCode = 1;
});
