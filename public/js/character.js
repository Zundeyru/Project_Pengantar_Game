const SVG_NS = "http://www.w3.org/2000/svg";

function svgElement(name, attributes = {}) {
  const element = document.createElementNS(SVG_NS, name);
  for (const [key, value] of Object.entries(attributes)) {
    element.setAttribute(key, value);
  }
  return element;
}

function appendEyes(svg, style) {
  if (style === "line") {
    svg.append(svgElement("path", { d: "M34 42h10m12 0h10", class: "character-ink" }));
  } else if (style === "angry") {
    svg.append(
      svgElement("path", {
        d: "m33 38 11 4m12-4-11 4m0 4v2",
        class: "character-ink"
      })
    );
  } else if (style === "surprised") {
    svg.append(
      svgElement("circle", { cx: "39", cy: "41", r: "4", class: "character-eye" }),
      svgElement("circle", { cx: "57", cy: "41", r: "4", class: "character-eye" }),
      svgElement("ellipse", { cx: "48", cy: "52", rx: "3", ry: "4", class: "character-eye" })
    );
  } else {
    svg.append(
      svgElement("circle", { cx: "39", cy: "41", r: "3.5", class: "character-eye" }),
      svgElement("circle", { cx: "57", cy: "41", r: "3.5", class: "character-eye" }),
      svgElement("path", { d: "M43 52q5 4 10 0", class: "character-ink" })
    );
  }
}

function appendAccessory(svg, style, color) {
  if (style === "hat") {
    svg.append(
      svgElement("path", {
        d: "M34 20V11q0-5 5-5h18q5 0 5 5v9z",
        fill: "#262334",
        stroke: "#16151f",
        "stroke-width": "2"
      }),
      svgElement("path", { d: "M30 20h36", stroke: "#16151f", "stroke-width": "4", "stroke-linecap": "round" })
    );
  } else if (style === "crown") {
    svg.append(
      svgElement("path", {
        d: "m34 19-3-13 9 7 8-11 8 11 9-7-3 13z",
        fill: "#f1c95f",
        stroke: "#b98435",
        "stroke-width": "2",
        "stroke-linejoin": "round"
      })
    );
  } else if (style === "headband") {
    svg.append(
      svgElement("path", {
        d: "M23 27q25-12 50 0l-2 7q-23-10-46 0z",
        fill: color,
        stroke: "#252333",
        "stroke-width": "2"
      })
    );
  }
}

// Menggambar avatar kotak sederhana dari pilihan karakter yang sudah tervalidasi.
export function createCharacterSvg(character, options) {
  const colors = options?.colors || [];
  const color = colors.find((choice) => choice.id === character?.color) || colors[0];
  const svg = svgElement("svg", {
    viewBox: "0 0 96 108",
    class: "character-svg",
    "aria-hidden": "true",
    focusable: "false"
  });
  if (!color) {
    return svg;
  }

  svg.append(
    svgElement("ellipse", { cx: "48", cy: "101", rx: "27", ry: "5", fill: "#080a10", opacity: "0.35" }),
    svgElement("path", { d: "M24 70q0-9 10-9h28q10 0 10 9v25H24z", fill: color.value }),
    svgElement("path", { d: "M35 69h26l8 26H27z", fill: "#ffffff", opacity: "0.12" }),
    svgElement("rect", {
      x: "22",
      y: "17",
      width: "52",
      height: "50",
      rx: "12",
      fill: color.value,
      stroke: "#282638",
      "stroke-width": "2"
    })
  );

  appendAccessory(svg, character?.accessory, color.value);
  appendEyes(svg, character?.eyes);
  return svg;
}
