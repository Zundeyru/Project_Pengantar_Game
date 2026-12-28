// Angka aturan room dan lobby dikumpulkan di satu tempat.
module.exports = Object.freeze({
  testMode: process.env.MODE_UJI === "1",
  minPlayers: 6,
  maxPlayers: 6,
  roomCodeLength: 5,
  playerNameMaxLength: 20,
  botNames: Object.freeze([
    "Bot Kiko", "Bot Momo", "Bot Pipin", "Bot Bobi", "Bot Lulu", "Bot Tito"
  ]),
  roomSettings: Object.freeze({
    exploration: Object.freeze([60, 120, 180]),
    discussion: Object.freeze([50, 60, 90])
  }),
  defaultSettings: Object.freeze({ exploration: 120, discussion: 50, secretVoting: false }),
  characterOptions: Object.freeze({
    colors: Object.freeze([
      Object.freeze({ id: "plum", label: "Ungu", value: "#a879d5" }),
      Object.freeze({ id: "ocean", label: "Biru", value: "#5c9ed6" }),
      Object.freeze({ id: "mint", label: "Mint", value: "#58b99a" }),
      Object.freeze({ id: "sun", label: "Kuning", value: "#e5b84f" }),
      Object.freeze({ id: "rose", label: "Merah muda", value: "#dc7892" }),
      Object.freeze({ id: "coral", label: "Jingga", value: "#e78655" }),
      Object.freeze({ id: "slate", label: "Abu-abu", value: "#8493a8" }),
      Object.freeze({ id: "berry", label: "Merah", value: "#c45d69" })
    ]),
    eyes: Object.freeze([
      Object.freeze({ id: "round", label: "Bulat" }),
      Object.freeze({ id: "line", label: "Garis" }),
      Object.freeze({ id: "angry", label: "Marah" }),
      Object.freeze({ id: "surprised", label: "Kaget" })
    ]),
    // points: jumlah poin yang harus dikumpulkan untuk membuka aksesori. Poin tidak berkurang.
    accessories: Object.freeze([
      Object.freeze({ id: "none", label: "Tanpa aksesori" }),
      Object.freeze({ id: "egg", label: "Telur ceplok", points: 100 }),
      Object.freeze({ id: "cat", label: "Kucing tidur", points: 300 }),
      Object.freeze({ id: "bulb", label: "Bohlam ide", points: 400 }),
      Object.freeze({ id: "tape", label: "Pita garis polisi", points: 200 }),
      Object.freeze({ id: "duck", label: "Pelampung bebek", points: 500 })
    ])
  }),
  defaultCharacter: Object.freeze({
    color: "plum",
    eyes: "round",
    accessory: "none"
  }),
  // Aturan pertandingan. Jarak memakai satuan peta: 1,2 m = 200 satuan, 5 m = 830 satuan.
  match: Object.freeze({
    sessions: 6, // sama dengan jumlah tas, jadi di sesi terakhir semuanya terbuka
    traceSessions: Object.freeze([1, 6]), // sesi saat jejak baru muncul di TKP
    silentWitnesses: 2, // dari enam saksi kasus, sebanyak ini tidak melihat apa-apa
    liars: 5, // warga yang sengaja menyesatkan, dipilih acak tiap pertandingan
    extraVisitors: 3,
    visitorSprites: Object.freeze(["pejalan-kaki", "pejalan-kaki-2", "pengunjung", "penumpang-2"]),
    graceSeconds: 30,
    winPoints: 100,
    walkSpeed: 420,
    speedTolerance: 1.4,
    speedSlack: 90,
    maxMoveGap: 1.5,
    reach: 230,
    edgeReach: 60,
    chatRadius: 830,
    chatMaxLength: 120,
    chatGapMs: 500,
    // Cooldown membunuh sebagai bagian dari lama eksplorasi, supaya adil di semua pilihan waktu.
    killFromSession: 4, // sebelum sesi ini Impostor tidak bisa membunuh
    killWarmup: 0.2, // di awal tiap eksplorasi
    killCooldown: 0.25, // setelah membunuh
    killRadius: 200,
    sightRadius: 1280,
    freezeSeconds: 1.5,
    seconds: Object.freeze({
      role: 20,
      cutscene: 33,
      briefing: 60,
      bag: 15,
      bagResult: 7,
      vote: 25,
      voteResult: 9
    })
  })
});
