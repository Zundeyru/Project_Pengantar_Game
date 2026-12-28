const config = require("../config");
const { WindowLimit } = require("./limits");

const SAVE_FAILED = "Progres tidak bisa dibuka. Coba lagi nanti.";
const channel = (accountId) => `akun:${accountId}`;
const ipOf = (socket) => socket.data.ip || "lokal";

// Akun tamu dan progresnya. Id akun, token, dan kode pemulihan hanya dikirim ke pemiliknya.
class Accounts {
  constructor(io, store, limits = config.limits) {
    this.io = io;
    this.store = store;
    this.newAccounts = new WindowLimit(limits.newAccounts);
    this.recoveries = new WindowLimit(limits.recoveries);
  }

  // Galat database tidak boleh menghentikan permainan, jadi dicatat lalu dijawab dengan pesan.
  attempt(work, fallback = { error: SAVE_FAILED }) {
    try {
      return work();
    } catch (error) {
      console.error("Galat database progres:", error.message);
      return fallback;
    }
  }

  connect(socket) {
    const token = socket.handshake?.auth?.token;
    const account = this.attempt(() => this.store.find(token) || (this.newAccounts.take(ipOf(socket))
      ? this.store.createGuest()
      : { error: "Terlalu banyak akun baru dari jaringan ini. Kamu tetap bisa bermain, tetapi progresnya tidak disimpan." }));
    if (account.error) {
      socket.emit("account:error", account.error);
      return;
    }
    socket.data.accountId = account.id;
    socket.join(channel(account.id));
    if (account.token) {
      socket.emit("account:token", account.token);
    }
    this.publish(account.id);
  }

  publish(accountId) {
    this.attempt(() => this.io.to(channel(accountId)).emit("account:state", this.store.progress(accountId)));
  }

  // Identitas untuk RoomManager. Tanpa akun, pemain memakai kostum bawaan.
  seat(socket) {
    const id = socket.data.accountId;
    return id ? this.attempt(() => ({ id, character: this.store.progress(id).character }), { id }) : undefined;
  }

  rename(socket, name) {
    const id = socket.data.accountId;
    if (id) {
      this.attempt(() => this.store.setName(id, name));
      this.publish(id);
    }
  }

  // work(accountId) mengubah progres; keadaan terbaru lalu dikirim ke semua tab akun itu.
  change(socket, work) {
    const id = socket.data.accountId;
    const result = id ? this.attempt(() => work(id)) : { error: SAVE_FAILED };
    if (result.error) {
      return { ok: false, error: result.error };
    }
    this.publish(id);
    return { ok: true, ...result };
  }

  award(accountId, matchId, amount) {
    this.attempt(() => this.store.award(accountId, matchId, amount));
    this.publish(accountId);
  }

  register(socket, listen, isPlaying) {
    listen("account:buy", ({ id }) => this.change(socket, (accountId) => this.store.buy(accountId, id)));
    listen("account:recovery-code", () => this.change(socket, (accountId) =>
      ({ code: this.store.createRecoveryCode(accountId) })));
    listen("account:recover", ({ code }) => {
      if (isPlaying()) {
        return { ok: false, error: "Keluar dari room dulu sebelum memulihkan progres." };
      }
      if (!this.recoveries.take(ipOf(socket))) {
        return { ok: false, error: "Terlalu banyak percobaan. Coba lagi 15 menit lagi." };
      }
      const result = this.attempt(() => this.store.recover(code));
      if (result.error) {
        return { ok: false, error: result.error };
      }
      // Browser lama masih tersambung dengan token yang sudah batal.
      const others = socket.to(channel(result.id));
      others.emit("account:moved");
      others.disconnectSockets(true);
      return { ok: true, token: result.token };
    });
  }
}

module.exports = Accounts;
