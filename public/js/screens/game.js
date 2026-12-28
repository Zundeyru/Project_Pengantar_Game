import {
  characterTop, createCharacterMarkup, createCharacterSvg, embedAccessory
} from "../character.js";
import {
  ACTOR_SIZE, WALK_SPEED, createActorSheets, createScene, loadMapList, svgToImage
} from "../game/scene.js";
import { areaName, renderCityMap } from "../game/city-map.js";
import { loadItems, makeItemButton } from "../game/items.js";
import { LEAD_SECONDS, PART_SECONDS, loadCutscene } from "../game/cutscenes.js";
import { hush, playMusic, playSound, preloadSounds, speak } from "../audio.js";
import { renderVolume } from "../volume-panel.js";
import { loadPoints } from "../points.js";
import { showEnding } from "./ending.js";

// Layar pertandingan. Server menentukan tahap, waktu, dan hasil lewat "match:state";
// layar ini hanya menampilkan keadaan itu dan mengirim aksi pemain.
const PHASES = {
  role: { title: "Peranmu", hint: "Ingat peran dan isi tasmu. Jangan tunjukkan layar ini." },
  cutscene: { title: "Pembukaan", hint: "" },
  briefing: { title: "Pengarahan", hint: "Dengarkan penjelasan Koordinator Kasus." },
  explore: { title: "Eksplorasi", hint: "Periksa TKP dan tanyai warga." },
  bag: { title: "Buka tas", hint: "Pilih satu pemain. Tiga barang mencurigakannya akan dibuka." },
  bagResult: { title: "Buka tas", hint: "" },
  discuss: { title: "Diskusi", hint: "" },
  vote: { title: "Voting", hint: "" },
  voteResult: { title: "Hasil voting", hint: "" },
  end: { title: "Kasus selesai", hint: "" }
};
const REACH = 170;
const KILL_REACH = 200;
const SEND_EVERY = 100; // milidetik
const BUBBLE_TIME = 5000;
const PEOPLE_TIME = 0.16; // detik untuk menyusul posisi terbaru dari server, supaya jalannya mulus
const TYPE_SPEED = 45; // huruf per detik
const BODY_SIGHT = 800;
const HEARING = 1280; // jarak terjauh langkah orang lain masih terdengar
const HEARD_WALKERS = 2; // hanya yang terdekat, supaya langkahnya tidak menumpuk
const WARNING_SECONDS = 10;
const WARNED_PHASES = new Set(["explore", "bag", "discuss", "vote"]);
const STING_SECONDS = 3; // nada kemenangan Impostor sebelum musik akhir masuk
const COURT_VIEW = { y: 330, camera: 1720 }; // sedikit ke kanan, karena obrolan menutupi sisi itu
const element = (id) => document.querySelector(`#game-${id}`);

let session = null;

export function show(context) {
  document.querySelector("#game-screen").hidden = false;
  session = startSession(context);
  session.update(context.state);
}

export const update = (state) => session?.update(state);
export const updatePeople = (data) => session?.updatePeople(data);
export const addChat = (message) => session?.addChat(message);

export function hide() {
  session?.stop();
  hush();
  session = null;
  document.querySelector("#game-screen").hidden = true;
}

