# Puzzle planning

Living inventory for a puzzle product. The raw notes stay as written. Everything under "First reading" is a draft grouping, meant to be corrected as the ideas get clearer.

## How to use this

- Add new scraps under Raw notes, or straight into an element if you already know where they belong.
- When a sentence is an interpretation, keep it in the element writeup, not in the raw notes.
- Status for every element starts as **seed**: named, not designed.
- Personal scratch that should stay on this machine goes in `scratch/` or a `*.local.md` file. Those are excluded from git on this clone only.

## Raw notes

```
Project elements
Create a puzzle
Publish a puzzle
Solve a puzzle
Solve a contest

Web hosting

Rules database
Text
Code
(Static) Grid markup
SVG generation
Markup library - linked to rules
Solution generation - linked to solver
(Dynamic) Solving interface
Linked to grid markup
Puzzle database
Define fields -
User management
Rating system
Contest Engine
Linked to user management
Contest markup - linked to grid markup

Solver
Live candidates
Solution count
Link to rules database
```

## First reading

Hypothesis: this is one puzzle product, not a set of separate sites. Four jobs sit on shared pieces.

- Jobs: create a puzzle, publish a puzzle, solve a puzzle, solve a contest.
- The rules database looks like a hub: text, code, a markup library, the solver, and solution generation.
- Grid markup looks shared by static SVG output, the dynamic solving interface, and contest markup.
- Puzzle records, users, ratings, and a contest engine look like the product layer around those engines.
- The solver is called out on its own: live candidates, solution count, and a link back to the rules database.
- Web hosting is named, with nothing under it yet.

The nesting in the raw notes is flat, so which pieces sit inside the rules database is still a guess. The writeups below follow that guess and say so where it matters.

## Elements

### Create a puzzle

**Status:** seed

Someone builds a puzzle from rules and a grid, then has something that can be stored. Likely the authoring side of the solving interface: place clues, check the grid, and produce a solution before it is public.

**Looks tied to:** rules database, grid markup, solving interface, solution generation, puzzle database.

**Open questions:**

- Who creates puzzles: only the operator, or any signed-in user?
- Does "create" include writing a new rule, or only filling a grid for an existing rule?
- When is a puzzle considered created: first save, or only once it has a known solution?

### Publish a puzzle

**Status:** seed

A created puzzle becomes available for other people to solve. Publishing is separate from creating, so a draft can exist before it is public.

**Looks tied to:** puzzle database, user management.

**Open questions:**

- What changes at publish time: visibility, a timestamp, a freeze of the grid and rules?
- Can a published puzzle be edited, or does a change make a new version?
- Is there an unpublish or a private share that is neither draft nor fully public?

### Solve a puzzle

**Status:** seed

A player works a published puzzle in the dynamic solving interface. The solver can show live candidates and a solution count while they go.

**Looks tied to:** solving interface, solver, puzzle database, rating system.

**Open questions:**

- Is a solve attempt saved, and against which user?
- Does solving reveal the solution, check cell by cell, or only accept a finished grid?
- Does a solve feed the rating system automatically?

### Solve a contest

**Status:** seed

A player solves inside a contest rather than as a standalone puzzle. Same grid and rules machinery, with contest rules around time, set of puzzles, and who is entered.

**Looks tied to:** contest engine, contest markup, solving interface, user management.

**Open questions:**

- Is a contest a set of puzzles, one puzzle with a window, or something else?
- What is recorded: completion, time, score, or a full solve log?
- Can the same puzzle appear in a contest and on its own?

### Web hosting

**Status:** seed

Somewhere this runs on the web. No stack, host, or split between static files and a live app is written down yet.

**Looks tied to:** every element that a browser has to reach, especially the solving interface, puzzle database, and user management.

**Open questions:**

- One app, or a static site plus a separate API?
- What has to stay live for solving (solver, accounts) versus what can be generated ahead of time (SVG, puzzle pages)?

### Rules database

**Status:** seed

A store of puzzle rules. Each rule seems to have a human-readable form and a machine form. Other pieces point back here: the markup library is linked to rules, and the solver is linked to the rules database.

