import { createCharacterMarkup, embedAccessory, embedWeapon, facingOf } from "../character.js";
import { svgToImage } from "./scene.js";

// Panggung layar akhir. Semuanya digambar di satu kanvas sebagai fungsi waktu (detik),
// di bidang 1920 x 1080. Latar, hujan, dan konfeti selalu memenuhi layar.
const WIDTH = 1920;
const HEIGHT = 1080;
const FRAMES = 16;
const FEET = 470; // letak kaki di kanvas karakter 512
const MAX_PIXELS = 2560; // lebar kanvas paling besar, supaya tetap lancar di layar 4K
const LINE = "#2b2233";
const GROUND_RADIUS = 3964;

export const INTRO_SECONDS = 3.4; // setelah ini panel ringkasan muncul

const FACES = {
  happy: { mata: "senang", mulut: "tawa" },
  sly: { mata: "curiga", mulut: "miring" },
  flat: { mata: "ngantuk", mulut: "datar" },
  shocked: { mata: "melotot", mulut: "kaget" }
};
const SAD_FACES = [
  { mata: "ngantuk", mulut: "kaget" }, { mata: "titik", mulut: "datar" },
  { mata: "titik", mulut: "kaget" }, { mata: "ngantuk", mulut: "datar" }
];

const WON = { stroke: LINE };
const LOST = { titleColor: "#c9cce6", ribbonColor: "#8d8db8", ribbonText: LINE, lineColor: "#d5d8ee" };

// Kunci: peran penonton layar ini, lalu menang atau kalah.
export const SCREENS = {
  "investigator-win": {
    ...WON, title: "KASUS TERPECAHKAN!", ribbon: "Investigator Menang",
    line: "Penyusup berhasil ditangkap. Kebenaran untuk korban terungkap.",
    titleColor: "#ffffff", ribbonColor: "#f7cb45", ribbonText: LINE, lineColor: "#ffffff",
    load: loadSolved, draw: drawSolved
  },
  "investigator-lose": {
    ...LOST, title: "KASUS GAGAL", ribbon: "Impostor Lolos",
    line: "Penyusup menghilang. Korban belum mendapat keadilan.",
    load: loadFailed, draw: drawFailed
  },
  "impostor-win": {
    ...WON, title: "KAMU LOLOS!", ribbon: "Impostor Menang",
    line: "Tak seorang pun tahu siapa kamu sebenarnya.",
    titleColor: "#ffd257", ribbonColor: "#e8604a", ribbonText: "#ffffff", lineColor: "#ffffff",
    load: loadEscaped, draw: drawEscaped
  },
  "impostor-lose": {
    ...LOST, title: "KAMU TERTANGKAP", ribbon: "Impostor Kalah",
    line: "Penyamaranmu terbongkar. Tim NSIU menang.",
    load: loadCaught, draw: drawCaught
  }
};

export const screenFor = (role, winner) => `${role}-${role === winner ? "win" : "lose"}`;

// Gerak
const clamp = (value) => Math.max(0, Math.min(1, value));
const mix = (from, to, amount) => from + (to - from) * amount;
const during = (t, start, length) => clamp((t - start) / length);
const easeOut = (p) => 1 - (1 - p) ** 3;
const easeInOut = (p) => p * p * (3 - 2 * p);
const overshoot = (p) => 1 + 2.7 * (p - 1) ** 3 + 1.7 * (p - 1) ** 2;
const wave = (value) => Math.sin(value * Math.PI * 2);

function bounce(p) {
  const n = 7.5625;
  if (p < 1 / 2.75) return n * p * p;
  if (p < 2 / 2.75) return n * (p - 1.5 / 2.75) ** 2 + 0.75;
  if (p < 2.5 / 2.75) return n * (p - 2.25 / 2.75) ** 2 + 0.9375;
  return n * (p - 2.625 / 2.75) ** 2 + 0.984375;
}

// Angka acak yang selalu sama untuk urutan yang sama, jadi letak konfeti tidak meloncat.
function noise(index, salt) {
  const value = Math.sin(index * 127.1 + salt * 311.7) * 43758.5453;
  return value - Math.floor(value);
}

const groundAt = (x, top) => top + GROUND_RADIUS - Math.sqrt(GROUND_RADIUS ** 2 - (x - WIDTH / 2) ** 2);

