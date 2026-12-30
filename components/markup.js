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

function drawClassic(svg, puzzle) {
  const n = puzzle.size;
  const board = PAD + n * CELL;
  const thin = svgEl("g", { "stroke-width": MINOR });
  const thick = svgEl("g", { "stroke-width": MAJOR });

  for (let i = 0; i <= n; i++) {
    const p = PAD + i * CELL;
    const line = i % 3 === 0 ? thick : thin;
    line.appendChild(svgEl("line", { x1: p, y1: PAD, x2: p, y2: board }));
    line.appendChild(svgEl("line", { x1: PAD, y1: p, x2: board, y2: p }));
  }

  svg.querySelector("g").append(thin, thick);
}

function drawDiagonal(svg, puzzle) {
  const n = puzzle.size;
  const a = PAD + 8;
  const b = PAD + n * CELL - 8;
  const g = svgEl("g", {
    fill: "none",
    stroke: "#ccc",
    "stroke-width": 6,
    "stroke-linecap": "round",
  });
  g.appendChild(svgEl("line", { x1: a, y1: a, x2: b, y2: b }));
  g.appendChild(svgEl("line", { x1: b, y1: a, x2: a, y2: b }));
  svg.querySelector("g").before(g);
}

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

  for (const rule of puzzle.rules) {
    const entry = RULES_DB[rule.type];
    if (entry && entry.draw) entry.draw(svg, puzzle, rule);
  }

  return svg;
}

RULES_DB.classic.draw = drawClassic;
RULES_DB.diagonal.draw = drawDiagonal;
