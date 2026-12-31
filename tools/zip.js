// Pembuat ZIP kecil tanpa paket tambahan. Path selalu memakai "/", jadi bisa diekstrak di semua sistem.
const zlib = require("node:zlib");

const STORE = 0;
const DEFLATE = 8;

function dosTime(date) {
  const time = (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1);
  const day = ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate();
  return { time, day };
}

// entries: [{ name, data }]. Mengembalikan { zip, sizes }, sizes = nama -> ukuran di dalam zip.
function createZip(entries, now = new Date()) {
  const { time, day } = dosTime(now);
  const parts = [];
  const directory = [];
  const sizes = new Map();
  let offset = 0;
  for (const { name, data } of entries) {
    const packed = zlib.deflateRawSync(data, { level: 9 });
    // WebP dan Opus sudah padat, jadi disimpan apa adanya kalau tidak mengecil.
    const method = packed.length < data.length ? DEFLATE : STORE;
    const body = method === DEFLATE ? packed : data;
    const fileName = Buffer.from(name, "utf8");
    const info = Buffer.alloc(26);
    info.writeUInt16LE(20, 0); // versi yang dibutuhkan
    info.writeUInt16LE(0x0800, 2); // nama memakai UTF-8
    info.writeUInt16LE(method, 4);
    info.writeUInt16LE(time, 6);
    info.writeUInt16LE(day, 8);
    info.writeUInt32LE(zlib.crc32(data), 10);
    info.writeUInt32LE(body.length, 14);
    info.writeUInt32LE(data.length, 18);
    info.writeUInt16LE(fileName.length, 22);
    parts.push(Buffer.from("PK\x03\x04", "latin1"), info, fileName, body);

    const tail = Buffer.alloc(14);
    tail.writeUInt32LE(offset, 10);
    directory.push(Buffer.from("PK\x01\x02\x14\x00", "latin1"), info, tail, fileName);
    offset += 4 + info.length + fileName.length + body.length;
    sizes.set(name, body.length);
  }
  const central = Buffer.concat(directory);
  const end = Buffer.alloc(22);
  end.write("PK\x05\x06", 0, "latin1");
  end.writeUInt16LE(entries.length, 8);
  end.writeUInt16LE(entries.length, 10);
  end.writeUInt32LE(central.length, 12);
  end.writeUInt32LE(offset, 16);
  return { zip: Buffer.concat([...parts, central, end]), sizes };
}

module.exports = { createZip };