// data: { screen, viewerId, players, impostorId, weapon, options, victimName }
// players berisi { id, name, character, alive } dari server.
export function createEndingStage(canvas, data) {
  const context = canvas.getContext("2d");
  const screen = SCREENS[data.screen];
  const stage = {
    context,
    reduced: data.reduced,
    cues: [], // { at, sound }
    view: null,
    ...splitPlayers(data)
  };
  let cast = null;

  async function load() {
    await Promise.all([
      document.fonts.load('400 100px "Lilita One"'),
      document.fonts.load("700 30px Rubik"),
      ...data.players.map((player) => embedAccessory(player.character.accessory))
    ]);
    cast = await screen.load(stage, data);
  }

  // free: bagian layar yang tidak tertutup panel, { width, height } dalam piksel CSS.
  // shift: 0 = panggung memenuhi layar, 1 = panggung sudah pindah ke bagian itu.
  function draw(t, free, shift) {
    const { clientWidth, clientHeight } = canvas;
    if (!clientWidth || !clientHeight) {
      return;
    }
    const ratio = Math.min(window.devicePixelRatio || 1, MAX_PIXELS / clientWidth);
    const width = Math.round(clientWidth * ratio);
    const height = Math.round(clientHeight * ratio);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const fit = (w, h) => {
      const scale = Math.min(w / WIDTH, h / HEIGHT) * ratio;
      return { scale, x: (w * ratio - WIDTH * scale) / 2, y: (h * ratio - HEIGHT * scale) / 2 };
    };
    const full = fit(clientWidth, clientHeight);
    const docked = fit(free.width, free.height);
    const amount = easeInOut(shift);
    const at = (key) => mix(full[key], docked[key], amount);
    stage.view = { width, height, unit: full.scale, scale: at("scale"), x: at("x"), y: at("y") };
    stage.shake = 0;
    stage.t = t;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.globalAlpha = 1;
    screen.draw(stage, cast, t);
  }

  // Judul, pita, dan kalimat. Dipanggil layar setelah gambarnya selesai.
  stage.drawTexts = ({ titleAt, ribbonAt, title }) => {
    const { t } = stage;
    useWorld(stage);
    title((offsetY, scaleX, scaleY, alpha) => {
      context.save();
      context.globalAlpha = alpha;
      context.translate(WIDTH / 2, 145 + offsetY);
      context.scale(scaleX, scaleY);
      context.font = '400 160px "Lilita One", Rubik, sans-serif';
      drawOutlined(context, screen.title, screen.titleColor, 18, 1560);
      context.restore();
    }, during(t, titleAt, 1), t - titleAt);

    const open = during(t, ribbonAt, 0.4);
    if (open > 0) {
      const scale = stage.reduced ? 1 : overshoot(open);
      context.save();
      context.globalAlpha = clamp(open * 2);
      context.translate(WIDTH / 2, 297);
      context.scale(scale, scale);
      context.font = '400 45px "Lilita One", Rubik, sans-serif';
      const ribbon = context.measureText(screen.ribbon).width + 130;
      box(context, -ribbon / 2, -43, ribbon, 86, 16, screen.ribbonColor, 7);
      context.fillStyle = screen.ribbonText;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillText(screen.ribbon, 0, 3);
      context.restore();
    }

    context.save();
    context.globalAlpha = during(t, ribbonAt + 0.5, 0.6);
    context.translate(WIDTH / 2, 1032);
    context.font = "700 34px Rubik, sans-serif";
    drawOutlined(context, screen.line, screen.lineColor, 9, 1700);
    context.restore();
  };

  return { load, draw, cues: stage.cues, isReady: () => Boolean(cast) };
}

function splitPlayers({ players, impostorId, viewerId }) {
  const team = players.filter((player) => player.id !== impostorId);
  // Pemain yang melihat layar ini berdiri di tengah, kalau ia Investigator yang masih hidup.
  const lead = team.find((player) => player.id === viewerId && player.alive) || team.find((player) => player.alive) || team[0];
  const others = team.filter((player) => player !== lead);
  others.splice(Math.floor(team.length / 2), 0, lead);
  return {
    impostor: players.find((player) => player.id === impostorId),
    team: others,
    lead,
    living: team.filter((player) => player.alive),
    fallen: team.filter((player) => !player.alive)
  };
}

// Memuat karakter
async function makeFrames({ options }, player, size, pose) {
  const pixels = Math.ceil(size);
  const frames = await Promise.all(Array.from({ length: FRAMES }, (_, index) =>
    svgToImage(createCharacterMarkup(player.character, options, {
      arah: facingOf(player.character),
      bayangan: false,
      ...pose,
      t: index / FRAMES,
      atr: `width="${pixels}" height="${pixels}"`
    }))));
  // Disimpan sebagai kanvas supaya SVG tidak digambar ulang di setiap frame.
  return frames.map((image) => {
    const copy = document.createElement("canvas");
    copy.width = pixels;
    copy.height = pixels;
    copy.getContext("2d").drawImage(image, 0, 0);
    return copy;
  });
}

