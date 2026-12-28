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
    exploration: Object.freeze([45, 60, 90]),
    discussion: Object.freeze([50, 60, 90])
  }),
  defaultSettings: Object.freeze({ exploration: 60, discussion: 50, secretVoting: false }),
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
    accessories: Object.freeze([
      Object.freeze({ id: "none", label: "Tanpa aksesori" }),
      Object.freeze({ id: "egg", label: "Telur ceplok" }),
      Object.freeze({ id: "cat", label: "Kucing tidur" }),
      Object.freeze({ id: "bulb", label: "Bohlam ide" }),
      Object.freeze({ id: "tape", label: "Pita garis polisi" }),
      Object.freeze({ id: "duck", label: "Pelampung bebek" })
    ])
  }),
  defaultCharacter: Object.freeze({
    color: "plum",
    eyes: "round",
    accessory: "none"
  }),
  // Aturan pertandingan. Jarak memakai satuan peta: 1,2 m = 200 satuan, 5 m = 830 satuan.
  match: Object.freeze({
    sessions: 3,
    graceSeconds: 30,
    winPoints: 100,
    walkSpeed: 420,
    speedTolerance: 1.4,
    speedSlack: 90,
    maxMoveGap: 1.5,
    reach: 230,
    edgeReach: 60,
    hallRadius: 450,
    chatRadius: 830,
    chatMaxLength: 120,
    chatGapMs: 500,
    killRadius: 200,
    sightRadius: 1280,
    freezeSeconds: 1.5,
    seconds: Object.freeze({
      role: 20,
      gather: 60,
      cutscene: 27,
      briefing: 30,
      bag: 15,
      bagResult: 7,
      vote: 25,
      voteResult: 9
    })
  })
});
