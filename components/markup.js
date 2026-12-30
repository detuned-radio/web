// Builds the empty sudoku SVG and lets each applied rule draw its own marks.
// CELL, MINOR, MAJOR, PAD, and svgEl are also used by the draw functions in rules.js,
// so this file must load after rules.js, and drawing must wait until this file has loaded.

const SVG = "http://www.w3.org/2000/svg";
const CELL = 48;
const MINOR = 0.5;
const MAJOR = 3;
const PAD = MAJOR / 2;

function svgEl(name, attrs) {
  const node = document.createElementNS(SVG, name);
  for (const [key, value] of Object.entries(attrs)) node.setAttribute(key, value);
  return node;
}

// Draw the square grid for this size. Outer lines are thick. Inner cell lines are thin.
// Classic then moves the box-boundary lines into the thick group.
function drawGrid(svg, n) {
  const board = PAD + n * CELL;
  const thin = svgEl("g", { "stroke-width": MINOR });
  const thick = svgEl("g", { "stroke-width": MAJOR });
  for (let i = 0; i <= n; i++) {
    const p = PAD + i * CELL;
    const line = i === 0 || i === n ? thick : thin;
    line.appendChild(svgEl("line", { x1: p, y1: PAD, x2: p, y2: board }));
    line.appendChild(svgEl("line", { x1: PAD, y1: p, x2: board, y2: p }));
  }
  svg.querySelector("g").append(thin, thick);
}

// Returns an SVG with a white background, a cells rectangle, and the square grid.
// Region marks are drawn next, then any further decorations. Digits are not drawn here.
function draw(puzzle) {
  const n = puzzle.size;
  const size = PAD * 2 + n * CELL;
  const svg = svgEl("svg", {
    xmlns: SVG,
    viewBox: `0 0 ${size} ${size}`,
    width: `${size}pt`,
    height: `${size}pt`,
  });

  svg.appendChild(svgEl("rect", { width: size, height: size, fill: "#fff" }));
  svg.appendChild(svgEl("rect", {
    id: "cells",
    x: PAD,
    y: PAD,
    width: n * CELL,
    height: n * CELL,
    fill: "none",
  }));
  svg.appendChild(svgEl("g", {
    fill: "none",
    stroke: "#000",
    "stroke-linecap": "square",
  }));

  drawGrid(svg, n);

  const region = RULES_DB[puzzle.region];
  if (region && region.draw) region.draw(svg, puzzle);

  for (const rule of puzzle.rules) {
    if (rule.type === "classic" || rule.type === "irregular") continue;
    const entry = RULES_DB[rule.type];
    if (entry && entry.draw) entry.draw(svg, puzzle, rule);
  }

  return svg;
}

// Find the internal grid edge under a point on the cell overlay. Returns null
// when the point is in the middle of a cell, so a click can still select it.
function edgeAt(overlay, size, clientX, clientY) {
  const box = overlay.getBoundingClientRect();
  const x = (clientX - box.left) / box.width * size;
  const y = (clientY - box.top) / box.height * size;
  const col = Math.floor(x);
  const row = Math.floor(y);
  const near = 0.22;
  const vertical = Math.abs(x - Math.round(x));
  const horizontal = Math.abs(y - Math.round(y));
  if (vertical <= near && vertical <= horizontal) {
    const edgeCol = Math.round(x) - 1;
    if (edgeCol < 0 || edgeCol >= size - 1 || row < 0 || row >= size) return null;
    return { kind: "upright", r: row, c: edgeCol };
  }
  if (horizontal <= near) {
    const edgeRow = Math.round(y) - 1;
    if (edgeRow < 0 || edgeRow >= size - 1 || col < 0 || col >= size) return null;
    return { kind: "flat", r: edgeRow, c: col };
  }
  return null;
}

function edgeKey(edge) {
  return edge.kind + ":" + edge.r + ":" + edge.c;
}

// Drag along internal grid lines to draw or clear region borders. The first
// edge sets whether the drag draws or clears. A drag does not enter a given.
function bindBorderDraw(overlay, api) {
  let drawing = false;
  let drawOn = false;
  const seen = new Set();

  function apply(event) {
    const edge = edgeAt(overlay, api.size(), event.clientX, event.clientY);
    if (!edge) return;
    const key = edgeKey(edge);
    if (seen.has(key)) return;
    seen.add(key);
    api.set(edge, drawOn);
  }

  overlay.addEventListener("pointerdown", (event) => {
    if (!api.active()) return;
    const edge = edgeAt(overlay, api.size(), event.clientX, event.clientY);
    if (!edge) return;
    drawing = true;
    drawOn = !api.on(edge);
    seen.clear();
    try { overlay.setPointerCapture(event.pointerId); } catch (error) {}
    apply(event);
    event.preventDefault();
  });

  overlay.addEventListener("pointermove", (event) => {
    if (!drawing || !api.active()) return;
    apply(event);
  });

  function stop() {
    if (!drawing) return;
    drawing = false;
    seen.clear();
  }

  overlay.addEventListener("pointerup", stop);
  overlay.addEventListener("pointercancel", stop);
}