function tint(frames, color, alpha) {
  for (const frame of frames) {
    const context = frame.getContext("2d");
    context.globalCompositeOperation = "source-atop";
    context.globalAlpha = alpha;
    context.fillStyle = color;
    context.fillRect(0, 0, frame.width, frame.height);
  }
  return frames;
}

const makeOutline = ({ options }, player, size) => svgToImage(createCharacterMarkup(player.character, options, {
  outline: true, atr: `width="${size}" height="${size}"`
}));

// Menggambar
function useWorld({ context, view, shake }) {
  context.setTransform(view.scale, 0, 0, view.scale, view.x + shake * 0.6 * view.scale, view.y + shake * view.scale);
}

function box(context, x, y, width, height, radius, color, border = 0) {
  context.beginPath();
  context.roundRect(x, y, width, height, radius);
  context.fillStyle = color;
  context.fill();
  if (border) {
    context.lineWidth = border;
    context.strokeStyle = LINE;
    context.stroke();
  }
}

function drawOutlined(context, text, color, border, maxWidth) {
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.lineJoin = "round";
  context.lineWidth = border;
  context.strokeStyle = LINE;
  const fit = Math.min(1, maxWidth / context.measureText(text).width);
  context.scale(fit, fit);
  context.strokeText(text, 0, 0);
  context.fillStyle = color;
  context.fillText(text, 0, 0);
}

function fillBackground({ context, view }, gradient) {
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = gradient;
  context.fillRect(0, 0, view.width, view.height);
}

function radial({ context, view }, x, y, radius, stops) {
  const size = Math.max(view.width, view.height);
  const gradient = context.createRadialGradient(view.width * x, view.height * y, 0, view.width * x, view.height * y, size * radius);
  stops.forEach(([at, color]) => gradient.addColorStop(at, color));
  return gradient;
}

function vertical({ context, view }, top, bottom) {
  const gradient = context.createLinearGradient(0, 0, 0, view.height);
  gradient.addColorStop(0, top);
  gradient.addColorStop(1, bottom);
  return gradient;
}

function drawRays({ context, reduced, t }, color) {
  const turn = reduced ? 0 : t * 0.07;
  context.fillStyle = color;
  context.beginPath();
  for (let ray = 0; ray < 12; ray += 1) {
    const angle = turn + ray * Math.PI / 6;
    context.moveTo(WIDTH / 2, 900);
    context.lineTo(WIDTH / 2 + Math.cos(angle) * 9000, 900 + Math.sin(angle) * 9000);
    context.lineTo(WIDTH / 2 + Math.cos(angle + 0.26) * 9000, 900 + Math.sin(angle + 0.26) * 9000);
  }
  context.fill();
}

function drawGround({ context }, top, color) {
  context.beginPath();
  context.arc(WIDTH / 2, top + GROUND_RADIUS, GROUND_RADIUS, 0, Math.PI * 2);
  context.fillStyle = color;
  context.fill();
  context.lineWidth = 7;
  context.strokeStyle = LINE;
  context.stroke();
}

function drawPiece(context, index, x, y, size, turn, colors) {
  const flip = Math.cos(turn * 1.7);
  context.save();
  context.translate(x, y);
  context.rotate(turn);
  context.fillStyle = colors[index % colors.length];
  context.beginPath();
  if (index % 3 === 0) {
    context.arc(0, 0, size * 0.55, 0, Math.PI * 2);
  } else {
    context.scale(1, 0.35 + Math.abs(flip) * 0.65);
    context.roundRect(-size * 0.45, -size * 0.7, size * 0.9, size * 1.4, 3);
  }
  context.fill();
  context.stroke();
  context.restore();
}

