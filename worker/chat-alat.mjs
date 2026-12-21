/**
 * chat-alat.mjs - gelung panggilan alat (function calling) untuk chatbot.
 *
 * Mengurus aliran SSE NVIDIA NIM:
 *   - menghantar delta kandungan terus kepada pemanggil (streaming);
 *   - mengumpul delta tool_calls, melaksanakan alat data, kemudian memanggil
 *     NIM semula dengan hasil alat sehingga jawapan akhir diperoleh;
 *   - mengekod semula aliran sebagai SSE gaya OpenAI yang difahami widget
 *     (data: {"choices":[{"delta":{"content":"..."}}]}) dan berakhir [DONE].
 *
 * Dikongsi oleh worker/nvidia-chat-worker.js dan tools/chat-proxy.mjs.
 */

import { streamNvidia } from './chat-core.mjs';

/** Bilangan pusingan alat maksimum sebelum model dipaksa menjawab. */
const HAD_PUSINGAN_ALAT = 2;
/** Bilangan panggilan alat maksimum yang dilaksanakan dalam satu pusingan. */
const HAD_ALAT_SEPUSINGAN = 4;
/** Jumlah aksara maksimum hasil alat yang dihantar balik kepada model. */
const HAD_KARAKTER_ALAT = 12000;

const BINGKAI_TAMAT = 'data: [DONE]\n\n';
const MESEJ_RALAT_ALIRAN =
  'Maaf, perkhidmatan AI tidak dapat dihubungi sekarang. Sila cuba lagi atau hubungi sekolah: 013-665 6964.';
const MESEJ_TAMAT_MASA = 'Maaf, permintaan AI tamat masa. Sila cuba lagi.';

function bingkaiDelta(teks) {
  return `data: ${JSON.stringify({ choices: [{ index: 0, delta: { content: teks } }] })}\n\n`;
}

function alatTersedia(alat) {
  return Boolean(
    alat &&
      typeof alat.laksana === 'function' &&
      Array.isArray(alat.definisi) &&
      alat.definisi.length > 0 &&
      (typeof alat.adaData !== 'function' || alat.adaData())
  );
}

function ciptaRalatStream(respons, butiran) {
  const ralat = new Error(`NVIDIA ${respons.status}`);
  ralat.status = respons.status;
  ralat.butiran = String(butiran || '').slice(0, 500);
  return ralat;
}

async function mulaStreamNvidia({ apiKey, model, messages, alat, signal }) {
  const gunaAlat = alatTersedia(alat);
  const respons = await streamNvidia({
    apiKey,
    model,
    messages,
    ...(gunaAlat ? { tools: alat.definisi } : {}),
    signal,
  });
  if (!respons.ok || !respons.body) {
    const butiran = await respons.text().catch(() => '');
    throw ciptaRalatStream(respons, butiran);
  }
  return respons;
}

/**
 * Baca aliran SSE NVIDIA: kumpul teks dan tool_calls, sambil menghantar delta
 * teks kepada onDelta.
 */
async function bacaStreamAlat(respons, onDelta) {
  if (!respons.body) throw new Error('Respons AI tiada badan.');

  const pembaca = respons.body.getReader();
  const dekoder = new TextDecoder();
  let penimbal = '';
  let teks = '';
  const petaAlat = new Map();

  const prosesBaris = (barisMentah) => {
    const baris = barisMentah.trim();
    if (!baris.startsWith('data:')) return;
    const data = baris.slice(5).trim();
    if (!data || data === '[DONE]') return;

    let json;
    try {
      json = JSON.parse(data);
    } catch {
      return;
    }
    const delta = json?.choices?.[0]?.delta;
    if (!delta) return;

    if (typeof delta.content === 'string' && delta.content) {
      teks += delta.content;
      onDelta?.(delta.content);
    }

    if (Array.isArray(delta.tool_calls)) {
      for (const tc of delta.tool_calls) {
        const idx = Number.isInteger(tc.index) ? tc.index : 0;
        let acc = petaAlat.get(idx);
        if (!acc) {
          acc = { id: '', type: 'function', function: { name: '', arguments: '' } };
          petaAlat.set(idx, acc);
        }
        if (typeof tc.id === 'string' && tc.id) acc.id = tc.id;
        if (typeof tc.type === 'string' && tc.type) acc.type = tc.type;

        const nama = tc.function?.name;
        if (typeof nama === 'string' && nama) {
          if (!acc.function.name) acc.function.name = nama;
          else if (!acc.function.name.endsWith(nama)) acc.function.name += nama;
        }

        const arg = tc.function?.arguments;
        if (typeof arg === 'string') acc.function.arguments += arg;
        else if (arg && typeof arg === 'object') acc.function.arguments += JSON.stringify(arg);
      }
    }
  };

  while (true) {
    const { done, value } = await pembaca.read();
    if (done) break;
    penimbal += dekoder.decode(value, { stream: true });
    const baris = penimbal.split('\n');
    penimbal = baris.pop() || '';
    for (const satu of baris) prosesBaris(satu);
  }
  if (penimbal.trim()) prosesBaris(penimbal);

  const toolCalls = [...petaAlat.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([, v]) => ({
      id: v.id,
      type: 'function',
      function: { name: v.function.name, arguments: v.function.arguments || '{}' },
    }));

  return { teks, toolCalls };
}

