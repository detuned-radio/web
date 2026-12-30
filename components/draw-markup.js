// Shared SVG pieces for the grid and the constraint marks.
// Constraint draw functions call these helpers, and regionReadiness uses the
// region helpers from constraints-common.js.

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

// The same inset outline, with no shade. Killer cages use this.
function markedOutlineGroup() {
  return svgEl("g", {
    fill: "none",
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

// Counts and connected ids for the regions currently drawn.
function regionReadiness(regions, size) {
  const counts = new Map();
  for (const id of regions) {
    if (id < 0) continue;
    counts.set(id, (counts.get(id) || 0) + 1);
  }
  const connected = new Set();
  for (const house of regionHouses(regions)) {
    if (regionConnected(house, size)) connected.add(regions[house[0]]);
  }
  return { counts, connected };
}

function regionReady(id, readiness, size) {
  return readiness.counts.get(id) === size && readiness.connected.has(id);
}

function cellRect(index, size) {
  return svgEl("rect", {
    x: PAD + (index % size) * CELL,
    y: PAD + Math.floor(index / size) * CELL,
    width: CELL,
    height: CELL,
  });
}

function shadeGroup(fill) {
  return svgEl("g", { fill, stroke: "none" });
}

function regionNumberGroup() {
  return svgEl("g", {
    fill: "#888",
    stroke: "none",
    "font-size": 12,
    "font-family": "Helvetica, Arial, sans-serif",
  });
}

// Cage totals use the same black as the givens.
function cageTotalGroup() {
  return svgEl("g", {
    class: "cage-totals",
    fill: "#000",
    stroke: "none",
    "font-family": "\"Helvetica Neue\", Helvetica, Arial, sans-serif",
  });
}

function regionNumber(index, size, text) {
  const label = svgEl("text", {
    x: PAD + (index % size) * CELL + 3,
    y: PAD + Math.floor(index / size) * CELL + 13,
  });
  label.textContent = String(text);
  return label;
}

// A cage total sits in the top-left cell, at a quarter of the cell size. The
// top sits on the cage outline. The left sits a twenty-fourth of a cell inside
// that outline, so the digits clear the vertical cage line.
function cageTotal(index, size, text) {
  const inset = CELL / 12;
  const label = svgEl("text", {
    x: PAD + (index % size) * CELL + inset + CELL / 24,
    y: PAD + Math.floor(index / size) * CELL + inset,
    "font-size": CELL / 4,
  });
  label.textContent = String(text);
  return label;
}

// Move each total so its drawn digits start at the inset, rather than at the
// text anchor. The SVG has to be on the page before the digits can be measured.
function placeCageTotals(svg) {
  const marks = svg.querySelector(".cage-totals");
  if (!marks) return;
  for (const label of marks.children) {
    const left = Number(label.getAttribute("x"));
    const top = Number(label.getAttribute("y"));
    const box = label.getBBox();
    label.setAttribute("x", left + (left - box.x));
    label.setAttribute("y", Number(label.getAttribute("y")) + (top - box.y));
  }
}

// Pink for a region that is not ready, green for a ready region when asked,
// and the region number on each assigned cell when numbers are shown.
function drawRegionDraft(regions, size, showNumbers, shadeComplete) {
  const readiness = regionReadiness(regions, size);
  const shade = shadeGroup("#f4d6d6");
  const complete = shadeGroup("#b7e4c7");
  const marks = regionNumberGroup();
  for (let i = 0; i < regions.length; i++) {
    if (regions[i] < 0) continue;
    if (!regionReady(regions[i], readiness, size)) shade.appendChild(cellRect(i, size));
    else if (shadeComplete) complete.appendChild(cellRect(i, size));
    if (showNumbers) marks.appendChild(regionNumber(i, size, regions[i] + 1));
  }
  return [shade, complete, marks];
}

function markedLineGroup() {
  return svgEl("g", {
    fill: "none",
    stroke: "#ccc",
    "stroke-width": 6,
    "stroke-linecap": "round",
  });
}
