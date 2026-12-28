const config = require("../config");
const { isValidMessage } = require("./messages");
const { Bucket } = require("./limits");

// Mengembalikan listen(event, handler) untuk satu koneksi. Semua pesan lewat sini: frekuensinya
// dibatasi, bentuknya diperiksa, dan galatnya ditangkap supaya tidak mematikan server.
// Isi pesan tidak pernah masuk log karena bisa memuat token atau kode pemulihan.
function createListener(socket, limits = config.limits) {
  const moves = new Bucket(limits.moves);
  const others = new Bucket(limits.messages);
  let dropped = 0;

  return function listen(event, handler) {
    socket.on(event, (...args) => {
      const last = args.at(-1);
      const acknowledge = typeof last === "function" ? last : () => {};
      const payload = args[0] === undefined || typeof args[0] === "function" ? {} : args[0];
      const refuse = (error) => acknowledge({ ok: false, error });

      const bucket = event === "match:act" && payload?.action === "move" ? moves : others;
      if (!bucket.take()) {
        dropped += 1;
        refuse("Terlalu banyak permintaan. Tunggu sebentar.");
        if (dropped > limits.maxDropped) {
          socket.disconnect(true);
        }
        return;
      }
      if (!isValidMessage(event, payload)) {
        refuse("Permintaan tidak valid.");
        return;
      }
      try {
        acknowledge(handler(payload));
      } catch (error) {
        console.error(`Galat saat memproses ${event}:`, error);
        refuse("Terjadi galat di server. Coba lagi.");
      }
    });
  };
}

module.exports = { createListener };
