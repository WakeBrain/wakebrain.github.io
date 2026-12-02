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
    // the sun's body colour (DESIGN.md), so the pool reads warm over teal instead of olive
    T.mass = sprite(S, "oklch(74% 0.19 58)", [[0, 0.5], [0.2, 0.34], [0.45, 0.13], [0.7, 0.035], [1, 0]], 256);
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
    const grow = Math.sqrt(Math.min(Math.max(k, 0.7), 2.5));
    const radius = (n) => (n.kind === "projects" ? 5 + Math.min(n.deg, 18) * 0.12 : Math.min(4.2, (n.kind === "topic" ? 1.4 : 1.9) + Math.sqrt(n.deg) * 0.5) * [0.7, 0.9, 1][depth(n)]) * grow + (hi(n) ? 0.8 : 0);
    const born = (n) => (S.t - n.born < S.ARRIVE ? S.ease((S.t - n.born) / S.ARRIVE) : 1);
    const blooming = (n) => { const p = (S.t - n.flareAt) / S.BLOOM; return p >= 0 && p < 1 ? p : -1; };

    // 1. light with mass: a cluster that holds today's notes glows behind them
    ctx.globalCompositeOperation = "lighter";
    const small = !onMap;
    for (const p of S.nodes) {
      if (p.kind !== "projects" || muted(p) || off(p)) continue;
      const hot = p.near.filter((m) => m.heat >= 0.8 && S.visible(m) && !off(m));
      if (!hot.length) continue;
      let x = p.px, y = p.py; for (const m of hot) { x += m.px; y += m.py; } x /= hot.length + 1; y /= hot.length + 1;
      const size = (small ? 200 : 280) * (1 + 0.3 * Math.sqrt(hot.length)) * Math.min(Math.max(k, 0.6), 1.8);
      blit(ctx, T.mass, x, y, size, Math.min(0.75, 0.42 + 0.08 * hot.length) * (small ? 0.75 : 1) * (dim ? 0.35 : 1));
    }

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
      const r = radius(n) * (0.4 + 0.6 * born(n)), a = fade(n) * born(n), big = n.kind === "projects", sun = today(n);
      ctx.globalCompositeOperation = "lighter";
      if (sun) { const s = Math.min(64, 36 + 8 * Math.sqrt(n.deg)) * grow; blit(ctx, T.mass, n.px, n.py, s * 2.2, 0.3 * a); blit(ctx, T.bloom, n.px, n.py, s, a); blit(ctx, T.core, n.px, n.py, 13 * grow, a); }
      else blit(ctx, T.halo, n.px, n.py, big ? 40 : r * (d ? 7 : 9), (big ? 0.5 : [0.3, 0.36, 0.5][d]) * a * (hi(n) ? 1.5 : 1));
      const p = blooming(n);
      if (p >= 0) blit(ctx, T.bloom, n.px, n.py, r * 2 + (44 + 40 * n.flareK) * S.ease(p), n.flareK * Math.pow(1 - p, 1.4));
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = a * (hi(n) || sun ? 1 : [0.6, 0.72, 0.9][d]);
      const color = sun || p >= 0 ? T.amberHi : big || hi(n) || d === 2 ? T.ink : d === 1 ? T.ink2 : T.dot;
      ctx.beginPath(); ctx.arc(n.px, n.py, r, 0, 7);
      if (big) { ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = S.alpha(T.paper, 0.9); ctx.lineWidth = 2; ctx.stroke(); }
      else if ((muted(n) && !hi(n)) || (RING.has(n.kind) && !sun)) { ctx.strokeStyle = color; ctx.lineWidth = 1.4; ctx.stroke(); }
      else { ctx.fillStyle = color; ctx.fill(); }
      if (p >= 0) { ctx.globalAlpha = n.flareK * (1 - p); ctx.strokeStyle = T.amber; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.px, n.py, r + 3 + 20 * S.ease(p), 0, 7); ctx.stroke(); }
      if (S.selected === n || S.hover === n) { ctx.globalAlpha = S.selected === n ? 1 : 0.6; ctx.strokeStyle = T.ink; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(n.px, n.py, r + 4.5, 0, 7); ctx.stroke(); }
    }
    ctx.globalAlpha = 1;

    // labels: project names claim their space first, then threads reserve their path, then the small labels fit around both
    over.lineJoin = "round";
    const label = (n) => {
      if (off(n)) return;
      const big = n.kind === "projects", r = radius(n), title = n.title || n.label.replace(/^\d{8}-\d{6}-/, "").replace(/-\d{8}$/, ""), text = title.length > 34 ? title.slice(0, 32) + "…" : title, quiet = big && muted(n), note = quiet ? "never sent" : (big && n.today >= 2 && onMap ? `${n.today} lit today` : "");
      over.font = big ? `600 ${S.narrow ? 13 : 14}px ${T.font}` : `450 12.5px ${T.font}`; over.textAlign = "center"; over.textBaseline = "top";
      const tw = Math.max(over.measureText(text).width, note ? 72 : 0), h = (big ? 18 : 16) + (note ? 16 : 0), fit = (x) => Math.max(S.box.left + tw / 2 + 10, Math.min(S.box.right - tw / 2 - 10, x));
      // beside the point if there is room, else below, above, or on the other side
      const spots = [[fit(n.px + r + 8 + tw / 2), n.py - 8], [fit(n.px), n.py + r + 6], [fit(n.px), n.py - r - 6 - h], [fit(n.px - r - 8 - tw / 2), n.py - 8]];
      const inside = ([, y]) => y > S.box.top + 4 && y + h < S.box.bottom - 4, take = (soft) => ([x, y]) => inside([x, y]) && S.claim(x - tw / 2 - 4, y - 4, tw + 8, h + 8, soft);
      // a project is always named: if every spot crosses a dot, it takes the first that crosses no other text
      const spot = spots.find(take(false)) || (big ? spots.find(take(true)) : null);
      if (!spot) return;
      const [x, y] = spot;
      over.globalAlpha = dim && !hi(n) ? 0.6 : 1;
      over.strokeStyle = S.alpha(T.paper, 0.88); over.lineWidth = 3.5; over.strokeText(text, x, y);
      over.fillStyle = today(n) ? T.gold : big && !quiet ? T.ink : T.ink2; over.fillText(text, x, y);
      if (note) { over.font = `450 12px ${T.font}`; over.strokeText(note, x, y + 18); over.fillStyle = T.gold; over.fillText(note, x, y + 18); }
      over.globalAlpha = 1;
    };
    for (const n of S.nodes) if (!off(n)) { const r = radius(n) + 1; S.reserve(n.px - r, n.py - r, 2 * r, 2 * r, n.kind !== "projects"); }
    if (S.box.h >= 160) for (const n of S.byHeat) if (n.kind === "projects") label(n);
    for (const t of S.tethers) if (t.node.px > t.x + 50) for (let i = 1; i < 14; i++) { const [x, y] = bezier(t, i / 14); S.reserve(x - 9, y - 9, 18, 18); }
    const named = new Set(S.nodes.filter((n) => today(n) && !off(n)).sort((a, b) => b.deg - a.deg).slice(0, onMap ? 12 : 6));
    for (const n of S.byHeat) {
      if (n.kind === "projects") continue;
      const tied = S.tethers.some((t) => t.node === n && t.fixed);
      if (tied || n.lit > 0.3 || (today(n) && named.has(n)) || (onMap && !n.root && n.deg * k > 24 && n.label.length < 26)) label(n);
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
      if (t.spark != null && t.spark < 1) {
        const u = inOut(t.spark);
        for (let i = 9; i >= 1; i--) { const v = u - i * 0.022; if (v <= 0) continue; const [x, y] = bezier(t, v); blit(over, T.bloom, x, y, 34 - i * 2.4, 0.7 * (1 - i / 10)); }
        const [x, y] = bezier(t, u); blit(over, T.bloom, x, y, 52, 1); blit(over, T.core, x, y, 16, 1);
      }
    }
    over.globalCompositeOperation = "source-over"; over.globalAlpha = 1; over.lineWidth = 1;
  };
})();
