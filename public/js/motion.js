// Pilihan "kurangi gerakan". Bawaannya mengikuti pengaturan perangkat, lalu bisa diubah di Pengaturan.
// CSS memakai kelas reduce-motion di <html>.
const STORAGE_KEY = "murder-mystery.reduce-motion";

function loadChoice() {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null; // penyimpanan browser dimatikan
  }
}

const saved = loadChoice();
let reduced = saved === null ? window.matchMedia("(prefers-reduced-motion: reduce)").matches : saved === "1";
apply();

function apply() {
  document.documentElement.classList.toggle("reduce-motion", reduced);
}

export const isMotionReduced = () => reduced;

export function setMotionReduced(value) {
  reduced = value;
  apply();
  try {
    localStorage.setItem(STORAGE_KEY, value ? "1" : "0");
  } catch {
    // Tetap berlaku sampai halaman ditutup.
  }
}
