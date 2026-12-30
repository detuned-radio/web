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

// Classic box shape for a square grid. 7×7 has no standard classic boxes.
function classicBoxes(size) {
  if (size === 6) return { rows: 2, cols: 3 };
  if (size === 8) return { rows: 2, cols: 4 };
  if (size === 9) return { rows: 3, cols: 3 };
  return null;
}

// Houses for this size: every row, then every column, then classic boxes when
// withBoxes is true and classicBoxes(size) is defined. Irregular and 7×7 classic
// use rows and columns only. Irregular region shapes are not defined yet.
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
          if (board[j] & bit(digit)) {
            if (onlyDigit(board[j], size)) return false;
            board[j] &= ~bit(digit);
            changed = true;
          }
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
          if (board[j] & bit(digit)) {
            if (onlyDigit(board[j], size)) return false;
            board[j] &= ~bit(digit);
            changed = true;
          }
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
    return "each row, column and marked " + size + "-cell region contains each number exactly once.";
  }
  const box = classicBoxes(size);
  if (!box) return "each row and column contains each number exactly once.";
  return "each row, column and marked " + box.rows + "×" + box.cols +
    " box contains each number exactly once.";
}

// One record per constraint. Adding a constraint means adding one record here.
// wording is the rules bullet. decoration is the sentence that introduces a
// user-defined mark. kind is optional: "global", "fixed", or "user defined".
// A fixed rule draws the same marks on every puzzle of its size. size, when
// set, is the only grid width that rule applies to.
// Classic and irregular have no kind. Grid Set-up chooses them, so they are
// not listed as checkboxes. Extra constraints stay under their kinds.
// solve(board) narrows candidates in place and returns false on contradiction.
// draw(svg, puzzle, rule) is optional and adds that constraint's marks to the SVG.

// One region id per cell. -1 means the cell is not in a region yet.
// Region ids are not limited to 0..size-1, so a later surplus or deficit
// region can use the same mapping.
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
    const row = Math.floor(i / size);
    const col = i % size;
    const next = [];
    if (col > 0) next.push(i - 1);
    if (col + 1 < size) next.push(i + 1);
    if (row > 0) next.push(i - size);
    if (row + 1 < size) next.push(i + size);
    for (const j of next) {
      if (!inside.has(j) || seen.has(j)) continue;
      seen.add(j);
      stack.push(j);
    }
  }
  return seen.size === cells.length;
}

// True when each region has exactly size cells and is edge-connected.
// A later surplus or deficit region will be allowed to differ from that length.
function regionsComplete(regions, size) {
  if (!regions || regions.length !== size * size) return false;
  if (regions.some((id) => id < 0)) return false;
  return regionHouses(regions).every((house) =>
    house.length === size && regionConnected(house, size));
}