async function laksanaAlat(alat, toolCalls, pusingan) {
  const hasil = [];
  let jumlah = 0;

  for (let i = 0; i < toolCalls.length; i += 1) {
    const tc = toolCalls[i];
    const id = tc.id || `call_${pusingan}_${i}`;
    const nama = tc.function?.name || '';
    let kandungan;

    if (i >= HAD_ALAT_SEPUSINGAN) {
      kandungan = `Had ${HAD_ALAT_SEPUSINGAN} panggilan alat dicapai; panggilan ini tidak dilaksanakan.`;
    } else {
      try {
        kandungan = await alat.laksana(nama, tc.function?.arguments || '{}');
      } catch (error) {
        kandungan = `Ralat alat "${nama}": ${error.message}`;
      }
    }

    kandungan = String(kandungan ?? '');
    if (jumlah + kandungan.length > HAD_KARAKTER_ALAT) {
      const baki = Math.max(0, HAD_KARAKTER_ALAT - jumlah);
      kandungan = `${kandungan.slice(0, baki)}\n...[dipotong]`;
    }
    jumlah += kandungan.length;
    hasil.push({ id, nama, kandungan });
  }

  return hasil;
}

/**
 * Jalankan satu perbualan lengkap termasuk sebarang pusingan alat.
 * @returns {Promise<{teks: string, panggilanAlat: number}>}
 */
async function prosesAliran({ apiKey, model, messages, alat, signal, upstreamPertama, onDelta }) {
  const gunaAlat = alatTersedia(alat);
  let respons = upstreamPertama;
  let senaraiMesej = messages;
  let semuaTeks = '';
  let jumlahPanggilan = 0;

  for (let pusingan = 0; ; pusingan += 1) {
    const { teks, toolCalls } = await bacaStreamAlat(respons, (delta) => {
      semuaTeks += delta;
      onDelta?.(delta);
    });

    if (!toolCalls.length) {
      if (!semuaTeks.trim()) throw new Error('Respons AI kosong.');
      return { teks: semuaTeks, panggilanAlat: jumlahPanggilan };
    }

    if (!gunaAlat || pusingan >= HAD_PUSINGAN_ALAT) {
      throw new Error('Model meminta alat di luar had yang dibenarkan.');
    }

    const normal = toolCalls.map((tc, i) => ({
      ...tc,
      id: tc.id || `call_${pusingan}_${i}`,
    }));
    jumlahPanggilan += normal.length;

    senaraiMesej = [
      ...senaraiMesej,
      {
        role: 'assistant',
        content: teks || '',
        tool_calls: normal.map((tc) => ({
          id: tc.id,
          type: 'function',
          function: { name: tc.function.name, arguments: tc.function.arguments || '{}' },
        })),
      },
    ];

    const hasil = await laksanaAlat(alat, normal, pusingan);
    for (const h of hasil) {
      senaraiMesej.push({
        role: 'tool',
        tool_call_id: h.id,
        name: h.nama,
        content: h.kandungan,
      });
    }

    const masihGunaAlat = pusingan + 1 < HAD_PUSINGAN_ALAT;
    respons = await mulaStreamNvidia({
      apiKey,
      model,
      messages: senaraiMesej,
      alat: masihGunaAlat ? alat : null,
      signal,
    });
  }
}

/**
 * Buka aliran SSE untuk endpoint HTTP (/api/chat atau proksi tempatan).
 * Ralat rangkaian/HTTP pada panggilan pertama dilempar keluar supaya endpoint
 * boleh memulangkan kod status JSON yang betul; ralat selepas aliran bermula
 * dihantar sebagai mesej mesra dalam kandungan SSE.
 *
 * @returns {Promise<ReadableStream<Uint8Array>>}
 */
export async function bukaChatAlat({ apiKey, model, messages, alat, signal }) {
  const upstreamPertama = await mulaStreamNvidia({ apiKey, model, messages, alat, signal });
  const pengekod = new TextEncoder();

  return new ReadableStream({
    start(controller) {
      (async () => {
        let sudahTulis = false;
        try {
          await prosesAliran({
            apiKey,
            model,
            messages,
            alat,
            signal,
            upstreamPertama,
            onDelta: (delta) => {
              sudahTulis = true;
              controller.enqueue(pengekod.encode(bingkaiDelta(delta)));
            },
          });
        } catch (error) {
          if (error.name === 'AbortError') {
            console.error('Chat alat: tamat masa.');
          } else {
            console.error('Chat alat:', error.message);
          }
          const mesej = error.name === 'AbortError' ? MESEJ_TAMAT_MASA : MESEJ_RALAT_ALIRAN;
          try {
            controller.enqueue(pengekod.encode(bingkaiDelta(`${sudahTulis ? '\n\n' : ''}${mesej}`)));
          } catch {
            // Aliran mungkin sudah ditutup oleh klien.
          }
        } finally {
          try {
            controller.enqueue(pengekod.encode(BINGKAI_TAMAT));
            controller.close();
          } catch {
            // Aliran sudah ditutup.
          }
        }
      })();
    },
  });
}

/**
 * Jawab tanpa menghantar aliran SSE (untuk Telegram).
 * @returns {Promise<{text: string, panggilanAlat: number}>}
 */
export async function jawabChatAlat({ apiKey, model, messages, alat, signal }) {
  const upstreamPertama = await mulaStreamNvidia({ apiKey, model, messages, alat, signal });
  const { teks, panggilanAlat } = await prosesAliran({
    apiKey,
    model,
    messages,
    alat,
    signal,
    upstreamPertama,
  });
  return { text: teks, panggilanAlat };
}
