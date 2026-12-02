(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 821px)");
  const seen = (el, fn, opts) => {
    const io = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting, io)), opts);
    io.observe(el);
  };
  const below = (el) => el.getBoundingClientRect().top > innerHeight;

  const view = $(".try-view");
  if (view) {
    let frame;
    const fit = () => frame && view.style.setProperty("--s", view.clientWidth / 1280);
    seen(view, (on, io) => {
      if (!on || !wide.matches || frame) return;
      io.disconnect();
      frame = document.createElement("iframe");
      frame.src = view.dataset.demo;
      frame.title = "The Wake demo, on invented notes";
      frame.loading = "lazy";
      frame.addEventListener("load", () => view.classList.add("live"), { once: true });
      view.append(frame);
      fit();
      new ResizeObserver(fit).observe(view);
    }, { rootMargin: "600px 0px" });
    wide.addEventListener("change", () => view.classList.toggle("live", !!frame && wide.matches));
  }

  const bento = $(".bento"), map = $("[data-map]"), litN = $("[data-lit]");
  const recount = () => { if (litN) litN.textContent = $$("circle.lit", map).length; };
  let thread;
  const spark = (from, dot, done) => {
    const a = from.getBoundingClientRect(), b = dot.getBoundingClientRect(), o = bento.getBoundingClientRect();
    if (calm.matches || b.left < 0 || b.right > innerWidth) return done();
    if (!thread) {
      bento.insertAdjacentHTML("beforeend", '<svg class="thread" aria-hidden="true"><path/><circle r="4"/></svg>');
      thread = $(".thread", bento);
    }
    const path = $("path", thread), c = $("circle", thread);
    const x1 = a.left + a.width / 2 - o.left, y1 = a.top + a.height / 2 - o.top;
    const x2 = b.left + b.width / 2 - o.left, y2 = b.top + b.height / 2 - o.top;
    path.setAttribute("d", `M${x1} ${y1} Q${(x1 + x2) / 2} ${Math.min(y1, y2) - 90} ${x2} ${y2}`);
    const len = path.getTotalLength();
    path.style.strokeDasharray = len;
    thread.classList.add("on");
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / 700), e = 1 - Math.pow(1 - k, 2), pt = path.getPointAtLength(len * e);
      path.style.strokeDashoffset = len * (1 - e);
      c.setAttribute("cx", pt.x);
      c.setAttribute("cy", pt.y);
      if (k < 1) return requestAnimationFrame(step);
      thread.classList.remove("on");
      done();
    };
    requestAnimationFrame(step);
  };

  $$("[data-todos] .td").forEach((td) => {
    const tick = $(".td-tick", td), hand = $(".td-hand", td), dot = map && $(`[data-n="${td.dataset.note}"]`, map);
    const set = (done, fly) => {
      td.classList.toggle("is-done", done);
      $(".tick", td).classList.toggle("on", done);
      tick.setAttribute("aria-pressed", done);
      if (!dot) return;
      if (!done) { dot.classList.remove("lit", "bloom"); return recount(); }
      const light = () => { dot.classList.add("lit"); if (fly) dot.classList.add("bloom"); recount(); };
      fly ? spark(tick, dot, light) : light();
    };
    if (td.hasAttribute("data-receipt") && !calm.matches) {
      set(false);
      seen(bento, (on, io) => {
        if (!on) return;
        io.disconnect();
        setTimeout(() => { if (!td.classList.contains("is-done")) set(true, true); }, 700);
      }, { threshold: 0.5 });
    }
    tick.addEventListener("click", () => set(!td.classList.contains("is-done"), true));
    hand?.addEventListener("click", () => { td.dataset.owner = td.dataset.owner === "you" ? "agents" : "you"; });
  });
  if (bento && !wide.matches) bento.tabIndex = 0;

  if (map) {
    const chips = $$(".mm-keys .chip", map);
    const hot = (p) => {
      if (p) map.dataset.hot = p; else delete map.dataset.hot;
      chips.forEach((c) => c.setAttribute("aria-pressed", c.dataset.p === p));
    };
    let pinned = null;
    chips.forEach((c) => {
      c.setAttribute("aria-pressed", "false");
      c.addEventListener("click", () => { pinned = pinned === c.dataset.p ? null : c.dataset.p; hot(pinned); });
      c.addEventListener("mouseenter", () => hot(c.dataset.p));
      c.addEventListener("mouseleave", () => hot(pinned));
    });
    $$("svg [data-p]", map).forEach((g) => {
      g.addEventListener("mouseenter", () => hot(g.dataset.p));
      g.addEventListener("mouseleave", () => hot(pinned));
    });
  }

  const log = $("[data-log]");
  if (log) {
    const note = $("[data-note]", log), copy = $("[data-copy]", log), ok = $("[data-copied]", log);
    const head = note.textContent.split("\n")[0];
    const render = () => {
      const lines = $$("input[data-line]", log).filter((c) => c.checked).map((c) => "- " + c.dataset.line);
      note.textContent = [head, ...(lines.length ? lines : ["(nothing left in)"])].join("\n");
      ok.textContent = "";
    };
    log.addEventListener("change", render);
    render();
    copy.hidden = false;
    copy.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(note.textContent); ok.textContent = "Copied"; }
      catch { getSelection().selectAllChildren(note); ok.textContent = "Selected: press ⌘C"; }
    });
  }

  const beams = $(".flowmap");
  const svg = beams && $("svg", beams);
  if (svg && svg.pauseAnimations) {
    let started = false;
    seen(beams, (on) => {
      if (calm.matches) return;
      if (on && !started) { started = true; beams.classList.add("run"); $$("animateMotion", svg).forEach((a) => a.beginElement()); }
      if (started) on && !document.hidden ? svg.unpauseAnimations() : svg.pauseAnimations();
    });
    document.addEventListener("visibilitychange", () => started && (document.hidden ? svg.pauseAnimations() : svg.unpauseAnimations()));
  }

  const nums = $(".nums");
  if (nums && !calm.matches && below(nums)) {
    const fmt = (n) => Math.round(n).toLocaleString("en-US");
    const counts = $$("[data-count]", nums), sq = $("[data-sq]", nums);
    counts.forEach((el) => { el.textContent = "0"; });
    sq?.classList.add("pre");
    seen(nums, (on, io) => {
      if (!on) return;
      io.disconnect();
      sq?.classList.remove("pre");
      const t0 = performance.now();
      const step = (t) => {
        const k = Math.min(1, (t - t0) / 600), e = 1 - Math.pow(1 - k, 3);
        counts.forEach((el) => { el.textContent = fmt(+el.dataset.count * e); });
        if (k < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 0.3 });
  }

  const outs = $(".outs"), box = $(".mac-box");
  if (outs && box && !calm.matches) {
    const place = () => {
      const o = outs.getBoundingClientRect(), m = box.getBoundingClientRect();
      const y0 = wide.matches ? m.top + m.height / 2 : o.top;
      $$(".pp", outs).forEach((p) => {
        const r = p.parentNode.getBoundingClientRect();
        p.style.setProperty("--dy", `${Math.round(y0 - r.top - r.height / 2)}px`);
      });
    };
    seen(outs, (on) => { if (on) place(); outs.classList.toggle("run", on); });
    new ResizeObserver(place).observe(outs);
  }

  if (!wide.matches) $$("[data-fold]").forEach((d) => { d.open = false; });
  else {
    $$(".soon-list").forEach((d) => { d.open = false; });
    const fq = $("#faq-privacy");
    if (fq && location.hash !== "#faq-privacy") fq.open = false;
  }
  const more = $(".w-more");
  $$("[data-plan]").forEach((a) => a.addEventListener("click", () => { if (more) more.open = true; }));

  const first = $("#first-open");
  const openFirst = () => { if (first && location.hash === "#first-open") first.open = true; };
  addEventListener("hashchange", openFirst);
  openFirst();
})();
