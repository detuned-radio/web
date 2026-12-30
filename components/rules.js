const SIZE = 9;
const CELLS = SIZE * SIZE;
const ALL = 0b1111111110;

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

const PEERS = [...Array(CELLS)].map((_, i) => {
  const peers = new Set();
  for (const house of HOUSES) {
    if (house.includes(i)) for (const j of house) if (j !== i) peers.add(j);
  }
  return [...peers];
});

function bit(digit) {
  return 1 << digit;
}

function digits(mask) {
  const list = [];
  for (let d = 1; d <= SIZE; d++) if (mask & bit(d)) list.push(d);
  return list;
}

function onlyDigit(mask) {
  const list = digits(mask);
  return list.length === 1 ? list[0] : 0;
}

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

const RULES_DB = {
  classic: {
    wording:
      "Place a number from 1-9 in each empty cell in the grid such that each row, column and marked 3×3 box contains each number exactly once.",
    solve(board) {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < CELLS; i++) {
          if (board[i] === 0) return false;
          const digit = onlyDigit(board[i]);
          if (!digit) continue;
          for (const j of PEERS[i]) {
            if (board[j] & bit(digit)) {
              if (onlyDigit(board[j])) return false;
              board[j] &= ~bit(digit);
              changed = true;
            }
          }
        }
        for (const house of HOUSES) {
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
    },
    draw(svg, puzzle) {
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
    },
  },
  diagonal: {
    kind: "user defined",
    wording:
      "Each marked diagonal must also contain each number from 1-9 exactly once.",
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
    wording: "Numbers placed in adjacent cells must not be consecutive.",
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
};

if (typeof module !== "undefined") {
  module.exports = {
    RULES_DB,
    SIZE,
    CELLS,
    ALL,
    HOUSES,
    PEERS,
    bit,
    digits,
    onlyDigit,
    propagateHouses,
  };
}
