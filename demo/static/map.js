// The map is always night, and light on it means something: amber is a note touched today, its cluster glows behind it,
// a closed to-do sends one spark down its thread and the note blooms once. Older notes sit further back: smaller, fainter, softer.
window.WAKE_DRAW = (function () {
  const RING = new Set(["memories", "meetings", "briefs", "inbox"]);
  let T = null;
  addEventListener("wake-theme", () => { T = null; });
  const GAP = 7;
  const bezier = (t, u) => { const v = 1 - u, mx = t.x + (t.node.px - t.x) * 0.55, ex = t.node.px - GAP; return [v * v * v * t.x + 3 * v * v * u * mx + 3 * v * u * u * mx + u * u * u * ex, v * v * v * t.y + 3 * v * v * u * t.y + 3 * v * u * u * t.node.py + u * u * u * t.node.py]; };
  const inOut = (x) => (x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2);

  // a glow keeps one hue and fades by alpha only, so amber never turns to mud on the teal
  function sprite(S, color, stops, size = 128) {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"), h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
    for (const [o, a] of stops) gr.addColorStop(o, S.alpha(color, a));
    g.fillStyle = gr; g.fillRect(0, 0, size, size);
    return c;
  }
  function setup(S) {
    const k = S.token;
    T = { dot: k("--display-dot"), ink: k("--display-ink"), ink2: k("--display-ink-2"), paper: k("--display-paper"), amber: k("--display-accent-fill"), amberHi: k("--display-accent-hi"), gold: k("--display-accent"), font: k("--font-body") };
    T.bloom = sprite(S, T.amber, [[0, 1], [0.16, 0.62], [0.42, 0.2], [0.7, 0.05], [1, 0]]);
    T.core = sprite(S, T.ink, [[0, 1], [0.3, 0.75], [0.65, 0.12], [1, 0]], 64);
    T.halo = sprite(S, T.ink2, [[0, 0.85], [0.22, 0.34], [0.55, 0.07], [1, 0]], 64);
    T.halo2 = sprite(S, T.amberHi, [[0, 0.9], [0.25, 0.4], [0.6, 0.08], [1, 0]], 64);
    // the sun's body colour (DESIGN.md), so the warmth reads amber over teal instead of olive
    const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true });
    c.fillStyle = "oklch(74% 0.19 58)"; c.fillRect(0, 0, 1, 1); T.warm = c.getImageData(0, 0, 1, 1).data;
  }
  // today's warmth is one field: lit notes splat into a coarse grid, tone-mapped once, so 110 notes glow no brighter than the cap
  let F = null;
  function warmth(S, ctx, list, sigma, cap) {
    const b = S.box, cell = 6, w = Math.ceil(b.w / cell) + 1, h = Math.ceil(b.h / cell) + 1;
    if (!F || F.w !== w || F.h !== h) { const c = document.createElement("canvas"); c.width = w; c.height = h; const g = c.getContext("2d"); F = { c, g, w, h, v: new Float32Array(w * h), img: g.createImageData(w, h) }; }
    const v = F.v, d = F.img.data, sc = sigma / cell, R = Math.ceil(sc * 3), inv = 1 / (2 * sc * sc), edge = 1 / (R * R);
    v.fill(0);
    for (const [n, k] of list) {
      const gx = (n.px - b.left) / cell, gy = (n.py - b.top) / cell;
      for (let y = Math.max(0, Math.floor(gy - R)), y1 = Math.min(h - 1, Math.ceil(gy + R)); y <= y1; y++)
        for (let x = Math.max(0, Math.floor(gx - R)), x1 = Math.min(w - 1, Math.ceil(gx + R)); x <= x1; x++) { const q = (x - gx) ** 2 + (y - gy) ** 2, f = 1 - q * edge; if (f > 0) v[y * w + x] += k * Math.exp(-q * inv) * f * f; }
    }
    const [r, g, bl] = T.warm;
    for (let i = 0, j = 0; i < v.length; i++, j += 4) { d[j] = r; d[j + 1] = g; d[j + 2] = bl; d[j + 3] = 255 * cap * (1 - Math.exp(-v[i] * 0.8)); }
    F.g.putImageData(F.img, 0, 0);
    ctx.imageSmoothingEnabled = true; ctx.globalAlpha = 1;
    ctx.drawImage(F.c, b.left, b.top, w * cell, h * cell);
  }

  return function (S) {
    const { ctx, over } = S, page = document.body.classList, onMap = page.contains("map"), k = S.view.k;
    if (!T) setup(S);
    const blit = (c, img, x, y, s, a) => { if (a <= 0.004 || s <= 0) return; c.globalAlpha = Math.min(1, a); c.drawImage(img, x - s / 2, y - s / 2, s, s); };
    // a project the owner never sends stays unlit; it still answers when a row or chip points at it
    const dark = window.wakeNeverSend || new Set(), muted = (n) => n.kind === "projects" && dark.has(n.label);
    const today = (n) => n.heat >= 0.8 && n.kind !== "projects" && !muted(n), hi = (n) => n.lit > 0.5 || S.selected === n, lit = (n) => today(n) || hi(n);
    const dim = onMap && S.dim, fade = (n) => (dim && !hi(n) ? 0.2 : 1);
    // the text column on Today is left of the box: nothing is drawn under it
    const off = (n) => n.px < S.box.left;
    const depth = (n) => (n.kind === "projects" || lit(n) || n.heat >= 0.4 ? 2 : n.heat >= 0.2 || n.deg >= 3 ? 1 : 0);
    const grow = Math.sqrt(Math.min(Math.max(k, 0.7), 2.5)) * (S.fitK || 1);
    const radius = (n) => (n.kind === "projects" ? 5 + Math.min(n.deg, 18) * 0.12 : Math.min(4.2, (n.kind === "topic" ? 1.4 : 1.9) + Math.sqrt(n.deg) * 0.5) * [0.7, 0.9, 1][depth(n)]) * grow + (hi(n) ? 0.8 : 0);
    const born = (n) => (S.t - n.born < S.ARRIVE ? S.ease((S.t - n.born) / S.ARRIVE) : 1);
    const blooming = (n) => { const p = (S.t - n.flareAt) / S.BLOOM; return p >= 0 && p < 1 ? p : -1; };

    // 1. light with mass: today's notes warm their part of the map, one capped field
    const suns = S.nodes.filter((n) => today(n) && !off(n)).sort((a, b) => a.seed - b.seed), many = suns.length;
    // they light one by one when Today opens, all within about a second
    const step = Math.min(0.06, 1 / Math.max(many, 1)), rank = new Map(suns.map((n, i) => [n, i]));
    const shown = (n) => (S.still || !page.contains("today") ? 1 : S.ease((S.t - S.revealAt - rank.get(n) * step) / 0.2));
    const litK = Math.max(0.6, Math.min(1, 1 - (many - 24) / 200)) * (S.box.h < 320 ? 0.75 : 1);
    // on a small panel the points step back so the cluster is not the brightest thing on the page
    const small = 0.5 + 0.5 * (S.fitK || 1);
    // today's notes twinkle out of step while Today breathes; the clock stops when the drift does
    const live = page.contains("today") && !onMap && !S.still, tw = (n) => (live ? 0.74 + 0.26 * Math.sin(S.driftT * 1.7 + n.seed * 40) : 1);
    ctx.globalCompositeOperation = "lighter";
    // the wash follows the lit notes' own spread and gets fainter per note as more are lit, so a big cluster is a soft glow, not a disc
    if (many) warmth(S, ctx, suns.map((n) => [n, shown(n) * Math.min(1, 2.5 / Math.sqrt(many))]), (onMap ? 30 : 22) * Math.max(0.7, 1.1 - many / 300) * Math.sqrt(Math.min(Math.max(k, 0.6), 2)) * (S.fitK || 1), (onMap ? 0.5 : 0.42) * small * (dim ? 0.35 : 1));

    // 2. links: faint, warmer next to today's notes, brighter around what you point at
    ctx.globalCompositeOperation = "source-over"; ctx.lineWidth = 1;
    const groups = [[], [], [], []];
    for (const l of S.links) {
      if (off(l.a) || off(l.b)) continue;
      groups[hi(l.a) && hi(l.b) ? 3 : today(l.a) || today(l.b) ? 2 : depth(l.a) && depth(l.b) ? 1 : 0].push(l);
    }
    const thin = Math.max(0.45, Math.min(1, 260 / (S.links.length || 1)));
    const styles = [[T.ink2, 0.07 * thin], [T.ink2, 0.14 * thin], [T.amber, 0.3 * Math.max(thin, 0.7)], [T.ink, 0.55]];
    groups.forEach((g, i) => {
      if (!g.length) return;
      ctx.beginPath(); for (const l of g) { ctx.moveTo(l.a.px, l.a.py); ctx.lineTo(l.b.px, l.b.py); }
      ctx.globalAlpha = dim && i < 3 ? 0.3 : 1; ctx.strokeStyle = S.alpha(styles[i][0], styles[i][1]); ctx.stroke();
    });
    ctx.globalAlpha = 1;

    // 3. notes, far to near; lit ones last so their bloom sits on top
    const order = [[], [], [], []];
    for (const n of S.nodes) if (!off(n)) order[today(n) ? 3 : depth(n)].push(n);
    for (const [d, list] of order.entries()) for (const n of list) {
      const sun = today(n) && shown(n) > 0.5, r = radius(n) * (0.4 + 0.6 * born(n)) * (sun ? 0.8 + 0.2 * litK : 1), a = fade(n) * born(n) * (hi(n) ? 1 : small), big = n.kind === "projects";
      // a lit note is a point with a tight halo; halos lay over each other instead of adding up
      if (sun) { ctx.globalCompositeOperation = "source-over"; blit(ctx, T.halo2, n.px, n.py, (10 + 2 * r) * litK * grow * (0.85 + 0.3 * tw(n)), 0.55 * a * shown(n) * tw(n)); }
      else { ctx.globalCompositeOperation = "lighter"; blit(ctx, T.halo, n.px, n.py, big ? 40 : r * (d ? 7 : 9), (big ? 0.5 : [0.3, 0.36, 0.5][d]) * a * (hi(n) ? 1.5 : 1)); }
      ctx.globalCompositeOperation = "lighter";
      const p = blooming(n);
      if (p >= 0) blit(ctx, T.bloom, n.px, n.py, r * 2 + (44 + 40 * n.flareK) * S.ease(p), n.flareK * Math.pow(1 - p, 1.4));
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = a * (hi(n) || sun ? 1 : [0.6, 0.72, 0.9][d]);
      const color = sun || p >= 0 ? T.amberHi : big || hi(n) || d === 2 ? T.ink : d === 1 ? T.ink2 : T.dot;
      ctx.beginPath(); ctx.arc(n.px, n.py, r, 0, 7);
      if (big) { ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = S.alpha(T.paper, 0.9); ctx.lineWidth = 2 * (S.fitK || 1) ** 2; ctx.stroke(); }
      else if ((muted(n) && !hi(n)) || (RING.has(n.kind) && !sun)) { ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke(); }
      else { ctx.fillStyle = color; ctx.fill(); }
      if (p >= 0) { ctx.globalAlpha = n.flareK * (1 - p); ctx.strokeStyle = T.amber; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.px, n.py, r + 3 + 20 * S.ease(p), 0, 7); ctx.stroke(); }
      if (S.selected === n || S.hover === n) { ctx.globalAlpha = S.selected === n ? 1 : 0.6; ctx.strokeStyle = T.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.px, n.py, r + 4.5, 0, 7); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;

    // labels: project names claim their space first, then threads reserve their path, then the small labels fit around both
    over.lineJoin = "round";
    const label = (n, must) => {
      if (off(n) || S.labels.some((b) => b.n === n)) return;
      const big = n.kind === "projects", r = radius(n), title = n.title || n.label.replace(/^\d{8}-\d{6}-/, "").replace(/-\d{8}$/, ""), text = title.length > 34 ? title.slice(0, 32) + "…" : title, quiet = big && muted(n), note = quiet ? "never sent" : (big && n.today >= 2 && onMap ? `${n.today} lit today` : "");
      over.font = big ? `600 ${S.narrow ? 13 : 14}px ${T.font}` : `450 12.5px ${T.font}`; over.textAlign = "center"; over.textBaseline = "top";
      const tw = Math.max(over.measureText(text).width, note ? 72 : 0), h = (big ? 18 : 16) + (note ? 16 : 0), fit = (x) => Math.max(S.box.left + tw / 2 + 24, Math.min(S.box.right - tw / 2 - 24, x));
      // beside the point if there is room, else below, above, or on the other side
      const spots = [[fit(n.px + r + 8 + tw / 2), n.py - 8], [fit(n.px), n.py + r + 6], [fit(n.px), n.py - r - 6 - h], [fit(n.px - r - 8 - tw / 2), n.py - 8]];
      // every label sits on a dark pill at least 16px inside the box
      const inside = ([, y]) => y - 3 > S.box.top + 17 && y + h < S.box.bottom - 17, take = (soft) => ([x, y]) => inside([x, y]) && S.claim(x - tw / 2 - 9, y - 5, tw + 18, h + 6, soft);
      // a project is always named: if every spot crosses a dot, it takes the first that crosses no other text
      const spot = spots.find(take(false)) || (big ? spots.find(take(true)) : null) || (must ? spots.find(inside) : null);
      if (!spot) return;
      const [x, y] = spot;
      over.globalAlpha = dim && !hi(n) ? 0.6 : 1;
      const pill = [x - tw / 2 - 7, y - 3, tw + 14, h + 2];
      pill.n = n; S.labels.push(pill); S.reserve(x - tw / 2 - 9, y - 5, tw + 18, h + 6);
      over.fillStyle = S.alpha(T.paper, 0.9); over.beginPath(); over.roundRect(...pill, 9); over.fill();
      over.fillStyle = today(n) ? T.gold : big && !quiet ? T.ink : T.ink2; over.fillText(text, x, y);
      if (note) { over.font = `450 12px ${T.font}`; over.fillStyle = T.gold; over.fillText(note, x, y + 17); }
      over.globalAlpha = 1;
    };
    for (const n of S.nodes) if (!off(n)) { const r = radius(n) + 1; S.reserve(n.px - r, n.py - r, 2 * r, 2 * r, n.kind !== "projects"); }
    // a dense map names fewer notes
    const dense = S.nodes.length > 250;
    // the project holding most of today's notes is always named, even on a phone
    const top = S.nodes.filter((n) => n.kind === "projects" && n.today && !muted(n)).sort((a, b) => b.today - a.today)[0];
    if (top) label(top, true);
    if (S.box.h >= 160) S.byHeat.filter((n) => n.kind === "projects").slice(0, dense && !onMap ? 14 : 99).forEach((n) => label(n));
    for (const t of S.tethers) if (t.node.px > t.x + 50) for (let i = 1; i < 14; i++) { const [x, y] = bezier(t, i / 14); S.reserve(x - 9, y - 9, 18, 18); }
    const named = new Set(S.nodes.filter((n) => today(n) && !off(n)).sort((a, b) => b.deg - a.deg).slice(0, (onMap ? 12 : 6) / (dense ? 2 : 1)));
    for (const n of S.byHeat) {
      if (n.kind === "projects") continue;
      const tied = S.tethers.some((t) => t.node === n && t.fixed);
      if (tied || n.lit > 0.3 || (today(n) && named.has(n)) || (onMap && !n.root && n.deg * k > (dense ? 48 : 24) && n.label.length < 26)) label(n);
    }

    // the thread from a to-do to the note it is about; closing the to-do sends one spark down it
    over.globalCompositeOperation = "lighter";
    for (const t of S.tethers) {
      const n = t.node, g = (t.fixed ? 1 : Math.max(n.lit, t.spark != null ? 1 : 0)) * t.k;
      if (g <= 0.02 || n.px < t.x + 50 || off(n)) continue;
      const mx = t.x + (n.px - t.x) * 0.55;
      over.beginPath(); over.moveTo(t.x, t.y); over.bezierCurveTo(mx, t.y, mx, n.py, n.px - GAP, n.py);
      over.globalAlpha = 1;
      over.lineWidth = 6; over.strokeStyle = S.alpha(T.amber, 0.12 * g); over.stroke();
      over.lineWidth = 1.5; over.strokeStyle = S.alpha(T.amber, 0.85 * g); over.stroke();
      // every few seconds a faint glint runs from the next to-do to its note
      const ph = (S.driftT % 5) / 1.8;
      if (t.fixed && live && ph < 1) { const [x, y] = bezier(t, inOut(ph)); blit(over, T.bloom, x, y, 26, 0.55 * Math.sin(Math.PI * ph) * g); }
      if (t.spark != null && t.spark < 1) {
        const u = inOut(t.spark);
        for (let i = 9; i >= 1; i--) { const v = u - i * 0.022; if (v <= 0) continue; const [x, y] = bezier(t, v); blit(over, T.bloom, x, y, 34 - i * 2.4, 0.7 * (1 - i / 10)); }
        const [x, y] = bezier(t, u); blit(over, T.bloom, x, y, 52, 1); blit(over, T.core, x, y, 16, 1);
      }
    }
    over.globalCompositeOperation = "source-over"; over.globalAlpha = 1; over.lineWidth = 1;
  };
})();
