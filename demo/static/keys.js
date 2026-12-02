// Keys: j/k move a focus row, e closes, x selects, z undoes, g then a letter goes to a view, / finds, ? lists them all
(() => {
  const GO = { t: "today", i: "inbox", p: "projects", l: "library", m: "map", b: "boards", d: "decisions", w: "worklog", s: "settings" };
  const ROWS = { today: '#view .now[aria-label="Next up"], #view .loop[data-id]:not(.gone)', decisions: "#view .lg-list li" };
  const rowSel = () => ROWS[view] || "#view .rows li > button";
  const rows = () => [...document.querySelectorAll(rowSel())].filter(r => r.getClientRects().length);
  const current = () => document.activeElement?.closest?.(rowSel()) || null;
  const typing = t => !!(t?.closest?.("input, textarea, select, [contenteditable]") || t?.isContentEditable);
  let gAt = 0;
  const focusRow = r => { if (!r) return; if (!r.matches("button, a")) r.tabIndex = -1; r.focus(); };

  function move(d) {
    const all = rows();
    if (!all.length) return false;
    const i = all.indexOf(current());
    const next = all[i < 0 ? (d > 0 ? 0 : all.length - 1) : Math.max(0, Math.min(all.length - 1, i + d))];
    focusRow(next);
    return true;
  }

  function closeRow(row) {
    const l = row?.wakeLoop;
    if (!l?.id) return;
    const all = rows(), i = all.indexOf(row), after = all[i + 1] || all[i - 1];
    if (row.matches(".now")) {
      if (performance.now() < heroLock) return;
      heroLock = performance.now() + 400;
      closeLoops([l], { rerender: true });
      focusRow(rows()[0]);
    } else {
      closeLoops([l]);
      if (after?.isConnected && !after.matches(".gone")) focusRow(after);
    }
  }

  const SHEET = [
    ["Anywhere", [["⌘K", "Find a note or view, or ask your Brain"], ["/", "Find in this view (Library, Map), else ⌘K"], ["g then t i p l m b d w s", "Go to Today, Inbox, Projects, Library, Map, Boards, Decisions, Work log, Settings"], ["n", "Capture an idea"], ["?", "This list"], ["Esc", "Close, or clear the focus and the selection"]]],
    ["Lists: Today, Inbox, Library, Decisions", [["j or ↓", "Next row"], ["k or ↑", "Previous row"], ["Enter", "Open the row (on Today: where the to-do came from)"]]],
    ["Today", [["e", "Close the focused to-do, or the selected ones"], ["x", "Select the focused to-do"], ["z or ⌘Z", "Undo the last close while Undo shows"]]],
    ["Map", [["+ or −", "Zoom in or out"], ["← → ↑ ↓", "Move the map (Shift moves further)"], ["Enter", "Open the note in the side panel"], ["Esc", "Close the side panel"]]],
    ["In ⌘K", [["↓ ↑ or Ctrl+N Ctrl+P", "Move"], ["Enter", "Open the match; on the last row, ask"]]],
  ];
  let sheet = null, sheetFrom = null;
  window.showKeys = () => {
    if (PHONE) return;
    if (!sheet) {
      sheet = el("dialog", "keysheet"); sheet.setAttribute("aria-labelledby", "keysheet-title");
      const top = el("div", "keysheet-top"), h = el("h2", null, "Keyboard shortcuts"); h.id = "keysheet-title";
      const x = el("button", "btn", "Close"); x.type = "button"; x.onclick = () => sheet.close();
      top.append(h, x); sheet.append(top);
      for (const [name, keys] of SHEET) {
        const sec = el("section"), dl = el("dl");
        sec.append(el("h3", null, name));
        keys.forEach(([k, what]) => { const dt = el("dt"); k.split(" ").forEach((p, n) => { if (n) dt.append(" "); dt.append(["then", "or"].includes(p) ? p : el("kbd", null, p)); }); dl.append(dt, el("dd", null, what)); });
        sec.append(dl); sheet.append(sec);
      }
      sheet.addEventListener("close", () => { if (sheetFrom?.isConnected) sheetFrom.focus(); sheetFrom = null; });
      document.body.append(sheet);
    }
    if (sheet.open) return;
    sheetFrom = document.activeElement; sheet.showModal(); sheet.querySelector("button").focus();
  };

  function undoHere() {
    const ids = [...queued];
    undo();
    const back = rows().find(r => ids.includes(r.wakeLoop?.id));
    focusRow(back);
  }

  // the map takes + and - and the arrows when it has focus (or nothing else does), Enter when a note is open in the panel
  function mapKey(e) {
    const k = e.key, free = e.target === sky || e.target === document.body;
    if (k === "Enter" && selected && (free || $("panel").contains(e.target) && !e.target.closest("button, a"))) { openNote(selected.id); return true; }
    if (!free || !graph) return false;
    const s = d3.select(sky), step = e.shiftKey ? 240 : 60, t = reduced ? s : s.transition().duration(160);
    if (k === "+" || k === "=") zoom.scaleBy(t, 1.3);
    else if (k === "-" || k === "_") zoom.scaleBy(t, 1 / 1.3);
    else if (k.startsWith("Arrow")) zoom.translateBy(t, ({ ArrowLeft: 1, ArrowRight: -1 }[k] || 0) * step / ember.view.k, ({ ArrowUp: 1, ArrowDown: -1 }[k] || 0) * step / ember.view.k);
    else return false;
    return true;
  }

  function findHere() {
    const box = view === "map" ? $("find") : [...document.querySelectorAll('#view input[type="search"], #view input.filter')].find(i => i.getClientRects().length);
    if (box && box.getClientRects().length) { box.focus(); box.select?.(); } else openPalette();
  }

  document.addEventListener("keydown", e => {
    if (PHONE || e.isComposing || e.defaultPrevented || document.body.classList.contains("ended")) return;
    if (typing(e.target) || document.querySelector("dialog[open]")) return;
    const k = e.key, row = current();
    if ((e.metaKey || e.ctrlKey) && !e.altKey && !e.shiftKey && k.toLowerCase() === "z") {
      if (view === "today" && queued.length) { e.preventDefault(); undoHere(); }
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (gAt && performance.now() - gAt < 1200 && GO[k] && viewOk(GO[k])) { gAt = 0; e.preventDefault(); go(GO[k]); return; }
    gAt = k === "g" ? performance.now() : 0;
    if (k === "g") return;
    if (k === "?") { e.preventDefault(); showKeys(); return; }
    if (k === "/") { e.preventDefault(); findHere(); return; }
    if (view === "map" && mapKey(e)) { e.preventDefault(); return; }
    const list = view !== "map" && view !== "reader";
    if (list && (k === "j" || k === "k" || ((k === "ArrowDown" || k === "ArrowUp") && (row || view === "today")))) {
      if (move(k === "j" || k === "ArrowDown" ? 1 : -1)) e.preventDefault();
      return;
    }
    if (k === "Enter" && row && document.activeElement === row && !row.matches("button, a")) {
      const open = row.querySelector(".rc"); if (open) { e.preventDefault(); open.click(); }
      return;
    }
    if (k === "Escape" && (row || sel.size)) { if (sel.size) clearSel(); if (row) row.blur(); return; }
    if (k === "Escape" && view !== "map") { const back = document.querySelector("#view button.back"); if (back) { e.preventDefault(); back.click(); } return; }
    if (view !== "today") return;
    if (k === "e") { if (e.repeat) return; e.preventDefault(); if (sel.size) closeSelected(); else closeRow(row); }
    else if (k === "x") { const box = row?.querySelector(".pick input"); if (box) { e.preventDefault(); box.click(); } }
    else if (k === "z" && queued.length) { e.preventDefault(); undoHere(); }
  });
})();
