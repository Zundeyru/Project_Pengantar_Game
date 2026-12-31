// Menggambar satu map berlapis dengan paralaks. Ukuran dan urutan layer dari assets/data/layer-map.json.
import { ASSETS } from "../paths.js";

const FRAME_COUNT = 8;
const NPC_FRAME = 512;
const PLAYER_FRAME = 440;
export const ACTOR_SIZE = 440;
export const ACTOR_TOP = 508;
export const WALK_SPEED = 420;
const NPC_SPEED = 150;
const NPC_STOP = 140; // NPC berhenti dan menoleh kalau pemain diam sedekat ini
const NPC_NOTICE = 520; // NPC yang bertugas menoleh ke orang sedekat ini

const between = (min, max) => min + Math.random() * (max - min);

let mapDataPromise = null;

function loadMapData() {
  mapDataPromise ||= Promise.all(["layer-map.json", "data-map.json"].map(async (file) => {
    const response = await fetch(`${ASSETS}data/${file}`);
    if (!response.ok) {
      throw new Error(`${file} tidak bisa dimuat (${response.status}).`);
    }
    return response.json();
  })).catch((error) => {
    mapDataPromise = null;
    throw error;
  });
  return mapDataPromise;
}

export async function loadMapList() {
  const [, mapData] = await loadMapData();
  return mapData.map;
}

async function loadImage(source) {
  const image = new Image();
  image.src = source;
  await image.decode();
  return image;
}

function makeCanvas(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  return canvas;
}