// Konfeti jatuh terus di seluruh layar, ditambah dua ledakan dari sisi bawah saat judul muncul.
function drawConfetti({ context, view, reduced, t }, colors, burstAt) {
  if (reduced) {
    return;
  }
  const { unit } = view;
  const width = view.width / unit;
  const height = view.height / unit;
  context.setTransform(unit, 0, 0, unit, 0, 0);
  context.lineWidth = 3;
  context.strokeStyle = LINE;
  const count = Math.min(150, Math.round(width * height / 16000));
  const fallen = Math.max(0, t - burstAt);
  for (let index = 0; index < count; index += 1) {
    const speed = 110 + noise(index, 1) * 130;
    // Mulai dari atas layar, jadi hujan konfetinya datang bertahap.
    const travelled = fallen * speed - noise(index, 2) * (height + 60);
    if (travelled < 0) {
      continue;
    }
    const y = travelled % (height + 60) - 30;
    const x = noise(index, 3) * width + Math.sin(t * (0.8 + noise(index, 4)) + index) * 34;
    drawPiece(context, index, x, y, 14 + noise(index, 5) * 12, t * (1 + noise(index, 6) * 2.4) + index, colors);
  }
  const age = t - burstAt;
  if (age > 0 && age < 3) {
    context.globalAlpha = clamp((3 - age) / 0.8);
    for (let index = 0; index < 90; index += 1) {
      const side = index % 2 ? 1 : -1;
      const angle = 0.85 + noise(index, 7) * 0.55;
      const power = 900 + noise(index, 8) * 1000;
      const drag = (1 - Math.exp(-1.5 * age)) / 1.5;
      const startX = side < 0 ? 0 : width;
      const x = startX - side * Math.cos(angle) * power * drag;
      const y = height - Math.sin(angle) * power * 1.35 * drag + 330 * age * age;
      drawPiece(context, index, x, y, 16 + noise(index, 9) * 14, age * (3 + noise(index, 10) * 5) + index, colors);
    }
    context.globalAlpha = 1;
  }
}

// Kurangi gerakan: hujannya diam seperti lukisan.
function drawRain({ context, view, reduced, t }) {
  const { unit } = view;
  const width = view.width / unit;
  const height = view.height / unit;
  const time = reduced ? 0 : t;
  context.setTransform(unit, 0, 0, unit, 0, 0);
  context.lineCap = "round";
  context.lineWidth = 3;
  const count = Math.min(240, Math.round(width * height / 12000));
  for (const [layer, color] of ["#a9b4e84d", "#c3ccf580"].entries()) {
    context.strokeStyle = color;
    context.beginPath();
    for (let drop = layer; drop < count; drop += 2) {
      const length = 34 + noise(drop, 1) * 30;
      const speed = 760 + noise(drop, 2) * 420;
      const y = (noise(drop, 3) * (height + 80) + time * speed) % (height + 80) - 60;
      const x = (noise(drop, 4) * (width + 240) - y * 0.17 + 200) % (width + 200);
      context.moveTo(x, y);
      context.lineTo(x - length * 0.17, y + length);
    }
    context.stroke();
  }
}

// frames digambar dengan kaki di (x, y). extra menggambar di kanvas karakter 512 x 512.
function drawFigure({ context, t }, frames, { x, y, size, lift = 0, tilt = 0, scaleX = 1, scaleY = 1, alpha = 1, period = 1.6, phase = 0, shadow = 0.32, extra }) {
  const scale = size / 512;
  context.save();
  context.globalAlpha = alpha;
  context.translate(x, y);
  if (shadow) {
    const spread = 1 - Math.min(0.45, lift / 260);
    context.beginPath();
    context.ellipse(0, 0, 122 * scale * spread * scaleX, 17 * scale * spread, 0, 0, Math.PI * 2);
    context.fillStyle = `rgba(29, 20, 38, ${shadow})`;
    context.fill();
  }
  context.translate(0, -lift);
  context.rotate(tilt);
  context.scale(scale * scaleX, scale * scaleY);
  context.translate(-256, -FEET);
  const turn = ((t / period + phase) % 1 + 1) % 1;
  const frame = Math.floor(turn * FRAMES);
  context.drawImage(frames[frame], 0, 0, 512, 512);
  extra?.(context, frame);
  context.restore();
}

function drawLabel({ context }, text, x, y, { alpha = 1, note = "", limit = 420 } = {}) {
  context.save();
  context.globalAlpha = alpha;
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "700 24px Rubik, sans-serif";
  // Nama yang panjang dirapatkan supaya tidak menimpa label di sebelahnya.
  const width = Math.min(limit, context.measureText(text).width + 32);
  box(context, x - width / 2, y - 19, width, 38, 12, LINE);
  context.fillStyle = "#ffffff";
  context.fillText(text, x, y + 1, width - 26);
  if (note) {
    context.font = "700 19px Rubik, sans-serif";
    const small = context.measureText(note).width + 22;
    box(context, x - small / 2, y + 23, small, 27, 9, "#c9cce6", 3);
    context.fillStyle = LINE;
    context.fillText(note, x, y + 38);
  }
  context.restore();
}

