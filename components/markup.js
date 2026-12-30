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
