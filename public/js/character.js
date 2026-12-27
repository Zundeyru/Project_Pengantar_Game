// Avatar memakai penggambar bersama di assets/karakter/pemain/karakter.js (window.Karakter).
// Bagian ini hanya menerjemahkan pilihan dari server ke gaya karakter tersebut.
const EXPRESSIONS = {
  round: { mata: "bulat", mulut: "senyum" },
  line: { mata: "ngantuk", mulut: "datar" },
  angry: { mata: "curiga", mulut: "miring" },
  surprised: { mata: "melotot", mulut: "kaget" }
};

// Gambar dari assets/karakter/aksesori. Semuanya tampak samping (menghadap kanan)
// dan titik jangkarnya sama dengan karakter.
const IMAGE_ACCESSORIES = {
  egg: "telur-ceplok",
  cat: "kucing-tidur",
  bulb: "bohlam-ide",
  tape: "pita-garis-polisi",
  duck: "pelampung-bebek"
};
const embeddedImages = new Map();

// Bagian kanvas 512 x 512 yang ditempati tiap aksesori: x, y, lebar, tinggi.
const ACCESSORY_BOUNDS = {
  egg: [159, 97, 194, 124],
  cat: [113, 86, 249, 187],
  bulb: [183, 13, 168, 178],
  tape: [116, 122, 248, 125],
  duck: [92, 296, 362, 141]
};

function accessoryMarkup(id) {
  if (!IMAGE_ACCESSORIES[id]) {
    return "";
  }
  const source = embeddedImages.get(id) || imagePath(id);
  return `<image href="${source}" width="512" height="512"/>`;
}

function imagePath(id) {
  return `/assets/karakter/aksesori/${IMAGE_ACCESSORIES[id]}.webp`;
}

// SVG yang dijadikan gambar kanvas tidak boleh memuat file luar, jadi gambarnya disisipkan dulu.
export async function embedAccessory(id) {
  if (!IMAGE_ACCESSORIES[id] || embeddedImages.has(id)) {
    return;
  }
  const response = await fetch(imagePath(id));
  if (!response.ok) {
    throw new Error(`Gambar aksesori tidak bisa dimuat (${response.status}).`);
  }
  const blob = await response.blob();
  embeddedImages.set(id, await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  }));
}

// Puncak karakter di kanvas 512, supaya label nama tidak menutupi aksesori yang tinggi.
export function characterTop(character) {
  return Math.min(168, ACCESSORY_BOUNDS[character?.accessory]?.[1] ?? 168);
}

// Teks SVG untuk satu pose, misalnya { arah: "kanan", gerak: "jalan", t: 0.25 }.
// Pose { outline: true } menghasilkan garis kapur untuk pemain yang tersingkir.
export function createCharacterMarkup(character, options, pose = { arah: "depan" }) {
  const { Karakter } = window;
  const colors = options?.colors || [];
  const color = colors.find((choice) => choice.id === character?.color) || colors[0];
  if (!color) {
    return "";
  }

  Karakter.WARNA[color.id] = [color.label, color.value];
  const look = {
    ...Karakter.dasar,
    ...(EXPRESSIONS[character?.eyes] || EXPRESSIONS.round),
    warna: color.id,
    baju: "polos",
    topi: "tanpa"
  };
  if (pose.outline) {
    return Karakter.kapur(look, pose.atr);
  }

  // Masuk ke grup badan yang terakhir supaya aksesori ikut bergerak bersama badan.
  return Karakter.svg(look, pose).replace(
    /<\/g><\/svg>$/,
    `${accessoryMarkup(character?.accessory)}</g></svg>`
  );
}

export function createCharacterSvg(character, options) {
  // Karakter ikut menghadap samping kalau memakai aksesori, supaya gambarnya cocok.
  const arah = IMAGE_ACCESSORIES[character?.accessory] ? "kanan" : "depan";
  const markup = createCharacterMarkup(character, options, { arah });
  if (!markup) {
    const empty = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    empty.setAttribute("class", "character-svg");
    return empty;
  }

  return toSvgElement(markup);
}

// Gambar aksesori saja, tanpa karakter, untuk kartu pilihan.
export function createAccessorySvg(id) {
  const svg = toSvgElement(window.Karakter.bungkus(accessoryMarkup(id)));
  svg.setAttribute("viewBox", ACCESSORY_BOUNDS[id].join(" "));
  return svg;
}

function toSvgElement(markup) {
  const parsed = new DOMParser().parseFromString(markup, "image/svg+xml");
  const svg = document.importNode(parsed.documentElement, true);
  svg.setAttribute("class", "character-svg");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  return svg;
}