// Air mata jatuh bergantian dari bawah kedua mata.
function drawTears(context, t, player, phase) {
  const eyes = facingOf(player.character) === "depan" ? [206, 306] : [254, 328];
  for (const [index, x] of eyes.entries()) {
    const p = (((t * 0.62 + phase + index * 0.5) % 1) + 1) % 1;
    const grow = clamp(p / 0.3);
    const fall = clamp((p - 0.3) / 0.7);
    const size = 17 * easeOut(grow);
    context.save();
    context.globalAlpha *= 1 - clamp((p - 0.88) / 0.12);
    context.translate(x, 280 + fall * fall * 165);
    context.scale(size / 17, size / 17);
    context.beginPath();
    context.moveTo(0, -24);
    context.bezierCurveTo(6, -10, 16, -2, 16, 9);
    context.arc(0, 9, 16, 0, Math.PI);
    context.bezierCurveTo(-16, -2, -6, -10, 0, -24);
    context.closePath();
    context.fillStyle = "#8fd6f5";
    context.fill();
    context.lineWidth = 6;
    context.strokeStyle = LINE;
    context.stroke();
    context.restore();
  }
}

// Garis kapur muncul memutar, seperti sedang digambar.
function drawChalk({ context }, image, x, y, size, progress, name) {
  if (progress <= 0) {
    return;
  }
  context.save();
  context.translate(x, y);
  if (progress < 1) {
    context.beginPath();
    context.moveTo(0, 0);
    context.arc(0, 0, size, -2.6, -2.6 + Math.PI * 2 * progress);
    context.closePath();
    context.clip();
  }
  // Tengah tubuh yang berbaring ada di (256, 290) kanvas 512.
  context.drawImage(image, -size / 2, -size * 290 / 512, size, size);
  context.restore();
  context.save();
  context.globalAlpha = during(progress, 0.7, 0.3) * 0.9;
  context.fillStyle = "#ffffff";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "700 21px Rubik, sans-serif";
  context.fillText(name, x, y, size * 0.5);
  context.restore();
}

function drawBars({ context }, x, y, width, height, count, thick) {
  context.save();
  context.translate(x, y);
  const rail = thick * 1.25;
  const gap = (width - thick * 2) / (count - 1);
  box(context, -8, 0, width + 16, rail, 8, "#83859c", thick * 0.27);
  for (let bar = 0; bar < count; bar += 1) {
    box(context, thick / 2 + bar * gap, thick * 0.6, thick, height - thick * 0.9, 8, "#9da0b5", thick * 0.27);
  }
  box(context, -8, height - rail, width + 16, rail, 8, "#83859c", thick * 0.27);
  context.restore();
}

// Guncangan yang mereda sendiri.
const shakeAfter = ({ reduced }, t, at, power) =>
  (reduced || t < at ? 0 : power * Math.exp(-(t - at) * 7) * Math.sin((t - at) * 60));

// Layar 1: Investigator menang
const PARTY = ["#f7cb45", "#e8604a", "#3fb3a6", "#ffffff", "#9a70d6", "#f59bb9"];

function spread(count, center, gap) {
  return Array.from({ length: count }, (_, index) => center + (index - (count - 1) / 2) * gap);
}

async function loadSolved(stage, data) {
  stage.cues.push({ at: 0.5, sound: "konfeti" });
  const [team, prisoner] = await Promise.all([
    Promise.all(stage.team.map((player) => makeFrames(data, player, player === stage.lead ? 520 : 440, {
      face: FACES.happy, gerak: "jalan", barang: player === stage.lead ? "kaca" : null
    }))),
    makeFrames(data, stage.impostor, 260, { face: FACES.flat, gerak: "diam" })
  ]);
  return { team, prisoner };
}

