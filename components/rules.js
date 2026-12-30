const RULES_DB = {
  classic: {
    wording:
      "Place a number from 1-9 in each empty cell in the grid such that each row, column and marked 3×3 box contains each number exactly once.",
  },
  diagonal: {
    kind: "user defined",
    wording:
      "Each marked diagonal must also contain each number from 1-9 exactly once.",
  },
  "non-consecutive": {
    kind: "global",
    wording: "Numbers placed in adjacent cells must not be consecutive.",
  },
};

if (typeof module !== "undefined") module.exports = { RULES_DB };
