// Shared grid facts and the constraint records used by the setter.
// A puzzle is { size, givens, rules }: size is the grid width, givens is one
// digit per cell with 0 for empty, and rules is a list of { type } objects.
// The solver keeps one bitmask per cell. Bit d is set when digit d is still possible.

// Mask with only digit d still possible.
function bit(digit) {
  return 1 << digit;
}

// Digits 1-size as bits 1-size. Bit 0 is unused so bit d is digit d.
function allDigits(size) {
  return (1 << (size + 1)) - 2;
}

// Digits still possible in a cell, from 1 to size.
function digits(mask, size) {
  const list = [];
  for (let d = 1; d <= size; d++) if (mask & bit(d)) list.push(d);
  return list;
}

// The digit when exactly one remains, otherwise 0.
function onlyDigit(mask, size) {
  const list = digits(mask, size);
  return list.length === 1 ? list[0] : 0;
}

// Cells one step away by the given row and column offsets, staying on the grid.
function offsetCells(index, size, offsets) {
  const row = Math.floor(index / size);
  const col = index % size;
  const cells = [];
  for (const [dr, dc] of offsets) {
    const r = row + dr;
    const c = col + dc;
    if (r < 0 || r >= size || c < 0 || c >= size) continue;
    cells.push(r * size + c);
  }
  return cells;
}

const EDGE = [[-1, 0], [1, 0], [0, -1], [0, 1]];
const CORNER = [[1, 1], [1, -1], [-1, 1], [-1, -1]];
const KNIGHT = [
  [1, 2], [1, -2], [-1, 2], [-1, -2],
  [2, 1], [2, -1], [-2, 1], [-2, -1],
];

// Remove digit from a cell. Returns 1 when a candidate was removed, 0 when it
// was already gone, and -1 when that would empty the cell.
function dropDigit(board, cell, digit, size) {
  if (!(board[cell] & bit(digit))) return 0;
  if (onlyDigit(board[cell], size)) return -1;
  board[cell] &= ~bit(digit);
  return 1;
}

// Classic box shape for a square grid. 7×7 has no standard classic boxes.
function classicBoxes(size) {
  if (size === 6) return { rows: 2, cols: 3 };
  if (size === 8) return { rows: 2, cols: 4 };
  if (size === 9) return { rows: 3, cols: 3 };
  return null;
}

// Houses for this size: every row, then every column, then classic boxes when
// withBoxes is true and classicBoxes(size) is defined. Irregular and 7×7 classic
// use rows and columns only. Irregular regions are added separately.
function houses(size, withBoxes) {
  const list = [];
  for (let i = 0; i < size; i++) {
    list.push([...Array(size)].map((_, j) => i * size + j));
    list.push([...Array(size)].map((_, j) => j * size + i));
  }
  if (!withBoxes) return list;
  const box = classicBoxes(size);
  if (!box) return list;
  for (let br = 0; br < size; br += box.rows) {
    for (let bc = 0; bc < size; bc += box.cols) {
      const house = [];
      for (let r = 0; r < box.rows; r++) {
        for (let c = 0; c < box.cols; c++) house.push((br + r) * size + bc + c);
      }
      list.push(house);
    }
  }
  return list;
}

// Narrow candidates in the given houses: remove a placed digit from the rest
// of its house, and place a digit that has only one cell left.
// Mutates board. Returns false if a cell has no candidates or a house cannot
// place a digit.
function propagateHouses(board, houseList, size) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const house of houseList) {
      for (const i of house) {
        if (board[i] === 0) return false;
        const digit = onlyDigit(board[i], size);
        if (!digit) continue;
        for (const j of house) {
          if (j === i) continue;
          const dropped = dropDigit(board, j, digit, size);
          if (dropped < 0) return false;
          if (dropped) changed = true;
        }
      }
      for (let d = 1; d <= size; d++) {
        let place = -1;
        let seen = 0;
        for (const i of house) {
          if (board[i] & bit(d)) {
            seen++;
            place = i;
          }
        }
        if (seen === 0) return false;
        if (seen === 1 && board[place] !== bit(d)) {
          board[place] = bit(d);
          changed = true;
        }
      }
    }
  }
  return true;
}

