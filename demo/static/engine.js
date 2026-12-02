// The map. Two canvases behind every view: one for links and notes, and one on top for labels and the thread that ties a loop to its note.
// It draws only inside .mapbox, so CSS decides its place per view and screen size. The app feeds it the graph.
// It draws only when something changes, and keeps drawing only while something moves.
(function () {
  const query = new URLSearchParams(location.search);
  const frozen = query.has("freeze") ? +query.get("freeze") : null;
  const still = query.has("still") || (matchMedia("(prefers-reduced-motion: reduce)").matches && frozen == null);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const SPARK = 0.34, BLOOM = 0.6, ARRIVE = 0.15;

  window.WakeMap = function (opt) {
    const layer = (name) => document.querySelector("canvas." + name);
    const sharp = layer("sharp"), top = layer("thread"), home = document.querySelector(".mapbox"), bar = document.querySelector(".top");
    const css = getComputedStyle(document.documentElement);
    const boxes = [];
    const S = {
      ctx: sharp.getContext("2d"), over: top.getContext("2d"),
      all: [], nodes: [], links: [], allLinks: [], byHeat: [], t: 0, w: 0, h: 0, zoom: 1, still, narrow: false, busy: false, SPARK, BLOOM, ARRIVE,
      hover: null, lights: null, level: 1, selected: null, tethers: [], pointer: null, view: { x: 0, y: 0, k: 1 }, visible: () => true,
      token: (name) => css.getPropertyValue(name).trim(),
      alpha: (color, a) => color.replace(/\)\s*$/, ` / ${clamp(a, 0, 1).toFixed(3)})`),
      ease: (x) => (x <= 0 ? 0 : x >= 1 ? 1 : 1 - Math.pow(1 - x, 3)),
      // labels claim their box, hottest first, so two never print on top of each other
      // a soft claim may cover a dot (b[4]) but never text
      claim: (x, y, w, h, soft) => { if (boxes.some((b) => !(soft && b[4]) && x < b[0] + b[2] && b[0] < x + w && y < b[1] + b[3] && b[1] < y + h)) return false; boxes.push([x, y, w, h]); return true; },
      reserve: (x, y, w, h, dot) => boxes.push([x, y, w, h, dot]),
    };
    let slab = null;
    addEventListener("wake-theme", () => { slab = null; S.redraw?.(); });
    const t0 = performance.now();
    const now = () => (frozen != null ? frozen : (performance.now() - t0) / 1000);
    let rowTether = null, closing = null, running = false, pending = 0, last = 0;

    S.setGraph = (g) => {
      const nodes = g.nodes, links = g.links.map((l) => ({ a: l.source, b: l.target, w: l.w }));
      const before = new Set(S.all.map((n) => n.id)), t = now();
      nodes.forEach((n, i) => Object.assign(n, { i, seed: ((i * 2654435761) >>> 0) / 4294967296, px: 0, py: 0, lit: 0, flareAt: -9, flareK: 0, born: -9, heat: n.heat ?? 0.06 }));
      // a note that lands while you watch fades in and blooms once
      if (before.size && !still) nodes.forEach((n) => { if (!before.has(n.id)) { n.born = t; n.flareAt = t + ARRIVE; n.flareK = 1; } });
      // the first map fades in whole
      if (!before.size && !still) nodes.forEach((n) => (n.born = t));
      S.fit(nodes);
      const near = new Map(nodes.map((n) => [n, []]));
      links.forEach((l) => { near.get(l.a).push(l.b); near.get(l.b).push(l.a); });
      nodes.forEach((n) => { n.near = near.get(n); n.today = n.near.filter((m) => m.heat >= 0.8).length; });
      // a cluster drifts as one, out of step with its neighbours, so the map breathes rather than slides
      nodes.forEach((n) => { const hub = n.kind === "projects" ? n : n.near.reduce((a, m) => (m.near.length > (a ? a.near.length : 0) ? m : a), null) || n; n.phase = hub.seed * 6.283; });
      window.__mapAt ??= performance.now();
      S.all = nodes; S.allLinks = links;
      if (!before.size && document.body.classList.contains("today")) S.revealAt = still ? -9 : t;
      if (!running) { running = true; size(); document.fonts.ready.then(() => S.redraw()); }
      S.filter();
    };
    // one scale for both axes: the true extent, centred; place() fits it to the box
    S.fit = (nodes = S.all) => {
      if (!nodes.length) return;
      let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
      for (const n of nodes) { x0 = Math.min(x0, n.x); x1 = Math.max(x1, n.x); y0 = Math.min(y0, n.y); y1 = Math.max(y1, n.y); }
      const half = Math.max(x1 - x0, y1 - y0) / 2 || 1, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
      nodes.forEach((n) => { n.nx = (n.x - mx) / half; n.ny = (n.y - my) / half; });
      S.ext = [Math.max((x1 - x0) / 2 / half, 0.05), Math.max((y1 - y0) / 2 / half, 0.05)];
      S.redraw();
    };
    S.filter = () => {
      S.nodes = S.all.filter(S.visible);
      S.links = S.allLinks.filter((l) => S.visible(l.a) && S.visible(l.b));
      S.byHeat = [...S.nodes].sort((a, b) => (b.kind === "projects") - (a.kind === "projects") || b.heat - a.heat);
      S.redraw();
    };

    function size() {
      const dpr = Math.min(devicePixelRatio || 1, 2), r = sharp.getBoundingClientRect();
      if (sharp.width === Math.round(r.width * dpr) && sharp.height === Math.round(r.height * dpr)) return;
      S.w = r.width; S.h = r.height;
      for (const c of [sharp, top]) { c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); c.getContext("2d").setTransform(dpr, 0, 0, dpr, 0, 0); }
    }
    // a layout change redraws before the next paint, so the map is never shown blank
    const drawNow = () => { if (!running) return; size(); if (pending) cancelAnimationFrame(pending); frame(); };
    function place(dt) {
      const box = sharp.getBoundingClientRect(), m = home.getBoundingClientRect(), V = S.view;
      S.narrow = getComputedStyle(home).position !== "fixed";
      S.box = { left: m.left - box.left, top: m.top - box.top, right: m.right - box.left, bottom: m.bottom - box.top, w: m.width, h: m.height };
      // on a visible slab (Morning) every mark stays inside its edge; on bare night the thread may start at the sheet beside the box
      if (slab == null) slab = S.token("--display-paper") !== S.token("--color-paper");
      S.clip = slab ? [0, parseFloat(getComputedStyle(home).borderTopLeftRadius) || 0] : [12, 0];
      S.barBottom = bar ? bar.getBoundingClientRect().bottom - box.top : 0;
      const cx = S.box.left + m.width / 2, cy = S.box.top + m.height / 2, W = Math.max(m.width / 2 - (m.width < 500 ? 28 : 44), 20), H = Math.max(m.height / 2 - (m.height < 320 ? 22 : 40), 20), [ex, ey] = S.ext || [1, 1];
      // a wide layout in a tall box turns a quarter so it still fills it
      const swap = (ex > ey * 1.15 && H > W * 1.15) || (ey > ex * 1.15 && W > H * 1.15), s = Math.min(W / (swap ? ey : ex), H / (swap ? ex : ey));
      S.zoom = clamp(s / 300, 0.45, 1.15) * clamp(V.k, 0.5, 3); S.fitK = clamp(s / 240, 0.5, 1); boxes.length = 0; S.labels = [];
      const drift = S.drifting();
      if (drift) S.driftT += dt;
      const amp = still ? 0 : clamp((S.t - S.revealAt - 1.2) / 2, 0, 1) * (document.body.classList.contains("today") ? 6 : 0), dT = S.driftT;
      S.ambient = amp > 0 && drift;
      // text on the page claims its space first, so no map label is ever drawn under it
      // a column that holds the map's slot (Today on a narrow screen) claims only its other blocks
      const quiet = [...document.querySelectorAll("[data-quiet]")].flatMap((el) => { const slot = el.querySelector(":scope > .mapslot"); return slot && slot.offsetHeight ? [...el.children].filter((c) => c !== slot) : [el]; });
      for (const el of quiet) { const q = el.getBoundingClientRect(); if (q.width && q.bottom > 0 && q.top < S.h) boxes.push([q.left - box.left - 10, q.top - box.top - 10, q.width + 20, q.height + 20]); }
      const ease = still ? 1 : 1 - Math.exp(-dt / 0.07);
      let moving = false;
      for (const n of S.nodes) {
        const a = n.seed * 6.283, p = n.phase || 0;
        n.px = V.x + V.k * (cx + (swap ? n.ny : n.nx) * s) + amp * (Math.sin(dT * 0.42 + p) * 0.8 + Math.sin(dT * 0.9 + a) * 0.2);
        n.py = V.y + V.k * (cy + (swap ? n.nx : n.ny) * s) + amp * (Math.cos(dT * 0.33 + p * 1.7) * 0.8 + Math.cos(dT * 0.7 + a) * 0.2);
        const want = S.hover === n || S.selected === n ? 1 : S.lights && S.lights.has(n) ? S.level : 0;
        n.lit += (want - n.lit) * ease;
        if (Math.abs(want - n.lit) > 0.004) moving = true; else n.lit = want;
        if (S.t - n.flareAt < BLOOM || S.t - n.born < ARRIVE) moving = true;
      }
      const tie = (el, fixed) => {
        const r = el.getBoundingClientRect(), node = el.wakeNode;
        if (!node || !r.width || !S.visible(node)) return null;
        const y = clamp(r.top + r.height * (fixed ? 0.72 : 0.5), r.top + 14, r.bottom - 14) - box.top;
        // a thread fades out as its card leaves under the bar, and is gone before its start is hidden
        const k = fixed ? clamp((r.bottom - box.top - S.barBottom - 40) / 160, 0, 1) : 1;
        return y < S.barBottom + 8 || y > S.h || k <= 0 ? null : { node, x: r.right - box.left, y, fixed, k, spark: null };
      };
      S.tethers = S.narrow ? [] : [...document.querySelectorAll("[data-tether]")].map((el) => tie(el, true)).filter(Boolean);
      if (!S.narrow) for (const el of new Set([rowTether, closing && closing.row])) {
        if (!el) continue;
        const mine = closing && closing.row === el;
        // the closed row folds away at once; its spark still leaves from where the row was
        const t = mine ? { node: closing.nodes[0], x: closing.x - box.left, y: closing.y - box.top, fixed: false, k: 1 } : tie(el, false);
        if (t) { t.spark = mine ? clamp((S.t - closing.start) / SPARK, 0, 1) : null; S.tethers.push(t); }
      }
      // the note the spark lands on blooms fully; the loop's other notes only answer it
      if (closing && S.t - closing.start >= SPARK && !closing.landed) { closing.landed = true; flare(closing.nodes, closing.start + SPARK); }
      if (closing && S.t - closing.start >= SPARK + BLOOM) closing = null;
      if (S.t - S.revealAt < 1.5) moving = true;
      S.busy = !still && (moving || !!closing);
    }
    const flare = (nodes, at) => { if (!still) nodes.forEach((n, i) => { n.flareAt = at; n.flareK = i ? 0.4 : 1; }); };
    function frame() {
      pending = 0;
      const t = now(), dt = clamp(t - last, 0, 0.1);
      last = t; S.t = t;
      place(dt);
      const b = S.box, [pad, round] = S.clip;
      for (const c of [S.ctx, S.over]) { c.clearRect(0, 0, S.w, S.h); c.save(); if (c === S.over && !slab) continue; c.beginPath(); c.roundRect(b.left - pad, b.top - pad, b.w + 2 * pad, b.h + 2 * pad, round); c.clip(); }
      opt.draw(S);
      for (const c of [S.ctx, S.over]) c.restore();
      if (S.busy && frozen == null) S.redraw();
      else if (frozen == null && S.drifting() && !tick) tick = setTimeout(() => { tick = 0; S.redraw(); }, 33);
    }
    // Today breathes: a few pixels, at most 30 frames a second, only while it is seen and the pointer is elsewhere
    let tick = 0, seen = true, inBox = false;
    S.driftT = 0; S.revealAt = -9;
    S.drifting = () => !still && running && seen && !inBox && !document.hidden && document.body.classList.contains("today") && !document.body.classList.contains("map");
    new IntersectionObserver((e) => { seen = e.at(-1).isIntersecting; S.redraw(); }).observe(home);
    new MutationObserver(() => { const on = document.body.classList.contains("today"); if (on && !S.wasToday && S.all.length) S.revealAt = still ? -9 : now(); S.wasToday = on; drawNow(); }).observe(document.body, { attributes: true, attributeFilter: ["class"] });
    // one frame per change, coalesced; a hidden tab gets none
    S.redraw = () => { if (running && !pending) pending = requestAnimationFrame(frame); };

    addEventListener("resize", drawNow);
    // a layout that settles later (the demo bar, late fonts, the Today column) must draw again
    const again = new ResizeObserver(drawNow); again.observe(home); again.observe(document.body);
    document.addEventListener("visibilitychange", () => { if (!document.hidden) S.redraw(); });
    addEventListener("scroll", S.redraw, { passive: true });
    // for stills, clips and the contrast check: jump to a moment and hold it
    window.wakeSeek = (sec) => { S.t = last = sec; place(0); const b = S.box, [pad, round] = S.clip; for (const c of [S.ctx, S.over]) { c.clearRect(0, 0, S.w, S.h); c.save(); if (c === S.over && !slab) continue; c.beginPath(); c.roundRect(b.left - pad, b.top - pad, b.w + 2 * pad, b.h + 2 * pad, round); c.clip(); } opt.draw(S); for (const c of [S.ctx, S.over]) c.restore(); };
    S.pick = (x, y, reach = 20) => {
      let best = null, bd = reach;
      for (const n of S.nodes) { const d = Math.hypot(n.px - x, n.py - y); if (d < bd) { bd = d; best = n; } }
      return best;
    };
    addEventListener("pointermove", (e) => {
      const r = sharp.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, quiet = e.target.closest?.("[data-quiet], dialog, .top");
      const hover = quiet ? null : S.pick(x, y);
      S.pointer = quiet || e.pointerType === "touch" ? null : [x, y];
      const b = S.box, was = inBox; inBox = !!b && x > b.left && x < b.right && y > b.top && y < b.bottom; if (was && !inBox) S.redraw();
      if (hover !== S.hover) { S.hover = hover; opt.onHover?.(hover); S.redraw(); }
    });
    document.documentElement.addEventListener("pointerleave", () => { S.pointer = null; inBox = false; if (S.hover) { S.hover = null; opt.onHover?.(null); } S.redraw(); });

    // a row or card is hovered: light its notes, and from a list row draw a thread to the first one
    S.light = (nodes, el, level = 1) => {
      S.lights = nodes && nodes.size ? nodes : null; S.level = level;
      rowTether = S.lights && el ? el : null;
      if (el) el.wakeNode = S.lights ? [...S.lights][0] : null;
      S.redraw();
    };
    // closing a loop: a spark runs down the thread to its note and the note blooms once
    S.close = (el, nodes) => {
      const list = [...(nodes || [])];
      if (!list.length) return;
      if (el) el.wakeNode = list[0];
      const t = now();
      const r = el && el.getBoundingClientRect();
      if (!still && !S.narrow && r && r.width) closing = { row: el, nodes: list, start: t, landed: false, x: r.right, y: r.top + r.height / 2 };
      else flare(list, t);
      S.redraw();
    };
    return S;
  };
})();
