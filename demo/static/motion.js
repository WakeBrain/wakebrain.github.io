// Motion: a view arrives with a staggered rise, its counts tick up, a changed count rolls, the next-up sun rises once and breathes
(() => {
  const M = window.wakeMotion = { arrive() {}, flip: () => () => {} };
  if (reduced) return;
  const VIEW = $("view"), EASE = "cubic-bezier(0.16, 1, 0.3, 1)";
  const UNIT = "li, p, h1, h2, h3, .now:not(.hello + .now), .why, .acts, .head > input, .reader, .working, .ib-card, .rv-card, .bf-card, .lg-card, .keycard, table, pre, details";
  const SUN = ".hello + .now, .groups:has(> .nothing:only-child)";
  const SHEET = ".group:has(> .rows > li), .rows:has(> li):not(.group > .rows), #view > div:has(> .lg-list), .wl-note:has(.wl-day), .feed";
  const NAVS = [...document.querySelectorAll("nav button")].map(b => b.dataset.view);
  const navOf = v => EXT.views[v]?.nav || NAV_OF[v] || v;
  let until = 0, queued = 0, starts = new Map(), seen = new WeakSet();
  const last = new Map();

  function num(el) {
    if (el.matches(".ct")) return el;
    const old = el.querySelector(".ct");
    if (old) return old;
    const w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let t; (t = w.nextNode());) {
      const m = /\d+/.exec(t.data); if (!m) continue;
      const s = el.ownerDocument.createElement("span"), d = t.splitText(m.index); d.splitText(m[0].length);
      s.className = "ct"; d.replaceWith(s); s.append(d);
      return s;
    }
    return null;
  }

  // the real number stays in the DOM for screen readers; a painted copy counts up over it
  // it fades in while it counts, so a figure on the way is never read as the answer
  function countUp(el, at, from = 0) {
    const s = num(el), to = s ? +s.textContent : 0;
    if (!s || to < 2 || s.classList.contains("run")) return;
    s.style.setProperty("--ct-color", getComputedStyle(s).color);
    s.dataset.v = from; s.style.setProperty("--ct-o", 0); s.classList.add("run");
    const step = t => {
      const p = Math.max(0, Math.min(1, (t - at) / 450));
      if (p >= 1 || !s.isConnected) { s.classList.remove("run"); delete s.dataset.v; return; }
      s.dataset.v = Math.round(from + (to - from) * (1 - (1 - p) ** 3));
      s.style.setProperty("--ct-o", (p * p).toFixed(3));
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }

  // CSS animations by class, not el.animate(): WebKit paints a scripted animation's first frame unstyled, a flash
  function play(n, cls, delay = 0) {
    n.style.setProperty("--in", `${Math.round(delay)}ms`);
    if (n.classList.contains(cls)) { n.classList.remove(cls); void n.offsetWidth; }
    n.classList.add(cls);
    n.addEventListener("animationend", function end(e) { if (e.target !== n) return; n.classList.remove(cls); n.removeEventListener("animationend", end); });
  }

  function roll(el, down) {
    const s = num(el);
    if (s) play(s, down ? "roll-down" : "roll-up");
  }

  const slots = () => [
    ...[...VIEW.querySelectorAll(".hello p b")].map(b => ["hello " + b.className, b]),
    ...[...VIEW.querySelectorAll(".group h3 > span")].map(s => ["group " + s.closest(".group").className, s]),
    ...[...document.querySelectorAll("nav .n, #legend button > span")].map(s => ["nav " + (s.id || s.parentElement.textContent), s]),
  ];

  // a count seen for the first time on arrival ticks up; a count that changes later rolls
  function settle(arriving) {
    const now = performance.now();
    for (const [k, el] of slots()) {
      const v = parseInt(el.textContent, 10), from = k.startsWith("hello") ? Math.round(v * 2 / 3) : 0;
      if (Number.isNaN(v)) continue;
      if (!last.has(k)) { if (arriving) { if (!starts.has(k)) starts.set(k, now); countUp(el, starts.get(k), from); } }
      else if (last.get(k) !== v && !arriving) roll(el, v < last.get(k));
      else if (arriving && starts.has(k) && now - starts.get(k) < 450) countUp(el, starts.get(k), from);
      last.set(k, v);
    }
  }

  function reveal() {
    queued = 0;
    const now = performance.now(), arriving = now < until;
    sun(arriving);
    if (arriving) {
      let i = 0;
      const on = [...VIEW.querySelectorAll(UNIT)].filter(n => {
        if (seen.has(n) || n.parentElement.closest(UNIT + ", #view") !== VIEW || n.closest(".bd-stage")) return false;
        seen.add(n);
        const r = n.getBoundingClientRect();
        return r.height && r.top < innerHeight && r.bottom > 0;
      });
      // a sheet is one step of the stagger and its text follows it within 60ms; the sunlit sheet comes with the view
      const groups = new Map();
      for (const n of on) {
        const key = n.tagName + n.className + n.textContent.slice(0, 30), g = n.parentElement.closest(SHEET + ", .hello + .now"), lit = g?.matches(".hello + .now");
        if (!starts.has(key)) {
          if (!g) starts.set(key, now + Math.min(i++ * 32, 240));
          else {
            if (!groups.has(g)) groups.set(g, { at: lit ? now : now + Math.min(i++ * 32, 240), j: 0 });
            const b = groups.get(g);
            starts.set(key, b.at + Math.min(b.j++ * 20, 60));
          }
        }
        play(n, "in", starts.get(key) - now);
        if (g && !lit && !seen.has(g)) { seen.add(g); play(g, "sheet-in", starts.get(key) - now); }
      }
    }
    settle(arriving);
    obs.takeRecords(); navObs.takeRecords();
  }
  const later = () => { if (!queued) queued = requestAnimationFrame(reveal); };

  // the sun: rises the first time, and whenever a different sheet takes the horizon; flares when the next-up to-do hands over
  let lastSun = null, lastKind = "", epoch = 0, riseAt = -1e9;
  const io = new IntersectionObserver(es => es.forEach(e => e.target.classList.toggle("sun-off", !e.isIntersecting)));
  function sun(arriving) {
    const s = VIEW.querySelector(SUN);
    if (!s || s === lastSun) return;
    const now = performance.now(), was = lastSun, kind = s.className;
    lastSun = s; io.disconnect(); io.observe(s);
    const title = n => n?.querySelector("h2:not(.was)")?.textContent || "";
    if (kind !== lastKind) { riseAt = now; epoch = now + 900; }
    lastKind = kind;
    if (now - riseAt < 900) { s.classList.add("rise"); s.style.setProperty("--rise-at", `${riseAt - now}ms`); }
    else if (!arriving && was && title(was) !== title(s)) handover(was, s);
    s.style.setProperty("--sun-at", `${(epoch - now) % 8000}ms`);
  }

  function handover(was, s) {
    s.classList.add("flare");
    const h = s.querySelector("h2"), old = was.querySelector("h2");
    if (!h || !old) return;
    const ghost = old.cloneNode(true);
    ghost.classList.add("was"); ghost.setAttribute("aria-hidden", "true");
    Object.assign(ghost.style, { left: h.offsetLeft + "px", top: h.offsetTop + "px", width: h.offsetWidth + "px" });
    h.after(ghost);
    ghost.addEventListener("animationend", () => ghost.remove());
    [s.querySelector(".why"), h, s.querySelector(".acts")].forEach((n, i) => n && play(n, "in", 90 + i * 30));
  }

  M.arrive = (from, to) => {
    until = performance.now() + 1500; starts = new Map(); seen = new WeakSet();
    for (const k of [...last.keys()]) if (!k.startsWith("nav")) last.delete(k);
    const a = NAVS.indexOf(navOf(from)), b = NAVS.indexOf(navOf(to)), dir = a < 0 || b < 0 || a === b ? 0 : Math.sign(b - a);
    VIEW.style.setProperty("--dx", `${dir * 12}px`);
    play(VIEW, "enter");
    cancelAnimationFrame(queued); reveal();
  };

  // measure the blocks of a list, then after a change slide them from where they were
  M.flip = () => {
    const els = [...VIEW.querySelectorAll(":scope > :not(.groups, .now), .groups > *")], tops = els.map(e => e.getBoundingClientRect().top);
    return () => {
      const moved = els.map((e, i) => [e, tops[i] - e.getBoundingClientRect().top]).filter(([e, d]) => e.isConnected && Math.abs(d) > 1);
      moved.forEach(([e, d]) => { e.style.transition = "none"; e.style.transform = `translateY(${d}px)`; });
      void VIEW.offsetWidth;
      moved.forEach(([e]) => { e.style.transition = `transform 220ms ${EASE}`; e.style.transform = ""; setTimeout(() => { e.style.transition = ""; }, 260); });
    };
  };

  const stop = () => { until = 0; VIEW.querySelectorAll(".in, .sheet-in").forEach(n => n.classList.remove("in", "sheet-in")); };
  addEventListener("pointerdown", stop, true);
  addEventListener("keydown", stop, true);
  const obs = new MutationObserver(later), navObs = new MutationObserver(later);
  obs.observe(VIEW, { childList: true, subtree: true, characterData: true });
  navObs.observe(document.querySelector("nav"), { childList: true, subtree: true, characterData: true });
  navObs.observe($("legend"), { childList: true });
  document.addEventListener("visibilitychange", () => document.body.classList.toggle("asleep", document.hidden));
  addEventListener("scroll", () => document.body.classList.toggle("scrolled", scrollY > 400), { passive: true });

  new MutationObserver(() => {
    if (!$("pal").open) return;
    [...$("hits").children].slice(0, 8).forEach((h, i) => play(h, "in", i * 25));
  }).observe($("pal"), { attributes: true, attributeFilter: ["open"] });
})();
