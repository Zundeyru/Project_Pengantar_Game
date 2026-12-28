import { createActorSheets, loadNpcSheets } from "./scene.js";

// Adegan pembuka tiap kasus. Setiap adegan punya tiga bagian (awal, kejadian, akhir),
// masing-masing fungsi (s, t) dengan t = detik sejak bagian itu dimulai. Fungsi dipanggil tiap
// frame dan menyusun gambar dari awal, jadi pemain yang masuk belakangan tetap melihat hal yang sama.
//   s.cam(x, lebar, y)        kamera; lebar = seberapa luas yang terlihat
//   s.go(nama, [[t, x], ...]) letak pelaku; di antara dua titik ia berjalan
//   s.voice(x, y, teks)       balon suara tanpa orang
//   s.draw((p) => ...)        benda, digambar dengan pena sederhana di koordinat map
//   s.dark, s.flash, s.shake  gelap, kilatan, dan guncangan (0 sampai 1)
export const PART_SECONDS = 10;
export const LEAD_SECONDS = 3; // judul kasus sebelum bagian pertama
const LINE = "#2b2233";

const LOOKS = {
  adrian: { warna: "biru", baju: "rajut", warnaBaju: "mustar", kacamata: "bulat", topi: "tanpa" },
  clara: { warna: "merahmuda", baju: "hoodie", warnaBaju: "anggur", topi: "headphone" },
  vincent: { warna: "krem", baju: "jas", warnaBaju: "arang", mulut: "kumis", topi: "tanpa" },
  evelyn: { warna: "kuning", baju: "varsity", warnaBaju: "anggur", topi: "baret" },
  daniel: { warna: "cokelat", baju: "kemeja", warnaBaju: "laut", kacamata: "kotak", topi: "tanpa" },
  sosok: { warna: "ungu", baju: "trench", warnaBaju: "arang", topi: "fedora", mata: "curiga" }
};
const NPCS = { rina: "pegawai-kafe", lani: "penghuni-apartemen" };

const clamp = (value) => Math.max(0, Math.min(1, value));
const during = (t, from, to, value) => (t >= from && t < to ? value : "");
const ease = (t, from, to) => {
  const k = clamp((t - from) / (to - from));
  return k * k * (3 - 2 * k);
};
const mix = (from, to, k) => from + (to - from) * k;

// Benda-benda kecil
const laptop = (p, x, y) => {
  p.box(x - 52, y - 74, 104, 72, 8, "#4b4a5e");
  p.box(x - 42, y - 64, 84, 52, 4, "#9fd4ff", 0);
  p.box(x - 64, y - 6, 128, 12, 5, "#8493a8");
};
const cup = (p, x, y, t) => {
  p.box(x - 21, y - 38, 42, 38, 9, "#fff");
  p.line([[x - 6, y - 50 - Math.sin(t * 3) * 3], [x + 2, y - 60], [x - 4, y - 72]], "#ffffffaa", 4);
};
const suitcase = (p, x, color, tilt = 0) => p.at(x, 905, tilt, () => {
  p.line([[-22, -100], [-22, -150], [22, -150], [22, -100]], LINE, 9);
  p.box(-52, -108, 104, 98, 12, color);
  p.line([[-24, -104], [-24, -14]], "#0003", 8);
  p.line([[24, -104], [24, -14]], "#0003", 8);
  p.circle(-36, -4, 9, "#4b4a5e");
  p.circle(36, -4, 9, "#4b4a5e");
});
const phone = (p, x, y) => {
  p.box(x - 13, y - 24, 26, 48, 6, "#4b4a5e");
  p.box(x - 8, y - 17, 16, 30, 2, "#9fd4ff", 0);
};
const camera = (p, x, y, tilt = 0) => p.at(x, y, tilt, () => {
  p.box(-16, -36, 32, 14, 4, "#4b4a5e");
  p.box(-36, -26, 72, 48, 9, "#4b4a5e");
  p.circle(0, -2, 17, "#9fd4ff");
});
const paper = (p, x, y, tilt = 0, text = "") => p.at(x, y, tilt, () => {
  p.box(-30, -38, 60, 76, 4, "#fffdf5", 5);
  if (text) {
    p.text(text, 0, -12, 24, "#e8604a");
  }
  for (const row of text ? [10, 22] : [-20, -6, 8, 22]) {
    p.line([[-18, row], [18, row]], "#8493a8", 4);
  }
});
const waves = (p, x, y, t) => {
  for (let ring = 0; ring < 3; ring += 1) {
    const k = (t * 0.7 + ring / 3) % 1;
    p.ring(x, y, 40 + k * 130, `rgba(247, 203, 69, ${1 - k})`);
  }
};
const shutter = (s, t, at) => s.flash(clamp(1 - (t - at) * 3) * Number(t >= at));

