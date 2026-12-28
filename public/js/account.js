// Akun tamu di browser ini. Progres aslinya ada di server; di sini hanya token untuk membukanya
// dan salinan progres terakhir yang dikirim server.
const testMode = document.documentElement.hasAttribute("data-mode-uji");

// Mode uji: /?klien=1 sampai /?klien=6 memakai akun yang berbeda. Di produksi alamat itu diabaikan.
export const TAB = testMode ? new URLSearchParams(window.location.search).get("klien") || "" : "";
const TOKEN_KEY = `murder-mystery.token${TAB}`;

let token = null; // cadangan kalau penyimpanan browser dimatikan
let progress = { name: "", points: 0, character: null, owned: [], hasRecoveryCode: false };

// Poin dan karakter versi lama disimpan di browser dan tidak dipakai lagi.
try {
  localStorage.removeItem("murder-mystery.points");
  localStorage.removeItem("murder-mystery.character");
} catch {
  // Penyimpanan dimatikan, jadi tidak ada yang perlu dihapus.
}

function readToken() {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function loadToken() {
  token = readToken() || token;
  return token;
}

// keepOther: kalau tab lain sudah menyimpan token yang berbeda, token itu yang dipakai (hasilnya false).
export function saveToken(value, { keepOther = false } = {}) {
  const stored = readToken();
  if (keepOther && stored && stored !== token) {
    token = stored;
    return false;
  }
  token = value;
  try {
    localStorage.setItem(TOKEN_KEY, value);
  } catch (error) {
    console.error("Token akun tidak bisa disimpan. Progres hanya bertahan sampai tab ditutup.", error.name);
  }
  return true;
}

export function dropToken() {
  const stored = readToken();
  if (stored === token) {
    try {
      localStorage.removeItem(TOKEN_KEY);
    } catch {
      // Tidak ada yang tersimpan.
    }
  }
  token = null;
}

export const loadProgress = () => progress;
export const saveProgress = (next) => { progress = next; };

// Yang tidak punya harga selalu terbuka.
export const isUnlocked = (choice, { owned }) => !choice.points || owned.includes(choice.id);
