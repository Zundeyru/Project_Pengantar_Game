import { renderVolume } from "../volume-panel.js";
import { isMotionReduced, setMotionReduced } from "../motion.js";

let current = {};

export function show({ onBack, hasServer, hasCode, onCreateCode, onRecover }) {
  current = { onCreateCode, onRecover };
  document.querySelector("#settings-screen").hidden = false;
  document.querySelector("#settings-back").onclick = onBack;
  renderVolume(document.querySelector("#settings-volume"));
  const motion = document.querySelector("#settings-motion");
  motion.checked = isMotionReduced();
  motion.onchange = () => setMotionReduced(motion.checked);
  document.querySelector(".progress-panel").hidden = !hasServer;
  showProgress(hasCode);
}

// Kode pemulihan. Kodenya hilang dari layar begitu halaman ini ditutup.
function showProgress(hasCode) {
  const find = (id) => document.querySelector(`#${id}`);
  const create = find("recovery-create");
  const open = find("recovery-open");
  const form = find("recovery-form");
  const input = find("recovery-input");
  const say = (text) => { find("progress-message").textContent = text; };
  const openForm = (visible) => {
    form.hidden = !visible;
    open.setAttribute("aria-expanded", String(visible));
  };
  const nameCreate = (exists) => {
    create.textContent = exists ? "Ganti kode pemulihan" : "Buat kode pemulihan";
  };

  clearSecrets();
  nameCreate(hasCode);
  say("");
  create.onclick = async () => {
    create.disabled = true;
    const result = await current.onCreateCode();
    create.disabled = false;
    if (result.ok) {
      openForm(false);
      find("recovery-code").hidden = false;
      find("recovery-value").textContent = result.code;
      nameCreate(true);
      say("");
    } else {
      say(result.error);
    }
  };
  find("recovery-copy").onclick = async () => {
    try {
      await navigator.clipboard.writeText(find("recovery-value").textContent);
      say("Kode disalin.");
    } catch {
      say("Kode tidak bisa disalin otomatis. Tulis kodenya secara manual.");
    }
  };
  open.onclick = () => {
    openForm(form.hidden);
    if (!form.hidden) {
      input.focus();
    }
  };
  form.onsubmit = async (event) => {
    event.preventDefault();
    const submit = form.querySelector("button");
    submit.disabled = true;
    const result = await current.onRecover(input.value);
    submit.disabled = false;
    if (result.ok) {
      clearSecrets();
      nameCreate(false);
      say("Progres dipulihkan. Kode tadi sudah tidak berlaku, jadi buat kode baru kalau perlu.");
    } else {
      say(result.error);
    }
  };
}

function clearSecrets() {
  document.querySelector("#recovery-code").hidden = true;
  document.querySelector("#recovery-value").textContent = "";
  document.querySelector("#recovery-form").hidden = true;
  document.querySelector("#recovery-form").reset();
  document.querySelector("#recovery-open").setAttribute("aria-expanded", "false");
}

export function hide() {
  document.querySelector("#settings-screen").hidden = true;
  clearSecrets();
}