const STORIES = {
  "kopi-terakhir": {
    cast: ["adrian", "rina", "sosok"],
    hit: 6,
    parts: [
      (s, t) => {
        s.cam(mix(1230, 1290, ease(t, 0, 10)), 1500, 640);
        s.rain(500, 290, 320, 330);
        s.go("rina", [[0, 1700]], { face: -1 });
        s.go("adrian", [[0, 1130]], {
          face: t < 5 ? 1 : -1,
          say: during(t, 0.8, 3.8, "Satu bab lagi, lalu novelku selesai.") || during(t, 7, 9.6, "Rina, kopinya dua, ya!")
        });
        s.go("sosok", [[4, 380], [7, 850]], { hidden: t < 4 });
        s.voice(430, 560, during(t, 4, 5.4, "Kring!"));
        s.draw((p) => {
          laptop(p, 1130, 788);
          p.circle(1130, 750, 9, "#f7cb45", 3);
        });
      },
      (s, t) => {
        const x = mix(1700, 3130, ease(t, 0.5, 4.8));
        s.cam(t < 6 ? x : mix(3130, 3000, ease(t, 6, 9)), 1500, 640);
        s.go("rina", [[0.5, 1700], [4.8, 3130]], {
          face: t > 6.2 ? -1 : 1,
          say: during(t, 1.4, 3.6, "Dua kopi, segera datang.") || during(t, 7.2, 9.8, "Suara apa itu?")
        });
        s.voice(2560, 560, during(t, 6, 8, "BRAK!"));
        s.flash(clamp(1 - (t - 6) * 1.6) * Number(t >= 6), "#c4202f");
        s.shake(t >= 6 && t < 6.9 ? 1 : 0);
      },
      (s, t) => {
        s.cam(mix(1650, 1180, ease(t, 0, 4)), mix(1500, 950, ease(t, 4.5, 9)), mix(640, 740, ease(t, 4.5, 9)));
        s.go("rina", [[0, 2300], [4, 1520]], { say: during(t, 4.4, 7, "Adrian? Kopimu sudah jadi...") });
        s.draw((p) => {
          cup(p, 1108, 788, t);
          cup(p, 1174, 788, t);
          const swing = Math.sin(t * 2.4) * 22 * (1 - t / 14);
          p.line([[1202, 786], [1214, 812], [1210 + swing, 868]], "#17121f", 7);
          p.box(1201 + swing, 866, 18, 20, 4, "#17121f");
        });
        s.flash(0.12, "#2a2548");
      }
    ]
  },

  "kamar-307": {
    cast: ["clara", "lani", "sosok"],
    hit: 6.6,
    parts: [
      (s, t) => {
        s.cam(mix(2300, 2620, ease(t, 0, 6)), 1500, 640);
        s.draw((p) => studio(p, t, { closed: 1 }));
        s.go("lani", [[0, 1700], [3.6, 2470]], {
          face: 1, say: during(t, 6.2, 8.6, "Malam, Clara! Batukmu belum sembuh?")
        });
        s.draw((p) => t > 3.4 && t < 5.8 && waves(p, 2960, 660, t));
        s.voice(2960, 620, during(t, 3.4, 5.8, "Selamat malam, Lani!") || during(t, 8.8, 10, "Uhuk, uhuk."));
        s.voice(2560, 480, during(t, 5.6, 6.4, "Tok, tok."));
      },
      (s, t) => {
        s.cam(2960, 1350, 640);
        const closed = ease(t, 6.2, 6.7);
        s.go("clara", [[0, 3060]], {
          hidden: closed === 1,
          face: t < 4.2 ? 1 : -1,
          say: during(t, 1.2, 3.8, "Selamat malam, pendengar setia!") || during(t, 4.4, 6.2, "Eh? Siapa di sana?")
        });
        s.go("sosok", [[2.6, 2250], [5.8, 2730]], { hidden: t < 2.6 || closed === 1 });
        s.draw((p) => studio(p, t, { closed, live: t < 6.6 }));
        s.caption(during(t, 0, 2.4, "Dua jam sebelumnya"));
        s.shake(t >= 6.6 && t < 7.1 ? 0.8 : 0);
        s.dark(ease(t, 7.4, 9.4) * 0.85);
      },
      (s, t) => {
        s.cam(mix(2700, 2940, ease(t, 2, 9)), mix(1500, 900, ease(t, 2, 9)), 640);
        s.go("lani", [[0.4, 2470], [3.4, 1700]]);
        s.draw((p) => {
          studio(p, t, { closed: 1 });
          if (t > 4.4) {
            waves(p, 2960, 660, t);
          }
        });
        s.voice(2960, 620, during(t, 4.4, 9.4, "Selamat malam, Lani!"));
      }
    ]
  },

  "koper-kosong": {
    cast: ["vincent", "sosok"],
    hit: 6.4,
    parts: [
      (s, t) => {
        const x = mix(2050, 2830, clamp(t / 5));
        s.cam(mix(2250, 2780, ease(t, 0, 6)), 1500, 640);
        s.go("vincent", [[0, 2050], [5, 2830]], {
          say: during(t, 6, 9.8, "Halo? Ya. Kerja tiga tahun, malam ini kuserahkan.")
        });
        s.voice(x - 150, 690, during(t % 1.6, 0, 0.8, t < 5 ? "Tek." : ""));
        s.draw((p) => {
          suitcase(p, t < 5 ? x - 150 : 2690, "#5c9ed6", t < 5 ? -0.12 + Math.sin(t * 14) * 0.03 : 0);
          if (t > 5.4) {
            phone(p, 2895, 730);
          }
        });
      },
      (s, t) => {
        s.cam(2700, 1500, 640);
        s.go("vincent", [[0, 2830]], {
          face: t < 3.6 ? 1 : -1, hidden: t > 6.6,
          say: during(t, 0.6, 2.8, "Suaramu putus-putus, keretanya datang.")
        });
        s.go("sosok", [[0.8, 1850], [4, 2480]], {
          hidden: t > 6.6, say: during(t, 3.8, 5.8, "Kopernya berat? Biar saya bantu.")
        });
        s.draw((p) => {
          suitcase(p, 2690, "#5c9ed6");
          if (t < 6.6) {
            suitcase(p, t < 4 ? mix(1850, 2480, clamp((t - 0.8) / 3.2)) - 130 : 2350, "#5c9ed6", t < 4 ? -0.12 : 0);
          }
          // Kereta melintas di depan kamera.
          const front = 5200 - (t - 5) * 1500;
          for (let car = 0; car < 5 && t > 5; car += 1) {
            const left = front + car * 960;
            p.box(left, 330, 940, 610, 34, "#c45d69", 10);
            p.box(left + 6, 770, 928, 46, 0, "#f7cb45", 0);
            for (let window = 0; window < 4; window += 1) {
              p.box(left + 60 + window * 215, 430, 165, 190, 18, "#ffe9a8", 8);
            }
          }
        });
        s.shake(t > 5.2 ? 0.35 : 0);
      },
      (s, t) => {
        s.cam(mix(2700, 3250, ease(t, 3.5, 7)), 1500, 640);
        const x = mix(3050, 4150, clamp(t / 9));
        s.go("sosok", [[0, 3050], [9, 4150]]);
        s.voice(x - 130, 700, during(t % 1.7, 0, 0.9, "Tek, tek."));
        s.draw((p) => {
          suitcase(p, 2690, "#5c9ed6");
          suitcase(p, x - 130, "#5c9ed6", -0.12 + Math.sin(t * 14) * 0.03);
          phone(p, 2850, 890);
        });
      }
    ]
  },

  "undangan-kematian": {
    cast: ["evelyn", "sosok"],
    hit: 7.4,
    parts: [
      (s, t) => {
        s.cam(mix(2250, 2430, ease(t, 0, 9)), 1500, 620);
        s.go("evelyn", [[0, 2900], [3, 2610]], {
          face: -1, say: during(t, 3.4, 5.4, "Pantulannya cantik sekali.") || during(t, 7.2, 9.6, "Satu lagi untuk pameranku.")
        });
        s.draw((p) => {
          fountain(p, t);
          camera(p, mix(2900, 2610, clamp(t / 3)) - 88, 745);
        });
        s.lens(t > 5.4 && t < 7.2 ? 1 : 0);
        shutter(s, t, 6.4);
      },
      (s, t) => {
        s.cam(mix(2430, 2650, ease(t, 0, 5)), mix(1500, 1150, ease(t, 3, 7)), 640);
        s.go("sosok", [[1.8, 3500], [6.8, 2830]], { hidden: t < 1.8 });
        s.go("evelyn", [[0, 2610]], {
          face: t < 6.4 ? -1 : 1, say: during(t, 1, 3.6, "Lho, kok airnya tidak menetes lagi?")
        });
        s.draw((p) => {
          fountain(p, t, t < 0.8);
          camera(p, 2610 + (t < 6.4 ? -88 : 88), 745);
        });
        s.shake(t > 7.2 && t < 7.8 ? 1 : 0);
        s.dark(t > 7.5 ? 1 : 0);
        s.caption(during(t, 8, 9.8, "Klik."));
      },
      (s, t) => {
        s.cam(2620, 1050, 720);
        s.draw((p) => {
          camera(p, 2560, 890, -0.35);
          p.at(2720, 896, 0.4 + Math.sin(t) * 0.05, () => p.leaf(0, 0, 26, "#fff"));
          paper(p, 2650, 880, 1.2);
        });
        s.lens(1);
        s.count(t < 8 ? String(Math.max(0, 10 - Math.floor(t * 1.3))) : "");
        shutter(s, t, 8);
      }
    ]
  },

  "berkas-hantu": {
    cast: ["daniel", "sosok"],
    hit: 6,
    parts: [
      (s, t) => {
        s.cam(3560, 1400, 640);
        s.go("daniel", [[0, 3480]], {
          face: 1,
          say: during(t, 0.8, 3.2, "Dia minta permen jahe? Itu pasti dia!") || during(t, 6.6, 9.6, "Tunggu. Nomor 041 dipinjam malam ini?")
        });
        s.draw((p) => {
          printer(p, t);
          phone(p, 3545, 730);
          paper(p, 3745, 745 - 60 * ease(t, 4, 6), 0, "041");
        });
      },
      (s, t) => {
        s.cam(mix(3560, 3380, ease(t, 1, 5)), 1400, 640);
        s.go("daniel", [[0, 3480]], { face: t < 3 ? 1 : -1, say: during(t, 3.4, 5.4, "Silakan duduk. Anda siapa?") });
        s.go("sosok", [[1, 2650], [5, 3200]]);
        s.draw((p) => {
          printer(p, t);
          phone(p, t < 6 ? 3545 : 3560, t < 6 ? 730 : 890);
          paper(p, 3745, 685, 0, "041");
        });
        s.dark(t > 6 ? 0.88 + 0.1 * Math.sin(t * 30) * Number(t < 6.6) : 0);
        s.shake(t > 6 && t < 6.6 ? 0.8 : 0);
        s.voice(3560, 700, during(t, 7, 8.2, "Pak Daniel?") || during(t, 8.6, 10, "Pak Daniel...?"));
      },
      (s, t) => {
        s.cam(mix(3650, 3560, ease(t, 0, 8)), mix(1400, 1050, ease(t, 0, 4)), 690);
        s.go("sosok", [[0, 3600], [5, 3600], [9.5, 2650]], { face: t < 5 ? 1 : -1 });
        s.draw((p) => {
          printer(p, t);
          const fall = ease(t, 0.4, 1.8);
          paper(p, mix(3745, 3700, fall), mix(700, 885, fall), 1.3 + fall * 0.4);
          if (t < 4) {
            const second = ease(t, 1, 2.4);
            paper(p, mix(3745, 3690, second), mix(700, 872, second), 1 + second * 0.5, "041");
          } else {
            paper(p, t < 5 ? 3650 : mix(3600, 2650, clamp((t - 5) / 4.5)) - 80, 750, 0.1, "041");
          }
        });
        s.dark(0.25);
      }
    ]
  }
};