**Looks tied to:** markup library, solver, solution generation, puzzle database.

**Open questions:**

- Is a "rule" a whole puzzle type (for example a genre), or one constraint inside a type?
- Are text and code two views of the same rule, or can they drift apart?
- Who is allowed to add or edit a rule?

#### Text

**Status:** seed

The human-readable statement of a rule. What a solver reads, and what an author writes before or beside the code.

**Looks tied to:** rules database, solving interface.

**Open questions:**

- Is text the source that code is written from, or a description generated from code?
- Does text need structure (sections, examples), or is a block of prose enough?

#### Code

**Status:** seed

The machine-readable form of a rule, something the solver and solution generator can run.

**Looks tied to:** rules database, solver, solution generation.

**Open questions:**

- What language or format is the code in?
- Does code express the whole puzzle type, or one constraint that combines with others?
- How is code checked before it is trusted (examples, a known solution, a test grid)?

#### Static grid markup

**Status:** seed

A description of a grid that does not change while someone is solving: size, regions, given clues, and anything else the picture of the puzzle needs. Marked "(Static)" in the notes, next to SVG generation.

**Looks tied to:** SVG generation, markup library, puzzle database. The solving interface is noted as linked to grid markup.

**Open questions:**

- Is this a file format, a library of cell types, or both?
- What does a cell need to carry: value, candidates, borders, region id, given versus entered?
- Is static markup the saved puzzle, with dynamic state layered on top during a solve?

#### SVG generation

**Status:** seed

Turn static grid markup into an SVG picture of the puzzle. Fits a published page, a thumbnail, or a print view that does not need the live solver.

**Looks tied to:** static grid markup.

**Open questions:**

- Is SVG the only static output, or also a fallback when the solving interface is not loaded?
- Does generation happen when a puzzle is published, or on each request?

#### Markup library

**Status:** seed

A library of markup, linked to rules. Likely the shared vocabulary of cells, decorations, and regions that a rule is allowed to use, so grids and rules stay compatible.

**Looks tied to:** rules database, static grid markup, solving interface.

**Open questions:**

- Does each rule pick from the library, or does the library define what every rule can say?
- Is the library code, data, or both?

#### Solution generation

**Status:** seed

Produce a solution for a puzzle, linked to the solver. Sits on the create path: an author wants to know the grid has a solution, and how many, before publishing.

**Looks tied to:** solver, rules database, create-a-puzzle flow.

**Open questions:**

- Does this generate a filled grid from clues, count solutions, or both?
- Is a unique solution required before publish?
- Does generation run in the browser or on a server?

#### Solving interface

**Status:** seed

The dynamic UI for working a grid, marked "(Dynamic)" and linked to grid markup. Where live candidates and checking show up for a player.

**Looks tied to:** static grid markup, solver, solve-a-puzzle and solve-a-contest flows.

**Open questions:**

- What actions exist on a cell: enter a digit, toggle a candidate, undo?
- How much of the solver runs in the page versus on a request?
- Does contest solving reuse this interface with a different chrome (timer, puzzle list)?

### Puzzle database

**Status:** seed

Stored puzzles. The notes say "Define fields" and stop, so the record shape is still open. A puzzle record is probably the thing create, publish, and solve all read and write.

**Looks tied to:** rules database, grid markup, user management, publish flow.

**Open questions:**

- Which fields are required at seed time: title, author, rule id, grid markup, solution, publication state?
- Is the solution stored, or only a hash or a solution count?
- Are attempts and ratings on the puzzle record, or in their own stores?

### User management

**Status:** seed

Accounts for people who create, solve, rate, or enter contests. The contest engine is linked to user management.

**Looks tied to:** contest engine, publish, rating system, solve flows.

**Open questions:**

- What can a user be: author, solver, contestant, admin?
- Is solving allowed without an account?
- What does a profile hold beyond identity?

### Rating system

**Status:** seed

Some way to rate puzzles or solvers. Named, with no rules yet for what is rated or how a score is computed.

**Looks tied to:** puzzle database, user management, solve-a-puzzle flow.

