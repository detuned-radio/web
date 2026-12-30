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
// with a black border twice the minor grid line. Constraints that mark cells
// share this group and outline.
function markedRegionGroup() {
  return svgEl("g", {
    fill: "#ccc",
    stroke: "#000",
    "stroke-width": MINOR * 2,
  });
}

// Shade and outline any set of cells. The outline is inset by a twelfth of a
// cell, including the inner corners of a cross or a bent region.
function markedRegionShape(group, cells, size) {
  const inside = new Set(cells);
  const inset = CELL / 12;
  function has(row, col) {
    return row >= 0 && col >= 0 && row < size && col < size && inside.has(row * size + col);
  }

  // Boundary edges run clockwise, with the region on the right.
  const outgoing = new Map();
  function add(x1, y1, x2, y2) {
    const key = x1 + "," + y1;
    if (!outgoing.has(key)) outgoing.set(key, []);
    outgoing.get(key).push({ x1, y1, x2, y2, used: false });
  }
  for (const i of cells) {
    const row = Math.floor(i / size);
    const col = i % size;
    if (!has(row - 1, col)) add(col, row, col + 1, row);
    if (!has(row, col + 1)) add(col + 1, row, col + 1, row + 1);
    if (!has(row + 1, col)) add(col + 1, row + 1, col, row + 1);
    if (!has(row, col - 1)) add(col, row + 1, col, row);
  }

  function nextEdge(x, y, dx, dy) {
    const choices = (outgoing.get(x + "," + y) || []).filter((edge) => !edge.used);
    if (choices.length === 1 || dx === 0 && dy === 0) return choices[0];
    // At a corner where two edges leave, keep the region on the right.
    let best = choices[0];
    let bestTurn = -Infinity;
    for (const edge of choices) {
      const ex = Math.sign(edge.x2 - edge.x1);
      const ey = Math.sign(edge.y2 - edge.y1);
      const turn = dx * ey - dy * ex;
      if (turn > bestTurn) {
        bestTurn = turn;
        best = edge;
      }
    }
    return best;
  }

  const loops = [];
  for (const edges of outgoing.values()) {
    for (const start of edges) {
      if (start.used) continue;
      const loop = [];
      let edge = start;
      let dx = 0;
      let dy = 0;
      while (edge && !edge.used) {
        edge.used = true;
        loop.push([edge.x1, edge.y1]);
        dx = Math.sign(edge.x2 - edge.x1);
        dy = Math.sign(edge.y2 - edge.y1);
        edge = nextEdge(edge.x2, edge.y2, dx, dy);
      }
      if (loop.length) loops.push(loop);
    }
  }

  function offsetLoop(loop) {
    const points = loop.map(([col, row]) => [PAD + col * CELL, PAD + row * CELL]);
    return points.map((curr, i) => {
      const prev = points[(i + points.length - 1) % points.length];
      const next = points[(i + 1) % points.length];
      const inx = Math.sign(curr[0] - prev[0]);
      const iny = Math.sign(curr[1] - prev[1]);
      const outx = Math.sign(next[0] - curr[0]);
      const outy = Math.sign(next[1] - curr[1]);
      // Inward normal of a clockwise edge (dx, dy) is (-dy, dx).
      // A straight run uses that normal once. A corner uses both normals.
      if (inx === outx && iny === outy) {
        return [curr[0] + (-iny) * inset, curr[1] + inx * inset];
      }
      return [
        curr[0] + (-iny - outy) * inset,
        curr[1] + (inx + outx) * inset,
      ];
    });
  }

  let d = "";
  for (const loop of loops) {
    const points = offsetLoop(loop);
    d += "M" + points.map((point) => point[0] + " " + point[1]).join("L") + "Z";
  }
  group.appendChild(svgEl("path", { d, "fill-rule": "evenodd" }));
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