// Narrow candidates in groups that may not repeat a digit. A placed digit is
// removed from the other cells of its group. Unlike propagateHouses, this does
// not require every digit to appear, so a short chain is allowed.
// Mutates board. Returns false if a cell has no candidates or a group repeats
// a placed digit.
function propagateNoRepeat(board, groups, size) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const group of groups) {
      for (const i of group) {
        if (board[i] === 0) return false;
        const digit = onlyDigit(board[i], size);
        if (!digit) continue;
        for (const j of group) {
          if (j === i) continue;
          const dropped = dropDigit(board, j, digit, size);
          if (dropped < 0) return false;
          if (dropped) changed = true;
        }
      }
    }
  }
  return true;
}

// 9×9 argyle lines. Each line lists the cells it marks and the drawn endpoints.
// An end on the outer board is inset by 8, matching the diagonal marks.
const ARGYLE_LINES = [
  { cells: [1, 11, 21, 31, 41, 51, 61, 71], x1: 57.5, y1: 9.5, x2: 425.5, y2: 377.5 },
  { cells: [4, 14, 24, 34, 44], x1: 201.5, y1: 9.5, x2: 425.5, y2: 233.5 },
  { cells: [9, 19, 29, 39, 49, 59, 69, 79], x1: 9.5, y1: 57.5, x2: 377.5, y2: 425.5 },
  { cells: [36, 46, 56, 66, 76], x1: 9.5, y1: 201.5, x2: 233.5, y2: 425.5 },
  { cells: [4, 12, 20, 28, 36], x1: 233.5, y1: 9.5, x2: 9.5, y2: 233.5 },
  { cells: [7, 15, 23, 31, 39, 47, 55, 63], x1: 377.5, y1: 9.5, x2: 9.5, y2: 377.5 },
  { cells: [17, 25, 33, 41, 49, 57, 65, 73], x1: 425.5, y1: 57.5, x2: 57.5, y2: 425.5 },
  { cells: [44, 52, 60, 68, 76], x1: 425.5, y1: 201.5, x2: 201.5, y2: 425.5 },
];

// The first rules bullet, from the Grid Set-up size and region.
function regionBullet(size, region) {
  if (region === "irregular") {
    return "Each row, column and marked " + size + "-cell region contains each number exactly once.";
  }
  const box = classicBoxes(size);
  if (!box) return "Each row and column contains each number exactly once.";
  return "Each row, column and marked " + box.rows + "×" + box.cols +
    " box contains each number exactly once.";
}

// One record per constraint. Adding a constraint means adding one record here.
// wording is the rules bullet. kind is optional: "global", "fixed", or "user defined".
// A fixed rule draws the same marks on every puzzle of its size. size, when
// set, is the only grid width that rule applies to.
// Classic and irregular have no kind. Grid Set-up chooses them, so they are
// not listed as checkboxes. Extra constraints stay under their kinds.
// solve(board) narrows candidates in place and returns false on contradiction.
// draw(svg, puzzle, rule) is optional and adds that constraint's marks to the SVG.

// One region id per cell. -1 means the cell is not in a region yet.
// Region ids are not limited to 0..size-1.
function emptyRegions(size) {
  return Array(size * size).fill(-1);
}

// Cells grouped by region id. Unassigned cells are left out.
function regionHouses(regions) {
  const groups = new Map();
  for (let i = 0; i < regions.length; i++) {
    const id = regions[i];
    if (id < 0) continue;
    if (!groups.has(id)) groups.set(id, []);
    groups.get(id).push(i);
  }
  return [...groups.values()];
}

