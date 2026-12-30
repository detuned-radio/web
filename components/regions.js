// Irregular region drawing. This mode owns the region map, the drag, Confirm,
// and Edit. While it is open, the page leaves constraints and analysis alone.
// emptyRegions comes from rules.js, so this file loads after rules.js.

function createRegionEditor(api) {
  let regions = emptyRegions(9);
  const boards = { 9: regions };
  let activeRegion = 0;
  const activeRegions = { 9: 0 };
  let drawingRegions = false;
  const confirmed = { 9: false };
  let autoRegion = -1;
  const autoRegions = { 9: -1 };

  function regionCount(id) {
    return regions.filter((regionId) => regionId === id).length;
  }

  // Continue the region being drawn while it is not the right size.
  // Once it is, an empty drag starts the next unused region.
  function openRegion() {
    const size = api.size();
    if (regionCount(activeRegion) !== size) return activeRegion;
    const used = new Set(regions.filter((id) => id >= 0));
    let id = 0;
    while (used.has(id)) id++;
    return id;
  }

  function showTools() {
    const irregular = api.irregular();
    document.getElementById("region-tools").hidden = !irregular;
    document.getElementById("region-hint").hidden = !drawingRegions;
    document.getElementById("region-break").hidden = !drawingRegions;
    document.getElementById("confirm-regions").hidden = !drawingRegions;
    document.getElementById("confirm-regions").disabled = !regionsComplete(regions, api.size());
    document.getElementById("edit-regions").hidden = drawingRegions;
    document.getElementById("analyse").closest("p").hidden = drawingRegions;
  }

  // When every region but one is complete and exactly size cells remain,
  // those cells become the last region. If that stops being true, the
  // filled-in region is cleared again.
  function syncLastRegion() {
    const size = api.size();
    const counts = new Map();
    for (const id of regions) {
      if (id < 0 || id === autoRegion) continue;
      counts.set(id, (counts.get(id) || 0) + 1);
    }
    const finished = [...counts.values()].filter((count) => count === size).length;
    const unfinished = [...counts.values()].some((count) => count !== size);
    const othersReady = !unfinished && finished === size - 1;
    if (autoRegion >= 0) {
      if (othersReady && regionCount(autoRegion) === size) return;
      for (let i = 0; i < regions.length; i++) {
        if (regions[i] === autoRegion) regions[i] = -1;
      }
      autoRegion = -1;
    }
    const remaining = regions.filter((id) => id < 0).length;
    if (othersReady && remaining === size) {
      const used = new Set(regions.filter((id) => id >= 0));
      let id = 0;
      while (used.has(id)) id++;
      for (let i = 0; i < regions.length; i++) {
        if (regions[i] < 0) regions[i] = id;
      }
      autoRegion = id;
    }
    autoRegions[size] = autoRegion;
  }

  // An unassigned group cut off by other regions, or by the edge of the grid,
  // becomes its own region when it has exactly size cells. Row 2 is filled
  // this way when row 1 and row 3 are already regions.
  function fillEnclosed() {
    const size = api.size();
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
      activeRegion = id;
      activeRegions[size] = id;
      filled = true;
    }
    return filled;
  }

  function paint(index, erase, id) {
    if (id === autoRegion) {
      autoRegion = -1;
      autoRegions[api.size()] = -1;
    }
    if (erase) {
      if (regions[index] < 0) return;
      if (id >= 0 && regions[index] !== id) return;
      id = regions[index];
      regions[index] = -1;
    } else {
      if (regions[index] === id) return;
      regions[index] = id;
    }
    activeRegion = id;
    activeRegions[api.size()] = id;
    syncLastRegion();
    showTools();
    api.onPaint();
  }

  function confirm() {
    if (!regionsComplete(regions, api.size())) return;
    confirmed[api.size()] = true;
    drawingRegions = false;
    showTools();
    api.onConfirm();
  }

  function edit() {
    confirmed[api.size()] = false;
    drawingRegions = true;
    showTools();
    api.onEdit();
  }

  // Switch to this grid size and enter drawing mode unless those regions
  // have already been confirmed.
  function show() {
    const size = api.size();
    if (!boards[size]) boards[size] = emptyRegions(size);
    regions = boards[size];
    if (activeRegions[size] == null) activeRegions[size] = 0;
    activeRegion = activeRegions[size];
    if (confirmed[size] == null) confirmed[size] = false;
    if (autoRegions[size] == null) autoRegions[size] = -1;
    autoRegion = autoRegions[size];
    drawingRegions = api.irregular() && !confirmed[size];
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
        const startRegion = regions[start];
        fromEmpty = startRegion < 0;
        regionId = startRegion >= 0 ? startRegion : openRegion();
        erase = startRegion === regionId && regions[index] === regionId;
        try { overlay.setPointerCapture(event.pointerId); } catch (error) {}
        // Clearing leaves the first cell, so a drag onto one neighbour removes
        // that one cell and the region can be tweaked after it is complete.
        // A drag from an empty cell onto a region takes cells out, so the
        // empty start cell is left empty.
        if (!erase && !(fromEmpty && regions[index] >= 0)) apply(start);
      }
      apply(index);
    });

    function stop() {
      // Fill a cut-off group when the drag ends. Doing this during an erase
      // would put back cells the drag has just taken out.
      if (dragging && !removed && fillEnclosed()) {
        syncLastRegion();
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
    document.getElementById("edit-regions").addEventListener("click", edit);
  }

  return {
    regions: () => regions.slice(),
    drawing: () => drawingRegions,
    show: show,
    bind: bind,
  };
}
