// Progres pemain di SQLite: akun tamu, poin, kosmetik, dan kode pemulihan.
// Token dan kode pemulihan hanya disimpan sebagai hash. Keduanya acak dan panjang,
// jadi SHA-256 cukup dan tidak bisa ditebak balik.
const fs = require("node:fs");
const path = require("node:path");
const { createHash, randomBytes, randomInt, randomUUID } = require("node:crypto");
const config = require("../config");
const { isValidCharacter } = require("../characters");

const TOKEN_PATTERN = /^[\w-]{43}$/;
// Tanpa I, O, 0, dan 1 supaya tidak salah baca. 20 huruf = 100 bit.
const RECOVERY_CHARS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const RECOVERY_LENGTH = 20;

const SCHEMA = `
  CREATE TABLE IF NOT EXISTS pemain (
    id TEXT PRIMARY KEY,
    hash_token TEXT NOT NULL UNIQUE,
    hash_kode_pemulihan TEXT UNIQUE,
    nama TEXT NOT NULL DEFAULT '',
    poin INTEGER NOT NULL DEFAULT 0 CHECK (poin >= 0),
    kostum TEXT NOT NULL,
    dibuat_pada TEXT NOT NULL
  ) STRICT;
  CREATE TABLE IF NOT EXISTS kosmetik_pemain (
    id_pemain TEXT NOT NULL REFERENCES pemain (id),
    id_kosmetik TEXT NOT NULL,
    PRIMARY KEY (id_pemain, id_kosmetik)
  ) STRICT;
  CREATE TABLE IF NOT EXISTS riwayat_poin (
    id_pemain TEXT NOT NULL REFERENCES pemain (id),
    id_pertandingan TEXT NOT NULL,
    jumlah INTEGER NOT NULL CHECK (jumlah > 0),
    PRIMARY KEY (id_pemain, id_pertandingan)
  ) STRICT;
`;

const hash = (secret) => createHash("sha256").update(secret).digest("hex");
const makeToken = () => randomBytes(32).toString("base64url");

function openDatabase(file) {
  let DatabaseSync;
  try {
    ({ DatabaseSync } = require("node:sqlite"));
  } catch {
    throw new Error(`Penyimpanan progres butuh Node.js 22.13 atau lebih baru. Versimu ${process.version}.`);
  }
  if (file !== ":memory:") {
    fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  }
  return new DatabaseSync(file);
}

class ProgressStore {
  constructor(file) {
    this.db = openDatabase(file);
    this.db.exec("PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 3000;");
    this.db.exec(SCHEMA);
    this.queries = new Map();
  }

  sql(text) {
    if (!this.queries.has(text)) {
      this.queries.set(text, this.db.prepare(text));
    }
    return this.queries.get(text);
  }