// True when every cell in the region shares an edge with the rest of it.
// Cells that meet only at a corner are not connected.
function regionConnected(cells, size) {
  if (!cells.length) return false;
  const inside = new Set(cells);
  const seen = new Set([cells[0]]);
  const stack = [cells[0]];
  while (stack.length) {
    const i = stack.pop();
    for (const j of offsetCells(i, size, EDGE)) {
      if (!inside.has(j) || seen.has(j)) continue;
      seen.add(j);
      stack.push(j);
    }
  }
  return seen.size === cells.length;
}

// Edge-connected groups of cells that are not in a region yet.
function unassignedGroups(regions, size) {
  const seen = Array(regions.length).fill(false);
  const groups = [];
  for (let start = 0; start < regions.length; start++) {
    if (regions[start] >= 0 || seen[start]) continue;
    const group = [];
    const stack = [start];
    seen[start] = true;
    while (stack.length) {
      const i = stack.pop();
      group.push(i);
      for (const j of offsetCells(i, size, EDGE)) {
        if (regions[j] >= 0 || seen[j]) continue;
        seen[j] = true;
        stack.push(j);
      }
    }
    groups.push(group);
  }
  return groups;
}

// The lowest region id that is not already used.
function nextRegionId(regions) {
  const used = new Set(regions.filter((id) => id >= 0));
  let id = 0;
  while (used.has(id)) id++;
  return id;
}

// True when every drawn region has exactly size cells and is edge-connected.
function drawnRegionsReady(regions, size) {
  return regionHouses(regions).every((house) =>
    house.length === size && regionConnected(house, size));
}

// True when each region has exactly size cells and is edge-connected.
function regionsComplete(regions, size) {
  if (!regions || regions.length !== size * size) return false;
  if (regions.some((id) => id < 0)) return false;
  return drawnRegionsReady(regions, size);
}

// Extra regions do not cover the grid. Each drawn region still needs exactly
// size cells, edge-connected, and at least one region must be drawn.
function extraRegionsReady(regions, size) {
  if (!regions || regions.length !== size * size) return false;
  return regionHouses(regions).length > 0 && drawnRegionsReady(regions, size);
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

function regionNumber(index, size, id) {
  const label = svgEl("text", {
    x: PAD + (index % size) * CELL + 3,
    y: PAD + Math.floor(index / size) * CELL + 13,
  });
  label.textContent = String(id + 1);
  return label;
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
    if (showNumbers) marks.appendChild(regionNumber(i, size, regions[i]));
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

// Digits that cannot sit on a related cell: the same digit, or a consecutive one.
function bannedDigits(digit, size, relation) {
  if (relation === "different") return [digit];
  const banned = [];
  if (digit > 1) banned.push(digit - 1);
  if (digit < size) banned.push(digit + 1);
  return banned;
}

// Narrow candidates on cells reached by the given offsets.
function propagateRelated(board, size, offsets, relation) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < board.length; i++) {
      if (board[i] === 0) return false;
      const digit = onlyDigit(board[i], size);
      if (!digit) continue;
      for (const j of offsetCells(i, size, offsets)) {
        for (const banned of bannedDigits(digit, size, relation)) {
          const dropped = dropDigit(board, j, banned, size);
          if (dropped < 0) return false;
          if (dropped) changed = true;
        }
      }
    }
  }
  return true;
}