function drawSolved(stage, cast, t) {
  const { context, reduced } = stage;
  fillBackground(stage, radial(stage, 0.5, 0.8, 0.75, [[0, "#8fe3d0"], [0.45, "#3fb3a6"], [1, "#2a7f8c"]]));
  useWorld(stage);
  drawRays(stage, "#ffffff2e");
  drawGround(stage, 800, "#2f9a90");
  if (!cast) {
    return;
  }
  drawConfetti(stage, PARTY, 0.5);
  useWorld(stage);

  const { team, impostor, lead } = stage;
  const places = spread(team.length, 860, 292);
  team.forEach((player, index) => {
    const start = 0.7 + index * 0.12;
    const enter = during(t, start, 0.45);
    if (!enter) {
      return;
    }
    const x = places[index];
    const y = groundAt(x, 800) + 6;
    // Melompat bergantian: di udara 55% dari satu putaran, lalu mendarat dan memantul.
    const beat = (((t - start) * 0.95 + index * 0.41) % 1 + 1) % 1;
    const air = reduced || enter < 1 ? 0 : Math.sin(clamp(beat / 0.55) * Math.PI);
    const land = reduced || enter < 1 ? 0 : Math.sin(during(beat, 0.55, 0.22) * Math.PI);
    const pop = reduced ? 1 : overshoot(enter);
    drawFigure(stage, cast.team[index], {
      x, y, size: player === lead ? 520 : 440,
      lift: air * (player === lead ? 78 : 62),
      tilt: reduced ? 0 : wave(t * 0.95 / 2 + index * 0.2) * 0.07,
      scaleX: pop * (1 + land * 0.07 - air * 0.03), scaleY: pop * (1 - land * 0.09 + air * 0.04),
      alpha: clamp(enter * 3) * (player.alive ? 1 : 0.5),
      period: 0.9, phase: index * 0.3
    });
    drawLabel(stage, player.name, x, y + 38, { alpha: enter, note: player.alive ? "" : "gugur", limit: 280 });
  });

  const caged = during(t, 1.5, 0.5);
  if (caged) {
    context.globalAlpha = caged;
    drawFigure(stage, cast.prisoner, {
      x: 1790, y: 920, size: 260, alpha: caged, period: 2.6, tilt: reduced ? 0 : wave(t / 3.2) * 0.045
    });
    context.globalAlpha = caged;
    drawBars(stage, 1690, 715, 200, 222, 5, 13);
    context.globalAlpha = 1;
    drawLabel(stage, impostor.name, Math.min(1790, 1900 - labelHalf(stage, impostor.name)), 966, { alpha: caged });
  }
  stage.drawTexts({
    titleAt: 0.1, ribbonAt: 0.95,
    title(paint, _progress, age) {
      const p = clamp(age / 0.8);
      const hit = Math.exp(-Math.max(0, age - 0.3) * 6) * Math.sin(Math.max(0, age - 0.3) * 18) * 0.14;
      paint(reduced ? 0 : (1 - bounce(p)) * -420, reduced ? 1 : 1 + hit, reduced ? 1 : 1 - hit, clamp(age * 6));
    }
  });
}

function labelHalf({ context }, text) {
  context.font = "700 24px Rubik, sans-serif";
  return context.measureText(text).width / 2 + 16;
}

// Layar 2: Investigator kalah
async function loadFailed(stage, data) {
  // Kalau tidak ada Investigator yang gugur, yang digambar adalah korban kasusnya.
  const victims = stage.fallen.length ? stage.fallen : [{ name: data.victimName || "Korban", character: {} }];
  victims.forEach((_, index) => stage.cues.push({ at: 1.2 + index * 0.5, sound: "kapur" }));
  const [team, shadow, outlines] = await Promise.all([
    Promise.all(stage.living.map((player, index) => makeFrames(data, player, 400, {
      face: SAD_FACES[index % SAD_FACES.length], gerak: "diam"
    }))),
    makeFrames(data, stage.impostor, 340, { arah: "kanan", gerak: "jalan" }),
    Promise.all(victims.map((victim) => makeOutline(data, victim, 400)))
  ]);
  return { team, victims, outlines, shadow: tint(shadow, "#0d0a18", 1) };
}

// Tempat berdiri di kiri dan kanan panggung; yang kelima di tengah.
const MOURN_PLACES = [705, 1215, 370, 1550, 960];

function drawFailed(stage, cast, t) {
  const { context, reduced, living, view } = stage;
  fillBackground(stage, vertical(stage, "#1c1836", "#383260"));
  useWorld(stage);
  if (cast) {
    // Siluet Impostor berjalan menjauh.
    const gone = during(t, 1.3, 6);
    const x = mix(1330, 2020, gone);
    if (gone < 1) {
      drawFigure(stage, cast.shadow, {
        x, y: groundAt(x, 800) + 4, size: mix(340, 290, gone), period: 0.95, shadow: 0,
        alpha: 0.78 * clamp(gone * 14) * clamp((1 - gone) * 4)
      });
    }
  }
  drawGround(stage, 800, "#3b3463");

  // Lampu sorot, sesekali berkedip pelan.
  const dip = reduced ? 0 : Math.max(0, wave(t / 5.3)) ** 12 * (0.5 + 0.5 * wave(t * 1.4));
  const lamp = -view.y / view.scale - 10;
  const beam = context.createLinearGradient(0, lamp, 0, 980);
  beam.addColorStop(0, "#fff4c838");
  beam.addColorStop(1, "#fff4c81f");
  context.globalAlpha = (1 - dip * 0.7) * clamp(t * 1.5);
  context.fillStyle = beam;
  context.beginPath();
  context.moveTo(905, lamp);
  context.lineTo(1015, lamp);
  context.lineTo(1290, 930);
  context.ellipse(960, 930, 330, 58, 0, 0, Math.PI);
  context.fill();
  context.globalAlpha = 1;
  if (!cast) {
    return;
  }

  const spots = spread(cast.victims.length, 960, 300);
  cast.victims.forEach((victim, index) => drawChalk(
    stage, cast.outlines[index], spots[index], 918, 285, easeInOut(during(t, 1.2 + index * 0.5, 1.7)), victim.name
  ));

  living.forEach((player, index) => {
    const x = living.length === 1 ? 640 : MOURN_PLACES[index];
    const y = groundAt(x, 800) + 6;
    const alpha = during(t, 0.3 + index * 0.15, 0.7);
    drawFigure(stage, cast.team[index], {
      x, y, size: 400, alpha, period: 4.4, phase: index * 0.27, scaleY: 0.975,
      tilt: (x < 960 ? 1 : -1) * (0.035 + (reduced ? 0 : wave(t / 6 + index * 0.3) * 0.012)),
      extra: (target) => drawTears(target, t, player, index * 0.23)
    });
    drawLabel(stage, player.name, x, y + 32, { alpha, limit: 235 });
  });
  drawRain(stage);
  stage.drawTexts({
    titleAt: 0.3, ribbonAt: 1.5,
    title: (paint, progress) => paint((1 - easeOut(progress)) * -60, 1, 1, easeInOut(progress))
  });
}

