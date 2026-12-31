// Semua suara game. Pemakaian:
//   playMusic("menu-1")   musik latar, berganti dengan crossfade; null untuk hening
//   playSound("ui-klik")  efek pendek; mengembalikan { stop() }, atau null kalau tidak berbunyi
//   speak("host") / hush()  suara bicara, berulang sampai hush(); musik mengecil selama itu
//   setVolume("musik", 0.5)  kanal: utama, musik, efek
// Musik dimuat saat pertama kali dipakai, efek pertandingan lewat preloadSounds(). Suara menyala setelah klik atau tombol pertama.
import { BUILD } from "./build-info.js";
import { ASSETS } from "./paths.js";

const FOLDER = `${ASSETS}audio/`;
const STORAGE_KEY = "murder-mystery.volume";
const FADE = 1; // detik
const DUCKED = 0.3;
const DEFAULT_VOLUME = { utama: 1, musik: 0.6, efek: 0.9 };

// gain: pengatur kenyaringan, supaya filenya tidak perlu di-encode ulang. Angka di atas 1 hanya aman
// kalau puncak filenya masih rendah: pintu (-4 dB) dan waktu-hampir-habis (-1,8 dB).
// file berisi daftar: diputar bergantian.
// gap: jeda paling singkat (milidetik) sebelum suara yang sama boleh berbunyi lagi.
// file null: belum ada filenya, jadi sunyi. Daftarnya di docs/audio-yang-kurang.md.
export const SOUNDS = {
  "ui-klik": { file: "sfx/ui-klik", gain: 0.6, gap: 70 },
  "eliminasi": { file: "sfx/eliminasi", gain: 1, gap: 500 },
  "npc": { file: "sfx/npc-bicara", gain: 0.6 },
  "host": { file: "sfx/host-bicara", gain: 0.7 },
  "langkah": { file: ["sfx/langkah-1", "sfx/langkah-2"], gain: 0.3, gap: 300 },
  "pintu": { file: "sfx/pintu", gain: 1.35 },
  "teleport": { file: "sfx/teleport", gain: 0.65 },
  "buka-tas": { file: "sfx/buka-tas", gain: 0.9 },
  "periksa": { file: "sfx/periksa", gain: 0.8 },
  "buku-catatan": { file: "sfx/buku-catatan", gain: 0.75 },
  "waktu-hampir-habis": { file: "sfx/waktu-hampir-habis", gain: 1.1 },
  "suara-masuk": { file: "sfx/suara-masuk", gain: 0.7, gap: 250 },
  "hasil-voting": { file: "sfx/hasil-voting", gain: 0.95 },
  "impostor-menang": { file: "sfx/impostor-menang", gain: 1 },
  "konfeti": { file: null },
  "jeruji": { file: null },
  "kapur": { file: null },
  "pemain-masuk": { file: "sfx/pemain-masuk", gain: 0.7, gap: 250 },
  "pemain-keluar": { file: "sfx/pemain-keluar", gain: 0.7, gap: 250 }
};

const query = new URLSearchParams(window.location.search);
// ?audio=mp3 memaksa versi cadangan, untuk menguji. Build web statis tidak membawa MP3,
// jadi browser tanpa Opus bermain tanpa suara (extension null).
const fallback = BUILD.web ? null : ".mp3";
const extension = query.get("audio") !== "mp3" && new Audio().canPlayType('audio/ogg; codecs="opus"') ? ".ogg" : fallback;
// Halaman uji membuka enam klien sekaligus. Hanya klien pertama yang bersuara.
const muted = Number(query.get("klien")) > 1;
const volume = loadVolume();
const tracks = new Map(); // nama -> { element, gain }
const buffers = new Map(); // file -> Promise<AudioBuffer>
const playedAt = new Map();
const turns = new Map(); // nama dan pembuat suaranya -> urutan file berikutnya
let context = null;
let channels = null;
let wanted = null;
let voice = null; // { name, source }
let voiceTimer = 0;

function loadVolume() {
  const saved = {};
  try {
    Object.assign(saved, JSON.parse(localStorage.getItem(STORAGE_KEY)));
  } catch {
    // Penyimpanan dimatikan atau isinya rusak, jadi dipakai nilai bawaan.
  }
  return Object.fromEntries(Object.entries(DEFAULT_VOLUME).map(([name, value]) =>
    [name, saved[name] >= 0 && saved[name] <= 1 ? saved[name] : value]));
}

export const getVolume = (name) => volume[name];

export function setVolume(name, value) {
  volume[name] = value;
  applyVolume();
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(volume));
  } catch {
    // Tetap berlaku sampai halaman ditutup.
  }
}

function applyVolume() {
  if (channels) {
    ramp(channels.utama.gain, muted ? 0 : volume.utama, 0.05);
    ramp(channels.musik.gain, volume.musik, 0.05);
    ramp(channels.efek.gain, volume.efek, 0.05);
  }
}

function ramp(param, value, seconds) {
  const now = context.currentTime;
  const current = param.value;
  param.cancelScheduledValues(now);
  param.setValueAtTime(current, now);
  param.linearRampToValueAtTime(value, now + seconds);
}

// Browser baru mengizinkan suara setelah pemain menekan sesuatu.
function unlock() {
  if (!extension) {
    return;
  }
  if (!context) {
    context = new AudioContext();
    context.onstatechange = startMusic;
    const make = (target) => {
      const gain = context.createGain();
      gain.connect(target);
      return gain;
    };
    const utama = make(context.destination);
    const musik = make(utama);
    channels = { utama, musik, bawah: make(musik), efek: make(utama) };
    channels.utama.gain.value = muted ? 0 : volume.utama;
    channels.musik.gain.value = volume.musik;
    channels.efek.gain.value = volume.efek;
    loadFile(SOUNDS["ui-klik"].file);
  }
  if (context.state !== "running") {
    context.resume().catch(() => {}); // dicoba lagi saat pemain menekan sesuatu berikutnya
  }
}

