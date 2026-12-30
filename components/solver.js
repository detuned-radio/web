const SIZE = 9;
const CELLS = SIZE * SIZE;
const ALL = 0b1111111110;
const COUNT_CAP = 10000;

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

const DIAGONALS = [
  [...Array(SIZE)].map((_, i) => i * SIZE + i),
  [...Array(SIZE)].map((_, i) => i * SIZE + (SIZE - 1 - i)),
];

const ORTHOGONAL = [...Array(CELLS)].map((_, i) => {
  const row = Math.floor(i / SIZE);
  const col = i % SIZE;
  const neighbors = [];
  if (row > 0) neighbors.push(i - SIZE);
  if (row < SIZE - 1) neighbors.push(i + SIZE);
  if (col > 0) neighbors.push(i - 1);
  if (col < SIZE - 1) neighbors.push(i + 1);
  return neighbors;
});

function bit(digit) {
  return 1 << digit;
}

function digits(mask) {
  const list = [];
  for (let d = 1; d <= SIZE; d++) if (mask & bit(d)) list.push(d);
  return list;
}

function countBits(mask) {
  let n = 0;
  for (let d = 1; d <= SIZE; d++) if (mask & bit(d)) n++;
  return n;
}

function onlyDigit(mask) {
  const list = digits(mask);
  return list.length === 1 ? list[0] : 0;
}

function boardFromGivens(givens) {
  const board = new Uint16Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    board[i] = givens[i] ? bit(givens[i]) : ALL;
  }
  return board;
}

function propagateClassic(board) {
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

function propagateDiagonal(board) {
  return propagateHouses(board, DIAGONALS);
}

function propagateNonconsecutive(board) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < CELLS; i++) {
      if (board[i] === 0) return false;
      const digit = onlyDigit(board[i]);
      if (!digit) continue;
      for (const j of ORTHOGONAL[i]) {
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
}

function rulesDb() {
  if (typeof RULES_DB !== "undefined") return RULES_DB;
  return require("./rules.js").RULES_DB;
}

function applyRules(board, rules) {
  const db = rulesDb();
  let snapshot;
  do {
    snapshot = board.slice();
    for (const rule of rules) {
      const entry = db[rule.type];
      if (!entry || !entry.solve || !entry.solve(board)) return false;
    }
  } while (snapshot.some((value, i) => value !== board[i]));
  return true;
}

function solved(board) {
  for (let i = 0; i < CELLS; i++) if (!onlyDigit(board[i])) return false;
  return true;
}

function chooseCell(board) {
  let best = -1;
  let bestCount = SIZE + 1;
  for (let i = 0; i < CELLS; i++) {
    const n = countBits(board[i]);
    if (n > 1 && n < bestCount) {
      best = i;
      bestCount = n;
    }
  }
  return best;
}

function search(board, rules, visit, state) {
  if (!applyRules(board, rules)) return;
  if (solved(board)) {
    visit(board);
    return;
  }
  const cell = chooseCell(board);
  for (const digit of digits(board[cell])) {
    if (state.stop) return;
    const next = board.slice();
    next[cell] = bit(digit);
    search(next, rules, visit, state);
  }
}

function hasSolution(board, rules) {
  const state = { found: false, stop: false };
  search(board, rules, () => {
    state.found = true;
    state.stop = true;
  }, state);
  return state.found;
}

function analyse(puzzle) {
  const rules = puzzle.rules;
  const board = boardFromGivens(puzzle.givens);
  const empty = {
    solutionCount: 0,
    capped: false,
    candidates: [...Array(CELLS)].map(() => []),
    determined: Array(CELLS).fill(0),
    counts: null,
  };

  if (!applyRules(board, rules)) return empty;

  const candidates = [...Array(CELLS)].map(() => new Set());
  const counts = [...Array(CELLS)].map(() => Array(SIZE + 1).fill(0));
  const counted = { count: 0, stop: false };
  search(board.slice(), rules, (solution) => {
    counted.count++;
    for (let i = 0; i < CELLS; i++) {
      const digit = onlyDigit(solution[i]);
      candidates[i].add(digit);
      counts[i][digit]++;
    }
    if (counted.count >= COUNT_CAP) counted.stop = true;
  }, counted);

  if (counted.count === 0) return empty;

  if (counted.count >= COUNT_CAP) {
    for (let i = 0; i < CELLS; i++) {
      if (puzzle.givens[i]) continue;
      for (const digit of digits(board[i])) {
        if (candidates[i].has(digit)) continue;
        const trial = boardFromGivens(puzzle.givens);
        trial[i] = bit(digit);
        if (hasSolution(trial, rules)) candidates[i].add(digit);
      }
    }
  }

  const determined = Array(CELLS).fill(0);
  const candidateLists = candidates.map((set, i) => {
    const list = [...set].sort((a, b) => a - b);
    if (list.length === 1) determined[i] = list[0];
    return list;
  });

  const capped = counted.count >= COUNT_CAP;
  return {
    solutionCount: counted.count,
    capped,
    candidates: candidateLists,
    determined,
    counts: capped ? null : counts,
  };
}

rulesDb().classic.solve = propagateClassic;
rulesDb().diagonal.solve = propagateDiagonal;
rulesDb()["non-consecutive"].solve = propagateNonconsecutive;

if (typeof module !== "undefined") module.exports = { analyse };
