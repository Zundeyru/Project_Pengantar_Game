import { characterTop, createCharacterMarkup, embedAccessory } from "../character.js";
import { ACTOR_SIZE, createActorSheets, createScene, loadMapList } from "../game/scene.js";
import { ASSETS } from "../paths.js";

// Mode uji: menjelajahi semua map dan melihat tata letaknya. Berjalan di browser tanpa room.
const REACH = 170;
const FAST = 3;
const MARKERS = {
  spawn: { label: "Titik muncul", color: "#3fb3a6" },
  edge: { label: "Batas map", color: "#2b2233" },
  door: { label: "Pintu", color: "#f7cb45", dark: true },
  witness: { label: "Saksi", color: "#3f7fc4" },
  clue: { label: "Petunjuk", color: "#8a5cb8" },
  scene: { label: "TKP", color: "#d14a34" }
};
const element = (id) => document.querySelector(`#testmap-${id}`);

let stopSession = null;

export function show(context) {
  document.querySelector("#testmap-screen").hidden = false;
  stopSession = startSession(context);
}

export function hide() {
  stopSession?.();
  stopSession = null;
  document.querySelector("#testmap-screen").hidden = true;
}

function startSession({ character, options, onExit, onError }) {
  const listeners = new AbortController();
  const { signal } = listeners;
  const scene = createScene(element("canvas"));
  const { player } = scene;
  const keys = new Set();
  let maps = [];
  let mood = "siang";
  let loading = true;
  let listOpen = false;
  let edgeArmed = true;
  let nearbyDoor = null;
  let lastTime = 0;
  let frameRequest = 0;
  let stopped = false;

  async function goTo(id, x) {
    loading = true;
    keys.clear();
    closeList();
    element("loading").hidden = false;
    try {
      if (!await scene.load(id, mood, { x, showTkp: isOn("tkp") }) || stopped) {
        return;
      }
    } catch (error) {
      fail(error);
      return;
    }
    const [left, right] = scene.map.batas;
    edgeArmed = player.x > left && player.x < right;
    updateMarkers();
    element("title").textContent = scene.map.nama;
    element("loading").hidden = true;
    loading = false;
  }

  function useDoor(door) {
    const from = scene.map.id;
    const target = maps.find((map) => map.id === door.ke);
    goTo(target.id, target.pintu.find((entry) => entry.ke === from)?.x);
  }

  function fail(error) {
    if (stopped) {
      return;
    }
    console.error(error);
    onError(`Map gagal dimuat: ${error.message}`);
    onExit();
  }

  // Tombol nyala/mati
  const isOn = (id) => element(id).getAttribute("aria-pressed") === "true";

  function toggle(id) {
    element(id).setAttribute("aria-pressed", String(!isOn(id)));
    if (id === "night") {
      mood = isOn("night") ? "malam" : "siang";
      goTo(scene.map.id, player.x);
      return;
    }
    scene.overview = isOn("overview");
    scene.showTkp = isOn("tkp");
    updateMarkers();
  }

  function updateMarkers() {
    const { map } = scene;
    element("legend").hidden = !isOn("layout");
    if (!isOn("layout")) {
      scene.markers = [];
      return;
    }
    const mark = (type, x, name) => ({ ...MARKERS[type], x, label: name });
    scene.markers = [
      mark("edge", map.batas[0], "Batas kiri"),
      mark("edge", map.batas[1], "Batas kanan"),
      mark("spawn", map.muncul, "Titik muncul"),
      ...map.pintu.map((door) => mark("door", door.x, door.nama)),
      ...map.saksi.map(markWitness),
      ...map.petunjuk.map((clue) => mark("clue", clue.x, clue.nama)),
      ...(map.tkp ? [mark("scene", map.tkp.x, `TKP: ${map.tkp.nama}`)] : [])
    ];
  }

  // Penanda saksi ikut bergerak bersama NPC-nya.
  function markWitness(witness) {
    const npc = scene.npcs.find((entry) => entry.name === witness.nama);
    return {
      ...MARKERS.witness,
      label: witness.nama,
      get x() { return npc?.x ?? witness.x; }
    };
  }

  // Denah semua map, dikelompokkan per area
  function openList() {
    if (loading) {
      return;
    }
    keys.clear();
    listOpen = true;
    for (const button of element("areas").querySelectorAll("button")) {
      button.setAttribute("aria-current", String(button.dataset.map === scene.map.id));
    }
    element("list").hidden = false;
    element("areas").querySelector("[aria-current=true]").focus({ preventScroll: true });
    element("list").scrollTop = 0;
  }

  function closeList() {
    listOpen = false;
    element("list").hidden = true;
  }

  function buildList() {
    const areas = new Map();
    for (const map of maps) {
      areas.set(map.lokasi, [...(areas.get(map.lokasi) || []), map]);
    }
    element("areas").replaceChildren(...Array.from(areas, ([area, members]) => {
      const section = document.createElement("section");
      const heading = document.createElement("h3");
      heading.textContent = area;
      const row = document.createElement("div");
      row.className = "map-row";
      // Bagian luar dulu, lalu bagian dalam, seperti urutan masuknya pemain.
      members.sort((a, b) => Number(b.id.endsWith("-depan")) - Number(a.id.endsWith("-depan")));
      row.append(...members.map(makeMapCard));
      section.append(heading, row);
      return section;
    }));
  }

  function makeMapCard(map) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "map-card";
    button.dataset.map = map.id;
    const picture = document.createElement("img");
    picture.src = `${ASSETS}ui/pratinjau-map/${map.id}.webp`;
    picture.alt = "";
    picture.loading = "lazy";
    const name = document.createElement("strong");
    name.textContent = map.nama;
    const detail = document.createElement("span");
    const doors = map.pintu.map((door) => maps.find((entry) => entry.id === door.ke).nama);
    detail.textContent = [
      `Lebar ${map.lebar}`,
      doors.length ? `pintu ke ${doors.join(" dan ")}` : "tanpa pintu"
    ].join(", ");
    button.append(picture, name, detail);
    button.addEventListener("click", () => goTo(map.id));
    return button;
  }

  // Setiap frame
  function loop(now) {
    const delta = Math.min(0.05, (now - lastTime) / 1000 || 0);
    lastTime = now;
    if (scene.map) {
      update(delta);
      scene.render();
      updatePrompt();
    }
    frameRequest = requestAnimationFrame(loop);
  }

  function update(delta) {
    const pressed = (...codes) => codes.some((code) => keys.has(code));
    const active = !loading && !listOpen;
    const direction = active
      ? Number(pressed("KeyD", "ArrowRight")) - Number(pressed("KeyA", "ArrowLeft"))
      : 0;
    scene.move(direction, delta, pressed("ShiftLeft", "ShiftRight") ? FAST : 1);
    element("position").textContent = `Posisi ${Math.round(player.x)} dari ${scene.map.lebar}`;

    const [left, right] = scene.map.batas;
    const atEdge = player.x <= left || player.x >= right;
    if (active && atEdge && edgeArmed && scene.map.teleport) {
      edgeArmed = false;
      openList();
    } else if (!atEdge) {
      edgeArmed = true;
    }
  }

  function updatePrompt() {
    const distance = (door) => Math.abs(door.x - player.x);
    const closest = [...scene.map.pintu].sort((a, b) => distance(a) - distance(b))[0];
    nearbyDoor = !loading && !listOpen && closest && distance(closest) < REACH ? closest : null;
    const prompt = element("prompt");
    prompt.hidden = !nearbyDoor;
    if (!nearbyDoor) {
      return;
    }
    element("prompt-label").textContent = nearbyDoor.nama;
    const width = element("canvas").parentElement.clientWidth;
    const half = prompt.offsetWidth / 2 + 8;
    const point = scene.toScreen(nearbyDoor.x, 480 + player.labelTop);
    prompt.style.left = `${Math.max(half, Math.min(width - half, point.x))}px`;
    prompt.style.top = `${point.y}px`;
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
    if (listOpen) {
      if (code === "Escape" || (code === "KeyM" && !event.repeat)) {
        consume();
        closeList();
      }
      return;
    }
    if (loading) {
      return;
    }
    if (["KeyA", "KeyD", "ArrowLeft", "ArrowRight"].includes(code)) {
      consume();
      keys.add(code);
    } else if (code === "ShiftLeft" || code === "ShiftRight") {
      keys.add(code);
    } else if (event.repeat) {
      return;
    } else if (code === "KeyE" && nearbyDoor) {
      consume();
      useDoor(nearbyDoor);
    } else if (code === "KeyM") {
      consume();
      openList();
    }
  }

  function bind() {
    const click = (id, action) => element(id).addEventListener("click", (event) => {
      event.currentTarget.blur();
      if (!loading) {
        action();
      }
    }, { signal });
    window.addEventListener("keydown", onKeyDown, { capture: true, signal });
    window.addEventListener("keyup", (event) => keys.delete(event.code), { signal });
    window.addEventListener("blur", () => keys.clear(), { signal });
    element("exit").addEventListener("click", onExit, { signal });
    click("open-list", openList);
    click("close-list", closeList);
    click("prompt", () => nearbyDoor && useDoor(nearbyDoor));
    for (const id of ["night", "overview", "layout", "tkp"]) {
      element(id).setAttribute("aria-pressed", String(id === "layout"));
      click(id, () => toggle(id));
    }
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
    element("legend").replaceChildren(...Object.values(MARKERS).map(({ label, color }) => {
      const item = document.createElement("li");
      item.style.setProperty("--marker", color);
      item.textContent = label;
      return item;
    }));
  }

  async function begin() {
    const [list] = await Promise.all([loadMapList(), embedAccessory(character.accessory)]);
    maps = list;
    const sheets = await createActorSheets((pose) =>
      createCharacterMarkup(character, options, pose));
    if (stopped) {
      return;
    }
    player.sheets = sheets;
    player.name = "Kamu";
    player.labelTop = Math.min(50, characterTop(character) * ACTOR_SIZE / 512 - 26);
    buildList();
    await goTo("taman");
  }

  bind();
  closeList();
  element("loading").hidden = false;
  frameRequest = requestAnimationFrame(loop);
  begin().catch(fail);

  return () => {
    stopped = true;
    listeners.abort();
    cancelAnimationFrame(frameRequest);
  };
}
