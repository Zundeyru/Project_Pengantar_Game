import { createCharacterSvg } from "../character.js";
import { INTRO_SECONDS, SCREENS, createEndingStage, screenFor } from "../game/ending-stage.js";
import { playSound } from "../audio.js";
import { isMotionReduced } from "../motion.js";
import { isUnlocked } from "../account.js";
import { ASSETS } from "../paths.js";

const PANEL_SLIDE = 0.7; // detik
const COUNT_SECONDS = 1.4;

function make(tag, className = "", text = "") {
  const node = document.createElement(tag);
  node.className = className;
  node.textContent = text;
  return node;
}

function makeButton(label, action, look = "") {
  const button = make("button", `button ${look}`, label);
  button.type = "button";
  button.addEventListener("click", action);
  return button;
}

// Layar akhir: animasi pembuka sekitar tiga detik, lalu panel ringkasan di sampingnya.
// Hanya dipanggil setelah server mengirim state.ending (tahap "end").
// progress: progres pemain dari server, poinnya sudah termasuk hadiah pertandingan ini.
export function showEnding(container, { state, options, items, progress, onLobby, onMenu }) {
  const { ending, me, players } = state;
  const name = screenFor(me.role, ending.winner);
  const screen = SCREENS[name];
  const reduced = isMotionReduced();
  const listeners = new AbortController();
  const weapon = items.get(ending.weapon);
  const nameOf = (id) => players.find((player) => player.id === id)?.name || "Pemain";

  const canvas = make("canvas", name === "investigator-lose" ? "is-fading" : "");
  canvas.setAttribute("aria-hidden", "true");
  const heading = make("h1", "sr-only", `${screen.title} ${screen.ribbon}. ${screen.line}`);
  const skip = makeButton("Lewati (Enter)", (event) => {
    event.stopPropagation();
    openPanel();
  }, "button-white button-small ending-skip");
  const points = make("p", "ending-points");
  const panel = makePanel();
  container.replaceChildren(heading, canvas, skip, panel);
  container.hidden = false;

  const stage = createEndingStage(canvas, {
    screen: name,
    viewerId: me.id,
    players,
    impostorId: ending.impostorId,
    weapon: ASSETS + weapon.ikon,
    victimName: ending.victim,
    options,
    reduced
  });
  const cues = stage.cues;
  let startedAt = null; // detik ke-0 setelah semua karakter siap
  let panelAt = null;
  let heard = 0;
  let frame = 0;
  let stopped = false;

  function makePanel() {
    const box = make("section", "ending-panel");
    box.hidden = true;
    const title = make("h2", "", state.caseTitle);
    title.tabIndex = -1;
    const scroll = make("div", "ending-scroll");
    scroll.append(title, make("p", "", ending.reason));
    if (ending.points) {
      scroll.append(points);
    }
    const affordable = options.accessories
      .filter((choice) => !isUnlocked(choice, progress) && choice.points <= progress.points);
    if (ending.points && affordable.length) {
      scroll.append(make("p", "ending-unlocked", `Poinmu cukup untuk membuka: ${affordable.map(({ label }) => label).join(", ")}. Buka lewat Kustomisasi.`));
    }

    const impostor = players.find((player) => player.id === ending.impostorId);
    const who = make("figure");
    who.append(createCharacterSvg(impostor.character, options), make("figcaption", "", `Impostor: ${impostor.name}${impostor.id === me.id ? " (kamu)" : ""}`));
    const picture = document.createElement("img");
    picture.src = ASSETS + weapon.ikonBesar;
    picture.alt = "";
    const what = make("figure");
    what.append(picture, make("figcaption", "", `Alat: ${weapon.nama}`));
    const reveal = make("div", "ending-reveal");
    reveal.append(who, what);

    const timeline = make("ol");
    timeline.append(...ending.timeline.map((line) => make("li", "", line)));
    scroll.append(reveal, make("p", "ending-text", ending.text), make("h3", "", "Kronologi"), timeline);
    if (ending.history.length) {
      const votes = make("ul");
      votes.append(...ending.history.map(({ session, votes: list }) => make("li", "",
        `Sesi ${session}: ${list.length ? list.map(([from, to]) => `${nameOf(from)} → ${to ? nameOf(to) : "lewati"}`).join(", ") : "tidak ada suara"}`)));
      scroll.append(make("h3", "", "Riwayat voting"), votes);
    }
    const liars = make("ul");
    liars.append(...ending.liars.map((name) => make("li", "", name)));
    scroll.append(make("h3", "", "Warga yang menipu"), liars);
    const actions = make("div", "ending-actions");
    actions.append(makeButton("Kembali ke room", onLobby), makeButton("Menu utama", onMenu, "button-white"));
    box.append(scroll, actions);
    return box;
  }

  function openPanel() {
    if (panelAt !== null) {
      return;
    }
    panelAt = performance.now() / 1000;
    // Klik atau Enter melompat ke akhir animasi pembuka.
    if (startedAt !== null) {
      startedAt = Math.min(startedAt, panelAt - INTRO_SECONDS);
      heard = Math.max(heard, INTRO_SECONDS);
    }
    skip.hidden = true;
    panel.hidden = false;
    showPoints(0);
    panel.querySelector("h2").focus({ preventScroll: true });
  }

  function showPoints(age) {
    const share = reduced ? 1 : Math.max(0, Math.min(1, (age - PANEL_SLIDE) / COUNT_SECONDS));
    const count = Math.round(ending.points * (1 - (1 - share) ** 2));
    const text = `+${count} poin`;
    if (points.dataset.text !== text) {
      points.dataset.text = text;
      points.replaceChildren(make("strong", "", text), make("span", "", `Total: ${Math.max(0, progress.points - ending.points) + count}`));
    }
  }

  function freeArea() {
    const { clientWidth: width, clientHeight: height } = container;
    if (panel.hidden) {
      return { width, height };
    }
    // Panel di samping pada layar lebar, di bawah pada layar tegak.
    return width > height ? { width: panel.offsetLeft, height } : { width, height: panel.offsetTop };
  }

  function loop() {
    const now = performance.now() / 1000;
    const t = startedAt === null ? 0 : now - startedAt;
    if (startedAt !== null) {
      for (const cue of cues) {
        if (cue.at > heard && cue.at <= t) {
          playSound(cue.sound);
        }
      }
      heard = Math.max(heard, t);
      if (t >= INTRO_SECONDS) {
        openPanel();
      }
    }
    if (panelAt !== null) {
      showPoints(now - panelAt);
    }
    const slide = panelAt === null ? 0 : reduced ? 1 : Math.min(1, (now - panelAt) / PANEL_SLIDE);
    stage.draw(t, freeArea(), slide);
    frame = requestAnimationFrame(loop);
  }

  container.addEventListener("click", (event) => {
    if (!panel.contains(event.target)) {
      openPanel();
    }
  }, { signal: listeners.signal });
  window.addEventListener("keydown", (event) => {
    if (event.key === "Enter" && panelAt === null) {
      event.preventDefault();
      openPanel();
    }
  }, { capture: true, signal: listeners.signal });

  frame = requestAnimationFrame(loop);
  const ready = stage.load().then(() => {
    if (!stopped) {
      startedAt = performance.now() / 1000 - (panelAt === null ? 0 : INTRO_SECONDS);
      heard = panelAt === null ? 0 : INTRO_SECONDS;
    }
  }, (error) => {
    // Ringkasan tetap harus bisa dibaca walaupun gambarnya gagal dimuat.
    console.error("Animasi layar akhir tidak bisa dimuat.", error);
    if (!stopped) {
      openPanel();
    }
  });

  return {
    ready,
    stop() {
      stopped = true;
      listeners.abort();
      cancelAnimationFrame(frame);
      container.hidden = true;
      container.replaceChildren();
    }
  };
}
