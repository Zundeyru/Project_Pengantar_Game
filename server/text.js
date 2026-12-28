// Teks dari pemain: huruf kontrol dan penanda arah tulisan dibuang, spasi dirapatkan.
// Browser menampilkannya lewat textContent, jadi tag HTML hanya terlihat sebagai tulisan.
const CONTROL = /\p{Cc}/gu;
const INVISIBLE = /[\u200B\u200E\u200F\u202A-\u202E\u2060-\u2069\uFEFF]/g;

const cleanText = (text) => (typeof text === "string"
  ? text.replace(CONTROL, " ").replace(INVISIBLE, "").replace(/\s+/g, " ").trim()
  : "");

module.exports = { cleanText };