// Musik diputar sambil diunduh, jadi tidak perlu dimuat penuh dulu.
export function playMusic(name) {
  if (name !== wanted) {
    wanted = name;
    startMusic();
  }
}

function startMusic() {
  if (context?.state !== "running") {
    return;
  }
  for (const [name, { element, gain }] of tracks) {
    if (name !== wanted && !element.paused) {
      ramp(gain.gain, 0, FADE);
      setTimeout(() => {
        if (name !== wanted) {
          element.pause();
        }
      }, FADE * 1000 + 100);
    }
  }
  if (!wanted) {
    return;
  }
  if (!tracks.has(wanted)) {
    const element = new Audio(`${FOLDER}musik/${wanted}${extension}`);
    element.loop = true;
    const gain = context.createGain();
    gain.gain.value = 0;
    context.createMediaElementSource(element).connect(gain).connect(channels.bawah);
    tracks.set(wanted, { element, gain });
  }
  const name = wanted;
  const { element, gain } = tracks.get(name);
  element.play().then(() => {
    if (name === wanted) {
      ramp(gain.gain, 1, FADE);
    }
  }, (error) => {
    if (error.name !== "AbortError") {
      console.error(`Musik ${name} tidak bisa diputar.`, error);
    }
  });
}

function loadFile(file) {
  if (!buffers.has(file)) {
    buffers.set(file, fetchSound(file + extension)
      // Browser yang salah mengaku bisa memutar Opus tetap mendapat MP3.
      .catch((error) => (!fallback || extension === fallback ? Promise.reject(error) : fetchSound(file + fallback)))
      .catch((error) => {
        console.error(`Suara ${file} tidak bisa dimuat.`, error);
        return null;
      }));
  }
  return buffers.get(file);
}

async function fetchSound(path) {
  const response = await fetch(FOLDER + path);
  if (!response.ok) {
    throw new Error(`Status ${response.status}`);
  }
  return context.decodeAudioData(await response.arrayBuffer());
}

// Dipanggil saat pertandingan dibuka, supaya efek pertama tidak terlambat.
export function preloadSounds() {
  if (context) {
    Object.values(SOUNDS).flatMap(({ file }) => file || []).forEach(loadFile);
  }
}

function nextFile(name, key) {
  const { file } = SOUNDS[name];
  if (!Array.isArray(file)) {
    return file;
  }
  const turn = turns.get(key) || 0;
  turns.set(key, turn + 1);
  return file[turn % file.length];
}

// options: key, loop, volume, offset() dalam detik, isWanted()
async function startSound(name, { key = name, loop = false, volume: level = 1, offset = () => 0, isWanted }) {
  const buffer = await loadFile(nextFile(name, key));
  if (!buffer || !isWanted() || offset() >= buffer.duration) {
    return null;
  }
  const source = context.createBufferSource();
  const gain = context.createGain();
  source.buffer = buffer;
  source.loop = loop;
  gain.gain.value = (SOUNDS[name].gain ?? 1) * level;
  source.connect(gain).connect(channels.efek);
  source.start(0, offset());
  return source;
}

// volume: 0..1, misalnya untuk suara yang jauh.
// from: mulai dari detik ke berapa. Waktu untuk memuat file ikut dihitung.
// who: pembuat suaranya, supaya jeda (gap) dihitung sendiri untuk tiap orang.
export function playSound(name, { volume: level = 1, from = null, who = "" } = {}) {
  const { file, gap = 120 } = SOUNDS[name];
  const now = performance.now();
  const key = name + who;
  if (!file || context?.state !== "running" || now - (playedAt.get(key) ?? -Infinity) < gap) {
    return null;
  }
  playedAt.set(key, now);
  const age = () => (performance.now() - now) / 1000;
  let stopped = false;
  let source = null;
  startSound(name, {
    key,
    volume: level,
    offset: () => (from === null ? 0 : from + age()),
    // Suara yang terlambat dimuat dibuang, supaya tidak berbunyi di momen yang salah.
    isWanted: () => !stopped && (from !== null || age() < 0.6)
  }).then((started) => {
    source = started;
    if (stopped) {
      source?.stop();
    }
  });
  return {
    stop() {
      stopped = true;
      source?.stop();
    }
  };
}

// seconds: berhenti sendiri setelah waktu ini, untuk teks yang tampil sekaligus.
export function speak(name, seconds = 0) {
  hush();
  if (context?.state !== "running") {
    return;
  }
  const current = { source: null };
  voice = current;
  ramp(channels.bawah.gain, DUCKED, 0.25);
  startSound(name, { loop: true, isWanted: () => voice === current }).then((source) => {
    current.source = source;
  });
  if (seconds) {
    voiceTimer = setTimeout(hush, seconds * 1000);
  }
}

export function hush() {
  clearTimeout(voiceTimer);
  if (voice) {
    voice.source?.stop();
    voice = null;
    ramp(channels.bawah.gain, 1, 0.5);
  }
}

for (const type of ["pointerdown", "pointerup", "keydown"]) {
  window.addEventListener(type, unlock, { capture: true });
}
document.addEventListener("click", (event) => {
  if (event.target.closest?.("button, input[type=radio], input[type=checkbox]")) {
    playSound("ui-klik");
  }
}, { capture: true });
