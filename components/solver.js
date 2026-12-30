// Search and analysis for a setter puzzle.
// In the browser, rules.js must already have defined RULES_DB and the helpers.
// Under Node, this file loads rules.js itself.

if (typeof RULES_DB === "undefined") {
  Object.assign(globalThis, require("./rules.js"));
}

// Stop counting after this many solutions, or after TIME_CAP milliseconds.
// The setter then says the analysis is incomplete and names the count stop,
// the time stop, or both.
const COUNT_CAP = 10000;
const TIME_CAP = 1000;

// A given cell starts with only that digit. An empty cell starts with every digit possible.
function boardFromGivens(givens, size) {
  const cells = size * size;
  const all = allDigits(size);
  const board = new Uint16Array(cells);
  for (let i = 0; i < cells; i++) {
    board[i] = givens[i] ? bit(givens[i]) : all;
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
      if (!entry) return false;
      // A placeholder with no solve() is listed but not defined yet.
      if (entry.solve && !entry.solve(board, rule)) return false;
    }
  } while (snapshot.some((value, i) => value !== board[i]));
  return true;
}

function solved(board, size) {
  for (let i = 0; i < board.length; i++) if (!onlyDigit(board[i], size)) return false;
  return true;
}

// Unsolved cell with the fewest remaining candidates, or -1 if every cell is solved.
function chooseCell(board, size) {
  let best = -1;
  let bestCount = size + 1;
  for (let i = 0; i < board.length; i++) {
    const n = digits(board[i], size).length;
    if (n > 1 && n < bestCount) {
      best = i;
      bestCount = n;
    }
  }
  return best;
}

// True when the search has used up TIME_CAP. Marks the search stopped.
function timeUp(state) {
  if (state.deadline != null && Date.now() >= state.deadline) {
    state.stop = true;
    state.timedOut = true;
    return true;
  }
  return false;
}

// Apply rules to a fixed point, then try each remaining digit in the chosen cell.
// visit is called with each complete board. state.stop ends the search early,
// either because COUNT_CAP or TIME_CAP was reached.
// Each entry to search() is one iteration: this position is visited, rules are
// applied, and if the grid is not finished a digit is tried in one cell.
function search(board, rules, visit, state, size) {
  state.iterations++;
  if (state.stop || timeUp(state)) return;
  if (!applyRules(board, rules)) return;
  if (solved(board, size)) {
    visit(board);
    return;
  }
  const cell = chooseCell(board, size);
  for (const digit of digits(board[cell], size)) {
    if (state.stop || timeUp(state)) return;
    const next = board.slice();
    next[cell] = bit(digit);
    search(next, rules, visit, state, size);
  }
}

function hasSolution(board, rules, counted, size) {
  const state = {
    found: false,
    stop: false,
    deadline: counted.deadline,
    iterations: 0,
  };
  search(board, rules, () => {
    state.found = true;
    state.stop = true;
  }, state, size);
  counted.iterations += state.iterations;
  if (state.timedOut) counted.timedOut = true;
  return state.found;
}

// analyse(puzzle) first applies the rules, then searches.
// Returns:
//   solutionCount: solutions found, up to COUNT_CAP
//   capped: true when the search hit COUNT_CAP or TIME_CAP
//   timedOut: true when the search used up TIME_CAP
//   candidates: for each cell, digits that appear in at least one solution
//   determined: the digit when a cell has only one candidate, otherwise 0
//   counts: for each cell, how many solutions use each digit; null when capped
//   iterations: search() entries across the counted search and leftover trials
//   ms: milliseconds this analyse() call actually ran
// If the givens and rules contradict, solutionCount is 0 and the other fields are empty.
// A time stop with 0 solutions is also capped, so it is not treated as no solution.
// timedOut and a count of COUNT_CAP can both be true.
// When capped, a digit that survived the first applyRules may still be a candidate
// even if the counted solutions never used it, so those digits are tried one by one.
// That extra search also stops at TIME_CAP.
function analyse(puzzle) {
  const started = Date.now();
  const size = puzzle.size;
  const cells = size * size;
  const rules = puzzle.rules;
  const board = boardFromGivens(puzzle.givens, size);
  const empty = {
    solutionCount: 0,
    capped: false,
    timedOut: false,
    candidates: [...Array(cells)].map(() => []),
    determined: Array(cells).fill(0),
    counts: null,
    iterations: 0,
    ms: 0,
  };

  if (!applyRules(board, rules)) {
    empty.ms = Date.now() - started;
    return empty;
  }

  const candidates = [...Array(cells)].map(() => new Set());
  const counts = [...Array(cells)].map(() => Array(size + 1).fill(0));
  const counted = {
    count: 0,
    stop: false,
    timedOut: false,
    deadline: Date.now() + TIME_CAP,
    iterations: 0,
  };
  search(board.slice(), rules, (solution) => {
    counted.count++;
    for (let i = 0; i < cells; i++) {
      const digit = onlyDigit(solution[i], size);
      candidates[i].add(digit);
      counts[i][digit]++;
    }
    if (counted.count >= COUNT_CAP) counted.stop = true;
  }, counted, size);

  const capped = counted.count >= COUNT_CAP || counted.timedOut;
  if (counted.count === 0) {
    const ms = Date.now() - started;
    return capped
      ? { ...empty, capped: true, timedOut: counted.timedOut, iterations: counted.iterations, ms }
      : { ...empty, iterations: counted.iterations, ms };
  }

  if (capped) {
    leftover: for (let i = 0; i < cells; i++) {
      if (puzzle.givens[i]) continue;
      for (const digit of digits(board[i], size)) {
        if (counted.timedOut || timeUp(counted)) break leftover;
        if (candidates[i].has(digit)) continue;
        const trial = boardFromGivens(puzzle.givens, size);
        trial[i] = bit(digit);
        if (hasSolution(trial, rules, counted, size)) candidates[i].add(digit);
      }
    }
  }

  const determined = Array(cells).fill(0);
  const candidateLists = candidates.map((set, i) => {
    const list = [...set].sort((a, b) => a - b);
    if (list.length === 1) determined[i] = list[0];
    return list;
  });

  return {
    solutionCount: counted.count,
    capped: counted.count >= COUNT_CAP || counted.timedOut,
    timedOut: counted.timedOut,
    candidates: candidateLists,
    determined,
    counts: counted.count >= COUNT_CAP || counted.timedOut ? null : counts,
    iterations: counted.iterations,
    ms: Date.now() - started,
  };
}

if (typeof module !== "undefined") {
  module.exports = {
    analyse,
    COUNT_CAP,
    TIME_CAP,
  };
}
