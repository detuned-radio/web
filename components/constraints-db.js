// One record per constraint. Adding a constraint means adding one record here.
// wording is the rules bullet. kind is optional: "global", "fixed", or "user defined".
// A user-defined rule also has a lead, shown without a bullet: "For each" and
// the decoration, then a colon. Its wording lines are the bullets under that lead.
// where is "inside" when the mark sits on the grid, and "outside" when the
// clue sits outside the grid. The list shows those as two subsections.
// A fixed rule draws the same marks on every puzzle of its size. size, when
// set, is the only grid width that rule applies to.
// Classic and irregular have no kind. Grid Set-up chooses them, so they are
// not listed as checkboxes. Extra constraints stay under their kinds.
// solve(board) narrows candidates in place and returns false on contradiction.
// draw(svg, puzzle, rule) is optional and adds that constraint's marks to the SVG.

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

// 1 when every remaining digit is odd, 0 when every remaining digit is even,
// and -1 when both parities are still possible.
function onlyParity(mask, size) {
  let odd = false;
  let even = false;
  for (const digit of digits(mask, size)) {
    if (digit % 2) odd = true;
    else even = true;
  }
  if (odd && even) return -1;
  return odd ? 1 : 0;
}

// Every 2×2 group must contain both an odd digit and an even digit. When the
// other three cells can only be one parity, the last cell cannot use that parity.
function propagateQuadro(board, size) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let row = 0; row < size - 1; row++) {
      for (let col = 0; col < size - 1; col++) {
        const cells = [
          row * size + col,
          row * size + col + 1,
          (row + 1) * size + col,
          (row + 1) * size + col + 1,
        ];
        for (const cell of cells) if (board[cell] === 0) return false;
        for (let k = 0; k < 4; k++) {
          const others = cells.filter((_, i) => i !== k);
          const parity = onlyParity(board[others[0]], size);
          if (parity < 0 || others.some((i) => onlyParity(board[i], size) !== parity)) continue;
          for (let digit = 1; digit <= size; digit++) {
            if ((digit % 2 ? 1 : 0) !== parity) continue;
            const dropped = dropDigit(board, cells[k], digit, size);
            if (dropped < 0) return false;
            if (dropped) changed = true;
          }
        }
      }
    }
  }
  return true;
}

// Cells that share a position inside the classic boxes. 7×7 has no classic boxes.
function disjointGroups(size) {
  const box = classicBoxes(size);
  if (!box) return [];
  const groups = [];
  for (let row = 0; row < box.rows; row++) {
    for (let col = 0; col < box.cols; col++) {
      const group = [];
      for (let boxRow = 0; boxRow < size; boxRow += box.rows) {
        for (let boxCol = 0; boxCol < size; boxCol += box.cols) {
          group.push((boxRow + row) * size + boxCol + col);
        }
      }
      groups.push(group);
    }
  }
  return groups;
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
  quadro: {
    kind: "global",
    wording: "Numbers placed in any 2×2 group of cells must not be all odd or all even.",
    solve(board) {
      return propagateQuadro(board, Math.sqrt(board.length));
    },
  },
  "disjoint groups": {
    kind: "global",
    classic: true,
    wording: "Each group of cells in the same position in the classic boxes contains each number exactly once.",
    solve(board) {
      const size = Math.sqrt(board.length);
      const groups = disjointGroups(size);
      if (!groups.length) return true;
      return propagateHouses(board, groups, size);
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
    where: "inside",
    lead: "For each shaded region:",
    wording: "Each number must also appear exactly once.",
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
  killer: {
    kind: "user defined",
    where: "inside",
    lead: "For each marked cage:",
    wording: [
      "Numbers placed must sum to the total in its top-left.",
      "Numbers placed must not repeat.",
    ],
    solve(board, rule) {
      const size = Math.sqrt(board.length);
      const regions = rule && rule.regions ? rule.regions : [];
      const totals = rule && rule.totals ? rule.totals : {};
      const houses = regionHouses(regions);
      if (!houses.length) return true;
      if (!propagateNoRepeat(board, houses, size)) return false;
      for (const house of houses) {
        const total = totals[regions[house[0]]];
        if (!total) continue;
        if (!propagateCageSum(board, house, total, size)) return false;
      }
      return propagateNoRepeat(board, houses, size);
    },
    // While drawing, outline each cage and show its number. After confirm,
    // keep the outline and put each total in the cage's top-left cell.
    draw(svg, puzzle, rule) {
      const regions = rule && rule.regions ? rule.regions : [];
      const totals = rule && rule.totals ? rule.totals : {};
      const size = puzzle.size;
      const houses = regionHouses(regions);
      if (!houses.length) return;
      const g = markedOutlineGroup();
      for (const house of houses) markedRegionShape(g, house, size);
      if (puzzle.killerNumbers) {
        const marks = regionNumberGroup();
        for (let i = 0; i < regions.length; i++) {
          if (regions[i] < 0) continue;
          marks.appendChild(regionNumber(i, size, regions[i] + 1));
        }
        svg.getElementById("cells").after(g, marks);
      } else {
        const marks = cageTotalGroup();
        for (const house of houses) {
          const total = totals[regions[house[0]]];
          if (total === undefined || total === "") continue;
          marks.appendChild(cageTotal(cageLabelCell(house, size), size, total));
        }
        svg.getElementById("cells").after(g, marks);
      }
    },
  },
  // Placeholders. Listed under User defined, with no solve or draw yet.
  // where is "inside" when the mark sits on the grid, and "outside" when the
  // clue sits outside the grid.
  arrow: { kind: "user defined", where: "inside" },
  consecutive: { kind: "user defined", where: "inside" },
  eliminate: { kind: "user defined", where: "inside" },
  kropki: { kind: "user defined", where: "inside" },
  "little killer": { kind: "user defined", where: "outside" },
  "odd/even": { kind: "user defined", where: "inside" },
  palindrome: { kind: "user defined", where: "inside" },
  "point to next": { kind: "user defined", where: "inside" },
  sandwich: { kind: "user defined", where: "outside" },
  "search n": { kind: "user defined", where: "outside" },
  skyscrapers: { kind: "user defined", where: "outside" },
  thermo: { kind: "user defined", where: "inside" },
  "x sums": { kind: "user defined", where: "outside" },
  xv: { kind: "user defined", where: "inside" },
};

if (typeof module !== "undefined") {
  module.exports = { RULES_DB };
}
