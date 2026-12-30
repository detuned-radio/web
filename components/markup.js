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

function cellAt(overlay, clientX, clientY) {
  const node = document.elementFromPoint(clientX, clientY);
  const cell = node && node.closest ? node.closest(".cell") : null;
  if (!cell || !overlay.contains(cell)) return -1;
  return [...overlay.children].indexOf(cell);
}

// Drag across cells to fill a region. A click without a drag still selects
// the cell. A drag that starts on a region edits that region, including one
// that already has the right number of cells. Dragging within the region
// clears the cells after the first. Dragging from the region onto other cells
// adds them. A drag that starts on an empty cell fills the region still being drawn.
function bindRegionDrag(overlay, api) {
  let start = -1;
  let dragging = false;
  let erase = false;
  let regionId = -1;
  const seen = new Set();

  function paint(index) {
    if (index < 0 || seen.has(index)) return;
    seen.add(index);
    api.paint(index, erase, regionId);
  }

  overlay.addEventListener("pointerdown", (event) => {
    if (!api.active()) return;
    const index = cellAt(overlay, event.clientX, event.clientY);
    if (index < 0) return;
    start = index;
    dragging = false;
    erase = false;
    seen.clear();
  });

  overlay.addEventListener("pointermove", (event) => {
    if (start < 0 || !api.active()) return;
    const index = cellAt(overlay, event.clientX, event.clientY);
    if (!dragging) {
      if (index < 0 || index === start) return;
      dragging = true;
      const startRegion = api.region(start);
      regionId = startRegion >= 0 ? startRegion : api.openRegion();
      erase = startRegion === regionId && api.region(index) === regionId;
      try { overlay.setPointerCapture(event.pointerId); } catch (error) {}
      // Clearing leaves the first cell, so a drag onto one neighbour removes
      // that one cell and the region can be tweaked after it is complete.
      if (!erase) paint(start);
    }
    paint(index);
  });

  function stop() {
    start = -1;
    dragging = false;
    seen.clear();
  }

  overlay.addEventListener("pointerup", stop);
  overlay.addEventListener("pointercancel", stop);
}