// Layar 3: Impostor menang
const HEIST = ["#e8604a", "#f7cb45", "#ffffff", "#2b2233", "#7a3b62"];
const HEIST_PLACES = [[290, 842], [1630, 842], [575, 900], [1345, 900], [960, 935]];
const POSE_AT = 2;

async function loadEscaped(stage, data) {
  stage.cues.push({ at: 0.35, sound: "konfeti" });
  stage.fallen.forEach((_, index) => stage.cues.push({ at: 1 + index * 0.5, sound: "kapur" }));
  await embedWeapon(data.weapon);
  const pose = { face: FACES.sly, gerak: "diam", barang: "alat" };
  const [walk, stand, glasses, outlines] = await Promise.all([
    makeFrames(data, stage.impostor, 740, { face: FACES.sly, arah: "kanan", gerak: "jalan" }),
    makeFrames(data, stage.impostor, 740, pose),
    makeFrames(data, stage.impostor, 740, { ...pose, face: { ...FACES.sly, kacamata: "hitam" }, hanya: "kacamata" }),
    Promise.all(stage.fallen.map((player) => makeOutline(data, player, 400)))
  ]);
  return { walk, stand, glasses, outlines };
}

function drawEscaped(stage, cast, t) {
  const { context, reduced, impostor, fallen } = stage;
  fillBackground(stage, radial(stage, 0.5, 0.65, 0.68, [[0, "#f3825f"], [0.45, "#c8403a"], [1, "#42182f"]]));
  stage.shake = shakeAfter(stage, t, 0.35, 34);
  useWorld(stage);
  drawRays(stage, "#f7cb4540");
  drawGround(stage, 800, "#7a2d3b");
  if (!cast) {
    return;
  }
  fallen.forEach((player, index) => {
    const [x, y] = HEIST_PLACES[index];
    drawChalk(stage, cast.outlines[index], x, y, 330, easeInOut(during(t, 1 + index * 0.5, 0.9)), player.name);
  });
  drawConfetti(stage, HEIST, 0.35);
  useWorld(stage);

  const y = 872;
  const walking = t < POSE_AT;
  const x = mix(-1100, 960, during(t, 0.2, POSE_AT - 0.2));
  if (walking) {
    drawFigure(stage, cast.walk, { x, y, size: 740, period: 0.8 });
  } else {
    const settle = reduced ? 0 : Math.exp(-(t - POSE_AT) * 7) * Math.sin((t - POSE_AT) * 22) * 0.06;
    const drop = during(t, POSE_AT + 0.35, 0.45);
    drawFigure(stage, cast.stand, {
      x, y, size: 740, period: 2.6, scaleX: 1 + settle, scaleY: 1 - settle,
      tilt: reduced ? 0 : wave(t / 5) * 0.018,
      extra(target, frame) {
        if (drop) {
          target.globalAlpha = clamp(drop * 3);
          target.drawImage(cast.glasses[frame], 0, reduced ? 0 : (1 - bounce(drop)) * -190, 512, 512);
          target.globalAlpha = 1;
        }
        const [handX, handY] = facingOf(impostor.character) === "depan" ? [418, 330] : [392, 344];
        drawSparkle(target, handX + 38, handY - 62, (t - POSE_AT - 0.9) % 2.6);
      }
    });
    drawLabel(stage, `${impostor.name} (kamu)`, x, y + 48, { alpha: during(t, POSE_AT, 0.4) });
  }
  stage.drawTexts({
    titleAt: 0.1, ribbonAt: 0.8,
    title(paint, _progress, age) {
      const p = clamp(age / 0.25);
      const scale = reduced ? 1 : mix(3.2, 1, p * p);
      paint(0, scale, scale, p);
    }
  });
}

