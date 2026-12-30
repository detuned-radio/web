// Builds the empty sudoku SVG and lets each applied rule draw its own marks.
// CELL, MINOR, MAJOR, PAD, svgEl, and the marked-region helpers are also used by
// the draw functions in rules.js, so this file must load after rules.js, and
// drawing must wait until this file has loaded.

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

// A marked region is shaded #ccc, inset by a twelfth of a cell, and outlined
// with a black border twice the minor grid line. Constraints that mark a
// rectangle of cells share this group and rectangle.
function markedRegionGroup() {
  return svgEl("g", {
    fill: "#ccc",
    stroke: "#000",
    "stroke-width": MINOR * 2,
  });
}

function markedRegionRect(col, row, cols, rows) {
  const inset = CELL / 12;
  return svgEl("rect", {
    x: PAD + col * CELL + inset,
    y: PAD + row * CELL + inset,
    width: cols * CELL - 2 * inset,
    height: rows * CELL - 2 * inset,
  });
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
