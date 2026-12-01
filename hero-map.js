// The hero map as plain SVG: the example's checkout and website on the left, the demo vault from graph.js as quiet context on the right.
// One amber point, the "Pricing page" note, and an amber thread from the closed to-do down to it.
(function () {
  const svg = document.getElementById("hero-map"), G = window.WAKE_GRAPH, thread = document.getElementById("hero-thread");
  if (!svg || !G) return;
  svg.parentElement.hidden = false;
  const NS = "http://www.w3.org/2000/svg";
  const hubs = new Set(G.nodes.map((n, i) => (n.kind === "projects" ? i : -1)).filter((i) => i >= 0));
  const per = new Map();
  const vlinks = G.links.filter(([a, b]) => hubs.has(a) !== hubs.has(b)).filter(([a, b]) => { const h = hubs.has(a) ? a : b, c = per.get(h) || 0; per.set(h, c + 1); return c < 6; });
  const ids = new Set([...hubs, ...vlinks.flat()]), vault = G.nodes.map((n, i) => ({ ...n, i })).filter((n) => ids.has(n.i));
  // the example, placed by fractions of the map
  const ex = [
    { label: "checkout", hub: true, fx: 0.25, fy: 0.5 },
    { label: "website", hub: true, fx: 0.13, fy: 0.8 },
    { label: "Pricing page", lands: true, fx: 0.065, fy: 0.3 },
    { fx: 0.33, fy: 0.25 }, { fx: 0.34, fy: 0.68 }, { fx: 0.2, fy: 0.24 }, { fx: 0.29, fy: 0.84 },
    { fx: 0.05, fy: 0.9 }, { fx: 0.22, fy: 0.95 },
  ];
  const exLinks = [[0, 2], [0, 3], [0, 4], [0, 5], [0, 6], [1, 7], [1, 8], [0, 1]];

  const draw = () => {
    const W = svg.clientWidth, H = svg.clientHeight;
    if (!W || !H) return;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    const pad = 24, x0 = 0.46 * W, xs = vault.map((n) => n.x), ys = vault.map((n) => n.y);
    const minX = Math.min(...xs), maxX = Math.max(...xs), minY = Math.min(...ys), maxY = Math.max(...ys);
    const pos = new Map(vault.map((n) => [n.i, [x0 + ((n.x - minX) / (maxX - minX)) * (W - x0 - pad), pad + ((n.y - minY) / (maxY - minY)) * (H - 2 * pad - 14)]]));
    const at = ex.map((e) => [Math.max(pad, e.fx * W), pad + e.fy * (H - 2 * pad - 14)]);
    const el = (tag, a, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in a) e.setAttribute(k, a[k]); parent.append(e); return e; };
    const gl = el("g", {}), gn = el("g", {}), gt = el("g", {}), taken = [];
    const dot = (x, y, r) => taken.push([x - r - 2, y - r - 2, 2 * r + 4, 2 * r + 4]);
    const label = (text, x, y, cls) => {
      const w = text.length * 7 + 6, h = 16;
      const spots = [8, 18, 30].flatMap((d) => [[x - w / 2, y + d], [x - w / 2, y - d - h], [x + d + 1, y - h / 2], [x - d - 1 - w, y - h / 2]]);
      const free = spots.map(([l, t]) => [Math.max(2, Math.min(W - w - 2, l)), t]).find(([l, t]) => t > 0 && t + h < H && !taken.some((b) => l < b[0] + b[2] && b[0] < l + w && t < b[1] + b[3] && b[1] < t + h));
      if (!free) return;
      taken.push([...free, w, h]);
      el("text", { x: free[0] + w / 2, y: free[1] + 12, "text-anchor": "middle", class: cls }, gt).textContent = text;
    };
    for (const [a, b] of vlinks) { const [x1, y1] = pos.get(a), [x2, y2] = pos.get(b); el("line", { class: "l", x1, y1, x2, y2 }, gl); }
    for (const [a, b] of exLinks) el("line", { class: "l", x1: at[a][0], y1: at[a][1], x2: at[b][0], y2: at[b][1] }, gl);
    for (const n of vault) {
      const [x, y] = pos.get(n.i), hub = n.kind === "projects", r = hub ? 4 : 2.2;
      el("circle", { class: hub ? "hub" : "n", cx: x, cy: y, r }, gn);
      dot(x, y, r);
    }
    ex.forEach((e, i) => {
      const [x, y] = at[i], r = e.hub || e.lands ? 4.5 : 2.2;
      el("circle", { class: e.hub ? "hub ex" : "n", cx: x, cy: y, r }, gn);
      if (e.lands) el("circle", { class: "lands", cx: x, cy: y, r }, gn);
      dot(x, y, r);
    });
    ex.forEach((e, i) => e.label && label(e.label, at[i][0], at[i][1], e.lands ? "ex lands-t" : "ex"));
    for (const n of vault) if (n.kind === "projects") label(n.label, ...pos.get(n.i), "");

    // the thread: from the closed to-do's tick down to the note it closed
    const tick = document.querySelector(".closed .tick");
    if (!tick || !thread) return;
    const box = thread.ownerSVGElement.getBoundingClientRect(), t = tick.getBoundingClientRect(), m = svg.getBoundingClientRect(), [px, py] = at[2];
    const sx = t.left + t.width / 2 - box.left, sy = t.bottom - box.top, tx = m.left + px - box.left, ty = m.top + py - box.top - 6, mid = (sy + ty) / 2;
    thread.setAttribute("d", `M${sx} ${sy} C${sx} ${mid} ${tx} ${mid} ${tx} ${ty}`);
  };
  draw();
  addEventListener("load", draw);
  document.fonts?.ready.then(draw);
  let raf = 0;
  addEventListener("resize", () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(draw); });
})();
