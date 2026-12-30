// Region drawing for Irregular and for extra regions. This mode owns the region
// maps, the drag, Confirm, and Edit. While it is open, the page leaves other
// constraints and analysis alone. emptyRegions comes from rules.js, so this
// file loads after rules.js.

function createRegionEditor(api) {
  function fresh(size) {
    return {
      regions: emptyRegions(size),
      active: 0,
      confirmed: false,
      auto: -1,
    };
  }

  const irregular = { 9: fresh(9) };
  const extra = { 9: fresh(9) };
  let kind = null;
  let drawingRegions = false;

  function store(name, size) {
    const boards = name === "extra" ? extra : irregular;
    if (!boards[size]) boards[size] = fresh(size);
    return boards[size];
  }

  function current() {
    return kind ? store(kind, api.size()) : null;
  }

  function regionCount(regions, id) {
    return regions.filter((regionId) => regionId === id).length;
  }

  // Continue the region being drawn while it is not the right size.
  // Once it is, an empty drag starts the next unused region.
  function openRegion(board) {
    const size = api.size();
    if (regionCount(board.regions, board.active) !== size) return board.active;
    const used = new Set(board.regions.filter((id) => id >= 0));
    let id = 0;
    while (used.has(id)) id++;
    return id;
  }

  function ready(board) {
    if (kind === "extra") return extraRegionsReady(board.regions, api.size());
    return regionsComplete(board.regions, api.size());
  }

  function showTools() {
    const board = current();
    const extraDrawing = drawingRegions && kind === "extra";
    const regionTools = document.getElementById("region-tools");
    const extraTools = document.getElementById("extra-region-tools");
    const hint = document.getElementById("region-hint");
    const br = document.getElementById("region-break");
    const confirm = document.getElementById("confirm-regions");
    // Extra-region drawing uses the same hint and Confirm button, placed under
    // the extra region checkbox rather than under Regions.
    if (extraDrawing) {
      extraTools.prepend(confirm);
      extraTools.prepend(br);
      extraTools.prepend(hint);
    } else {
      regionTools.prepend(confirm);
      regionTools.prepend(br);
      regionTools.prepend(hint);
    }
    regionTools.hidden = !api.irregular() || extraDrawing;
    extraTools.hidden = !api.extra() || (drawingRegions && kind === "irregular");
    hint.hidden = !drawingRegions;
    br.hidden = !drawingRegions;
    confirm.hidden = !drawingRegions;
    confirm.disabled = !board || !ready(board);
    document.getElementById("edit-regions").hidden = !(api.irregular() && !drawingRegions);
    document.getElementById("edit-extra-regions").hidden = !(api.extra() && !drawingRegions);
    document.getElementById("remove-extra-regions").hidden = !(api.extra() && !drawingRegions);
    document.getElementById("analyse").closest("p").hidden = drawingRegions;
  }

  // When every irregular region but one is complete and exactly size cells
  // remain, those cells become the last region. Extra regions leave cells empty,
  // so this fill does not run for them.
  function syncLastRegion(board) {
    if (kind !== "irregular") return;
    const size = api.size();
    const regions = board.regions;
    const counts = new Map();
    for (const id of regions) {
      if (id < 0 || id === board.auto) continue;
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    const finished = [...counts.values()].filter((count) => count === size).length;
    const unfinished = [...counts.values()].some((count) => count !== size);
    const othersReady = !unfinished && finished === size - 1;
    if (board.auto >= 0) {
      if (othersReady && regionCount(regions, board.auto) === size) return;
      for (let i = 0; i < regions.length; i++) {
        if (regions[i] === board.auto) regions[i] = -1;
      }
      board.auto = -1;
    }
    const remaining = regions.filter((id) => id < 0).length;
    if (othersReady && remaining === size) {
      const used = new Set(regions.filter((id) => id >= 0));
      let id = 0;
      while (used.has(id)) id++;
      for (let i = 0; i < regions.length; i++) {
        if (regions[i] < 0) regions[i] = id;
      }
      board.auto = id;
    }
  }

  // An unassigned group cut off by other regions, or by the edge of the grid,
  // becomes its own region when it has exactly size cells. Row 2 is filled
  // this way when row 1 and row 3 are already regions. Extra regions skip this.
  function fillEnclosed(board) {
    if (kind !== "irregular") return false;
    const size = api.size();
    const regions = board.regions;
    const seen = Array(regions.length).fill(false);
    let filled = false;
    for (let start = 0; start < regions.length; start++) {
      if (regions[start] >= 0 || seen[start]) continue;
      const group = [];
      const stack = [start];
      seen[start] = true;
      while (stack.length) {
        const i = stack.pop();
        group.push(i);
        const r = Math.floor(i / size);
        const c = i % size;
        const next = [];
        if (c > 0) next.push(i - 1);
        if (c + 1 < size) next.push(i + 1);
        if (r > 0) next.push(i - size);
        if (r + 1 < size) next.push(i + size);
        for (const j of next) {
          if (regions[j] >= 0 || seen[j]) continue;
          seen[j] = true;
          stack.push(j);
        }
      }
      if (group.length !== size) continue;
      const used = new Set(regions.filter((id) => id >= 0));
      let id = 0;
      while (used.has(id)) id++;
      for (const i of group) regions[i] = id;
      board.active = id;
      filled = true;
    }
    return filled;
  }

  function paint(index, erase, id) {
    const board = current();
    const regions = board.regions;
    if (id === board.auto) board.auto = -1;
    if (erase) {
      if (regions[index] < 0) return;
      if (id >= 0 && regions[index] !== id) return;
      id = regions[index];
      regions[index] = -1;
    } else {
      if (regions[index] === id) return;
      regions[index] = id;
    }
    board.active = id;
    syncLastRegion(board);
    showTools();
    api.onPaint();
  }

  function confirm() {
    const board = current();
    if (!board || !ready(board)) return;
    board.confirmed = true;
    drawingRegions = false;
    show();
    api.onConfirm();
  }

  function edit(name) {
    store(name, api.size()).confirmed = false;
    show();
    api.onEdit();
  }

  // Clear the extra regions for this size. The page then drops the constraint.
  function removeExtra() {
    extra[api.size()] = fresh(api.size());
    show();
    api.onRemove();
  }

  // Choose the map being drawn. Unconfirmed irregular regions come first, then
  // unconfirmed extra regions. A confirmed map stays available to edit.
  function show() {
    const size = api.size();
    store("irregular", size);
    store("extra", size);
    if (api.irregular() && !store("irregular", size).confirmed) kind = "irregular";
    else if (api.extra() && !store("extra", size).confirmed) kind = "extra";
    else if (api.irregular()) kind = "irregular";
    else if (api.extra()) kind = "extra";
    else kind = null;
    drawingRegions = kind !== null && !store(kind, size).confirmed;
    showTools();
  }

  function cellAt(overlay, clientX, clientY) {
    const node = document.elementFromPoint(clientX, clientY);
    const cell = node && node.closest ? node.closest(".cell") : null;
    if (!cell || !overlay.contains(cell)) return -1;
    return [...overlay.children].indexOf(cell);
  }

  // Drag across cells to fill a region. A click without a drag still selects
  // the cell. A drag that starts on a region edits that region, including one
  // that already has the right number of cells. Dragging within the region
  // clears the cells after the first. Dragging from the region onto other cells
  // adds them. A drag that starts on an empty cell fills empty cells, and
  // takes a cell out of its region when the drag moves onto that region.
  function bind(overlay) {
    let start = -1;
    let dragging = false;
    let erase = false;
    let fromEmpty = false;
    let removed = false;
    let regionId = -1;
    const seen = new Set();

    function apply(index) {
      if (index < 0 || seen.has(index)) return;
      seen.add(index);
      const regions = current().regions;
      // A drag that began on an empty cell takes a region cell away.
      if (fromEmpty && regions[index] >= 0) {
        removed = true;
        paint(index, true, -1);
        return;
      }
      if (erase) removed = true;
      paint(index, erase, regionId);
    }

    overlay.addEventListener("pointerdown", (event) => {
      if (!drawingRegions) return;
      const index = cellAt(overlay, event.clientX, event.clientY);
      if (index < 0) return;
      start = index;
      dragging = false;
      erase = false;
      fromEmpty = false;
      removed = false;
      seen.clear();
    });

    overlay.addEventListener("pointermove", (event) => {
      if (start < 0 || !drawingRegions) return;
      const index = cellAt(overlay, event.clientX, event.clientY);
      if (!dragging) {
        if (index < 0 || index === start) return;
        dragging = true;
        const board = current();
        const startRegion = board.regions[start];
        fromEmpty = startRegion < 0;
        regionId = startRegion >= 0 ? startRegion : openRegion(board);
        erase = startRegion === regionId && board.regions[index] === regionId;
        try { overlay.setPointerCapture(event.pointerId); } catch (error) {}
        // Clearing leaves the first cell, so a drag onto one neighbour removes
        // that one cell and the region can be tweaked after it is complete.
        // A drag from an empty cell onto a region takes cells out, so the
        // empty start cell is left empty.
        if (!erase && !(fromEmpty && board.regions[index] >= 0)) apply(start);
      }
      apply(index);
    });

    function stop() {
      const board = current();
      // Fill a cut-off group when the drag ends. Doing this during an erase
      // would put back cells the drag has just taken out.
      if (board && dragging && !removed && fillEnclosed(board)) {
        syncLastRegion(board);
        showTools();
        api.onPaint();
      }
      start = -1;
      dragging = false;
      seen.clear();
    }

    overlay.addEventListener("pointerup", stop);
    overlay.addEventListener("pointercancel", stop);

    document.getElementById("confirm-regions").addEventListener("click", confirm);
    document.getElementById("edit-regions").addEventListener("click", () => edit("irregular"));
    document.getElementById("edit-extra-regions").addEventListener("click", () => edit("extra"));
    document.getElementById("remove-extra-regions").addEventListener("click", removeExtra);
  }

  return {
    regions: () => store("irregular", api.size()).regions.slice(),
    extraRegions: () => store("extra", api.size()).regions.slice(),
    drawing: () => drawingRegions,
    drawingExtra: () => drawingRegions && kind === "extra",
    show: show,
    bind: bind,
  };
}