**Open questions:**

- What is rated: puzzle difficulty, puzzle quality, or the solver?
- Who can rate, and after what (a completed solve, any visit)?
- Is a rating a single score, a vote, or a distribution?

### Contest engine

**Status:** seed

Runs contests. Linked to user management. Separate from contest markup, which describes how a contest looks on the grid side.

**Looks tied to:** user management, contest markup, solve-a-contest flow, puzzle database.

**Open questions:**

- What does the engine own: entry, start and end, scoring, standings?
- One puzzle or many per contest?
- Are standings public during the contest?

### Contest markup

**Status:** seed

Markup for a contest, linked to grid markup. Likely how a contest is laid out in terms of grids: which puzzles, in what order, and any contest-only presentation on top of the grid.

**Looks tied to:** static grid markup, contest engine, solving interface.

**Open questions:**

- Is contest markup a list of puzzle ids plus presentation, or a different grid format?
- What is shared with ordinary grid markup, and what is contest-only?

### Solver

**Status:** seed

The program that applies rules to a grid. Linked to the rules database. Two capabilities are named: live candidates and solution count. Solution generation is linked back to this.

**Looks tied to:** rules database (code), solution generation, solving interface.

**Open questions:**

- Does one solver implementation serve authoring (solution generation) and play (live candidates)?
- What is a candidate: a value still possible in a cell, given the rules so far?
- Is solution count exact, or allowed to stop at "more than one"?

#### Live candidates

**Status:** seed

While a grid is being filled, show which values are still possible. Belongs to the solver and surfaces in the solving interface.

**Looks tied to:** solver, solving interface, rules database.

**Open questions:**

- Updated on every edit, or on demand?
- Shown inside the cell, or in a separate panel?

#### Solution count

**Status:** seed

How many solutions the current grid has under its rules. Useful while creating (uniqueness) and maybe while solving (whether the grid is still open).

**Looks tied to:** solver, solution generation, create-a-puzzle flow.

**Open questions:**

- Counted from the empty grid, from the clues, or from the grid as it stands mid-solve?
- What should the product do with 0, 1, and many?

## Possible links

Hypothesis only. These are the hubs the notes already point at, restated so the connections are in one place.

```mermaid
flowchart TD
  rulesDb[RulesDatabase]
  markupLib[MarkupLibrary]
  gridMarkup[GridMarkup]
  svgGen[SvgGeneration]
  solver[Solver]
  solutionGen[SolutionGeneration]
  solveUi[SolvingInterface]
  puzzleDb[PuzzleDatabase]
  users[UserManagement]
  ratings[RatingSystem]
  contestEngine[ContestEngine]
  contestMarkup[ContestMarkup]

  rulesDb --> markupLib
  rulesDb --> solver
  markupLib --> gridMarkup
  gridMarkup --> svgGen
  gridMarkup --> solveUi
  gridMarkup --> contestMarkup
  solver --> solutionGen
  solver --> solveUi
  rulesDb --> puzzleDb
  gridMarkup --> puzzleDb
  users --> puzzleDb
  users --> ratings
  users --> contestEngine
  puzzleDb --> ratings
  contestEngine --> contestMarkup
  contestEngine --> solveUi
```

Four jobs, and where they seem to enter:

- Create a puzzle: rules, grid markup, solution generation, then a puzzle record.
- Publish a puzzle: a puzzle record changes state; SVG can be produced from the static grid.
- Solve a puzzle: solving interface, solver, puzzle record, and possibly a rating afterward.
- Solve a contest: contest engine and contest markup, then the same solving interface.

## Flesh out next

1. What a rule is: a whole puzzle type, or one constraint. How text and code stay in step.
2. What grid markup looks like: a sketch of one cell and one small grid, static versus what changes during a solve.
3. Puzzle fields: the shortest record that create, publish, and solve all need.
4. What a contest is: one puzzle or many, what is scored, and what contest markup adds beyond grid markup.
5. Where hosting fits: what must be live (solver, accounts) and what can be generated ahead of time (SVG, public puzzle pages).