  transaction(work) {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const result = work();
      this.db.exec("COMMIT");
      return result;
    } catch (error) {
      this.db.exec("ROLLBACK");
      throw error;
    }
  }

  close() {
    this.db.close();
  }

  find(token) {
    const known = typeof token === "string" && TOKEN_PATTERN.test(token)
      ? this.sql("SELECT id FROM pemain WHERE hash_token = ?").get(hash(token))
      : null;
    return known ? { id: known.id } : null;
  }

  // Token asli hanya dikembalikan sekali di sini.
  createGuest() {
    const id = randomUUID();
    const fresh = makeToken();
    this.sql("INSERT INTO pemain (id, hash_token, kostum, dibuat_pada) VALUES (?, ?, ?, ?)")
      .run(id, hash(fresh), JSON.stringify(config.defaultCharacter), new Date().toISOString());
    return { id, token: fresh };
  }

  // Progres untuk pemiliknya sendiri. Tidak berisi id, hash, atau riwayat.
  progress(id) {
    const row = this.sql("SELECT nama, poin, kostum, hash_kode_pemulihan FROM pemain WHERE id = ?").get(id);
    const owned = this.sql("SELECT id_kosmetik FROM kosmetik_pemain WHERE id_pemain = ?").all(id);
    return {
      name: row.nama,
      points: row.poin,
      character: JSON.parse(row.kostum),
      owned: owned.map((entry) => entry.id_kosmetik),
      hasRecoveryCode: row.hash_kode_pemulihan !== null
    };
  }

  setName(id, name) {
    this.sql("UPDATE pemain SET nama = ? WHERE id = ?").run(name, id);
  }

  // Poin dari satu pertandingan hanya masuk sekali, walaupun dipanggil berulang.
  award(id, matchId, amount) {
    return this.transaction(() => {
      const added = this.sql("INSERT OR IGNORE INTO riwayat_poin (id_pemain, id_pertandingan, jumlah) VALUES (?, ?, ?)")
        .run(id, matchId, amount).changes > 0;
      if (added) {
        this.sql("UPDATE pemain SET poin = poin + ? WHERE id = ?").run(amount, id);
      }
      return added;
    });
  }

  owns(id, cosmeticId) {
    const cosmetic = config.characterOptions.accessories.find((entry) => entry.id === cosmeticId);
    return Boolean(cosmetic) && (!cosmetic.points || Boolean(
      this.sql("SELECT 1 FROM kosmetik_pemain WHERE id_pemain = ? AND id_kosmetik = ?").get(id, cosmeticId)));
  }

  buy(id, cosmeticId) {
    const cosmetic = config.characterOptions.accessories.find((entry) => entry.id === cosmeticId);
    if (!cosmetic) {
      return { error: "Aksesori itu tidak ada." };
    }
    return this.transaction(() => {
      if (this.owns(id, cosmeticId)) {
        return { error: "Aksesori itu sudah terbuka." };
      }
      const paid = this.sql("UPDATE pemain SET poin = poin - ? WHERE id = ? AND poin >= ?")
        .run(cosmetic.points, id, cosmetic.points).changes > 0;
      if (!paid) {
        return { error: "Poinmu belum cukup." };
      }
      this.sql("INSERT INTO kosmetik_pemain (id_pemain, id_kosmetik) VALUES (?, ?)").run(id, cosmeticId);
      return { ok: true };
    });
  }

  wear(id, character) {
    if (!isValidCharacter(character)) {
      return { error: "Pilihan karakter tidak valid." };
    }
    if (!this.owns(id, character.accessory)) {
      return { error: "Aksesori itu belum terbuka." };
    }
    const { color, eyes, accessory } = character;
    this.sql("UPDATE pemain SET kostum = ? WHERE id = ?").run(JSON.stringify({ color, eyes, accessory }), id);
    return { ok: true };
  }

  // Kode baru menggantikan kode lama. Kode aslinya hanya dikembalikan di sini.
  createRecoveryCode(id) {
    const code = Array.from({ length: RECOVERY_LENGTH }, () => RECOVERY_CHARS[randomInt(RECOVERY_CHARS.length)]).join("");
    this.sql("UPDATE pemain SET hash_kode_pemulihan = ? WHERE id = ?").run(hash(code), id);
    return code.match(/.{5}/g).join("-");
  }

  // Menukar kode dengan token baru. Token lama dan kode itu langsung tidak berlaku.
  recover(rawCode) {
    const code = typeof rawCode === "string" ? rawCode.slice(0, 100).toUpperCase().replace(/[^A-Z0-9]/g, "") : "";
    const token = makeToken();
    const row = code.length === RECOVERY_LENGTH
      ? this.sql(`UPDATE pemain SET hash_token = ?, hash_kode_pemulihan = NULL
          WHERE hash_kode_pemulihan = ? RETURNING id`).get(hash(token), hash(code))
      : null;
    return row ? { id: row.id, token } : { error: "Kode pemulihan salah atau sudah dipakai." };
  }
}

module.exports = ProgressStore;