function make(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function startSession({ options, act, onPoints, onNotice, onLeave, onLobby }) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const scene = createScene(element("canvas"));
  const { player } = scene;
  const keys = new Set();
  const sheets = new Map(); // id pemain -> lembar animasi
  const outlines = new Map();
  const bubbles = new Map(); // id pemain -> { text, until }
  let items = new Map();
  let maps = [];
  let state = null;
  let people = [];
  let overlay = null; // notebook, map, item, dialog, chat, confirm
  let briefingPage = 0;
  let playCutscene = null;
  let warning = null; // detak jam yang sedang berbunyi di tahap ini
  let musicTimer = 0;
  let endingView = null;
  let unlocked = []; // aksesori yang baru terbuka karena poin pertandingan ini
  let pages = []; // sisa halaman obrolan
  let pageEnd = ""; // tulisan tombol di halaman terakhir
  let listener = null; // warga yang sedang diajak bicara
  let typing = null; // teks yang sedang muncul huruf demi huruf
  const seenBodies = new Set();
  let itemReturn = null; // buku catatan dibuka lagi setelah melihat barang dari sana
  let shownItem = null;
  let held = null;
  let deadline = null;
  let clockStart = 0;
  let frozenUntil = 0;
  let killAt = 0; // saat cooldown membunuh selesai, khusus Impostor
  let placed = null;
  let sceneKey = "";
  let loading = true;
  let ready = false;
  let travelling = false;
  let edgeArmed = true;
  let nearby = null;
  let sentAt = 0;
  let sentMove = "";
  let panelKey = "";
  let lastTime = 0;
  let frameRequest = 0;
  let noticeTimer = 0;
  let stopped = false;

  const findPlayer = (id) => state.players.find((entry) => entry.id === id);
  const nameOf = (id) => (id === state.me.id ? "Kamu" : findPlayer(id)?.name || "Pemain");
  const mapName = (id) => maps.find((map) => map.id === id)?.nama || "";
  const walkingPhase = () => state.phase === "explore";
  const chatDocked = () => state.phase === "discuss";
  const canWalk = () => walkingPhase() && !overlay && !loading && !travelling && performance.now() >= frozenUntil;

  function tell(text) {
    clearTimeout(noticeTimer);
    onNotice(text);
    noticeTimer = setTimeout(() => onNotice(""), 5000);
  }

  async function send(action, data) {
    const result = await act(action, data);
    if (result?.error && !stopped) {
      tell(result.error);
    }
    return result || {};
  }

  // Keadaan dari server
  function update(next) {
    const previous = state;
    state = next;
    const now = performance.now();
    deadline = next.remaining === null ? null : now + next.remaining;
    clockStart = now - next.clock;
    frozenUntil = now + next.me.frozen;
    killAt = now + (next.me.kill?.remaining || 0);
    if (!ready) {
      return;
    }
    if (previous) {
      announce(previous);
    }
    if (previous?.phase !== next.phase || previous === next) {
      warning?.stop();
      warning = null;
      startPhaseMusic();
      startPhaseSound();
      setOverlay(null);
      keys.clear();
      held = null;
    }
    people = next.people;
    renderHud();
    renderPanel();
    renderPhase();
    if (overlay === "notebook") {
      renderNotebook();
    }
    if (state.ending) {
      renderEnding();
    } else {
      placeScene();
    }
  }

  // Kalau Impostor menang, nadanya berbunyi dulu, baru musiknya masuk perlahan.
  function startPhaseMusic() {
    const music = musicFor(state);
    if (state.ending?.winner !== "impostor") {
      playMusic(music);
      return;
    }
    playMusic(null);
    musicTimer = setTimeout(() => playMusic(music), STING_SECONDS * 1000);
  }

  function musicFor({ phase, session: number, me, ending }) {
    if (["cutscene", "briefing", "role"].includes(phase)) {
      return "eksplorasi-1";
    }
    return phase === "explore" ? `eksplorasi-${Math.min(3, number)}` : phase !== "end" ? "sidang"
      : ending.winner === me.role ? "akhir" : "eksplorasi-1"; // musik kalah belum ada
  }

  function startPhaseSound() {
    typing?.finish();
    if (state.phase === "explore" && state.me.alive) {
      speak("host", state.radio.length / TYPE_SPEED);
    } else if (state.phase === "bagResult" && state.result.id) {
      playSound("buka-tas");
    } else if (state.phase === "voteResult") {
      playSound("hasil-voting");
    } else if (state.phase === "end" && state.ending.winner === "impostor") {
      playSound("impostor-menang");
    }
  }

  // Teks muncul bertahap bersama suara yang berbicara.
  function typeText(node, text, speaker) {
    typing?.finish();
    const shown = make("span");
    const rest = make("span", "is-untyped");
    const started = performance.now();
    const step = () => {
      const count = Math.floor((performance.now() - started) / 1000 * TYPE_SPEED);
      shown.textContent = text.slice(0, count);
      rest.textContent = text.slice(count);
      if (count >= text.length) {
        typing?.finish();
      }
    };
    const timer = setInterval(step, 33);
    node.replaceChildren(shown, rest);
    node.setAttribute("aria-busy", "true"); // pembaca layar menunggu teksnya lengkap
    speak(speaker);
    typing = {
      finish() {
        clearInterval(timer);
        shown.textContent = text;
        rest.textContent = "";
        node.removeAttribute("aria-busy");
        typing = null;
        hush();
      }
    };
    step();
  }

  function announce(previous) {
    if (state.phase === previous.phase && state.voted.length > previous.voted.length) {
      playSound("suara-masuk");
    }
    const out = state.players.filter((entry) =>
      !entry.alive && previous.players.find((old) => old.id === entry.id)?.alive);
    if (state.phase === "explore" && previous.phase !== "explore" && state.me.kill) {
      const { from, remaining } = state.me.kill;
      const wait = Math.ceil(remaining / 1000);
      tell(from ? `Kamu baru bisa membunuh mulai sesi ${from}. Sekarang berbaurlah dan arahkan kecurigaan ke orang lain.` : `${wait ? `Kamu bisa membunuh ${wait} detik lagi.` : "Tim salah pilih, jadi kamu bisa langsung membunuh."} Dekati target saat tidak ada yang melihat, lalu tekan Q.`);
    } else if (out.some((entry) => entry.id === state.me.id) && state.bodies.some((body) => body.id === state.me.id)) {
      tell("Kamu dibunuh Impostor. Sekarang kamu menjadi penonton: tidak terlihat dan hanya bisa mengobrol dengan penonton lain.");
    } else if (out.some((entry) => entry.id === state.me.id) && state.phase !== "end") {
      tell("Kamu tersingkir. Sekarang kamu menjadi penonton: tidak terlihat dan hanya bisa mengobrol dengan penonton lain.");
    } else if (out.length && state.phase !== "voteResult" && state.phase !== "end") {
      tell(out.map((entry) => `${entry.name} ${entry.opened ? "tersingkir. Isi tasnya ada di buku catatan." : "ditemukan tewas. Pelakunya masih di antara kalian."}`).join(" "));
    }
    if (state.phase === "end" && previous.phase !== "end" && state.ending.points) {
      unlocked = onPoints(state.ending.points);
    }
  }

  // Adegan yang harus tampil. Dimuat ulang hanya kalau map, suasana, atau saksinya berubah.
  function placeScene() {
    const { phase, me } = state;
    const cutscene = state.cutscene;
    const map = cutscene ? state.sceneMap : me.map;
    const visitors = cutscene ? [] : state.visitors;
    const key = JSON.stringify([map, state.mood, visitors, Boolean(cutscene)]);
    const court = map === "sidang";
    player.y = court ? COURT_VIEW.y : undefined;
    player.ghost = !me.alive;
    player.sheets = cutscene || (court && !me.alive) ? null : sheets.get(me.id) || null;
    player.name = player.sheets ? "Kamu" : "";
    if (key === sceneKey) {
      if (me.placed !== placed && !loading) {
        player.x = me.x;
        player.facing = me.facing;
      }
      placed = me.placed;
      refreshActors();
      return;
    }

    sceneKey = key;
    placed = me.placed;
    loading = true;
    keys.clear();
    element("loading").hidden = false;
    playCutscene = null;
    const preparing = cutscene && loadCutscene(cutscene.id, scene, () => playSound("eliminasi"));
    preparing?.catch(() => {}); // kegagalannya ditangani di bawah
    scene.load(map, state.mood, {
      x: me.x,
      cameraX: court ? COURT_VIEW.camera : null,
      showTkp: !cutscene && map === state.sceneMap,
      visitors,
      npcs: !cutscene,
      clock: () => (performance.now() - clockStart) / 1000
    }).then(async (loaded) => {
      const play = await preparing;
      if (!loaded || stopped || key !== sceneKey) {
        return;
      }
      playCutscene = play;
      loading = false;
      player.x = state.me.x;
      player.facing = state.me.facing;
      const [left, right] = scene.map.batas;
      edgeArmed = player.x > left && player.x < right;
      element("loading").hidden = true;
      refreshActors();
    }, fail);
  }

  function updatePeople(data) {
    if (state && data.map === state.me.map) {
      people = data.people;
      refreshActors();
    }
  }

  function refreshActors() {
    if (loading || !scene.map || state.cutscene) {
      return;
    }
    const { actors } = scene;
    // Warga yang sudah diajak bicara diberi nama, supaya mudah dikenali lagi.
    for (const npc of scene.npcs) {
      npc.label = state.met.find((person) => person.map === scene.map.id && person.sprite === npc.item.npc)?.name;
    }
    const visible = people.filter((person) => sheets.has(person.id));
    const bodies = state.bodies.filter((body) => body.map === scene.map.id && outlines.has(body.id));
    const wanted = new Set([...visible.map(({ id }) => id), ...bodies.map(({ id }) => id)]);
    for (let index = actors.length - 1; index >= 0; index -= 1) {
      if (!wanted.has(actors[index].id)) {
        actors.splice(index, 1);
      }
    }
    for (const body of bodies) {
      let actor = actors.find((entry) => entry.id === body.id);
      if (!actor) {
        actor = { id: body.id };
        actors.unshift(actor);
      }
      Object.assign(actor, {
        x: body.x, goal: body.x, facing: 1, outline: outlines.get(body.id),
        label: `${findPlayer(body.id).name} (tersingkir)`, bubble: ""
      });
    }
    for (const person of visible) {
      let actor = actors.find((entry) => entry.id === person.id);
      if (!actor) {
        actor = { id: person.id, x: person.x, name: findPlayer(person.id).name, sheets: sheets.get(person.id) };
        actors.push(actor);
      }
      if (Math.abs(actor.x - person.x) > 700) {
        actor.x = person.x;
      }
      actor.goal = person.x;
      actor.speed = Math.abs(person.x - actor.x) / PEOPLE_TIME / WALK_SPEED;
      actor.walking = person.moving;
      actor.y = scene.map.id === "sidang" ? COURT_VIEW.y : undefined;
      if (Math.abs(actor.x - person.x) < 2) {
        actor.facing = person.facing;
      }
      actor.held = person.held;
    }
  }

  function updateBubbles(now) {
    for (const actor of [player, ...scene.actors]) {
      const id = actor === player ? state.me.id : actor.id;
      const spoken = bubbles.get(id);
      const item = items.get(actor === player ? held : actor.held);
      actor.bubble = spoken && spoken.until > now ? spoken.text
        : item ? `Menunjukkan: ${item.nama}` : "";
    }
  }

  // Bagian atas dan tas
  function renderHud() {
    const { phase, me } = state;
    const info = PHASES[phase];
    element("session").textContent = [
      state.caseTitle, state.session ? `Sesi ${state.session} dari ${state.sessions}` : "Persiapan"
    ].filter(Boolean).join(" · ");
    element("phase").textContent = info.title;
    element("hint").textContent = hintText(info);
    element("kill").hidden = !me.kill;
    element("open-chat").hidden = !walkingPhase() && phase !== "voteResult";
    element("open-notebook").hidden = ["role", "cutscene", "end"].includes(phase);
    element("chat-title").textContent = me.alive ? "Obrolan" : "Obrolan penonton";

    // Hanya yang sudah ditemukan. Sisanya harus dicari sendiri.
    element("clues").hidden = phase !== "explore" || !me.alive;
    const count = make("li");
    count.append(make("strong", "", `Catatan: ${state.clues.length} keterangan`));
    element("clues").replaceChildren(count, ...state.clues.slice(-4).map((clue) => {
      const row = make("li", "is-done");
      row.append(
        make("strong", "", clue.title),
        make("span", "", mapName(clue.map))
      );
      return row;
    }));

    element("items").hidden = !["explore", "discuss"].includes(phase) || !me.alive;
    element("items").replaceChildren(...me.bag.map((id, index) => {
      const button = makeItemButton(items.get(id), () => openItem(id));
      button.prepend(make("kbd", "", String(index + 1)));
      button.setAttribute("aria-pressed", String(held === id));
      return button;
    }));
  }

  function hintText(info) {
    if (!state.me.alive && state.phase !== "end") {
      return "Kamu menonton. Penonton boleh berkeliling, tetapi tidak bisa memeriksa atau memilih.";
    }
    return state.question || (state.phase === "explore" && state.radio ? `Koordinator: ${state.radio}` : info.hint);
  }

  // Panel di tengah layar
  function openPanel({ key, title, text = "", body = [], actions = [], wide = false }) {
    if (key !== panelKey) {
      panelKey = key;
      const focused = element("panel").contains(document.activeElement) ? document.activeElement.dataset.key : null;
      element("panel-title").textContent = title;
      element("panel-text").textContent = text;
      element("panel-body").replaceChildren(...body);
      element("panel-actions").replaceChildren(...actions);
      element("panel").firstElementChild.classList.toggle("is-wide", wide);
      if (focused) {
        element("panel").querySelector(`[data-key="${focused}"]`)?.focus();
      }
    }
    element("panel").hidden = false;
  }

  function closePanel() {
    panelKey = "";
    element("panel").hidden = true;
  }

  function makeButton(label, action, look = "") {
    const button = make("button", `button ${look}`, label);
    button.type = "button";
    button.dataset.key = label;
    button.addEventListener("click", action);
    return button;
  }

  function makeItemRow(ids, className = "item-row") {
    const row = make("div", className);
    row.append(...ids.map((id) => {
      const item = items.get(id);
      const button = makeItemButton(item, () => openItem(id));
      button.append(make("small", "", item.ciri || ""));
      return button;
    }));
    return row;
  }

  function makeVoteCard(id, index) {
    const target = findPlayer(id);
    const chosen = state.myVote?.target === id;
    const card = make("button", "vote-card");
    card.type = "button";
    card.dataset.key = id;
    card.disabled = !state.me.alive;
    card.setAttribute("aria-pressed", String(chosen));
    card.append(make("kbd", "", String(index + 1)), createCharacterSvg(target.character, options), make("span", "", nameOf(id)));
    if (target.opened) {
      const icons = make("span", "vote-items");
      icons.append(...target.opened.items.map((item) => {
        const icon = document.createElement("img");
        icon.src = `/assets/${items.get(item).ikon}`;
        icon.alt = items.get(item).nama;
        icon.title = items.get(item).nama;
        return icon;
      }));
      card.append(icons);
    }
    if (state.voted.includes(id)) {
      card.append(make("small", "vote-done", "Sudah memilih"));
    }
    card.addEventListener("click", () => send("vote", { target: id }));
    return card;
  }

  function makeVoteCards() {
    const cards = make("div", "tutorial-choices");
    cards.append(...state.choices.map(makeVoteCard));
    return cards;
  }

  function renderPanel() {
    const { phase, me, result } = state;
    const key = JSON.stringify([phase, state.session, me.ready, me.alive, state.voted, state.myVote, result?.id, state.choices]);
    const alive = state.players.filter((entry) => entry.alive).length;

    if (phase === "role") {
      const impostor = me.role === "impostor";
      const body = [makeItemRow(me.bag, "item-row is-six")];
      if (me.secret) {
        body.unshift(make("p", "game-secret", me.secret));
      }
      openPanel({
        key, wide: true, body,
        title: impostor ? "Kamu Impostor" : "Kamu Investigator",
        text: impostor
          ? "Berbaur dan jangan sampai terpilih. Mulai sesi 4, bunuh Investigator yang sendirian dengan tombol Q sampai tersisa satu. Setelah membunuh, tunggu cooldown-nya selesai."
          : `Temukan Impostor dalam ${state.sessions} sesi. Alat kejahatannya ada di tas Impostor. Mulai sesi 4 Impostor bisa membunuh, jadi jangan berjalan sendirian.`,
        actions: [me.ready ? make("p", "", "Menunggu pemain lain...") : makeButton("Siap", () => send("ready"))]
      });
    } else if (phase === "bag") {
      openPanel({
        key, wide: true, body: [makeVoteCards()],
        title: "Tas siapa yang dibuka?",
        text: `${state.voted.length} dari ${alive} orang sudah memilih. Suara terbanyak menang, seri diundi.`
      });
    } else if (phase === "bagResult") {
      const target = result.id && findPlayer(result.id);
      openPanel({
        key, wide: true,
        title: target ? `Tas ${target.name}` : "Semua tas sudah terbuka",
        text: target ? "Tiga barang mencurigakan. Tiga barang aman tetap tertutup." : "",
        body: target ? [makeItemRow(target.opened.items)] : []
      });
    } else if (phase === "vote") {
      const skip = makeButton("Lewati voting (0)", () => send("vote", { target: null }), "button-white");
      skip.disabled = !me.alive;
      skip.setAttribute("aria-pressed", String(Boolean(state.myVote) && state.myVote.target === null));
      openPanel({
        key, wide: true, body: [makeVoteCards()],
        title: "Siapa Impostornya?",
        text: `Tersingkir jika dipilih lebih dari separuh (minimal ${Math.floor(alive / 2) + 1} suara). ${state.voted.length} dari ${alive} sudah memilih.`,
        actions: [skip, makeButton("Lihat catatan (Tab)", () => setOverlay("notebook"), "button-white")]
      });
    } else if (phase === "voteResult") {
      renderVoteResult(key);
    } else {
      closePanel();
    }
  }

  function renderVoteResult(key) {
    const { result } = state;
    const out = result.id && findPlayer(result.id);
    const body = [];
    if (result.counts) {
      const list = make("ul", "vote-counts");
      list.append(...result.counts.sort((a, b) => b.count - a.count).map(({ id, count }) =>
        make("li", "", `${id ? findPlayer(id).name : "Lewati voting"}: ${count} suara`)));
      body.push(list);
    }
    if (out) {
      body.push(makeItemRow(out.opened.items));
    }
    openPanel({
      key, body, wide: Boolean(out),
      title: out ? `${out.name} tersingkir` : "Tidak ada yang tersingkir",
      text: out
        ? `${out.name} bukan Impostor. Tiga barang mencurigakannya dibuka. Hati-hati di sesi berikutnya.`
        : result.counts ? "Tidak ada yang dipilih lebih dari separuh." : "Tidak ada mayoritas. Pilihan suara dirahasiakan sampai kasus selesai."
    });
  }

  // Dibuat sekali. Kiriman keadaan berikutnya tidak mengulang animasinya.
  function renderEnding() {
    endingView ||= showEnding(element("ending"), {
      state, options, items, unlocked, total: loadPoints(), onLobby, onMenu: onLeave
    });
  }

  // Adegan pembuka, pengarahan, dan panel diskusi
  function renderPhase() {
    element("cutscene").hidden = !state.cutscene;
    if (state.cutscene) {
      element("cutscene-title").textContent = state.caseTitle;
      element("cutscene-skip").disabled = state.me.ready;
      element("cutscene-skip").textContent = state.me.ready ? "Menunggu yang lain" : "Lewati";
    }
    renderBriefing();
    if (overlay !== "dialog") {
      element("dialog").hidden = true;
    }
    element("chat").hidden = !chatDocked() && overlay !== "chat";
    element("chat").classList.toggle("is-docked", chatDocked());

    const opened = state.players.filter((entry) => entry.opened);
    element("opened").hidden = state.phase !== "discuss" || !opened.length;
    element("opened").replaceChildren(make("h2", "", "Tas yang terbuka"), ...opened.map((entry) => {
      const row = make("section");
      row.append(make("h3", "", entry.alive ? nameOf(entry.id) : `${nameOf(entry.id)} (tersingkir)`), makeItemRow(entry.opened.items, "item-row is-small"));
      return row;
    }));
  }

  // Koordinator menjelaskan kasus. Tiap pemain membuka halamannya sendiri.
  function renderBriefing() {
    const { briefing, me } = state;
    element("briefing").hidden = !briefing;
    if (!briefing) {
      briefingPage = 0;
      element("briefing-line").textContent = "";
      return;
    }
    const { victim, lines } = briefing;
    const last = briefingPage === lines.length - 1;
    const row = (label, value) => [make("dt", "", label), make("dd", "", value)];
    element("briefing-file").replaceChildren(
      ...row("Berkas kasus", state.caseTitle),
      ...row("Korban", `${victim.nama}, ${victim.umur} tahun`),
      ...row("Pekerjaan", victim.pekerjaan),
      ...row("Tempat kejadian", areaName(state.sceneMap))
    );
    element("briefing-count").textContent = `${briefingPage + 1} dari ${lines.length}`;
    if (element("briefing-line").textContent !== lines[briefingPage]) {
      typeText(element("briefing-line"), lines[briefingPage], "host");
    }
    element("briefing-back").disabled = briefingPage === 0;
    element("briefing-next").disabled = last && me.ready;
    element("briefing-next").textContent = !last ? "Lanjut (E)" : me.ready ? "Menunggu yang lain" : "Siap bertugas (E)";
  }

  function turnBriefing(step) {
    if (typing && step > 0) {
      typing.finish();
      return;
    }
    const page = briefingPage + step;
    if (page >= state.briefing.lines.length) {
      if (!state.me.ready) {
        send("ready");
      }
    } else if (page >= 0) {
      briefingPage = page;
      renderBriefing();
    }
  }

  function updateCutscene(now) {
    const { total, lines } = state.cutscene;
    const progress = Math.max(0, 1 - (deadline - now) / total);
    const seconds = progress * (LEAD_SECONDS + PART_SECONDS * lines.length) - LEAD_SECONDS;
    const step = Math.min(lines.length - 1, Math.floor(seconds / PART_SECONDS));
    const text = lines[step] || "";
    if (element("cutscene-text").textContent !== text) {
      element("cutscene-text").textContent = text;
    }
    element("cutscene").classList.toggle("is-title", step < 0);
    playCutscene?.(seconds);
  }

  function showPage() {
    const speaker = element("speaker").textContent;
    typeText(element("line"), pages.shift(), speaker === "Koordinator Kasus" ? "host" : "npc");
    element("next").textContent = pages.length ? "Lanjut (E)" : pageEnd;
  }

  // Tekan pertama melengkapi teks yang masih muncul, berikutnya ganti halaman atau menutup.
  function turnPage() {
    if (typing) {
      typing.finish();
    } else if (pages.length) {
      showPage();
    } else {
      setOverlay(null);
    }
  }

  // Jendela yang dibuka pemain sendiri
  function setOverlay(next) {
    if (overlay === "dialog" && next !== "dialog") {
      typing?.finish();
    }
    if (scene.map) {
      scene.listener = next === "dialog" ? listener : null;
    }
    const returning = overlay === "item";
    overlay = next;
    keys.clear();
    for (const id of ["notebook", "map", "item", "confirm"]) {
      element(id).hidden = next !== id;
    }
    element("dialog").hidden = next !== "dialog";
    element("chat").hidden = next !== "chat" && !chatDocked();
    if (next === "notebook") {
      if (!returning) {
        playSound("buku-catatan");
      }
      renderNotebook();
      element("close-notebook").focus();
    } else if (next === "chat") {
      element("message").focus();
    } else if (next === "confirm") {
      element("confirm-text").textContent = state.me.alive
        ? "Kamu akan dianggap tersingkir dan isi tasmu dibuka."
        : "Kamu tidak akan melihat akhir kasus ini.";
      renderVolume(element("volume"));
      element("stay").focus();
    } else {
      document.activeElement?.blur?.();
    }
  }

  function renderNotebook() {
    const section = (title, content) => {
      const box = make("section");
      box.append(make("h3", "", title), ...content);
      return box;
    };
    const noteList = (notes, empty) => {
      const list = make("ul");
      list.append(...(notes.length ? notes.map((note) => {
        const row = make("li");
        row.append(make("strong", "", `${note.title}:`), ` ${note.text}`);
        return row;
      }) : [make("li", "", empty)]));
      return list;
    };
    const { notes, bag } = state.me;
    const sessions = Array.from({ length: Math.max(1, state.session) }, (_, index) => index + 1);
    const opened = state.players.filter((entry) => entry.opened);
    element("notebook-title").textContent = state.caseTitle || "Buku catatan";
    element("notes").replaceChildren(
      section("Pengarahan", [noteList(notes.filter((note) => note.kind === "briefing"), "Belum ada pengarahan.")]),
      ...sessions.map((number) => section(`Sesi ${number}`, [
        noteList(notes.filter((note) => note.session === number && note.kind !== "briefing"), "Belum ada temuan.")
      ])),
      section("Tas yang sudah dibuka", opened.length
        ? opened.flatMap((entry) => [make("p", "", `${nameOf(entry.id)}. ${entry.opened.reason}.`), makeItemRow(entry.opened.items, "item-row is-small")])
        : [make("p", "", "Belum ada tas yang dibuka.")]),
      section("Barang kamu", [makeItemRow(bag, "item-row is-small")])
    );
  }

  function openItem(id) {
    const item = items.get(id);
    itemReturn = overlay === "notebook" ? "notebook" : null;
    shownItem = id;
    element("item-picture").src = `/assets/${item.ikonBesar}`;
    element("item-name").textContent = item.nama;
    element("item-trait").textContent = item.ciri || "Barang biasa yang aman.";
    element("item-hold").hidden = !walkingPhase() || !state.me.alive || !state.me.bag.includes(id);
    element("item-hold").textContent = held === id ? "Simpan lagi" : "Tunjukkan ke yang dekat";
    setOverlay("item");
    element("item-close").focus();
  }

  async function toggleHold(id) {
    const next = held === id ? null : id;
    if (!(await send("hold", { item: next })).error) {
      held = next;
      renderHud();
    }
  }

  // Obrolan
  function addChat({ id, name, text, ghost }) {
    const row = make("li", ghost ? "is-ghost" : "");
    row.append(make("strong", "", `${id === state.me.id ? "Kamu" : name}:`), ` ${text}`);
    element("chat-log").append(row);
    row.scrollIntoView({ block: "nearest" });
    if (!ghost) {
      bubbles.set(id, { text, until: performance.now() + BUBBLE_TIME });
    }
  }

  function sendChat() {
    const text = element("message").value.trim();
    element("message").value = "";
    if (!chatDocked()) {
      setOverlay(null);
    }
    if (text) {
      sendMove(true);
      send("chat", { text });
    }
  }

  // Titik interaksi di map ini
  function targets() {
    if (!walkingPhase()) {
      return [];
    }
    const doors = scene.map.pintu.map((door) => ({
      x: door.x, label: door.nama, action: () => travel(door.ke, true)
    }));
    if (!state.me.alive) {
      return doors;
    }
    // Semua warga bisa diajak bicara, jadi pemain harus mencari sendiri siapa yang tahu sesuatu.
    const people = scene.npcs.map((npc) => ({
      x: npc.x, label: npc.label ? `Tanya ${npc.label}` : `Bicara dengan ${npc.name}`, action: () => talk(npc)
    }));
    if (scene.map.id === state.sceneMap) {
      people.push({ x: scene.map.tkp.x, label: "Periksa TKP", action: inspect });
    }
    return [...doors, ...people];
  }

  async function talk(npc) {
    sendMove(true);
    listener = npc;
    openAnswer(await send("talk", { npc: npc.item.npc }));
  }

  async function inspect() {
    sendMove(true);
    listener = null;
    const result = await send("inspect");
    if (result.ok) {
      playSound("periksa");
    }
    openAnswer(result);
  }

  function openAnswer(result) {
    if (result.ok && state.phase === "explore") {
      setOverlay("dialog");
      pages = [...result.pages];
      pageEnd = result.noted ? "Simpan di catatan (E)" : "Tutup (E)";
      element("speaker").textContent = result.title;
      showPage();
    }
  }

  async function travel(to, door = false) {
    setOverlay(null);
    sendMove(true);
    travelling = true;
    if ((await send("travel", { to, door })).ok) {
      playSound(door ? "pintu" : "teleport");
    }
    travelling = false;
  }

  function openMap() {
    renderCityMap(element("map-areas"), {
      mood: state.mood,
      here: scene.map.id,
      onChoose: (map) => travel(map)
    });
    setOverlay("map");
    element("close-map").focus();
  }

  // Tombol membunuh: gelap dan menghitung mundur saat cooldown, menyala saat ada target di dekat.
  function updateKill(now) {
    const { kill: info } = state.me;
    if (!info) {
      return;
    }
    const left = Math.max(0, killAt - now);
    const near = !left && !info.from && scene.actors.some((actor) => findPlayer(actor.id) && Math.abs(actor.x - player.x) <= KILL_REACH);
    const button = element("kill");
    const text = info.from ? `Sesi ${info.from}` : left ? String(Math.ceil(left / 1000)) : "";
    button.style.setProperty("--left", info.total ? (left / info.total).toFixed(3) : 0);
    button.classList.toggle("is-near", near);
    button.classList.toggle("is-locked", Boolean(info.from));
    if (element("kill-time").textContent !== text) {
      element("kill-time").textContent = text;
      button.setAttribute("aria-disabled", String(Boolean(text)));
    }
  }

  function kill() {
    if (state.me.kill && !state.me.kill.from && canWalk()) {
      sendMove(true);
      send("kill");
    }
  }

  // Setiap frame
  function sendMove(force = false) {
    const now = performance.now();
    const move = { x: Math.round(player.x), facing: player.facing, moving: player.moving && !force };
    const text = JSON.stringify(move);
    if (!walkingPhase() || loading || text === sentMove || (!force && now - sentAt < SEND_EVERY)) {
      return;
    }
    sentAt = now;
    sentMove = text;
    act("move", move);
  }

  function updateWalk(delta) {
    const pressed = (...codes) => codes.some((code) => keys.has(code));
    const direction = canWalk()
      ? Number(pressed("KeyD", "ArrowRight")) - Number(pressed("KeyA", "ArrowLeft"))
      : 0;
    scene.move(direction, delta);
    playSteps();
    findBody();
    sendMove();
    if (!canWalk() || !scene.map.teleport) {
      return;
    }
    const [left, right] = scene.map.batas;
    const atEdge = player.x <= left || player.x >= right;
    if (atEdge && edgeArmed) {
      edgeArmed = false;
      openMap();
    } else if (!atEdge) {
      edgeArmed = true;
    }
  }

  // Langkah orang lain makin pelan kalau makin jauh. Semua peran bunyinya sama.
  function playSteps() {
    if (!walkingPhase() || loading) {
      return;
    }
    if (player.moving && state.me.alive) {
      playSound("langkah");
    }
    scene.actors
      .filter((actor) => actor.moving && !actor.outline)
      .map((actor) => ({ id: actor.id, distance: Math.abs(actor.x - player.x) }))
      .filter(({ distance }) => distance < HEARING)
      .sort((a, b) => a.distance - b.distance)
      .slice(0, HEARD_WALKERS)
      .forEach(({ id, distance }) => playSound("langkah", { who: id, volume: 0.6 * (1 - distance / HEARING) }));
  }

  // Detak 10 detik terakhir. Kalau pemain baru masuk lagi, mulai dari posisi yang sesuai.
  function warnTime(now) {
    const left = (deadline - now) / 1000;
    if (!warning && deadline !== null && left > 0 && left <= WARNING_SECONDS && WARNED_PHASES.has(state.phase)) {
      warning = playSound("waktu-hampir-habis", { from: WARNING_SECONDS - left });
    }
  }

  // Hanya terdengar oleh orang yang melihat korbannya: pelaku, korban, atau yang menemukannya.
  function findBody() {
    const body = !loading && walkingPhase() && state.bodies.find((entry) =>
      !seenBodies.has(entry.id) && entry.map === scene.map.id && Math.abs(entry.x - player.x) < BODY_SIGHT);
    if (body) {
      seenBodies.add(body.id);
      playSound("eliminasi");
    }
  }

  function updatePrompt() {
    const prompt = element("prompt");
    const distance = (target) => Math.abs(target.x - player.x);
    const list = canWalk() ? targets().sort((a, b) => distance(a) - distance(b)) : [];
    nearby = list.find((target) => target.action && distance(target) < REACH) || null;
    prompt.hidden = !nearby;
    if (!nearby) {
      return;
    }
    const width = element("canvas").parentElement.clientWidth;
    const point = scene.toScreen(nearby.x, (player.bubble ? 390 : 480) + player.labelTop);
    element("prompt-label").textContent = nearby.label;
    const half = prompt.offsetWidth / 2 + 8;
    prompt.style.left = `${Math.max(half, Math.min(width - half, point.x))}px`;
    prompt.style.top = `${point.y}px`;
  }

  function updateTimer(now) {
    const seconds = deadline === null ? null : Math.max(0, Math.ceil((deadline - now) / 1000));
    const text = seconds === null ? "" : `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
    const timer = element("timer");
    if (timer.textContent !== text) {
      timer.textContent = text;
      timer.classList.toggle("is-late", seconds !== null && seconds <= 10);
    }
  }

  function loop(now) {
    const delta = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (ready) {
      updateTimer(now);
      warnTime(now);
      updateKill(now);
      if (state.cutscene) {
        updateCutscene(now);
      }
      if (scene.map && !endingView) {
        updateWalk(delta);
        if (!state.cutscene) {
          updateBubbles(now);
        }
        scene.render();
        updatePrompt();
      }
    }
    frameRequest = requestAnimationFrame(loop);
  }

  // Masukan
  function onKeyDown(event) {
    if (!ready || event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const consume = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    const { code } = event;
    const typing = event.target === element("message");

    if (code === "Escape") {
      consume();
      if (typing && chatDocked()) {
        element("message").blur();
      } else if (overlay === "item") {
        setOverlay(itemReturn);
      } else if (overlay) {
        setOverlay(null);
      } else if (state.phase !== "end") {
        setOverlay("confirm");
      }
      return;
    }
    if (typing || overlay === "confirm" || overlay === "map" || overlay === "item") {
      return;
    }
    if (code === "Tab" && !element("open-notebook").hidden) {
      consume();
      if (!event.repeat) {
        setOverlay(overlay === "notebook" ? null : "notebook");
      }
      return;
    }
    if (overlay === "notebook") {
      return;
    }
    if (overlay === "dialog" || state.briefing) {
      if (code === "KeyE" || code === "Enter") {
        consume();
        if (!event.repeat) {
          if (overlay === "dialog") {
            turnPage();
          } else {
            turnBriefing(1);
          }
        }
      }
      return;
    }
    const digit = /^Digit([0-6])$/.exec(code)?.[1];
    if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(code) && walkingPhase()) {
      consume();
      keys.add(code);
    } else if (event.repeat) {
      return;
    } else if (state.phase === "bag" || state.phase === "vote") {
      const target = state.choices[Number(digit) - 1];
      if (digit && state.me.alive && (target || (digit === "0" && state.phase === "vote"))) {
        consume();
        send("vote", { target: target || null });
      }
    } else if (code === "KeyE" && nearby && canWalk()) {
      consume();
      nearby.action();
    } else if ((code === "KeyT" || code === "Enter") && chatDocked()) {
      consume();
      element("message").focus();
    } else if ((code === "KeyT" || code === "Enter") && !element("open-chat").hidden && !loading) {
      consume();
      setOverlay("chat");
    } else if (Number(digit) > 0 && state.me.alive && !element("items").hidden) {
      consume();
      const id = state.me.bag[Number(digit) - 1];
      if (walkingPhase()) {
        toggleHold(id);
      } else {
        openItem(id);
      }
    } else if (code === "KeyQ") {
      kill();
    }
  }

  function bind() {
    const click = (id, action) => element(id).addEventListener("click", (event) => {
      event.currentTarget.blur();
      if (ready) {
        action();
      }
    }, { signal });
    window.addEventListener("keydown", onKeyDown, { capture: true, signal });
    window.addEventListener("keyup", (event) => keys.delete(event.code), { signal });
    window.addEventListener("blur", () => keys.clear(), { signal });
    click("next", turnPage);
    click("briefing-next", () => turnBriefing(1));
    click("briefing-back", () => turnBriefing(-1));
    click("prompt", () => canWalk() && nearby?.action());
    click("exit", () => setOverlay("confirm"));
    click("stay", () => setOverlay(null));
    click("leave", onLeave);
    click("open-notebook", () => setOverlay("notebook"));
    click("close-notebook", () => setOverlay(null));
    click("open-chat", () => setOverlay(overlay === "chat" ? null : "chat"));
    click("close-map", () => setOverlay(null));
    click("kill", kill);
    click("cutscene-skip", () => send("ready"));
    click("item-close", () => setOverlay(itemReturn));
    click("item-hold", () => {
      setOverlay(null);
      toggleHold(shownItem);
    });
    element("chat-form").addEventListener("submit", (event) => {
      event.preventDefault();
      sendChat();
    }, { signal });
    for (const button of element("touch").children) {
      const { code } = button.dataset;
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        keys.add(code);
      }, { signal });
      for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
        button.addEventListener(type, () => keys.delete(code), { signal });
      }
      button.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
    }
  }

  function fail(error) {
    if (!stopped) {
      console.error(error);
      onNotice(`Permainan gagal dimuat: ${error.message}`);
    }
  }

  // Karakter pemain lain menyusul satu per satu, jadi pemain bisa mulai lebih cepat.
  async function loadLook({ id, character }) {
    await embedAccessory(character.accessory);
    sheets.set(id, await createActorSheets((pose) => createCharacterMarkup(character, options, pose)));
    outlines.set(id, await svgToImage(createCharacterMarkup(character, options, {
      outline: true, atr: `width="${ACTOR_SIZE}" height="${ACTOR_SIZE}"`
    })));
    if (!stopped && ready) {
      refreshActors();
    }
  }

  async function begin() {
    const me = findPlayer(state.me.id);
    [items, maps] = await Promise.all([loadItems(), loadMapList(), loadLook(me)]);
    if (stopped) {
      return;
    }
    player.labelTop = Math.min(50, characterTop(me.character) * ACTOR_SIZE / 512 - 26);
    ready = true;
    update(state);
    for (const other of state.players.filter((entry) => entry.id !== me.id)) {
      await loadLook(other);
    }
  }

  bind();
  preloadSounds();
  for (const id of ["panel", "dialog", "cutscene", "briefing", "opened", "chat", "notebook", "map", "item", "confirm", "ending"]) {
    element(id).hidden = true;
  }
  element("chat-log").replaceChildren();
  element("loading").hidden = false;
  frameRequest = requestAnimationFrame(loop);
  queueMicrotask(() => begin().catch(fail));

  return {
    update,
    updatePeople,
    addChat,
    stop() {
      stopped = true;
      warning?.stop();
      clearTimeout(musicTimer);
      endingView?.stop();
      clearTimeout(noticeTimer);
      onNotice("");
      listeners.abort();
      cancelAnimationFrame(frameRequest);
    }
  };
}
