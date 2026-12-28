// Server kecil untuk membuka halaman uji (browser tidak bisa membaca JSON lewat file://).
// Jalankan: node tools/server-uji.js  lalu buka http://localhost:8123/tools/uji-paralaks.html
const http = require("http");
const fs = require("fs");
const path = require("path");

const AKAR = path.join(__dirname, "..");
const BOLEH = ["assets", "tools", "public", "docs"].map((f) => path.join(AKAR, f) + path.sep);
const PORT = Number(process.env.PORT) || 8123;
const TIPE = {
  ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8",
  ".css": "text/css; charset=utf-8", ".png": "image/png", ".webp": "image/webp", ".webm": "video/webm", ".woff2": "font/woff2", ".ogg": "audio/ogg", ".mp3": "audio/mpeg"
};

http.createServer((req, res) => {
  let nama;
  try {
    nama = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
  } catch {
    res.writeHead(400).end();
    return;
  }
  if (nama === "/") return res.writeHead(302, { Location: "/tools/uji-paralaks.html" }).end();
  // Pilihan karakter dari server, untuk uji-layar-akhir.html.
  if (nama === "/opsi-karakter.json") {
    return res.writeHead(200, { "Content-Type": TIPE[".json"] }).end(JSON.stringify(require("../server/config").characterOptions));
  }
  // Seperti di server game, /js dan /css berada di folder public.
  const file = path.join(AKAR, /^\/(js|css)\//.test(nama) ? "public" : "", nama);
  if (!BOLEH.some((f) => file.startsWith(f))) return res.writeHead(404).end();
  fs.readFile(file, (err, isi) => {
    if (err) return res.writeHead(404).end();
    res.writeHead(200, { "Content-Type": TIPE[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-cache" }).end(isi);
  });
}).listen(PORT, "127.0.0.1", () => console.log(`Buka http://localhost:${PORT}/tools/uji-paralaks.html`));
