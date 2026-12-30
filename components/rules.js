const solver =
  typeof module !== "undefined" && module.exports
    ? require("./solver.js")
    : {
        SIZE,
        CELLS,
        HOUSES,
        PEERS,
        bit,
        onlyDigit,
        propagateHouses,
      };

const RULES_DB = {
  classic: {
    wording:
      "Place a number from 1-9 in each empty cell in the grid such that each row, column and marked 3×3 box contains each number exactly once.",
    solve(board) {
      let changed = true;
      while (changed) {
        changed = false;
        for (let i = 0; i < solver.CELLS; i++) {
          if (board[i] === 0) return false;
          const digit = solver.onlyDigit(board[i]);
          if (!digit) continue;
          for (const j of solver.PEERS[i]) {
            if (board[j] & solver.bit(digit)) {
              if (solver.onlyDigit(board[j])) return false;
              board[j] &= ~solver.bit(digit);
              changed = true;
            }
          }
        }
        for (const house of solver.HOUSES) {
          for (let d = 1; d <= solver.SIZE; d++) {
            let place = -1;
            let seen = 0;
            for (const i of house) {
              if (board[i] & solver.bit(d)) {
                seen++;
                place = i;
              }
            }
            if (seen === 0) return false;
            if (seen === 1 && board[place] !== solver.bit(d)) {
              board[place] = solver.bit(d);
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
        [...Array(solver.SIZE)].map((_, i) => i * solver.SIZE + i),
        [...Array(solver.SIZE)].map((_, i) => i * solver.SIZE + (solver.SIZE - 1 - i)),
      ];
      return solver.propagateHouses(board, diagonals);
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
        for (let i = 0; i < solver.CELLS; i++) {
          if (board[i] === 0) return false;
          const digit = solver.onlyDigit(board[i]);
          if (!digit) continue;
          const row = Math.floor(i / solver.SIZE);
          const col = i % solver.SIZE;
          const neighbors = [];
          if (row > 0) neighbors.push(i - solver.SIZE);
          if (row < solver.SIZE - 1) neighbors.push(i + solver.SIZE);
          if (col > 0) neighbors.push(i - 1);
          if (col < solver.SIZE - 1) neighbors.push(i + 1);
          for (const j of neighbors) {
            for (const adj of [digit - 1, digit + 1]) {
              if (adj < 1 || adj > solver.SIZE) continue;
              if (board[j] & solver.bit(adj)) {
                if (solver.onlyDigit(board[j])) return false;
                board[j] &= ~solver.bit(adj);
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

if (typeof module !== "undefined") module.exports = { RULES_DB };
