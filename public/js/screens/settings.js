import { renderVolume } from "../volume-panel.js";
import { isMotionReduced, setMotionReduced } from "../motion.js";

export function show({ onBack }) {
  document.querySelector("#settings-screen").hidden = false;
  document.querySelector("#settings-back").onclick = onBack;
  renderVolume(document.querySelector("#settings-volume"));
  const motion = document.querySelector("#settings-motion");
  motion.checked = isMotionReduced();
  motion.onchange = () => setMotionReduced(motion.checked);
}

export function hide() {
  document.querySelector("#settings-screen").hidden = true;
}