// Extra regions do not cover the grid. Each drawn region still needs exactly
// size cells, edge-connected, and at least one region must be drawn.
function extraRegionsReady(regions, size) {
  if (!regions || regions.length !== size * size) return false;
  const houses = regionHouses(regions);
  return houses.length > 0 && houses.every((house) =>
    house.length === size && regionConnected(house, size));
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
    // A region of another length is left alone until surplus and deficit
    // rules are defined. propagateHouses would treat those lengths wrongly.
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
      const counts = new Map();
      for (const id of regions) {
        if (id < 0) continue;
        counts.set(id, (counts.get(id) || 0) + 1);
      }
      const connected = new Set();
      for (const house of regionHouses(regions)) {
        if (regionConnected(house, n)) connected.add(regions[house[0]]);
      }
      const shade = svgEl("g", { fill: "#f4d6d6", stroke: "none" });
      const complete = svgEl("g", { fill: "#b7e4c7", stroke: "none" });
      const enclosed = svgEl("g", { fill: "#f4a0a0", stroke: "none" });
      const seen = Array(regions.length).fill(false);
      for (let start = 0; start < regions.length; start++) {
        if (regions[start] >= 0 || seen[start]) continue;
        const group = [];
        const stack = [start];
        seen[start] = true;
        while (stack.length) {
          const i = stack.pop();
          group.push(i);
          const r = Math.floor(i / n);
          const c = i % n;
          const next = [];
          if (c > 0) next.push(i - 1);
          if (c + 1 < n) next.push(i + 1);
          if (r > 0) next.push(i - n);
          if (r + 1 < n) next.push(i + n);
          for (const j of next) {
            if (regions[j] >= 0 || seen[j]) continue;
            seen[j] = true;
            stack.push(j);
          }
        }
        if (group.length >= n) continue;
        for (const i of group) {
          enclosed.appendChild(svgEl("rect", {
            x: PAD + (i % n) * CELL,
            y: PAD + Math.floor(i / n) * CELL,
            width: CELL,
            height: CELL,
          }));
        }
      }
      const marks = svgEl("g", {
        fill: "#888",
        stroke: "none",
        "font-size": 12,
        "font-family": "Helvetica, Arial, sans-serif",
      });
      for (let i = 0; i < regions.length; i++) {
        if (regions[i] < 0) continue;
        const r = Math.floor(i / n);
        const c = i % n;
        if (counts.get(regions[i]) !== n || !connected.has(regions[i])) {
          shade.appendChild(svgEl("rect", {
            x: PAD + c * CELL,
            y: PAD + r * CELL,
            width: CELL,
            height: CELL,
          }));
        } else if (puzzle.regionNumbers) {
          complete.appendChild(svgEl("rect", {
            x: PAD + c * CELL,
            y: PAD + r * CELL,
            width: CELL,
            height: CELL,
          }));
        }
        if (!puzzle.regionNumbers) continue;
        const label = svgEl("text", { x: PAD + c * CELL + 3, y: PAD + r * CELL + 13 });
        label.textContent = String(regions[i] + 1);
        marks.appendChild(label);
      }
      svg.getElementById("cells").after(shade, complete, enclosed, marks);
    },
  },
  "non-consecutive": {
    kind: "global",
    wording: "numbers placed in adjacent cells must not be consecutive.",
    solve(board) {
      const size = Math.sqrt(board.length);
      const cells = size * size;
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < cells; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i], size);
          if (!digit) continue;
          const row = Math.floor(i / size);
          const col = i % size;
          const neighbors = [];
          if (row > 0) neighbors.push(i - size);
          if (row < size - 1) neighbors.push(i + size);
          if (col > 0) neighbors.push(i - 1);
          if (col < size - 1) neighbors.push(i + 1);
          for (const j of neighbors) {
            for (const adj of [digit - 1, digit + 1]) {
              if (adj < 1 || adj > size) continue;
              if (board[j] & bit(adj)) {
                if (onlyDigit(board[j], size)) return false;
                board[j] &= ~bit(adj);
                changed = true;
              }
            }
          }
        }
      }
      return true;
    },
  },
  "diagonally non-consecutive": {
    kind: "global",
    wording: "Numbers placed in cells that meet diagonally at a point must not be consecutive.",
    solve(board) {
      const size = Math.sqrt(board.length);
      const cells = size * size;
      const touch = [
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ];
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < cells; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i], size);
          if (!digit) continue;
          const row = Math.floor(i / size);
          const col = i % size;
          for (const [dr, dc] of touch) {
            const r = row + dr;
            const c = col + dc;
            if (r < 0 || r >= size || c < 0 || c >= size) continue;
            const j = r * size + c;
            for (const adj of [digit - 1, digit + 1]) {
              if (adj < 1 || adj > size) continue;
              if (board[j] & bit(adj)) {
                if (onlyDigit(board[j], size)) return false;
                board[j] &= ~bit(adj);
                changed = true;
              }
            }
          }
        }
      }
      return true;
    },
  },
  "anti-knight": {
    kind: "global",
    wording: "numbers placed in cells related by a chess Knight's move must be different.",
    solve(board) {
      const size = Math.sqrt(board.length);
      const cells = size * size;
      // A knight's move is 2 cells in one direction and 1 cell perpendicular.
      const knight = [
        [1, 2], [1, -2], [-1, 2], [-1, -2],
        [2, 1], [2, -1], [-2, 1], [-2, -1],
      ];
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < cells; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i], size);
          if (!digit) continue;
          const row = Math.floor(i / size);
          const col = i % size;
          for (const [dr, dc] of knight) {
            const r = row + dr;
            const c = col + dc;
            if (r < 0 || r >= size || c < 0 || c >= size) continue;
            const j = r * size + c;
            if (board[j] & bit(digit)) {
              if (onlyDigit(board[j], size)) return false;
              board[j] &= ~bit(digit);
              changed = true;
            }
          }
        }
      }
      return true;
    },
  },
  "no-touch": {
    kind: "global",
    wording: "numbers placed in cells that meet diagonally at a point must be different.",
    solve(board) {
      const size = Math.sqrt(board.length);
      const cells = size * size;
      // Cells that meet diagonally share a corner, one step in each direction.
      const touch = [
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ];
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < cells; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i], size);
          if (!digit) continue;
          const row = Math.floor(i / size);
          const col = i % size;
          for (const [dr, dc] of touch) {
            const r = row + dr;
            const c = col + dc;
            if (r < 0 || r >= size || c < 0 || c >= size) continue;
            const j = r * size + c;
            if (board[j] & bit(digit)) {
              if (onlyDigit(board[j], size)) return false;
              board[j] &= ~bit(digit);
              changed = true;
            }
          }
        }
      }
      return true;
    },
  },
  diagonal: {
    kind: "fixed",
    wording(size) {
      return "each marked diagonal contains each number from 1-" + size + " exactly once.";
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
      const g = svgEl("g", {
        fill: "none",
        stroke: "#ccc",
        "stroke-width": 6,
        "stroke-linecap": "round",
      });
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
      const g = svgEl("g", {
        fill: "none",
        stroke: "#ccc",
        "stroke-width": 6,
        "stroke-linecap": "round",
      });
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
    wording: "each shaded 3×3 region contains each number from 1-9 exactly once.",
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
      return "each of the shaded regions must also contain each number from 1-" +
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
        const counts = new Map();
        for (const id of regions) {
          if (id < 0) continue;
          counts.set(id, (counts.get(id) || 0) + 1);
        }
        const connected = new Set();
        for (const house of regionHouses(regions)) {
          if (regionConnected(house, size)) connected.add(regions[house[0]]);
        }
        const shade = svgEl("g", { fill: "#f4d6d6", stroke: "none" });
        const complete = svgEl("g", { fill: "#b7e4c7", stroke: "none" });
        const marks = svgEl("g", {
          fill: "#888",
          stroke: "none",
          "font-size": 12,
          "font-family": "Helvetica, Arial, sans-serif",
        });
        for (let i = 0; i < regions.length; i++) {
          if (regions[i] < 0) continue;
          const row = Math.floor(i / size);
          const col = i % size;
          const group = counts.get(regions[i]) === size && connected.has(regions[i])
            ? complete : shade;
          group.appendChild(svgEl("rect", {
            x: PAD + col * CELL,
            y: PAD + row * CELL,
            width: CELL,
            height: CELL,
          }));
          const label = svgEl("text", { x: PAD + col * CELL + 3, y: PAD + row * CELL + 13 });
          label.textContent = String(regions[i] + 1);
          marks.appendChild(label);
        }
        svg.getElementById("cells").after(shade, complete, marks);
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
    classicBoxes,
    regionBullet,
    allDigits,
    houses,
    bit,
    digits,
    onlyDigit,
    propagateHouses,
    emptyRegions,
    regionHouses,
    regionConnected,
    regionsComplete,
    extraRegionsReady,
  };
}