export function svgToImage(markup) {
  return loadImage(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(markup)}`);
}

// draw(pose) mengembalikan teks SVG. Hasilnya lembar 8 frame untuk diam dan jalan.
export async function createActorSheets(draw) {
  const attributes = `width="${PLAYER_FRAME}" height="${PLAYER_FRAME}"`;
  const build = async (gerak) => {
    const sheet = makeCanvas(PLAYER_FRAME * FRAME_COUNT, PLAYER_FRAME);
    const context = sheet.getContext("2d");
    const frames = await Promise.all(Array.from({ length: FRAME_COUNT }, (_, index) =>
      svgToImage(draw({ arah: "kanan", gerak, t: index / FRAME_COUNT, atr: attributes }))));
    frames.forEach((frame, index) => context.drawImage(frame, index * PLAYER_FRAME, 0));
    return sheet;
  };
  const [idle, walk] = await Promise.all([build("diam"), build("jalan")]);
  return { idle, walk };
}

export async function loadNpcSheets(name, walking = false) {
  const load = (gerak) => loadImage(`${ASSETS}karakter/npc/${name}/animasi-${gerak}.webp`);
  const [idle, walk] = await Promise.all([load("diam"), walking ? load("jalan") : null]);
  return { idle, walk };
}

export function createScene(canvas) {
  const context = canvas.getContext("2d");
  const player = { x: 0, facing: 1, moving: false, sheets: null, name: "", bubble: "", labelTop: 50 };
  let current = null;
  let loadNumber = 0;
  let time = 0;
  let overview = false; // true: seluruh lebar map terlihat sekaligus
  let markers = []; // penanda tata letak: { x, label, color, dark }
  let view = { scale: 1, width: 1920, camera: 0, cssScale: 1, left: 0, top: 0 };

  // Mengembalikan false kalau sudah ada pemuatan yang lebih baru.
  // visitors: orang tambahan { x, sprite } yang tidak ada di gambar map.
  // npcs: false menyembunyikan semua NPC, dipakai adegan pembuka.
  // clock: detik pertandingan dari server. Dengan clock, langkah NPC sama di semua browser.
  async function load(id, mood, {
    x, actors = [], showTkp = false, cameraX = null, visitors = [], npcs = true, clock = null
  } = {}) {
    const number = ++loadNumber;
    const [layerData, mapData] = await loadMapData();
    const map = mapData.map.find((entry) => entry.id === id);
    const layers = layerData.map[id][mood];
    const files = new Set([...layers.flatMap((layer) => layer.benda), ...visitors.map(visitorItem)].map(fileOf));
    const images = new Map();
    await Promise.all([...files].map(async (file) => images.set(file, await loadImage(ASSETS + file))));
    if (number !== loadNumber) {
      return false;
    }
    current = {
      map, layers, images, actors, showTkp, cameraX, clock,
      height: layerData.tinggi,
      maxWidth: layerData.lebarLayarMaks,
      tint: mood === "malam" ? layerData.npcMalam : null,
      tinted: new Map(),
      npcs: npcs ? layers.flatMap((layer) => layer.benda.filter((item) => item.npc).map(createNpc)) : [],
      shot: null, // { x, span, y } mengganti kamera di adegan pembuka
      drawings: [],
      effects: [],
      listener: null // NPC yang sedang diajak bicara
    };
    current.npcs.push(...visitors.map((visitor) => ({ ...createNpc(visitorItem(visitor)), extra: true })));
    if (clock) {
      current.npcs.forEach((npc) => planRoute(npc, id));
    }
    loadWalkSheets(current);
    player.x = x ?? map.muncul;
    player.moving = false;
    player.bubble = "";
    return true;
  }

  // jelajah: [kiri, kanan] adalah wilayah jalannya. Tanpa jelajah, NPC tetap di tempat tugasnya.
  function createNpc(item) {
    const x = item.x + item.lebar / 2;
    return {
      item, x, home: x,
      name: item.nama,
      range: item.jelajah || null,
      facing: item.hadap === "kiri" ? -1 : 1,
      goal: null,
      wait: between(0.5, 3),
      phase: Math.random() * FRAME_COUNT,
      walkSheet: null
    };
  }

  function visitorItem({ x, sprite }) {
    return { npc: sprite, nama: "Warga", x: x - ACTOR_SIZE / 2, y: ACTOR_TOP, lebar: ACTOR_SIZE, tinggi: ACTOR_SIZE };
  }

  // Rute tetap dari angka acak berbenih nama map, supaya setiap browser menghitung posisi yang sama.
  function planRoute(npc, mapId) {
    let seed = [...mapId + npc.item.npc].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) >>> 0, 7);
    const random = () => {
      seed = (seed * 1664525 + 1013904223) >>> 0;
      return seed / 2 ** 32;
    };
    npc.route = { random, from: npc.x, to: npc.x, start: 0, end: 1 + random() * 3 };
  }

  function followRoute(npc, seconds, delta) {
    const { route } = npc;
    while (seconds >= route.end) {
      const [left, right] = npc.range;
      route.from = route.to;
      route.to = route.random() < 0.3 ? npc.home : left + route.random() * (right - left);
      route.start = route.end;
      route.arrive = route.start + Math.abs(route.to - route.from) / NPC_SPEED;
      route.end = route.arrive + 1.5 + route.random() * 3.5;
    }
    const walking = seconds < (route.arrive ?? 0);
    const progress = walking ? (seconds - route.start) / (route.arrive - route.start) : 1;
    // NPC yang baru selesai bicara menyusul rutenya sambil berjalan, tidak melompat.
    const gap = route.from + (route.to - route.from) * progress - npc.x;
    const late = npc.paused && Math.abs(gap) > 5;
    npc.paused = late;
    npc.x += late ? Math.sign(gap) * Math.min(Math.abs(gap), NPC_SPEED * 2 * delta) : gap;
    npc.facing = Math.sign(late ? gap : route.to - route.from) || npc.facing;
    npc.goal = (walking || late) && npc.walkSheet ? route.to : null;
  }

  // Gambar jalan menyusul di belakang, jadi map tetap cepat terbuka. NPC mulai berjalan setelah siap.
  function loadWalkSheets(target) {
    for (const npc of target.npcs.filter((entry) => entry.range)) {
      loadImage(`${ASSETS}karakter/npc/${npc.item.npc}/animasi-jalan.webp`).then(
        (image) => { npc.walkSheet = image; },
        (error) => console.error(`Animasi jalan ${npc.name} tidak bisa dimuat.`, error)
      );
    }
  }

  function moveNpc(npc, delta) {
    const distanceTo = (person) => Math.abs(person.x - npc.x);
    const faceTo = (x) => { npc.facing = Math.sign(x - npc.x) || npc.facing; };
    npc.wait -= delta;
    const near = player.sheets && !player.ghost && !player.moving && distanceTo(player) < NPC_STOP;
    if (current.listener === npc || (npc.range && near)) {
      faceTo(player.x);
      npc.goal = null;
      npc.paused = true;
      npc.wait = Math.max(npc.wait, 1);
      return;
    }

    if (!npc.range) {
      const people = [player, ...current.actors, ...current.npcs.filter((entry) => entry !== npc)];
      const nearest = people.sort((a, b) => distanceTo(a) - distanceTo(b))[0];
      if (distanceTo(nearest) < NPC_NOTICE) {
        if (distanceTo(nearest) > 40) {
          faceTo(nearest.x);
        }
      } else if (npc.wait <= 0) {
        npc.facing *= -1;
        npc.wait = between(2.5, 6);
      }
      return;
    }

    if (current.clock) {
      followRoute(npc, current.clock(), delta);
      return;
    }
    if (npc.goal === null) {
      if (npc.wait <= 0 && npc.walkSheet) {
        npc.goal = pickGoal(npc);
      }
      return;
    }
    faceTo(npc.goal);
    const distance = Math.abs(npc.goal - npc.x);
    npc.x += npc.facing * Math.min(distance, NPC_SPEED * delta);
    if (distance < 1) {
      npc.goal = null;
      npc.wait = between(1.5, 5);
    }
  }

  // Kadang kembali ke tempat asalnya, supaya saksi tetap mudah dicari.
  function pickGoal(npc) {
    const [left, right] = npc.range;
    return Math.random() < 0.3 ? npc.home : between(left, right);
  }

  function drawNpc(npc) {
    const walking = npc.goal !== null;
    const frame = Math.floor(time * (walking ? 7 : 8) + npc.phase) % FRAME_COUNT;
    const sheet = walking ? npc.walkSheet : current.images.get(fileOf(npc.item));
    drawSheet(sheet, npc.x, npc.item.y, npc.facing, frame, NPC_FRAME);
  }

  function fileOf(item) {
    return item.file || `karakter/npc/${item.npc}/animasi-diam.webp`;
  }

  function move(direction, delta, speed = 1) {
    if (!current) {
      return;
    }
    time += delta;
    player.moving = direction !== 0;
    if (player.moving) {
      const [left, right] = current.map.batas;
      player.facing = direction;
      player.x = Math.max(left, Math.min(right, player.x + direction * WALK_SPEED * speed * delta));
    }
    current.npcs.forEach((npc) => moveNpc(npc, delta));
    for (const actor of current.actors) {
      const distance = (actor.goal ?? actor.x) - actor.x;
      // walking: masih berjalan menurut server, walau posisinya sudah tersusul.
      actor.moving = Math.abs(distance) > 1 || Boolean(actor.walking);
      if (Math.abs(distance) > 1) {
        actor.facing = Math.sign(distance);
        actor.x += actor.facing * Math.min(Math.abs(distance), WALK_SPEED * (actor.speed || 0.8) * delta);
      }
    }
  }

  // Tinggi pandang selalu 1080 satuan. Layar yang lebih lebar dari batas diberi bilah hitam.
  function measure() {
    const { clientWidth, clientHeight } = canvas.parentElement;
    const ratio = window.devicePixelRatio || 1;
    const { shot } = current;
    const fullWidth = overview ? current.map.lebar : Math.min(
      clientWidth / clientHeight * current.height,
      current.maxWidth,
      current.map.lebar
    );
    const cssHeight = Math.min(clientHeight, clientWidth / fullWidth * current.height);
    const cssWidth = cssHeight * fullWidth / current.height;
    const zoom = shot ? Math.max(0.5, Math.min(2.2, fullWidth / shot.span)) : 1;
    const width = fullWidth / zoom;
    const spare = current.height - current.height / zoom;
    const pixelWidth = Math.max(1, Math.round(cssWidth * ratio));
    const pixelHeight = Math.max(1, Math.round(cssHeight * ratio));
    if (canvas.width !== pixelWidth || canvas.height !== pixelHeight) {
      canvas.width = pixelWidth;
      canvas.height = pixelHeight;
      canvas.style.width = `${cssWidth}px`;
      canvas.style.height = `${cssHeight}px`;
    }
    const focus = shot?.x ?? current.cameraX ?? player.x;
    view = {
      width,
      scale: pixelHeight / current.height * zoom,
      cssScale: cssHeight / current.height * zoom,
      // Layar tegak melihat lebih tinggi dari map, jadi gambarnya diletakkan di tengah.
      cameraY: spare < 0 ? spare / 2 : Math.max(0, Math.min(spare, (shot?.y ?? 0) - current.height / zoom / 2)),
      left: (clientWidth - cssWidth) / 2,
      top: (clientHeight - cssHeight) / 2,
      camera: Math.max(0, Math.min(current.map.lebar - width, focus - width / 2))
    };
  }

  function useLayer(factor, stretch = 1) {
    context.setTransform(view.scale * stretch, 0, 0, view.scale,
      -view.camera * factor * view.scale, -view.cameraY * view.scale);
  }

  // Malam: gambar siang ditimpa satu warna tipis, jadi tidak perlu file terpisah.
  function tinted(image) {
    if (!current.tint) {
      return image;
    }
    if (!current.tinted.has(image)) {
      const copy = makeCanvas(image.width, image.height);
      const target = copy.getContext("2d");
      target.drawImage(image, 0, 0);
      target.globalCompositeOperation = "source-atop";
      target.globalAlpha = current.tint.alfa;
      target.fillStyle = current.tint.warna;
      target.fillRect(0, 0, copy.width, copy.height);
      current.tinted.set(image, copy);
    }
    return current.tinted.get(image);
  }

  function drawSheet(sheet, centerX, top, facing, frame, frameSize) {
    context.save();
    context.translate(centerX, top);
    context.scale(facing, 1);
    context.drawImage(tinted(sheet), frame * frameSize, 0, frameSize, frameSize,
      -ACTOR_SIZE / 2, 0, ACTOR_SIZE, ACTOR_SIZE);
    context.restore();
  }

  function drawActor(actor) {
    const top = actor.y ?? ACTOR_TOP;
    if (actor.outline) {
      context.drawImage(actor.outline, actor.x - ACTOR_SIZE / 2, top, ACTOR_SIZE, ACTOR_SIZE);
      return;
    }
    const sheet = actor.moving && actor.sheets.walk ? actor.sheets.walk : actor.sheets.idle;
    const frame = Math.floor(time * 8) % FRAME_COUNT;
    drawSheet(sheet, actor.x, top, actor.facing, frame, sheet.height);
  }

  function drawPeople() {
    useLayer(1);
    context.globalCompositeOperation = "source-over";
    current.npcs.filter((npc) => npc.extra).forEach(drawNpc);
    current.actors.forEach(drawActor);
    if (player.sheets) {
      context.globalAlpha = player.ghost ? 0.45 : 1; // penonton hanya terlihat oleh dirinya sendiri
      drawActor(player);
      context.globalAlpha = 1;
    }
  }

  function drawLabel(actor) {
    // Label pemain lebih tinggi supaya tidak menimpa mahkota atau label orang di dekatnya.
    const top = (actor.y ?? ACTOR_TOP) + (actor === player ? player.labelTop : 118);
    context.textAlign = "center";
    context.textBaseline = "middle";
    const label = actor.label ?? actor.name;
    if (label) {
      context.font = "700 24px Rubik, sans-serif";
      box(actor.x, top, context.measureText(label).width + 28, 38, "#2b2233");
      context.fillStyle = "#fff";
      context.fillText(label, actor.x, top + 1);
    }
    if (actor.bubble) {
      drawBubble(actor.x, top - 36, actor.bubble);
    }
  }

  // Balon teks dengan tepi bawah di y.
  function drawBubble(x, y, text) {
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.font = "500 26px Rubik, sans-serif";
    const lines = wrap(text, 340);
    const width = Math.max(...lines.map((line) => context.measureText(line).width)) + 44;
    const height = lines.length * 34 + 28;
    const center = y - height / 2;
    box(x, center, width, height, "#fbf7f0", "#2b2233");
    context.fillStyle = "#2b2233";
    lines.forEach((line, index) => context.fillText(line, x, center - (lines.length - 1) * 17 + index * 34));
  }

  function box(centerX, centerY, width, height, fill, stroke) {
    context.beginPath();
    context.roundRect(centerX - width / 2, centerY - height / 2, width, height, 12);
    context.fillStyle = fill;
    context.fill();
    if (stroke) {
      context.lineWidth = 5;
      context.strokeStyle = stroke;
      context.stroke();
    }
  }

  function wrap(text, limit) {
    const lines = [""];
    for (const word of text.split(" ")) {
      const candidate = `${lines.at(-1)} ${word}`.trim();
      if (context.measureText(candidate).width > limit && lines.at(-1)) {
        lines.push(word);
      } else {
        lines[lines.length - 1] = candidate;
      }
    }
    return lines;
  }

  function render() {
    if (!current) {
      return;
    }
    measure();
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalCompositeOperation = "source-over";
    context.fillStyle = "#2a2548";
    context.fillRect(0, 0, canvas.width, canvas.height);
    let peopleDrawn = false;
    for (const layer of current.layers) {
      // Lobi dan sidang tidak punya layer karakter, jadi orang digambar sebelum benda depan.
      if (layer.urutan >= 5 && !peopleDrawn) {
        drawPeople();
        peopleDrawn = true;
      }
      // Latar jauh lebih pendek dari map, jadi saat seluruh map terlihat latarnya direntangkan.
      const extent = Math.max(...layer.benda.map((item) => item.x + item.lebar));
      const stretch = overview && layer.faktor < 1 ? current.map.lebar / extent : 1;
      const spread = overview && layer.faktor > 1 ? layer.faktor : 1;
      useLayer(layer.faktor, stretch);
      context.globalCompositeOperation = layer.mode === "additive" ? "lighter" : "source-over";
      for (const item of layer.benda) {
        if (item.npc) {
          const npc = current.npcs.find((entry) => entry.item === item);
          if (npc) {
            drawNpc(npc);
          }
          continue;
        }
        const left = item.x - view.camera * layer.faktor;
        if ((item.hanyaSaatTKP && !current.showTkp) ||
          (!overview && (left > view.width || left + item.lebar < 0))) {
          continue;
        }
        const image = current.images.get(fileOf(item));
        context.drawImage(image, item.x / spread, item.y, item.lebar, item.tinggi);
      }
      if (layer.urutan === 4) {
        drawPeople();
        peopleDrawn = true;
      }
    }
    if (!peopleDrawn) {
      drawPeople();
    }
    useLayer(1);
    context.globalCompositeOperation = "source-over";
    current.drawings.forEach((paint) => paint(context));
    current.npcs.filter((npc) => npc.label).forEach((npc) =>
      drawLabel({ x: npc.x, y: npc.item.y, label: npc.label }));
    [...current.actors, player].forEach(drawLabel);
    drawMarkers();
    context.setTransform(1, 0, 0, 1, 0, 0);
    current.effects.forEach((paint) => paint(context, canvas.width, canvas.height));
  }

  // Tulisan penanda tetap terbaca saat map diperkecil, dan dibuat berundak supaya tidak bertumpuk.
  function drawMarkers() {
    const size = Math.max(22, 13 / view.cssScale);
    const rows = [];
    context.font = `700 ${size}px Rubik, sans-serif`;
    context.textAlign = "center";
    context.textBaseline = "middle";
    for (const { x, label, color, dark } of [...markers].sort((a, b) => a.x - b.x)) {
      const width = context.measureText(label).width + size;
      const center = Math.max(width / 2, Math.min(current.map.lebar - width / 2, x));
      let row = rows.findIndex((end) => center - width / 2 > end + size / 2);
      row = row === -1 ? rows.length : row;
      rows[row] = center + width / 2;
      const y = (overview ? size : view.width < current.height ? 400 : 250) + row * size * 2;
      context.fillStyle = color;
      context.fillRect(x - size / 10, y, size / 5, 920 - y);
      box(center, y, width, size * 1.7, color, "#fff");
      context.fillStyle = dark ? "#2b2233" : "#fff";
      context.fillText(label, center, y + 1);
    }
  }

  return {
    player,
    load,
    move,
    render,
    get map() { return current?.map; },
    get actors() { return current?.actors || []; },
    get npcs() { return current?.npcs || []; },
    set overview(value) { overview = value; },
    set markers(value) { markers = value; },
    set showTkp(value) { current.showTkp = value; },
    drawBubble,
    set shot(value) { current.shot = value; },
    set drawings(value) { current.drawings = value; },
    set effects(value) { current.effects = value; },
    set listener(value) { current.listener = value; },
    // Koordinat dunia menjadi piksel CSS di dalam wadah kanvas.
    toScreen: (x, y) => ({
      x: view.left + (x - view.camera) * view.cssScale,
      y: view.top + (y - view.cameraY) * view.cssScale
    })
  };
}
