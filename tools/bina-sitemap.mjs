#!/usr/bin/env node
/**
 * bina-sitemap.mjs - jana robots.txt dan sitemap.xml daripada data/sitemap.json.
 *
 * Halaman bertanda `noindex` dalam HTML (contohnya halaman utiliti atau halaman
 * yang masih draf) tidak dimasukkan ke dalam sitemap. URL asas diambil daripada
 * <link rel="canonical"> di index.html supaya sepadan dengan GitHub Pages.
 *
 * Guna:
 *   node tools/bina-sitemap.mjs
 *   node tools/bina-sitemap.mjs --semak   (gagal jika fail tidak terkini)
 */

import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AKAR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SEMAK_SAHAJA = process.argv.includes('--semak');

function escXml(teks) {
  return String(teks ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

async function bacaAsas() {
  const html = await readFile(path.join(AKAR, 'index.html'), 'utf8');
  const padanan = /<link\s+rel="canonical"\s+href="([^"]+)"/i.exec(html);
  if (!padanan) throw new Error('index.html tiada <link rel="canonical">.');
  const url = new URL(padanan[1]);
  return `${url.origin}${url.pathname.replace(/\/?$/, '/')}`;
}

async function adaNoindex(laluanFail) {
  try {
    const html = await readFile(path.join(AKAR, laluanFail), 'utf8');
    const robots = /<meta\s+name="robots"\s+content="([^"]*)"/i.exec(html);
    return Boolean(robots && /noindex/i.test(robots[1]));
  } catch {
    return false;
  }
}

function failUntukUrl(urlHalaman) {
  const bersih = String(urlHalaman || '/').replace(/^\/+/, '');
  return bersih === '' ? 'index.html' : bersih;
}

async function utama() {
  const asas = await bacaAsas();
  const data = JSON.parse(await readFile(path.join(AKAR, 'data', 'sitemap.json'), 'utf8'));
  const terakhir = /^\d{4}-\d{2}-\d{2}$/.test(String(data.dikemaskini || ''))
    ? String(data.dikemaskini)
    : '';

  const urlSitemap = [];
  const dilangkau = [];
  for (const item of Array.isArray(data.halaman) ? data.halaman : []) {
    const url = String(item?.url || '').trim();
    if (!url) continue;
    const fail = failUntukUrl(url);
    if (await adaNoindex(fail)) {
      dilangkau.push(`${url} (noindex)`);
      continue;
    }
    const loc = `${asas}${url.replace(/^\/+/, '')}`;
    urlSitemap.push(
      [
        '  <url>',
        `    <loc>${escXml(loc)}</loc>`,
        ...(terakhir ? [`    <lastmod>${terakhir}</lastmod>`] : []),
        '  </url>',
      ].join('\n')
    );
  }

  const sitemap = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ...urlSitemap,
    '</urlset>',
    '',
  ].join('\n');

  const laluanAsas = new URL(asas).pathname.replace(/\/?$/, '/');
  const robots = [
    'User-agent: *',
    'Allow: /',
    `Disallow: ${laluanAsas}dev/`,
    `Disallow: ${laluanAsas}tools/`,
    `Disallow: ${laluanAsas}worker/`,
    '',
    `Sitemap: ${asas}sitemap.xml`,
    '',
  ].join('\n');

  const fail = [
    { nama: 'sitemap.xml', baharu: sitemap },
    { nama: 'robots.txt', baharu: robots },
  ];

  let berubah = 0;
  for (const { nama, baharu } of fail) {
    const laluan = path.join(AKAR, nama);
    let semasa = '';
    try {
      semasa = await readFile(laluan, 'utf8');
    } catch {
      semasa = '';
    }
    if (semasa === baharu) continue;
    berubah += 1;
    if (SEMAK_SAHAJA) {
      console.error(`LAPUK: ${nama} tidak sepadan dengan data/sitemap.json.`);
      process.exitCode = 1;
    } else {
      await writeFile(laluan, baharu, 'utf8');
      console.log(`Dikemas kini: ${nama}`);
    }
  }

  if (!berubah) console.log('sitemap.xml dan robots.txt sudah terkini.');
  if (dilangkau.length) console.log(`Dilangkau (noindex): ${dilangkau.join(', ')}`);
}

utama().catch((ralat) => {
  console.error('Gagal:', ralat.message);
  process.exitCode = 1;
});