// Kamar 04 di gambar map menjadi kamar 307. closed: 0 terbuka, 1 pintunya menutup penuh.
function studio(p, t, { closed, live = false }) {
  p.box(2560, 398, 800 * closed, 482, 0, "#3a2b45", closed ? 6 : 0);
  if (closed === 1) {
    p.box(2890, 500, 180, 380, 8, "#8a5a3c");
    p.circle(3040, 700, 9, "#f7cb45", 4);
    // Kardus menutupi kaki meja yang menonjol dari balik dinding.
    p.box(3140, 806, 160, 146, 6, "#c98f5f");
    p.box(3202, 806, 34, 50, 0, "#e8c39a", 4);
  } else {
    p.line([[3150, 780], [3150, 720], [3120, 690]], LINE, 9);
    p.circle(3115, 684, 17, "#8493a8", 6);
    p.box(3170, 420, 150, 54, 10, live ? "#e8604a" : "#4b4a5e");
    p.text(live && t % 1.2 < 0.9 ? "SIARAN" : "", 3245, 448, 26, "#fff");
  }
  p.box(2895, 320, 170, 62, 10, "#f7cb45");
  p.text("307", 2980, 353, 40, LINE);
}

function printer(p, t) {
  p.box(3700, 800, 90, 90, 6, "#8a5a3c");
  p.box(3680, 724 + Math.sin(t * 40) * Number(t % 3 < 1.4), 130, 78, 12, "#dfe3ea");
  p.box(3694, 744, 102, 12, 4, "#4b4a5e", 0);
  p.circle(3790, 782, 6, "#7dbb4e", 0);
}

