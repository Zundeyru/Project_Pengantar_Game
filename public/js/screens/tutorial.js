import {
  characterTop, createCharacterMarkup, createCharacterSvg, embedAccessory
} from "../character.js";
import {
  ACTOR_SIZE, createActorSheets, createScene, loadNpcSheets, svgToImage
} from "../game/scene.js";
import { hush, playSound, preloadSounds, speak } from "../audio.js";

// Pelatihan NSIU (GDD 8.1): sembilan tahap, satu pemain, rekan latihan memakai naskah tetap.
const STEPS = [
  { title: "Bergerak", text: "Jalan ke kanan dan ke kiri dengan tombol A dan D atau panah." },
  { title: "Pengarahan", text: "Temui Koordinator Kasus lalu tekan E." },
  { title: "Buku catatan", text: "Tekan Tab untuk membuka buku catatan, lalu tutup lagi." },
  { title: "Periksa TKP", text: "Dekati tempat kejadian dan tempat sampah, lalu tekan E." },
  { title: "Tunjukkan barang", text: "Dekati Kiko, lalu tekan angka 1 sampai 6 untuk memperlihatkan barang." },
  { title: "Tanya saksi", text: "Jalan ke tepi kanan taman, pergi ke Kafe, lalu tanya Pegawai kafe dengan E." },
  { title: "Obrolan", text: "Dekati Kiko. Tekan Enter atau T, tulis pesan, lalu kirim dengan Enter." },
  { title: "Diskusi dan voting", text: "Dengarkan semua orang, lalu pilih yang paling mencurigakan." },
  { title: "Jadi Impostor", text: "Dekati Kiko. Tekan Q saat tidak ada yang melihat." }
];
const ITEMS = ["Buku catatan", "Payung", "Kunci kamar", "Gelas teh", "Tali tambang", "Sarung tangan"];
const TRAINEES = {
  Kiko: { color: "ocean", eyes: "round", accessory: "none" },
  Momo: { color: "sun", eyes: "line", accessory: "tape" },
  Bobi: { color: "berry", eyes: "angry", accessory: "none" }
};
const COORDINATOR = "Koordinator Kasus";
const REACH = 170;
const CHAT_RADIUS = 830; // sekitar 5 meter
const KILL_RADIUS = 200; // sekitar 1,2 meter
const element = (id) => document.querySelector(`#tutorial-${id}`);

let stopSession = null;

export function show(context) {
  document.querySelector("#tutorial-screen").hidden = false;
  stopSession = startSession(context);
}

export function hide() {
  stopSession?.();
  stopSession = null;
  document.querySelector("#tutorial-screen").hidden = true;
}

