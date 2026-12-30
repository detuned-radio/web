// Search and analysis for a setter puzzle.
// In the browser, rules.js must already have defined SIZE, RULES_DB, and the helpers.
// Under Node, this file loads rules.js itself.

if (typeof SIZE === "undefined") {
  Object.assign(globalThis, require("./rules.js"));
}

// Stop counting after this many solutions. The setter then reports a capped count.
const COUNT_CAP = 10000;

function countBits(mask) {
  let n = 0;
  for (let d = 1; d <= SIZE; d++) if (mask & bit(d)) n++;
  return n;
}

// A given cell starts with only that digit. An empty cell starts with every digit possible.
function boardFromGivens(givens) {
  const board = new Uint16Array(CELLS);
  for (let i = 0; i < CELLS; i++) {
    board[i] = givens[i] ? bit(givens[i]) : ALL;
  }
  return board;
}

// Run every applied rule until the board stops changing.
// Each solve() mutates the board. Returns false if any rule finds a contradiction.
function applyRules(board, rules) {
  let snapshot;
  do {
    snapshot = board.slice();
    for (const rule of rules) {
      const entry = RULES_DB[rule.type];
      if (!entry || !entry.solve || !entry.solve(board)) return false;
    }
  } while (snapshot.some((value, i) => value !== board[i]));
  return true;
}

function solved(board) {
  for (let i = 0; i < CELLS; i++) if (!onlyDigit(board[i])) return false;
  return true;
}

// Unsolved cell with the fewest remaining candidates, or -1 if every cell is solved.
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

// Apply rules to a fixed point, then try each remaining digit in the chosen cell.
// visit is called with each complete board. state.stop ends the search early.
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

// analyse(puzzle) first applies the rules, then searches.
// Returns:
//   solutionCount: solutions found, up to COUNT_CAP
//   capped: true when the search hit COUNT_CAP
//   candidates: for each cell, digits that appear in at least one solution
//   determined: the digit when a cell has only one candidate, otherwise 0
//   counts: for each cell, how many solutions use each digit; null when capped
// If the givens and rules contradict, solutionCount is 0 and the other fields are empty.
// When capped, a digit that survived the first applyRules may still be a candidate
// even if the counted solutions never used it, so those digits are tried one by one.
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

if (typeof module !== "undefined") {
  module.exports = {
    analyse,
    SIZE,
    CELLS,
    HOUSES,
    PEERS,
    bit,
    onlyDigit,
    propagateHouses,
  };
}