function fountain(p, t, running = true) {
  if (!running) {
    return;
  }
  for (let drop = 0; drop < 18; drop += 1) {
    const k = (t * 0.9 + drop / 18) % 1;
    const side = drop % 2 ? 1 : -1;
    p.circle(2200 + side * (90 + 80 * k + (drop % 5) * 9), 560 + 250 * k * k, 7, "#9fd4ff", 0);
  }
}

// Pena sederhana dengan garis tepi yang sama seperti gambar map.
function createPen(context) {
  const paint = (fill, stroke, width) => {
    context.fillStyle = fill;
    context.fill();
    if (width) {
      context.lineWidth = width;
      context.strokeStyle = stroke;
      context.stroke();
    }
  };
  return {
    box(x, y, width, height, radius, fill, line = 6) {
      if (width > 0) {
        context.beginPath();
        context.roundRect(x, y, width, height, radius);
        paint(fill, LINE, line);
      }
    },
    circle(x, y, radius, fill, line = 6) {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      paint(fill, LINE, line);
    },
    leaf(x, y, size, fill) {
      context.beginPath();
      context.ellipse(x, y, size, size * 0.55, 0, 0, Math.PI * 2);
      paint(fill, LINE, 5);
    },
    ring(x, y, radius, color) {
      context.beginPath();
      context.arc(x, y, radius, 0, Math.PI * 2);
      context.lineWidth = 7;
      context.strokeStyle = color;
      context.stroke();
    },
    line(points, color, width) {
      context.beginPath();
      points.forEach(([x, y], index) => (index ? context.lineTo(x, y) : context.moveTo(x, y)));
      context.lineCap = "round";
      context.lineJoin = "round";
      context.lineWidth = width;
      context.strokeStyle = color;
      context.stroke();
    },
    text(text, x, y, size, color) {
      context.font = `400 ${size}px "Lilita One", sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = color;
      context.fillText(text, x, y);
    },
    at(x, y, angle, drawPart) {
      context.save();
      context.translate(x, y);
      context.rotate(angle);
      drawPart();
      context.restore();
    }
  };
}

function makeSilhouette(sheets) {
  for (const sheet of Object.values(sheets)) {
    const context = sheet.getContext("2d");
    context.globalCompositeOperation = "source-atop";
    context.globalAlpha = 0.93;
    context.fillStyle = "#120d1c";
    context.fillRect(0, 0, sheet.width, sheet.height);
  }
  return sheets;
}

async function loadCast(name) {
  if (NPCS[name]) {
    return loadNpcSheets(NPCS[name], true);
  }
  const { Karakter } = window;
  const look = { ...Karakter.dasar, ...LOOKS[name] };
  const sheets = await createActorSheets((pose) => Karakter.svg(look, pose));
  return name === "sosok" ? makeSilhouette(sheets) : sheets;
}

// Mengembalikan play(detik), dipanggil sebelum scene.render() di setiap frame.
export async function loadCutscene(id, scene, onHit) {
  const story = STORIES[id];
  const sheets = Object.fromEntries(await Promise.all(story.cast.map(async (name) => [name, await loadCast(name)])));
  const hitAt = PART_SECONDS + story.hit;
  let before = null;

  return (seconds) => {
    const total = Math.min(seconds, PART_SECONDS * story.parts.length - 0.001);
    const part = Math.max(0, Math.floor(total / PART_SECONDS));
    const t = Math.max(0, total - part * PART_SECONDS);
    const drawings = [];
    const effects = [];
    const fill = (color, alpha) => alpha > 0 && effects.push((context, width, height) => {
      context.globalAlpha = Math.min(1, alpha);
      context.fillStyle = color;
      context.fillRect(0, 0, width, height);
      context.globalAlpha = 1;
    });
    const title = (text, size) => text && effects.push((context, width, height) => {
      const pixels = Math.min(width / 9, height * size);
      context.font = `400 ${pixels}px "Lilita One", sans-serif`;
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.lineWidth = pixels / 6;
      context.lineJoin = "round";
      context.strokeStyle = LINE;
      context.strokeText(text, width / 2, height / 2);
      context.fillStyle = "#fff";
      context.fillText(text, width / 2, height / 2);
    });
    let shot = null;
    let shaking = 0;
    scene.actors.length = 0;

    story.parts[part]({
      cam: (x, span, y) => { shot = { x, span, y }; },
      go(name, keys, { say = "", face = 0, hidden = false } = {}) {
        if (hidden) {
          return;
        }
        const next = keys.findIndex(([at]) => at > t);
        const [from, to] = next === -1 ? [keys.at(-1), keys.at(-1)] : next === 0 ? [keys[0], keys[0]] : [keys[next - 1], keys[next]];
        const walking = from[1] !== to[1];
        const x = walking ? mix(from[1], to[1], (t - from[0]) / (to[0] - from[0])) : from[1];
        const last = keys.at(-1)[1] - keys[0][1];
        scene.actors.push({
          x, walking, sheets: sheets[name], bubble: say,
          facing: walking ? Math.sign(to[1] - from[1]) : face || Math.sign(last) || 1
        });
      },
      voice: (x, y, text) => text && drawings.push(() => scene.drawBubble(x, y, text)),
      draw: (paint) => drawings.push((context) => paint(createPen(context))),
      rain: (x, y, width, height) => drawings.push((context) => {
        const pen = createPen(context);
        for (let drop = 0; drop < 26; drop += 1) {
          const left = x + (drop * 73) % width;
          const top = y + (t * 520 + drop * 97) % height;
          pen.line([[left, top], [left - 6, top + 26]], "#bfe0ff88", 3);
        }
      }),
      dark: (alpha) => fill("#0d0916", alpha),
      flash: (alpha, color = "#fff") => fill(color, alpha),
      shake: (amount) => { shaking = amount; },
      caption: (text) => title(text, 0.09),
      count: (text) => title(text, 0.3),
      lens: (alpha) => alpha && effects.push((context, width, height) => {
        const edge = Math.min(width, height) * 0.2;
        const arm = edge * 0.5;
        context.lineWidth = height / 160;
        context.strokeStyle = "#fff";
        for (const [x, y, dx, dy] of [[edge, edge, 1, 1], [width - edge, edge, -1, 1], [edge, height - edge, 1, -1], [width - edge, height - edge, -1, -1]]) {
          context.beginPath();
          context.moveTo(x + dx * arm, y);
          context.lineTo(x, y);
          context.lineTo(x, y + dy * arm);
          context.stroke();
        }
      })
    }, t);

    // Setiap bagian dibuka dan ditutup dengan layar gelap.
    fill("#0d0916", seconds < 0 ? 1 : Math.max(1 - t / 0.6, 1 - (PART_SECONDS - t) / 0.5));
    if (shaking) {
      shot.x += Math.sin(seconds * 71) * 14 * shaking;
      shot.y += Math.cos(seconds * 57) * 9 * shaking;
    }
    scene.shot = shot;
    scene.drawings = drawings;
    scene.effects = effects;
    if (before !== null && before < hitAt && seconds >= hitAt && seconds - before < 1) {
      onHit();
    }
    before = seconds;
    return part;
  };
}
