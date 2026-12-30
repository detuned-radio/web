// Shared helpers for the constraint records and the solver.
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

// Smallest and largest sums for a cage of this length, using digits 1-size once.
function cageSumRange(length, size) {
  let min = 0;
  let max = 0;
  for (let i = 0; i < length; i++) {
    min += i + 1;
    max += size - i;
  }
  return { min, max };
}

// The cage cell that is topmost, then leftmost.
function cageLabelCell(cells, size) {
  let best = cells[0];
  for (const i of cells) {
    const row = Math.floor(i / size);
    const col = i % size;
    const bestRow = Math.floor(best / size);
    const bestCol = best % size;
    if (row < bestRow || (row === bestRow && col < bestCol)) best = i;
  }
  return best;
}

// Cages may be any length from 1 to size. Each must be edge-connected, and at
// least one cage must be drawn. Totals are not required yet.
function cagesDrawn(regions, size) {
  if (!regions || regions.length !== size * size) return false;
  const houses = regionHouses(regions);
  return houses.length > 0 && houses.every((house) =>
    house.length >= 1 && house.length <= size && regionConnected(house, size));
}

// Drawn cages, each with a total that its length can make.
function cagesReady(regions, totals, size) {
  if (!cagesDrawn(regions, size) || !totals) return false;
  return regionHouses(regions).every((house) => {
    const range = cageSumRange(house.length, size);
    const total = totals[regions[house[0]]];
    return total >= range.min && total <= range.max;
  });
}

// Drop digits that cannot take part in a placement of this cage that sums to total.
function propagateCageSum(board, house, total, size) {
  const empty = [];
  const used = new Set();
  let sum = 0;
  for (const i of house) {
    if (board[i] === 0) return false;
    const digit = onlyDigit(board[i], size);
    if (!digit) {
      empty.push(i);
      continue;
    }
    if (used.has(digit)) return false;
    used.add(digit);
    sum += digit;
  }
  const remaining = total - sum;
  if (!empty.length) return remaining === 0;
  const allowed = empty.map(() => 0);
  function walk(index, left, usedMask) {
    if (index === empty.length) return left === 0;
    let any = false;
    const cell = empty[index];
    for (let d = 1; d <= size; d++) {
      if (usedMask & bit(d)) continue;
      if (!(board[cell] & bit(d))) continue;
      if (d > left) continue;
      if (!walk(index + 1, left - d, usedMask | bit(d))) continue;
      allowed[index] |= bit(d);
      any = true;
    }
    return any;
  }
  let startMask = 0;
  for (const digit of used) startMask |= bit(digit);
  if (!walk(0, remaining, startMask)) return false;
  for (let k = 0; k < empty.length; k++) {
    for (let d = 1; d <= size; d++) {
      if (!(board[empty[k]] & bit(d)) || (allowed[k] & bit(d))) continue;
      if (dropDigit(board, empty[k], d, size) < 0) return false;
    }
  }
  return true;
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

if (typeof module !== "undefined") {
  module.exports = {
    bit,
    allDigits,
    digits,
    onlyDigit,
    offsetCells,
    EDGE,
    CORNER,
    KNIGHT,
    dropDigit,
    classicBoxes,
    houses,
    propagateHouses,
    propagateNoRepeat,
    emptyRegions,
    regionHouses,
    regionConnected,
    unassignedGroups,
    nextRegionId,
    drawnRegionsReady,
    regionsComplete,
    extraRegionsReady,
    cageSumRange,
    cageLabelCell,
    cagesDrawn,
    cagesReady,
    propagateCageSum,
    bannedDigits,
    propagateRelated,
  };
}
