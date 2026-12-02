// The map field: one canvas behind the hero and the story. Notes in five projects; what changed today is lit.
(() => {
  const canvas = document.getElementById("field");
  if (!canvas) return;
  const out = canvas.getContext("2d"), layer = document.createElement("canvas"), lctx = layer.getContext("2d");
  let ctx = out;
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 900px)");
  const $ = (s) => document.querySelector(s);
  const mapEl = canvas.parentElement, hero = $(".hero"), anchor = $("#anchor"), story = $("#story") || $("#app"), stage = $("#stage"), steps = $(".stage .steps"), headEl = story.querySelector(".story-head");
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
  const ease = (t) => 1 - Math.pow(1 - clamp(t), 3);
  const T = { s1: 600, beam: 700, bloom: 1650 };

  // world: the "Pricing page" note in checkout is at 0,0
  let seed = 11;
  const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const projects = [
    { name: "checkout", x: -10, y: 0, r: 120, n: 58, lit: 4, lab: [-60, -92] },
    { name: "invoicer", x: -330, y: 20, r: 100, n: 46, lit: 1 },
    { name: "website", x: 380, y: -480, r: 115, n: 50, lit: 0, lab: [-30, 95] },
    { name: "dotfiles", x: 330, y: 40, r: 85, n: 34, lit: 1 },
    { name: "field-notes", x: 300, y: -210, r: 95, n: 40, lit: 1 },
  ];
  const P = Object.fromEntries(projects.map((p) => [p.name, p]));
  const notes = [];
  for (const p of projects) {
    for (let i = 0; i < p.n; i++) {
      const a = rnd() * Math.PI * 2, d = Math.pow(rnd(), 0.7) * p.r, roll = rnd();
      notes.push({ p, x: p.x + Math.cos(a) * d * 1.3, y: p.y + Math.sin(a) * d * 0.85, layer: roll < 0.2 ? 0 : roll < 0.9 ? 1 : 2, size: 1 + rnd() * 1.6, lit: 0, ph: rnd() * 6.28 });
    }
    const mids = notes.filter((n) => n.p === p && n.layer === 1);
    for (let i = 0; i < p.lit; i++) mids[(i * 7 + 3) % mids.length].lit = 0.6 + rnd() * 0.4;
  }
  for (let i = 0; i < 48; i++) notes.push({ p: null, x: -900 + rnd() * 1700, y: -800 + rnd() * 1200, layer: 0, size: 0.7 + rnd(), lit: 0, ph: rnd() * 6.28 });
  const add = (id, p, x, y) => { const n = { id, p, x, y, layer: 1, size: 2.6, lit: 0, ph: 0 }; notes.push(n); return n; };
  const pricing = add("pricing", P.checkout, 0, 0);
  const promise = add("promise", P.website, 350, -500);
  add("inv", P.invoicer, -300, 0);
  const agent = { x: -250, y: -180 };

  const links = [];
  for (const p of projects) {
    const mids = notes.filter((n) => n.p === p && n.layer === 1);
    for (const a of mids) {
      const near = mids.filter((b) => b !== a).sort((b, c) => Math.hypot(b.x - a.x, b.y - a.y) - Math.hypot(c.x - a.x, c.y - a.y)).slice(0, 2);
      for (const b of near) if (!links.some((l) => l[0] === b && l[1] === a)) links.push([a, b]);
    }
  }
  const nbrs = new Set(links.filter((l) => l[0] === pricing || l[1] === pricing).flat());
  nbrs.delete(pricing);
  const cross = [[P.checkout, P["field-notes"]], [P.checkout, P.invoicer], [P["field-notes"], P.website], [P.checkout, P.dotfiles]];

  const sprite = (rgb, stops, size = 128) => {
    const c = document.createElement("canvas"); c.width = c.height = size;
    const g = c.getContext("2d"), h = size / 2, gr = g.createRadialGradient(h, h, 0, h, h, h);
    for (const [o, a] of stops) gr.addColorStop(o, typeof a === "string" ? a : `rgba(${rgb},${a})`);
    g.fillStyle = gr; g.fillRect(0, 0, size, size); return c;
  };
  const soft = [[0, 1], [0.2, 0.55], [0.5, 0.14], [1, 0]];
  const S = {
    warm: sprite("255,178,69", soft), cool: sprite("107,235,209", soft), pale: sprite("190,223,225", soft),
    core: sprite("255,236,200", [[0, 1], [0.3, 0.6], [1, 0]]),
    disc: sprite("170,215,220", [[0, 0.55], [0.6, 0.42], [0.8, 0.12], [1, 0]]),
    mass: sprite("", [[0, "rgba(255,190,110,0.5)"], [0.18, "rgba(225,170,100,0.3)"], [0.45, "rgba(40,165,160,0.16)"], [0.75, "rgba(25,120,125,0.05)"], [1, "rgba(20,90,100,0)"]], 256),
  };
  function makeSun(w, h) {
    const c = document.createElement("canvas"); c.width = Math.round(w); c.height = Math.round(h);
    const g = c.getContext("2d"), R = w / 2;
    g.setTransform(1, 0, 0, h / w, 0, 0);
    const gr = g.createRadialGradient(R, R, 0, R, R, R);
    for (const [o, col] of [[0, "253,209,118,1"], [0.09, "247,174,12,1"], [0.24, "239,140,0,1"], [0.34, "230,118,0,1"], [0.47, "183,76,0,0.95"], [0.58, "145,57,8,0.85"], [0.74, "70,25,6,0.6"], [0.86, "38,15,3,0.3"], [1, "38,15,3,0"]]) gr.addColorStop(o, `rgba(${col})`);
    g.fillStyle = gr; g.fillRect(0, 0, w, w);
    const img = g.getImageData(0, 0, c.width, c.height), d = img.data;
    for (let i = 0; i < d.length; i += 4) { const n = (Math.random() - 0.5) * 22; d[i] += n; d[i + 1] += n; d[i + 2] += n; }
    g.putImageData(img, 0, 0);
    return c;
  }
  const blit = (img, x, y, s, a) => { if (a <= 0.003) return; ctx.globalAlpha = Math.min(1, a); ctx.drawImage(img, x - s / 2, y - s / 2, s, s); };

  let sun = null, sunImg = null, pane = null, box = null, avoid = [], drawn = false, W = 0, H = 0, dpr = 1, mode = "", heroCam = null, pinStart = 0, pinEnd = 1, t0 = -1;
  const pinned = () => !calm.matches && wide.matches && document.documentElement.classList.contains("js");
  function measure() {
    mode = pinned() ? "pin" : "flow";
    headEl.style.opacity = "";
    const hh = hero.offsetHeight;
    mapEl.style.height = mode === "flow" ? hh + "px" : "";
    W = mapEl.clientWidth; H = mode === "flow" ? hh : mapEl.clientHeight;
    dpr = Math.min(2, devicePixelRatio || 1);
    canvas.width = layer.width = Math.round(W * dpr); canvas.height = layer.height = Math.round(H * dpr);
    const r = anchor.getBoundingClientRect();
    heroCam = { x: 0, y: 0, z: 0.62, ax: r.left, ay: r.top + scrollY, gx: P.checkout.x, gy: P.checkout.y, gs: 0.55 };
    const wr = $(".win").getBoundingClientRect(), pr = $("#mappane").getBoundingClientRect();
    const sw = Math.round(Math.max(700, Math.min(1100, W * 0.8))), sh = Math.round(sw * (wide.matches ? 0.38 : 0.5));
    if (!sunImg || sunImg.width !== sw || sunImg.height !== sh) sunImg = makeSun(sw, sh);
    sun = { x: wr.left + wr.width / 2, y: wr.top + scrollY + 30, w: sw, h: sh };
    pane = { x: pr.left, y: pr.top + scrollY, w: pr.width, h: Math.min(pr.height, hero.offsetTop + hero.offsetHeight - pr.top - scrollY) };
    const head = story.querySelector(".story-head");
    pinStart = story.offsetTop + head.offsetHeight;
    pinEnd = story.offsetTop + story.offsetHeight - innerHeight;
    avoid = [];
    if (steps && mode === "pin") {
      const sr = steps.getBoundingClientRect(), hr = head.querySelector("h2").getBoundingClientRect();
      avoid.push({ l: sr.left - 8, r: sr.right + 8, t: H / 2 - sr.height * 0.44 - 8, b: H / 2 + sr.height * 0.56 + 8 }, { l: hr.left - 8, r: hr.right + 8, t: 0, b: 76 + head.offsetHeight + 8 });
    }
    layoutBeams();
  }
  const cams = () => [
    { x: promise.x - 40, y: promise.y + 40, z: 1.05, ax: W * 0.64, ay: H * 0.44, gx: P.website.x, gy: P.website.y, gs: 1 },
    { x: pricing.x - 70, y: pricing.y + 30, z: 1.05, ax: W * 0.64, ay: H * 0.42, gx: P.checkout.x, gy: P.checkout.y, gs: 1 },
    { x: (promise.x + pricing.x) / 2, y: (promise.y + pricing.y) / 2, z: 0.62, ax: W * 0.66, ay: H * 0.44, gx: promise.x - 60, gy: promise.y + 80, gs: 1 },
  ];
  const mix = (a, b, t) => Object.fromEntries(Object.keys(a).map((k) => [k, lerp(a[k], b[k], t)]));
  const camAt = (sy) => ({ ...heroCam, ay: heroCam.ay - sy });
  const project = (n, cam, f = 1) => ({ x: cam.ax + (n.x - cam.x) * cam.z * f, y: cam.ay + (n.y - cam.y) * cam.z * f });
  const F = [0.8, 1, 1.22];
  const jobT = () => (t0 < 0 ? Infinity : performance.now() - t0);

  // svg beams from the agent chips into the map
  const svgNS = "http://www.w3.org/2000/svg", beams = {};
  function buildBeam(g, d) {
    g.innerHTML = "";
    const mk = (cls, attrs, tag = "path") => { const e = document.createElementNS(svgNS, tag); e.setAttribute("class", cls); for (const k in attrs) e.setAttribute(k, attrs[k]); g.appendChild(e); return e; };
    const base = mk("base", { d });
    const segs = [[260, 0.1, 3], [170, 0.16, 2.4], [100, 0.26, 2], [50, 0.5, 1.8], [18, 1, 1.8]].map(([len, op, w]) => { const e = mk("seg", { d, "stroke-opacity": op, "stroke-width": w }); e._len = len; return e; });
    const halo = mk("halo", { r: 14, cx: -99, cy: -99 }, "circle"), head = mk("head", { r: 3.2, cx: -99, cy: -99 }, "circle");
    return { g, base, segs, halo, head, L: base.getTotalLength() };
  }
  function layoutBeams() {
    const box = $("#beams"); if (!box || getComputedStyle(box).display === "none") { beams.claude = null; return; }
    const jr = box.getBoundingClientRect(), c = $(".term").getBoundingClientRect(), a = anchor.getBoundingClientRect(), w = $(".win").getBoundingClientRect();
    const x1 = c.right - jr.left - 2, y1 = c.top + 46 - jr.top, x2 = a.left - jr.left, y2 = a.top - jr.top;
    beams.claude = buildBeam($("#beam-claude"), `M${x1.toFixed(1)} ${y1.toFixed(1)} C${(x1 + 140).toFixed(1)} ${(w.top - jr.top - 50).toFixed(1)} ${(x2 - 120).toFixed(1)} ${(w.top - jr.top - 60).toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}`);
  }
  function drawBeam(b, p, fade) {
    if (!b) return;
    b.g.style.opacity = p <= 0 ? 0 : 1 - fade;
    if (p <= 0 || fade >= 1) return;
    const h = ease(p) * b.L;
    for (const s of b.segs) { s.setAttribute("stroke-dasharray", `${s._len} ${b.L * 2}`); s.setAttribute("stroke-dashoffset", (s._len - h).toFixed(1)); }
    const pt = b.base.getPointAtLength(h);
    for (const c of [b.head, b.halo]) { c.setAttribute("cx", pt.x.toFixed(1)); c.setAttribute("cy", pt.y.toFixed(1)); }
  }

  function state() {
    const sy = mode === "pin" ? scrollY : 0, t = jobT();
    const st = { cam: camAt(sy), s: -1, pricingAlpha: 1, pricingLit: smooth(T.bloom, T.bloom + 400, t), story: 0, warm: 0 };
    st.boost = t === Infinity ? 0 : smooth(T.bloom, T.bloom + 300, t) * (1 - smooth(T.bloom + 700, T.bloom + 2400, t));
    if (mode !== "pin") return st;
    const [c1, c2, c3] = cams();
    if (sy < pinStart) {
      const u = sy / pinStart, b = smooth(0.3, 1, u);
      st.cam = mix(camAt(sy), c1, b);
      st.pricingAlpha = 1 - smooth(0.55, 0.9, u);
      st.story = smooth(0.5, 1, u);
      return st;
    }
    const s = clamp((sy - pinStart) / Math.max(1, pinEnd - pinStart));
    st.s = s; st.story = 1;
    st.cam = s < 0.28 ? c1 : s < 0.4 ? mix(c1, c2, smooth(0.28, 0.4, s)) : s < 0.6 ? c2 : s < 0.74 ? mix(c2, c3, smooth(0.6, 0.74, s)) : c3;
    st.pricingAlpha = smooth(0.47, 0.5, s);
    st.pricingLit = smooth(0.48, 0.52, s);
    st.boost = smooth(0.48, 0.51, s) * (1 - smooth(0.54, 0.6, s));
    st.ring = smooth(0.02, 0.09, s);
    st.ringFill = smooth(0.84, 0.88, s);
    st.beam = clamp((s - 0.41) / 0.07);
    st.beamFade = smooth(0.5, 0.56, s);
    st.commit = smooth(0.48, 0.51, s);
    st.thread = smooth(0.75, 0.85, s);
    st.warm = smooth(0.8, 0.95, s);
    return st;
  }

  const MONO = '500 12px "Geist Mono", ui-monospace, monospace';
  function label(text, x, y, color, st) {
    ctx.font = MONO; const w = ctx.measureText(text).width + 12, l = x - 6, t = y - 10, b = box || { x: 8, y: 84, w: W - 16, h: H - 92 };
    if (l < b.x || l + w > b.x + b.w || t < b.y || t + 20 > b.y + b.h) return;
    if (st.story > 0.5 && avoid.some((r) => l + w > r.l && l < r.r && t + 20 > r.t && t < r.b)) return;
    ctx.globalCompositeOperation = "source-over";
    ctx.fillStyle = "rgba(5,20,22,0.82)"; ctx.beginPath(); ctx.roundRect(l, t, w, 20, 10); ctx.fill();
    ctx.fillStyle = color; ctx.fillText(text, x, y + 0.5);
  }

  function draw(now) {
    const st = state(), cam = st.cam, time = calm.matches ? 0 : now / 1000;
    ctx = out;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    const sy = mode === "pin" ? scrollY : 0, heroK = 1 - st.story;
    if (sun && heroK > 0.01) { ctx.globalAlpha = heroK; ctx.drawImage(sunImg, sun.x - sun.w / 2, sun.y - sy - sun.h / 2, sun.w, sun.h); }
    if (st.warm > 0) { const w = W * 1.15, h = w * 0.38; ctx.globalAlpha = st.warm * 0.6; ctx.drawImage(sunImg, W * 0.64 - w / 2, H - h * 0.4, w, h); }
    const inPane = pane && heroK > 0.01;
    box = inPane && heroK > 0.5 ? { x: pane.x + 4, y: Math.max(84, pane.y - sy + 4), w: pane.w - 8, h: pane.h - 8 } : null;
    if (inPane) { ctx.globalAlpha = heroK; ctx.fillStyle = "rgb(5,22,24)"; ctx.fillRect(pane.x, pane.y - sy, pane.w, pane.h); }
    ctx = lctx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);
    ctx.globalCompositeOperation = "lighter";
    const g = project({ x: cam.gx, y: cam.gy }, cam);
    blit(S.mass, g.x, g.y, lerp(460, Math.max(760, 1300 * cam.z), st.story), cam.gs * (0.8 + 0.25 * st.pricingLit));

    const drift = (layer, ph) => (layer === 1 ? [0, 0] : [Math.sin(time * 0.05 + ph) * (layer ? 9 : 5), Math.cos(time * 0.04 + ph) * (layer ? 7 : 4)]);
    const pos = new Map();
    for (const n of notes) { const p = project(n, cam, F[n.layer]), d = drift(n.layer, n.ph); p.x += d[0]; p.y += d[1]; pos.set(n, p); }
    const on = (p, m = 80) => p.x > -m && p.x < W + m && p.y > -m && p.y < H + m;

    for (const n of notes) if (n.layer === 0) { const p = pos.get(n); if (on(p)) blit(S.pale, p.x, p.y, (5 + n.size * 3) * cam.z, 0.24); }

    ctx.globalCompositeOperation = "source-over";
    ctx.lineWidth = 1;
    for (const [a, b] of links) {
      const pa = pos.get(a), pb = pos.get(b); if (!on(pa) && !on(pb)) continue;
      const hot = a === pricing || b === pricing ? st.pricingAlpha : 0, nb = nbrs.has(a) || nbrs.has(b) ? st.boost : 0;
      ctx.strokeStyle = hot ? `rgba(255,190,100,${(0.14 + 0.4 * st.pricingLit) * hot})` : `rgba(160,215,215,${0.16 + nb * 0.3})`;
      ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke();
    }
    ctx.setLineDash([2, 5]); ctx.strokeStyle = "rgba(160,215,215,0.1)";
    for (const [a, b] of cross) { const pa = project(a, cam), pb = project(b, cam); ctx.beginPath(); ctx.moveTo(pa.x, pa.y); ctx.lineTo(pb.x, pb.y); ctx.stroke(); }
    ctx.setLineDash([]);

    ctx.globalCompositeOperation = "lighter";
    for (const n of notes) {
      if (n.layer !== 1) continue;
      const p = pos.get(n); if (!on(p)) continue;
      let alpha = 1, lit = n.lit;
      const boost = nbrs.has(n) ? st.boost : 0;
      if (n === pricing) { alpha = st.pricingAlpha; lit = st.pricingLit; }
      if (n === promise) { lit = 0; alpha = 0.9; }
      const z = Math.max(0.7, cam.z);
      if (lit > 0) { blit(S.warm, p.x, p.y, (n === pricing ? 80 + 40 * st.boost : 22 + lit * 30) * z, lit * alpha * 0.95); blit(S.core, p.x, p.y, 12 * z, lit * alpha); }
      if (boost > 0) blit(S.warm, p.x, p.y, 30, boost * 0.7);
      ctx.globalAlpha = alpha * (0.62 + 0.38 * Math.max(lit, boost));
      ctx.fillStyle = lit > 0.3 ? "rgb(255,226,170)" : "rgb(200,230,230)";
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(0.9, n.size * cam.z), 0, 6.283); ctx.fill();
    }
    for (const n of notes) if (n.layer === 2) { const p = pos.get(n); if (on(p, 120)) blit(S.disc, p.x, p.y, (24 + n.size * 20) * cam.z, n.lit ? 0.2 : 0.1); }

    ctx.globalCompositeOperation = "source-over";
    ctx.textBaseline = "middle";
    for (const p of projects) {
      const c = project(p, cam);
      if (!on(c, 20)) continue;
      ctx.globalAlpha = 1; ctx.fillStyle = "rgb(240,246,242)";
      ctx.beginPath(); ctx.arc(c.x, c.y, 4.5 * Math.max(0.75, cam.z), 0, 6.283); ctx.fill();
      ctx.strokeStyle = "rgba(15,40,42,0.9)"; ctx.lineWidth = 2; ctx.stroke();
      const lx = p.lab ? c.x + p.lab[0] * cam.z : c.x + 10, ly = p.lab ? c.y + p.lab[1] * cam.z : c.y - 14;
      label(p.name, lx, ly, "rgba(232,242,238,0.95)", st);
    }
    if (st.s < 0 && st.pricingLit > 0.2) {
      const pp = pos.get(pricing); ctx.globalAlpha = st.pricingLit * st.pricingAlpha;
      label("Pricing page", pp.x + 14, pp.y - 14, "rgb(255,214,150)", st);
    }
    if (st.s >= 0) marks(st, pos, cam);
    ctx = out;
    ctx.globalCompositeOperation = "source-over";
    if (inPane) {
      ctx.save(); ctx.globalAlpha = heroK; ctx.beginPath(); ctx.rect(pane.x, pane.y - sy, pane.w, pane.h); ctx.clip(); ctx.drawImage(layer, 0, 0, W, H); ctx.restore();
    }
    if (!inPane || st.story > 0) { ctx.globalAlpha = inPane ? st.story : 1; ctx.drawImage(layer, 0, 0, W, H); }
    ctx.globalAlpha = 1;
    beamsFrame();
  }

  function marks(st, pos, cam) {
    const pr = pos.get(promise), pp = pos.get(pricing);
    if (st.thread > 0) {
      const mx = (pr.x + pp.x) / 2 - 80, my = (pr.y + pp.y) / 2 - 40, N = 60, upto = Math.round(N * st.thread);
      const at = (i) => { const t = i / N, a = 1 - t; return [a * a * pr.x + 2 * a * t * mx + t * t * pp.x, a * a * pr.y + 2 * a * t * my + t * t * pp.y]; };
      ctx.globalCompositeOperation = "lighter";
      for (const [w, al] of [[6, 0.14], [1.8, 0.95]]) {
        ctx.lineWidth = w; ctx.strokeStyle = `rgba(255,186,90,${al})`; ctx.globalAlpha = 1;
        ctx.beginPath(); for (let i = 0; i <= upto; i++) { const [x, y] = at(i); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); } ctx.stroke();
      }
      if (st.thread < 1) { const [x, y] = at(upto); blit(S.warm, x, y, 46, 1); blit(S.core, x, y, 12, 1); }
      ctx.globalCompositeOperation = "source-over";
    }
    if (st.ring > 0) {
      const R = 11 * st.ring;
      if (st.ringFill > 0) { ctx.globalCompositeOperation = "lighter"; blit(S.warm, pr.x, pr.y, 80 * st.ringFill, st.ringFill); ctx.globalCompositeOperation = "source-over"; }
      ctx.globalAlpha = st.ring; ctx.lineWidth = 2; ctx.strokeStyle = "rgb(255,186,90)";
      ctx.beginPath(); ctx.arc(pr.x, pr.y, R, 0, 6.283); ctx.stroke();
      if (st.ringFill > 0) { ctx.globalAlpha = st.ringFill; ctx.fillStyle = "rgb(255,196,110)"; ctx.beginPath(); ctx.arc(pr.x, pr.y, R - 1, 0, 6.283); ctx.fill(); }
      ctx.globalAlpha = st.ring;
      label("to-do · Add the pricing page", pr.x + 20, pr.y, "rgb(240,248,246)", st);
    }
    const ag = project(agent, cam), agA = smooth(0.32, 0.4, st.s) * (1 - smooth(0.68, 0.74, st.s));
    if (agA > 0) {
      ctx.globalAlpha = agA; ctx.fillStyle = "rgb(255,178,69)";
      ctx.beginPath(); ctx.moveTo(ag.x, ag.y - 7); ctx.lineTo(ag.x + 7, ag.y); ctx.lineTo(ag.x, ag.y + 7); ctx.lineTo(ag.x - 7, ag.y); ctx.fill();
      label("claude · checkout · session ended", ag.x - 60, ag.y - 22, "rgb(240,248,246)", st);
    }
    if (st.beam > 0 && st.beamFade < 1) {
      ctx.globalCompositeOperation = "lighter";
      const mx = (ag.x + pp.x) / 2, my = Math.min(ag.y, pp.y) - 70;
      const at = (t) => { const a = 1 - t; return [a * a * ag.x + 2 * a * t * mx + t * t * pp.x, a * a * ag.y + 2 * a * t * my + t * t * pp.y]; };
      const head = ease(st.beam), k = 1 - st.beamFade;
      for (let i = 0; i < 26; i++) { const t = head - i * 0.014; if (t < 0) break; const [x, y] = at(t); blit(S.warm, x, y, 18 - i * 0.5, k * (1 - i / 26) * 0.8); }
      const [hx, hy] = at(head); blit(S.core, hx, hy, 16, k);
      ctx.globalCompositeOperation = "source-over";
    }
    if (st.commit > 0) {
      const cx = pp.x + 26, cy = pp.y + 22;
      ctx.globalAlpha = st.commit; ctx.strokeStyle = "rgba(255,186,90,0.55)"; ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(pp.x, pp.y); ctx.lineTo(cx, cy); ctx.stroke();
      ctx.fillStyle = "rgb(255,220,160)"; ctx.beginPath(); ctx.arc(cx, cy, 4, 0, 6.283); ctx.fill();
      label("commit 4f2a91c", cx + 10, cy + 1, "rgb(240,248,246)", st);
      ctx.font = MONO;
      label("Pricing page", pp.x - 20 - ctx.measureText("Pricing page").width, pp.y - 16, "rgb(255,214,150)", st);
    }
  }

  function beamsFrame() {
    const t = jobT();
    if (t === Infinity) { if (beams.claude) beams.claude.g.style.opacity = 0; return; }
    drawBeam(beams.claude, (t - T.beam) / (T.bloom - T.beam), smooth(T.bloom + 100, T.bloom + 900, t));
  }

  let raf = 0, visible = true, lastStep = "";
  function frame(now) {
    raf = 0;
    if (!heroCam) return;
    if (mode === "pin" && stage) {
      const s = clamp((scrollY - pinStart) / Math.max(1, pinEnd - pinStart)), step = s < 0.34 ? "1" : s < 0.68 ? "2" : "3";
      if (step !== lastStep) { stage.dataset.step = step; lastStep = step; }
    }
    if (mode === "pin") { mapEl.style.opacity = String(1 - smooth(pinEnd, pinEnd + H * 0.7, scrollY)); headEl.style.opacity = String(1 - smooth(pinEnd + H * 0.25, pinEnd + H * 0.5, scrollY)); }
    draw(now);
    if (!drawn) { drawn = true; document.documentElement.classList.add("field-on"); }
    if (!calm.matches && visible && !document.hidden) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf) raf = requestAnimationFrame(frame); };

  const io = new IntersectionObserver((es) => { for (const e of es) e.target._in = e.isIntersecting; visible = !!(hero._in || story._in); if (mode === "pin" && !visible) mapEl.style.opacity = "0"; if (visible) wake(); });
  io.observe(hero); io.observe(story);
  document.addEventListener("visibilitychange", wake);
  document.addEventListener("wake:play", (e) => { t0 = calm.matches ? -1 : e.detail; wake(); });
  let rt;
  const later = () => { clearTimeout(rt); rt = setTimeout(() => { measure(); wake(); }, 80); };
  addEventListener("resize", later);
  if ("ResizeObserver" in window) new ResizeObserver(() => heroCam && later()).observe(hero);
  for (const m of [calm, wide]) m.addEventListener("change", () => { measure(); wake(); });
  const start = () => requestAnimationFrame(() => { measure(); wake(); });
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(start);
  window.wakeField = { measure };
})();
