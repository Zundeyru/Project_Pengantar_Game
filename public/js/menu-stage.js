// Panggung hidup di belakang layar pembuka dan menu. Semua gerak dibuat CSS (public/css/menu.css);
// yang diunduh hanya latar dan satu lembar gambar berisi enam karakter.

// Ukuran memakai koordinat gambar latar 1920 x 1080.
const WINDOWS = [
  [636, 301], [293, 345], [378, 401], [108, 461], [594, 481], [24, 521],
  [464, 551], [593, 603], [66, 641], [720, 661], [336, 701]
];
const RIPPLES = [
  [90, 905], [250, 1010], [430, 925], [560, 1040], [690, 960],
  [860, 1035], [1190, 1050], [1500, 1020], [1790, 1045]
];
// Titik tengah tiap karakter. blink: warna kelopak dan ukuran mata; yang lain matanya sudah terpejam.
const CHIBIS = [
  { x: 925 },
  { x: 1100, blink: { color: "#3fb4a5", y: 130, size: 34 }, glow: true },
  { x: 1274 },
  { x: 1450, blink: { color: "#f9f4f4", y: 130, size: 24 } },
  { x: 1640, blink: { color: "#4d8fe2", y: 125, size: 24 } },
  { x: 1812 }
];
const EYES = [67.5, 113];
const HOP_EVERY = 2400;

export function createMenuStage(stage) {
  const sky = make("stage-sky", [make("stage-cloud"), make("stage-cloud")]);
  const windows = WINDOWS.map(([x, y], index) =>
    place(make("stage-window"), x, y, { "--delay": `${-index * 2.3}s`, "--time": `${9 + index % 4 * 3}s` }));
  const ripples = RIPPLES.map(([x, y], index) =>
    place(make("stage-ripple"), x, y, { "--delay": `${-(index * 0.37) % 1.6}s` }));
  const chibis = CHIBIS.map(makeChibi);

  stage.append(sky, ...windows, ...ripples, ...chibis,
    make("stage-rain is-far"), make("stage-rain is-near"));

  // Sesekali satu karakter melompat sendiri, selama menunya terlihat.
  setInterval(() => {
    if (!document.hidden && stage.getClientRects().length) {
      hop(chibis[Math.floor(Math.random() * chibis.length)]);
    }
  }, HOP_EVERY);
}

function makeChibi({ x, blink, glow }, index) {
  const body = make("chibi-body");
  body.style.backgroundPositionX = `${index * 20}%`;
  if (blink) {
    body.append(...EYES.map((eye) => place(make("chibi-lid"), eye, blink.y, {
      "--color": blink.color, "--size": blink.size, "--delay": `${-index * 1.3}s`
    })));
  }
  if (glow) {
    body.append(make("chibi-glow"));
  }
  const chibi = place(make("chibi", [body]), x, 708, { "--delay": `${-index * 0.7}s` });
  chibi.addEventListener("click", () => hop(chibi));
  body.addEventListener("animationend", () => chibi.classList.remove("is-hopping"));
  return chibi;
}

function hop(chibi) {
  chibi.classList.add("is-hopping");
}

function make(className, children = []) {
  const node = document.createElement("div");
  node.className = className;
  node.append(...children);
  return node;
}

function place(node, x, y, properties = {}) {
  for (const [name, value] of Object.entries({ "--x": x, "--y": y, ...properties })) {
    node.style.setProperty(name, value);
  }
  return node;
}
