// Shared grid facts and the constraint records used by the setter.
// A puzzle is { size, givens, rules }: size is the grid width, givens is one
// digit per cell with 0 for empty, and rules is a list of { type } objects.
// The solver keeps one bitmask per cell. Bit d is set when digit d is still possible.

const SIZE = 9;
const CELLS = SIZE * SIZE;
// Digits 1-9 as bits 1-9. Bit 0 is unused so bit d is digit d.
const ALL = 0b1111111110;

// Each house is a list of cell indexes that must hold 1-9 exactly once:
// 9 rows, then 9 columns, then 9 boxes.
const HOUSES = [];
for (let i = 0; i < SIZE; i++) {
  HOUSES.push([...Array(SIZE)].map((_, j) => i * SIZE + j));
  HOUSES.push([...Array(SIZE)].map((_, j) => j * SIZE + i));
}
for (let br = 0; br < SIZE; br += 3) {
  for (let bc = 0; bc < SIZE; bc += 3) {
    const house = [];
    for (let r = 0; r < 3; r++) {
      for (let c = 0; c < 3; c++) house.push((br + r) * SIZE + bc + c);
    }
    HOUSES.push(house);
  }
}

// Mask with only digit d still possible.
function bit(digit) {
  return 1 << digit;
}

// Digits still possible in a cell, from 1 to 9.
function digits(mask) {
  const list = [];
  for (let d = 1; d <= SIZE; d++) if (mask & bit(d)) list.push(d);
  return list;
}

// The digit when exactly one remains, otherwise 0.
function onlyDigit(mask) {
  const list = digits(mask);
  return list.length === 1 ? list[0] : 0;
}

// Narrow candidates in the given houses: remove a placed digit from the rest
// of its house, and place a digit that has only one cell left.
// Mutates board. Returns false if a cell has no candidates or a house cannot
// place a digit.
function propagateHouses(board, houses) {
  let changed = true;
  while (changed) {
    changed = false;
    for (const house of houses) {
      for (const i of house) {
        if (board[i] === 0) return false;
        const digit = onlyDigit(board[i]);
        if (!digit) continue;
        for (const j of house) {
          if (j === i) continue;
          if (board[j] & bit(digit)) {
            if (onlyDigit(board[j])) return false;
            board[j] &= ~bit(digit);
            changed = true;
          }
        }
      }
      for (let d = 1; d <= SIZE; d++) {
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

// Classic box shape for a square grid. 7×7 has no standard classic boxes.
function classicBoxes(size) {
  if (size === 6) return { rows: 2, cols: 3 };
  if (size === 8) return { rows: 2, cols: 4 };
  if (size === 9) return { rows: 3, cols: 3 };
  return null;
}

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
// user-defined mark. kind is optional: "user defined" or "global".
// Classic and irregular have no kind. Grid Set-up chooses them, so they are
// not listed as checkboxes. Extra constraints stay under their kinds.
// solve(board) narrows candidates in place and returns false on contradiction.
// draw(svg, puzzle, rule) is optional and adds that constraint's marks to the SVG.
const RULES_DB = {
  classic: {
    wording: regionBullet,
    solve(board) {
      return propagateHouses(board, HOUSES);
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
  },
  diagonal: {
    kind: "user defined",
    decoration: "There are marked diagonals in the grid.",
    wording(size) {
      return "each marked diagonal contains each number from 1-" + size + " exactly once.";
    },
    solve(board) {
      const diagonals = [
        [...Array(SIZE)].map((_, i) => i * SIZE + i),
        [...Array(SIZE)].map((_, i) => i * SIZE + (SIZE - 1 - i)),
      ];
      return propagateHouses(board, diagonals);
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
      svg.querySelector("g").before(g);
    },
  },
  "non-consecutive": {
    kind: "global",
    wording: "numbers placed in adjacent cells must not be consecutive.",
    solve(board) {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < CELLS; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i]);
          if (!digit) continue;
          const row = Math.floor(i / SIZE);
          const col = i % SIZE;
          const neighbors = [];
          if (row > 0) neighbors.push(i - SIZE);
          if (row < SIZE - 1) neighbors.push(i + SIZE);
          if (col > 0) neighbors.push(i - 1);
          if (col < SIZE - 1) neighbors.push(i + 1);
          for (const j of neighbors) {
            for (const adj of [digit - 1, digit + 1]) {
              if (adj < 1 || adj > SIZE) continue;
              if (board[j] & bit(adj)) {
                if (onlyDigit(board[j])) return false;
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
      // A knight's move is 2 cells in one direction and 1 cell perpendicular.
      const knight = [
        [1, 2], [1, -2], [-1, 2], [-1, -2],
        [2, 1], [2, -1], [-2, 1], [-2, -1],
      ];
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < CELLS; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i]);
          if (!digit) continue;
          const row = Math.floor(i / SIZE);
          const col = i % SIZE;
          for (const [dr, dc] of knight) {
            const r = row + dr;
            const c = col + dc;
            if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue;
            const j = r * SIZE + c;
            if (board[j] & bit(digit)) {
              if (onlyDigit(board[j])) return false;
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
      // Cells that meet diagonally share a corner, one step in each direction.
      const touch = [
        [1, 1], [1, -1], [-1, 1], [-1, -1],
      ];
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < CELLS; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i]);
          if (!digit) continue;
          const row = Math.floor(i / SIZE);
          const col = i % SIZE;
          for (const [dr, dc] of touch) {
            const r = row + dr;
            const c = col + dc;
            if (r < 0 || r >= SIZE || c < 0 || c >= SIZE) continue;
            const j = r * SIZE + c;
            if (board[j] & bit(digit)) {
              if (onlyDigit(board[j])) return false;
              board[j] &= ~bit(digit);
              changed = true;
            }
          }
        }
      }
      return true;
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
    SIZE,
    CELLS,
    ALL,
    HOUSES,
    bit,
    digits,
    onlyDigit,
    propagateHouses,
  };
}