function startSession({ character, options, onExit, onMultiplayer, onError }) {
  const listeners = new AbortController();
  const scene = createScene(element("canvas"));
  const { player } = scene;
  const keys = new Set();
  const walked = { left: 0, right: 0 };
  const notes = { briefing: [], findings: [], witnesses: [] };
  const inspected = new Set();
  const timers = new Set();
  let sheets = {};
  let step = 0;
  let mode = "loading"; // loading, explore, dialog, notebook, chat, panel
  let modeBeforeNotebook = "explore";
  let dialog = null;
  let heldItem = null;
  let nearby = null;
  let edgeArmed = true;
  let frozen = false;
  let watched = true;
  let lastTime = 0;
  let frameRequest = 0;
  let stopped = false;

  const actor = (name) => scene.actors.find((entry) => entry.name === name);
  const trainee = (name, x, extra = {}) =>
    ({ name, x, facing: -1, sheets: sheets[name], ...extra });

  function later(callback, delay) {
    const timer = setTimeout(() => {
      timers.delete(timer);
      callback();
    }, delay);
    timers.add(timer);
  }

  function setMode(next) {
    mode = next;
    keys.clear();
    element("dialog").hidden = next !== "dialog";
    element("notebook").hidden = next !== "notebook";
    element("chat").hidden = next !== "chat";
    element("panel").hidden = next !== "panel";
    element("loading").hidden = next !== "loading";
  }

  // Tahapan
  function goToStep(next) {
    step = next;
    const { title, text } = STEPS[step];
    element("step").textContent = `Tahap ${step + 1} dari ${STEPS.length}`;
    element("task-title").textContent = title;
    setHint(text);
    element("open-notebook").hidden = step < 2 || step === 8;
    element("open-chat").hidden = step !== 6;
    element("items").hidden = step < 4 || step > 6;
    element("eliminate").hidden = step !== 8;
  }

  function setHint(text) {
    if (element("task-text").textContent !== text) {
      element("task-text").textContent = text;
    }
  }

  // Dialog
  function talk(lines, onDone = () => {}) {
    dialog = { lines, index: 0, onDone };
    setMode("dialog");
    showLine();
  }

  function showLine() {
    const [speaker, text] = dialog.lines[dialog.index];
    speak(speaker.startsWith("Koordinator") ? "host" : "npc", 0.6 + text.length * 0.035);
    element("speaker").textContent = speaker;
    element("line").textContent = text;
    element("next").focus();
  }

  function nextLine() {
    hush();
    dialog.index += 1;
    if (dialog.index < dialog.lines.length) {
      showLine();
      return;
    }
    const { onDone } = dialog;
    dialog = null;
    setMode("explore");
    onDone();
  }

  // Panel dengan pilihan
  function openPanel(title, text, choices) {
    element("panel-title").textContent = title;
    element("panel-text").textContent = text;
    const list = element("choices");
    list.replaceChildren(...choices.map(({ label, look = "", character: face, action }) => {
      const button = document.createElement("button");
      button.type = "button";
      button.className = face ? "vote-card" : `button ${look}`;
      if (face) {
        button.append(createCharacterSvg(face, options));
      }
      button.append(label);
      button.addEventListener("click", () => {
        setMode("explore");
        action();
      });
      return button;
    }));
    setMode("panel");
    list.firstElementChild.focus();
  }

  function askExit() {
    if (mode !== "explore") {
      return;
    }
    openPanel("Keluar dari tutorial?", "Kalau keluar sekarang, tutorial dimulai lagi dari tahap pertama.", [
      { label: "Lanjut tutorial", action: () => {} },
      { label: "Keluar", look: "button-white", action: onExit }
    ]);
  }

  // Buku catatan
  function openNotebook() {
    modeBeforeNotebook = mode;
    const fill = (id, entries, empty) => element(id).replaceChildren(
      ...(entries.length ? entries : [empty]).map((entry) => {
        const item = document.createElement("li");
        item.textContent = entry;
        return item;
      })
    );
    fill("note-briefing", notes.briefing, "Belum ada pengarahan.");
    fill("note-findings", notes.findings, "Belum ada temuan.");
    fill("note-witnesses", notes.witnesses, "Belum ada keterangan.");
    fill("note-items", ITEMS);
    playSound("buku-catatan");
    setMode("notebook");
    element("close-notebook").focus();
  }

  function closeNotebook() {
    if (modeBeforeNotebook === "voting") {
      openVoting();
      return;
    }
    setMode(modeBeforeNotebook);
    if (step === 2) {
      goToStep(3);
    }
  }

  // Barang
  function holdItem(index) {
    heldItem = index;
    player.bubble = heldItem === null ? "" : `Memegang: ${ITEMS[heldItem]}`;
    for (const [position, button] of [...element("items").children].entries()) {
      button.setAttribute("aria-pressed", String(position === heldItem));
    }
  }

  function toggleItem(index) {
    holdItem(heldItem === index ? null : index);
    if (step !== 4 || heldItem === null) {
      return;
    }
    if (Math.abs(actor("Kiko").x - player.x) > REACH * 1.5) {
      setHint("Kiko belum bisa melihat barangmu. Dekati dia dulu.");
      return;
    }
    talk([
      ["Kiko", `Oh, kamu membawa ${ITEMS[heldItem].toLowerCase()}. Terima kasih sudah menunjukkannya.`],
      [COORDINATOR, "Barang bisa jadi petunjuk, tetapi bukan bukti mutlak. Tekan angka yang sama untuk menyimpannya lagi."]
    ], () => goToStep(5));
  }

  // Obrolan
  function openChat() {
    setMode("chat");
    element("message").value = "";
    element("message").focus();
  }

  function sendChat() {
    const text = element("message").value.trim();
    setMode("explore");
    if (!text) {
      return;
    }
    holdItem(null);
    player.bubble = text;
    const kiko = actor("Kiko");
    if (Math.abs(kiko.x - player.x) > CHAT_RADIUS) {
      setHint("Obrolan hanya terdengar oleh orang di dekatmu. Dekati Kiko, lalu coba lagi.");
      return;
    }
    kiko.facing = Math.sign(player.x - kiko.x) || 1;
    kiko.bubble = "Oke, aku dengar! Kita bahas di ruang sidang.";
    setHint("Kiko membalas. Hanya orang di dekatmu yang bisa mendengar.");
    later(() => talk([
      [COORDINATOR, "Waktu eksplorasi habis. Semua orang berkumpul di ruang sidang."]
    ], enterCourt), 2200);
    mode = "waiting";
  }

  // Titik interaksi yang aktif pada tahap ini
  function targets() {
    const list = [];
    if (step === 1) {
      list.push({ x: 2050, label: "Bicara", action: briefing });
    }
    if (step === 3) {
      if (!inspected.has("tkp")) {
        list.push({ x: 2520, label: "Periksa TKP", action: () => inspect("tkp") });
      }
      if (!inspected.has("sampah")) {
        list.push({ x: 2890, label: "Periksa tempat sampah", action: () => inspect("sampah") });
      }
    }
    if (step === 4) {
      list.push({ x: actor("Kiko").x, label: null });
    }
    if (step === 5) {
      list.push(scene.map.id === "taman"
        ? { x: scene.map.batas[1], label: null }
        : { x: 1700, label: "Tanya", action: askWitness });
    }
    if (step === 6 || (step === 8 && !actor("Kiko").outline)) {
      list.push({ x: actor("Kiko").x, label: null });
    }
    return list;
  }

  function briefing() {
    talk([
      [COORDINATOR, "Selamat datang di Pelatihan NSIU. Ini kasus latihan, jadi santai saja."],
      [COORDINATOR, "Boneka latihan kita ditemukan rusak di dekat air mancur. Pelakunya Kiko, Momo, atau Bobi."],
      [COORDINATOR, "Petunjuk dariku dan dari TKP selalu benar. Keterangan saksi benar, tetapi hanya sebagian. Ucapan pemain bisa saja bohong."]
    ], () => {
      notes.briefing.push(
        "Boneka latihan rusak di dekat air mancur.",
        "Tersangka: Kiko, Momo, dan Bobi."
      );
      goToStep(2);
    });
  }

  function inspect(place) {
    playSound("periksa");
    const finding = place === "tkp"
      ? "Ada tumpahan kopi yang masih hangat di TKP."
      : "Ada gelas kopi dari Kafe di tempat sampah.";
    talk([["Hasil pemeriksaan", finding]], () => {
      inspected.add(place);
      notes.findings.push(finding);
      if (inspected.size === 2) {
        goToStep(4);
      } else {
        setHint("Bagus, temuan masuk ke buku catatan. Periksa satu tempat lagi.");
      }
    });
  }

  function askWitness() {
    talk([
      ["Pegawai kafe", "Tadi ada yang membeli kopi, lalu buru-buru pergi ke taman."],
      ["Pegawai kafe", "Aku tidak melihat wajahnya. Yang kuingat, badannya merah."]
    ], () => {
      notes.witnesses.push("Pegawai kafe: pembeli kopi yang buru-buru ke taman berbadan merah.");
      goToStep(6);
    });
  }

  function openTeleport() {
    const here = scene.map.id;
    const places = [["taman", "Taman Kota"], ["kafe", "Kafe"]].filter(([id]) => id !== here);
    openPanel("Mau pergi ke mana?", "Di tepi map kamu bisa pindah ke area lain.", [
      ...places.map(([id, label]) => ({ label, action: () => enterArea(id) })),
      { label: "Tetap di sini", look: "button-white", action: () => {} }
    ]);
  }

  // Pindah adegan
  async function enter(id, mood, setup) {
    setMode("loading");
    const loaded = await scene.load(id, mood, setup);
    if (loaded && !stopped) {
      holdItem(null);
      edgeArmed = true;
      setMode("explore");
    }
    return loaded && !stopped;
  }

  function enterArea(id) {
    const setup = id === "taman"
      ? {
        showTkp: true,
        actors: [
          { name: COORDINATOR, x: 2050, facing: -1, sheets: sheets.coordinator },
          trainee("Bobi", 1350, { facing: 1 }),
          trainee("Momo", 3650),
          trainee("Kiko", 3300)
        ]
      }
      : { actors: [trainee("Kiko", 2560)] };
    return enter(id, "siang", setup).catch(fail);
  }

  async function enterCourt() {
    goToStep(7);
    const row = { y: 330 };
    const ready = await enter("sidang", "siang", {
      x: 1140,
      cameraX: 1500,
      actors: [
        trainee("Kiko", 1380, { ...row, facing: 1 }),
        trainee("Momo", 1620, row),
        trainee("Bobi", 1860, row)
      ]
    }).catch(fail);
    if (!ready) {
      return;
    }
    player.y = 330;
    player.facing = 1;
    talk([
      [COORDINATOR, "Saat diskusi, semua orang duduk dan tidak bisa berjalan. Dengarkan baik-baik."],
      ["Kiko", "Aku menunggu di taman sejak pagi. Aku tidak membeli apa-apa."],
      ["Momo", "Aku melihat Bobi datang dari arah kafe."],
      ["Bobi", "Aku tidak pernah ke kafe hari ini!"]
    ], openVoting);
  }

  function openVoting() {
    openPanel(
      "Siapa pelakunya?",
      "Seseorang tersingkir kalau mendapat lebih dari 50% suara. Cocokkan ucapan mereka dengan catatanmu.",
      [
        ...Object.entries(TRAINEES).map(([name, face]) => (
          { label: name, character: face, action: () => countVotes(name) })),
        { label: "Lihat catatan", look: "button-white", action: () => {
          mode = "voting";
          openNotebook();
        } },
        { label: "Skip vote", look: "button-white", action: () => countVotes(null) }
      ]
    );
  }

  function countVotes(choice) {
    if (choice !== "Bobi") {
      talk([
        [COORDINATOR, `${choice ? `Kamu memilih ${choice}` : "Kamu melewati voting"}. Bobi mendapat 2 dari 4 suara, jadi tidak lebih dari 50% dan tidak ada yang tersingkir.`],
        [COORDINATOR, "Baca lagi keterangan saksi, lalu bandingkan dengan ucapan Bobi. Kita ulangi voting."]
      ], openVoting);
      return;
    }
    talk([
      [COORDINATOR, "Bobi mendapat 3 dari 4 suara, lebih dari 50%. Bobi tersingkir, dan dia memang Impostor!"],
      [COORDINATOR, "Dia mengaku tidak ke kafe, padahal saksi melihat orang berbadan merah membeli kopi di sana."],
      [COORDINATOR, "Terakhir, coba jadi Impostor. Mulai sesi 4, kamu bisa membunuh Investigator dengan tombol Q saat eksplorasi."],
      [COORDINATOR, "Syaratnya, targetmu dekat dan tidak ada Investigator lain yang melihat. Setelah itu kamu diam 1,5 detik, dan harus menunggu cooldown sebelum membunuh lagi."]
    ], enterNight);
  }

  async function enterNight() {
    player.y = undefined;
    watched = true;
    goToStep(8);
    await enter("taman", "malam", {
      x: 1500,
      actors: [trainee("Kiko", 2200, { facing: 1 }), trainee("Momo", 2480)]
    }).catch(fail);
  }

  function eliminate() {
    const kiko = actor("Kiko");
    if (frozen || kiko.outline) {
      return;
    }
    if (Math.abs(kiko.x - player.x) > KILL_RADIUS) {
      setHint("Kiko masih terlalu jauh. Dekati dia dulu.");
      return;
    }
    if (watched) {
      setHint("Momo masih melihat ke arahmu. Tunggu sampai dia pergi.");
      return;
    }
    frozen = true;
    kiko.outline = sheets.outline;
    kiko.label = "Kiko (tersingkir)";
    setHint("Berhasil. Kamu tidak bisa bergerak selama 1,5 detik.");
    later(() => {
      frozen = false;
      openPanel(
        "Tutorial selesai!",
        "Kamu sudah siap. Pemain yang tersingkir menjadi penonton sampai permainan selesai.",
        [
          { label: "Main multiplayer", action: onMultiplayer },
          { label: "Kembali", look: "button-white", action: onExit }
        ]
      );
    }, 1500);
  }

  // Setiap frame
  function update(delta) {
    const pressed = (...codes) => codes.some((code) => keys.has(code));
    const canMove = mode === "explore" && !frozen;
    const direction = canMove
      ? Number(pressed("KeyD", "ArrowRight")) - Number(pressed("KeyA", "ArrowLeft"))
      : 0;
    const before = player.x;
    scene.move(direction, delta);
    if (player.moving) {
      playSound("langkah");
    }

    if (step === 0) {
      walked.right += Math.max(0, player.x - before);
      walked.left += Math.max(0, before - player.x);
      if (walked.right > 200 && walked.left > 200) {
        goToStep(1);
      } else if (walked.right > 200) {
        setHint("Bagus! Sekarang jalan ke kiri dengan A.");
      } else if (walked.left > 200) {
        setHint("Bagus! Sekarang jalan ke kanan dengan D.");
      }
    }

    if (step === 5 && mode === "explore") {
      const [left, right] = scene.map.batas;
      const atEdge = player.x <= left || player.x >= right;
      if (atEdge && edgeArmed) {
        edgeArmed = false;
        openTeleport();
      } else if (!atEdge) {
        edgeArmed = true;
      }
    }

    if (step === 8 && watched && mode === "explore") {
      const momo = actor("Momo");
      if (momo.goal === undefined && Math.abs(actor("Kiko").x - player.x) < KILL_RADIUS) {
        setHint("Momo masih melihat. Tunggu sampai dia pergi.");
        momo.goal = momo.x;
        later(() => { momo.goal = 3500; }, 1500);
      } else if (momo.x > 3200) {
        watched = false;
        setHint("Sekarang aman. Tekan Q di dekat Kiko.");
      }
    }
  }

  function updateMarkers() {
    const active = mode === "explore" ? targets() : [];
    const distance = (target) => Math.abs(target.x - player.x);
    const closest = active.sort((a, b) => distance(a) - distance(b))[0];
    nearby = closest?.action && distance(closest) < REACH ? closest : null;

    const prompt = element("prompt");
    prompt.hidden = !nearby;
    const marker = element("marker");
    marker.hidden = !closest || Boolean(nearby);
    if (!closest) {
      return;
    }
    const width = element("canvas").parentElement.clientWidth;
    const point = scene.toScreen(closest.x, 480 + player.labelTop);
    if (nearby) {
      element("prompt-label").textContent = nearby.label;
      const half = prompt.offsetWidth / 2 + 8;
      place(prompt, Math.max(half, Math.min(width - half, point.x)), point.y);
      return;
    }
    const margin = marker.offsetWidth;
    const side = point.x < margin ? "left" : point.x > width - margin ? "right" : "down";
    marker.dataset.side = side;
    place(marker, Math.max(margin, Math.min(width - margin, point.x)), point.y);
  }

  function place(target, x, y) {
    target.style.left = `${x}px`;
    target.style.top = `${y}px`;
  }

  function loop(now) {
    const delta = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (scene.map) {
      update(delta);
      scene.render();
      updateMarkers();
    }
    frameRequest = requestAnimationFrame(loop);
  }

  // Masukan
  function onKeyDown(event) {
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    const consume = () => {
      event.preventDefault();
      event.stopPropagation();
    };
    const { code } = event;

    if (code === "Escape") {
      consume();
      if (mode === "notebook") {
        closeNotebook();
      } else if (mode === "chat") {
        setMode("explore");
      } else {
        askExit();
      }
      return;
    }
    if (mode === "chat") {
      return;
    }
    if (mode === "notebook") {
      if (code === "Tab" && !event.repeat) {
        consume();
        closeNotebook();
      }
      return;
    }
    if (mode === "dialog") {
      if (code === "KeyE" || code === "Enter") {
        consume();
        if (!event.repeat) {
          nextLine();
        }
      }
      return;
    }
    if (mode !== "explore") {
      // Enter yang masih ditahan dari dialog tidak boleh langsung memilih isi panel.
      if (event.repeat && code === "Enter") {
        consume();
      }
      return;
    }

    if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(code)) {
      consume();
      keys.add(code);
    } else if (event.repeat) {
      return;
    } else if (code === "KeyE" && nearby) {
      consume();
      nearby.action();
    } else if (code === "Tab" && step >= 2 && step < 8) {
      consume();
      openNotebook();
    } else if ((code === "Enter" || code === "KeyT") && step === 6) {
      consume();
      openChat();
    } else if (/^Digit[1-6]$/.test(code) && step >= 4 && step <= 6) {
      consume();
      toggleItem(Number(code.at(-1)) - 1);
    } else if (code === "KeyQ" && step === 8) {
      consume();
      eliminate();
    }
  }

  function bind() {
    const { signal } = listeners;
    const whenExploring = (action) => (event) => {
      event.currentTarget.blur();
      if (mode === "explore") {
        action();
      }
    };
    window.addEventListener("keydown", onKeyDown, { capture: true, signal });
    window.addEventListener("keyup", (event) => keys.delete(event.code), { signal });
    window.addEventListener("blur", () => keys.clear(), { signal });
    element("next").addEventListener("click", nextLine, { signal });
    element("close-notebook").addEventListener("click", closeNotebook, { signal });
    element("exit").addEventListener("click", whenExploring(askExit), { signal });
    element("open-notebook").addEventListener("click", whenExploring(openNotebook), { signal });
    element("open-chat").addEventListener("click", whenExploring(openChat), { signal });
    element("eliminate").addEventListener("click", whenExploring(eliminate), { signal });
    element("prompt").addEventListener("click", whenExploring(() => nearby?.action()), { signal });
    element("chat").addEventListener("submit", (event) => {
      event.preventDefault();
      sendChat();
    }, { signal });

    // Tombol sentuh memakai jalur yang sama dengan keyboard.
    for (const button of element("touch").children) {
      const { code } = button.dataset;
      button.addEventListener("pointerdown", (event) => {
        event.preventDefault();
        if (mode === "explore") {
          keys.add(code);
        }
      }, { signal });
      for (const type of ["pointerup", "pointercancel", "pointerleave"]) {
        button.addEventListener(type, () => keys.delete(code), { signal });
      }
      button.addEventListener("contextmenu", (event) => event.preventDefault(), { signal });
    }

    element("items").replaceChildren(...ITEMS.map((name, index) => {
      const button = document.createElement("button");
      const number = document.createElement("kbd");
      number.textContent = index + 1;
      button.type = "button";
      button.setAttribute("aria-pressed", "false");
      button.append(number, name);
      button.addEventListener("click", whenExploring(() => toggleItem(index)));
      return button;
    }));
  }

  function fail(error) {
    if (stopped) {
      return false;
    }
    console.error(error);
    onError(`Tutorial gagal dimuat: ${error.message}`);
    onExit();
    return false;
  }

  async function begin() {
    const looks = [character, ...Object.values(TRAINEES)];
    await Promise.all(looks.map((look) => embedAccessory(look.accessory)));
    const draw = (look) => createActorSheets((pose) => createCharacterMarkup(look, options, pose));
    const names = Object.keys(TRAINEES);
    const [mine, coordinator, outline, ...others] = await Promise.all([
      draw(character),
      loadNpcSheets("koordinator-kasus"),
      svgToImage(createCharacterMarkup(TRAINEES.Kiko, options, {
        outline: true, atr: "width=\"440\" height=\"440\""
      })),
      ...names.map((name) => draw(TRAINEES[name]))
    ]);
    if (stopped) {
      return;
    }
    sheets = { coordinator, outline };
    names.forEach((name, index) => { sheets[name] = others[index]; });
    player.sheets = mine;
    player.name = "Kamu";
    player.labelTop = Math.min(50, characterTop(character) * ACTOR_SIZE / 512 - 26);
    await enterArea("taman");
  }

  bind();
  preloadSounds();
  goToStep(0);
  setMode("loading");
  frameRequest = requestAnimationFrame(loop);
  begin().catch(fail);

  return () => {
    stopped = true;
    listeners.abort();
    cancelAnimationFrame(frameRequest);
    timers.forEach(clearTimeout);
  };
}
