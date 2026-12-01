// The map is always on pine: notes are small points, links are hairlines, projects are ink points with their names.
// Amber marks only a note touched today, a note a row points at, and the thread from a to-do to its note.
window.WAKE_DRAW = (function () {
  const RING = new Set(["memories", "meetings", "briefs", "inbox"]);
  let dot, line, ink, ink2, paper, amber, font;
  addEventListener("wake-theme", () => { dot = null; });
  const GAP = 7;
  const bezier = (t, u) => { const v = 1 - u, mx = t.x + (t.node.px - t.x) * 0.55, ex = t.node.px - GAP; return [v * v * v * t.x + 3 * v * v * u * mx + 3 * v * u * u * mx + u * u * u * ex, v * v * v * t.y + 3 * v * v * u * t.y + 3 * v * u * u * t.node.py + u * u * u * t.node.py]; };
  return function (S) {
    const { ctx, over } = S, page = document.body.classList;
    if (!dot) { dot = S.token("--display-dot"); line = S.token("--display-line"); ink = S.token("--display-ink"); ink2 = S.token("--display-ink-2"); paper = S.token("--display-paper"); amber = S.token("--display-accent-fill"); font = S.token("--font-body"); }
    // a project the owner never sends stays unlit; it still answers when a row or chip points at it
    const dark = window.wakeNeverSend || new Set(), muted = (n) => n.kind === "projects" && dark.has(n.label);
    // amber means touched today and nothing else; a hovered, found or selected note is a larger ink point with an ink ring
    const today = (n) => n.heat >= 0.8 && n.kind !== "projects", hi = (n) => n.lit > 0.5 || S.selected === n, lit = (n) => today(n) || hi(n);
    // the text column on Today is left of the box: nothing is drawn under it
    const off = (n) => n.px < S.box.left;
    const radius = (n) => (n.kind === "projects" ? 4.5 + Math.min(n.deg, 18) * 0.1 : Math.max(lit(n) ? 3.5 : 0, Math.min(4, 2 + Math.sqrt(n.deg) * 0.45))) + (hi(n) ? 1 : 0);

    ctx.lineWidth = 1;
    for (const strong of [false, true]) {
      ctx.beginPath();
      for (const l of S.links) if (!off(l.a) && !off(l.b) && (lit(l.a) && lit(l.b)) === strong) { ctx.moveTo(l.a.px, l.a.py); ctx.lineTo(l.b.px, l.b.py); }
      ctx.strokeStyle = strong ? S.alpha(dot, 0.75) : line; ctx.stroke();
    }

    for (const pass of [false, true]) for (const n of S.nodes) {
      if (lit(n) !== pass || off(n)) continue;
      const r = radius(n), big = n.kind === "projects", color = today(n) ? amber : hi(n) || big ? ink : dot;
      ctx.beginPath(); ctx.arc(n.px, n.py, r, 0, 7);
      if ((muted(n) && !hi(n)) || RING.has(n.kind)) { ctx.strokeStyle = color; ctx.lineWidth = 1.5; ctx.stroke(); }
      else { ctx.fillStyle = color; ctx.fill(); }
      if (n.flare > 0.03) { ctx.strokeStyle = S.alpha(amber, n.flare); ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.px, n.py, r + 3 + (1 - n.flare) * 14, 0, 7); ctx.stroke(); }
      if (hi(n)) { ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.px, n.py, r + 4, 0, 7); ctx.stroke(); }
    }

    // labels: project names claim their space first, then threads reserve their path, then the small labels fit around both
    over.lineJoin = "round";
    const label = (n) => {
      if (off(n)) return;
      const big = n.kind === "projects", r = radius(n), title = n.label.replace(/^\d{8}-\d{6}-/, "").replace(/-\d{8}$/, ""), text = title.length > 34 ? title.slice(0, 32) + "…" : title, quiet = big && muted(n), note = quiet ? "never sent" : (big && n.heat >= 0.8 && n.today >= 2 && !page.contains("today") ? `${n.today} lit today` : "");
      over.font = big ? `620 ${S.narrow ? 13 : 14}px ${font}` : `430 12.5px ${font}`; over.textAlign = "center"; over.textBaseline = "top";
      const tw = Math.max(over.measureText(text).width, note ? 72 : 0), h = (big ? 18 : 16) + (note ? 16 : 0), fit = (x) => Math.max(tw / 2 + 12, Math.min(S.w - tw / 2 - 12, x));
      // beside the point if there is room, else below, above, or on the other side
      const spots = [[fit(n.px + r + 8 + tw / 2), n.py - 8], [fit(n.px), n.py + r + 6], [fit(n.px), n.py - r - 6 - h], [fit(n.px - r - 8 - tw / 2), n.py - 8]];
      const spot = spots.find(([x, y]) => S.claim(x - tw / 2 - 4, y - 4, tw + 8, h + 8));
      if (!spot) return;
      const [x, y] = spot;
      over.strokeStyle = S.alpha(paper, 0.85); over.lineWidth = 3; over.strokeText(text, x, y);
      over.fillStyle = big && !quiet ? ink : ink2; over.fillText(text, x, y);
      if (note) { over.font = `430 12px ${font}`; over.strokeText(note, x, y + 18); over.fillStyle = ink2; over.fillText(note, x, y + 18); }
    };
    if (S.box.h >= 160) for (const n of S.byHeat) if (n.kind === "projects") label(n);
    for (const t of S.tethers) if (t.node.px > t.x + 50) for (let i = 1; i < 14; i++) { const [x, y] = bezier(t, i / 14); S.reserve(x - 9, y - 9, 18, 18); }
    for (const n of S.byHeat) {
      if (n.kind === "projects") continue;
      const tied = S.tethers.some((t) => t.node === n && t.fixed);
      if (tied || (n.lit > 0.3) || (page.contains("map") && !n.root && (n.heat >= 0.8 || n.deg * S.view.k > 24) && n.label.length < 26)) label(n);
    }

    // the thread from a to-do to the note it is about; closing the to-do sends one point down it
    over.lineWidth = 1;
    for (const t of S.tethers) {
      const n = t.node, g = (t.fixed ? 1 : Math.max(n.lit, t.spark != null ? 1 : 0)) * t.k;
      if (g <= 0.02 || n.px < t.x + 50 || off(n)) continue;
      const mx = t.x + (n.px - t.x) * 0.55;
      over.beginPath(); over.moveTo(t.x, t.y); over.bezierCurveTo(mx, t.y, mx, n.py, n.px - GAP, n.py);
      over.strokeStyle = S.alpha(amber, g); over.stroke();
      if (t.spark != null && t.spark < 1) { const [bx, by] = bezier(t, t.spark); over.fillStyle = amber; over.beginPath(); over.arc(bx, by, 3, 0, 7); over.fill(); }
    }
  };
})();