function drawSparkle(context, x, y, age) {
  if (age < 0 || age > 0.7) {
    return;
  }
  const size = Math.sin(age / 0.7 * Math.PI) * 38;
  context.save();
  context.translate(x, y);
  context.rotate(age * 1.4);
  context.beginPath();
  for (let point = 0; point < 8; point += 1) {
    const radius = point % 2 ? size * 0.22 : size;
    context.lineTo(Math.cos(point * Math.PI / 4) * radius, Math.sin(point * Math.PI / 4) * radius);
  }
  context.closePath();
  context.fillStyle = "#ffffff";
  context.fill();
  context.restore();
}

// Layar 4: Impostor kalah
const HIT_AT = 1.9;

async function loadCaught(stage, data) {
  stage.cues.push({ at: HIT_AT, sound: "jeruji" });
  const [shocked, sad, team] = await Promise.all([
    makeFrames(data, stage.impostor, 700, { face: FACES.shocked, gerak: "diam" }),
    makeFrames(data, stage.impostor, 700, { face: SAD_FACES[0], gerak: "diam" }),
    Promise.all(stage.team.map((player) => makeFrames(data, player, 300, { gerak: "diam" })))
  ]);
  return { shocked, sad, team: team.map((frames) => tint(frames, "#2a2548", 0.42)) };
}

const CROWD_PLACES = [440, 1480, 265, 1670, 90];

function drawCaught(stage, cast, t) {
  const { context, reduced, impostor, team } = stage;
  fillBackground(stage, vertical(stage, "#1f1b33", "#3a3357"));
  // Sirene merah dan biru bergantian pelan, tidak berkedip tajam.
  const turn = reduced ? 0 : wave(t * 0.62);
  for (const [corner, color, power] of [[0.12, "232, 72, 60", 0.5 + turn / 2], [0.88, "60, 120, 235", 0.5 - turn / 2]]) {
    const alpha = 0.12 + power * 0.5;
    fillBackground(stage, radial(stage, corner, 0.06, 0.52, [[0, `rgba(${color}, ${alpha})`], [1, `rgba(${color}, 0)`]]));
  }
  stage.shake = shakeAfter(stage, t, HIT_AT, 26);
  useWorld(stage);
  drawGround(stage, 822, "#463f5e");
  if (!cast) {
    return;
  }
  team.forEach((player, index) => {
    const x = CROWD_PLACES[index];
    const y = groundAt(x, 822) + 5;
    const alpha = during(t, 0.5 + index * 0.1, 0.6) * (player.alive ? 1 : 0.5);
    drawFigure(stage, cast.team[index], { x, y, size: 300, alpha, period: 2.8, phase: index * 0.21 });
    drawLabel(stage, player.name, x, y + 28, { alpha: alpha * 0.85, limit: 160 });
  });

  const caught = t >= HIT_AT;
  const sink = during(t, HIT_AT + 0.15, 0.8);
  drawFigure(stage, caught ? cast.sad : cast.shocked, {
    x: 960, y: 888, size: 700, alpha: during(t, 0.3, 0.6), period: caught ? 4.2 : 1.8,
    scaleY: 1 - easeInOut(sink) * 0.045, tilt: easeInOut(sink) * 0.03,
    extra: caught ? (target) => {
      target.globalAlpha *= during(t, HIT_AT + 0.6, 0.4);
      drawTears(target, t, impostor, 0);
    } : null
  });
  const falling = during(t, HIT_AT - 0.42, 0.42);
  if (falling) {
    const rebound = reduced ? 0 : Math.max(0, Math.sin((t - HIT_AT) * 13)) * Math.exp(-(t - HIT_AT) * 7) * (caught ? 40 : 0);
    context.globalAlpha = reduced ? falling : 1;
    drawBars(stage, 574, (reduced ? 0 : (1 - falling * falling) * -1000) + 340 - rebound, 772, 596, 9, 30);
    context.globalAlpha = 1;
  }
  drawLabel(stage, `${impostor.name} (kamu)`, 960, 968, { alpha: during(t, 0.5, 0.5) });
  drawRain(stage);
  stage.drawTexts({
    titleAt: 0.2, ribbonAt: 1.2,
    title: (paint, progress) => paint((1 - easeOut(progress)) * -50, 1, 1, easeInOut(progress))
  });
}
