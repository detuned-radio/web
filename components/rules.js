const RULES_DB = {
  classic: {
    wording:
      "Place a number from 1-9 in each empty cell in the grid such that each row, column and marked 3×3 box contains each number exactly once.",
  },
  diagonal: {
    wording:
      "Each marked diagonal must also contain each number from 1-9 exactly once.",
  },
};

if (typeof module !== "undefined") module.exports = { RULES_DB };