// The four Windoku windows on a 9×9 grid: rows and columns 2-4 and 6-8.
function windokuWindows() {
  const windows = [];
  for (const r0 of [1, 5]) {
    for (const c0 of [1, 5]) {
      const cells = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 3; c++) cells.push((r0 + r) * 9 + (c0 + c));
      }
      windows.push(cells);
    }
  }
  return windows;
}
const RULES_DB = {
  classic: {
    wording: regionBullet,
    solve(board) {
      const size = Math.sqrt(board.length);
      return propagateHouses(board, houses(size, true), size);
    },
    // Promote the square grid's thin lines at the box boundaries into the thick
    // group. Each edge is one line, so a box border is not drawn over a cell line.
    draw(svg, puzzle) {
      const box = classicBoxes(puzzle.size);
      if (!box) return;
      const n = puzzle.size;
      const parent = svg.querySelector("g");
      const [thin, thick] = parent.querySelectorAll(":scope > g");
      const vertical = new Set();
      const horizontal = new Set();
      for (let c = box.cols; c < n; c += box.cols) vertical.add(String(PAD + c * CELL));
      for (let r = box.rows; r < n; r += box.rows) horizontal.add(String(PAD + r * CELL));
      for (const line of [...thin.querySelectorAll("line")]) {
        const upright = line.getAttribute("x1") === line.getAttribute("x2");
        const marks = upright ? vertical : horizontal;
        const position = upright ? line.getAttribute("x1") : line.getAttribute("y1");
        if (marks.has(position)) thick.appendChild(line);
      }
    },
  },
  irregular: {
    wording: regionBullet,
    // Rows and columns, plus each finished region of exactly size cells.
    // A region of another length is left alone, because propagateHouses
    // would treat that length as a full house.
    solve(board, rule) {
      const size = Math.sqrt(board.length);
      const regions = rule && rule.regions ? rule.regions : [];
      const finished = regionHouses(regions).filter((house) => house.length === size);
      return propagateHouses(board, houses(size, false).concat(finished), size);
    },
    // Draw a border where neighbouring cells belong to different regions.
    // While drawing, a region of the right size is shaded green and any other
    // region is shaded pink. A cut-off group of unassigned cells with fewer
    // than size cells is shaded red. A small number shows which region a cell
    // belongs to.
    draw(svg, puzzle) {
      const regions = puzzle.regions;
      if (!regions) return;
      const n = puzzle.size;
      const thick = svg.querySelector("g").querySelectorAll(":scope > g")[1];
      function different(a, b) {
        return regions[a] !== regions[b] && (regions[a] >= 0 || regions[b] >= 0);
      }
      for (let r = 0; r < n; r++) {
        for (let c = 0; c < n; c++) {
          const i = r * n + c;
          if (c + 1 < n && different(i, i + 1)) {
            const x = PAD + (c + 1) * CELL;
            thick.appendChild(svgEl("line", {
              x1: x, y1: PAD + r * CELL, x2: x, y2: PAD + (r + 1) * CELL,
            }));
          }
          if (r + 1 < n && different(i, i + n)) {
            const y = PAD + (r + 1) * CELL;
            thick.appendChild(svgEl("line", {
              x1: PAD + c * CELL, y1: y, x2: PAD + (c + 1) * CELL, y2: y,
            }));
          }
        }
      }
      const enclosed = shadeGroup("#f4a0a0");
      for (const group of unassignedGroups(regions, n)) {
        if (group.length >= n) continue;
        for (const i of group) enclosed.appendChild(cellRect(i, n));
      }
      const [shade, complete, marks] = drawRegionDraft(
        regions, n, puzzle.regionNumbers, puzzle.regionNumbers);
      svg.getElementById("cells").after(shade, complete, enclosed, marks);
    },
  },
  "non-consecutive": {
    kind: "global",
    wording: "Numbers placed in adjacent cells must not be consecutive.",
    solve(board) {
      return propagateRelated(board, Math.sqrt(board.length), EDGE, "consecutive");
    },
  },
  "diagonally non-consecutive": {
    kind: "global",
    wording: "Numbers placed in cells that meet diagonally at a point must not be consecutive.",
    solve(board) {
      return propagateRelated(board, Math.sqrt(board.length), CORNER, "consecutive");
    },
  },
  "anti-knight": {
    kind: "global",
    wording: "Numbers placed in cells related by a chess Knight's move must be different.",
    solve(board) {
      return propagateRelated(board, Math.sqrt(board.length), KNIGHT, "different");
    },
  },
  "no-touch": {
    kind: "global",
    wording: "Numbers placed in cells that meet diagonally at a point must be different.",
    solve(board) {
      return propagateRelated(board, Math.sqrt(board.length), CORNER, "different");
    },
  },
  diagonal: {
    kind: "fixed",
    wording(size) {
      return "Each marked diagonal contains each number from 1-" + size + " exactly once.";
    },
    solve(board) {
      const size = Math.sqrt(board.length);
      const diagonals = [
        [...Array(size)].map((_, i) => i * size + i),
        [...Array(size)].map((_, i) => i * size + (size - 1 - i)),
      ];
      return propagateHouses(board, diagonals, size);
    },
    draw(svg, puzzle) {
      const n = puzzle.size;
      const a = PAD + 8;
      const b = PAD + n * CELL - 8;
      const g = markedLineGroup();
      g.appendChild(svgEl("line", { x1: a, y1: a, x2: b, y2: b }));
      g.appendChild(svgEl("line", { x1: b, y1: a, x2: a, y2: b }));
      svg.querySelector('g[stroke="#000"]').before(g);
    },
  },
  argyle: {
    kind: "fixed",
    size: 9,
    wording: "Numbers must not repeat on marked lines.",
    solve(board) {
      const size = Math.sqrt(board.length);
      // Only the 9×9 lines are defined. Other sizes add no constraint.
      if (size !== 9) return true;
      return propagateNoRepeat(board, ARGYLE_LINES.map((line) => line.cells), size);
    },
    draw(svg, puzzle) {
      if (puzzle.size !== 9) return;
      const g = markedLineGroup();
      for (const line of ARGYLE_LINES) {
        g.appendChild(svgEl("line", {
          x1: line.x1, y1: line.y1, x2: line.x2, y2: line.y2,
        }));
      }
      svg.querySelector('g[stroke="#000"]').before(g);
    },
  },
  windoku: {
    kind: "fixed",
    size: 9,
    wording: "Each shaded 3×3 region contains each number from 1-9 exactly once.",
    solve(board) {
      const size = Math.sqrt(board.length);
      if (size !== 9) return true;
      return propagateHouses(board, windokuWindows(), size);
    },
    // Shade the four windows with the shared marked-region padding and border.
    draw(svg, puzzle) {
      if (puzzle.size !== 9) return;
      const g = markedRegionGroup();
      for (const window of windokuWindows()) markedRegionShape(g, window, 9);
      svg.getElementById("cells").after(g);
    },
  },
  "extra region": {
    kind: "user defined",
    wording(size) {
      return "Each of the shaded regions must also contain each number from 1-" +
        size + " exactly once.";
    },
    solve(board, rule) {
      const size = Math.sqrt(board.length);
      const regions = rule && rule.regions ? rule.regions : [];
      const houses = regionHouses(regions).filter((house) => house.length === size);
      return propagateHouses(board, houses, size);
    },
    // While drawing, show region numbers and shade a region that is not the
    // right size. After confirm, draw each region with the shared inset border.
    draw(svg, puzzle, rule) {
      const regions = rule && rule.regions ? rule.regions : [];
      const size = puzzle.size;
      if (puzzle.extraNumbers) {
        svg.getElementById("cells").after(...drawRegionDraft(regions, size, true, true));
        return;
      }
      const g = markedRegionGroup();
      for (const house of regionHouses(regions)) {
        if (house.length === size) markedRegionShape(g, house, size);
      }
      svg.getElementById("cells").after(g);
    },
  },
  // Placeholder only. Killer is listed under user defined and is not defined yet.
  killer: {
    kind: "user defined",
  },
};

if (typeof module !== "undefined") {
  module.exports = {
    RULES_DB,
    allDigits,
    bit,
    digits,
    onlyDigit,
  };
}
