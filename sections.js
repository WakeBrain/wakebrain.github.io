(() => {
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const calm = matchMedia("(prefers-reduced-motion: reduce)");
  const wide = matchMedia("(min-width: 821px)");
  const seen = (el, fn, opts) => {
    const io = new IntersectionObserver((es) => es.forEach((e) => fn(e.isIntersecting, io)), opts);
    io.observe(el);
  };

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

  $$("[data-todos] .td").forEach((td) => {
    const tick = $(".td-tick", td), hand = $(".td-hand", td);
    const set = (done) => {
      td.classList.toggle("is-done", done);
      $(".tick", td).classList.toggle("on", done);
      tick.setAttribute("aria-pressed", done);
    };
    if (td.hasAttribute("data-receipt")) set(false);
    tick.addEventListener("click", () => set(!td.classList.contains("is-done")));
    hand?.addEventListener("click", () => { td.dataset.owner = td.dataset.owner === "you" ? "agents" : "you"; });
  });

  const map = $("[data-map]");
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

  const inbox = $("[data-inbox]");
  if (inbox) {
    const ideas = ["A changelog page that reads from done.md", "Ask Sam about the staging certificate"];
    const card = $(".idea", inbox), title = $("[data-idea]", inbox), filed = $("[data-filed]", inbox), left = $("[data-count-left]", inbox);
    const to = $$(".idea-to .chip", inbox);
    let i = 0;
    to.forEach((b) => b.addEventListener("click", () => {
      if (i >= ideas.length) return;
      filed.textContent = `Filed to ${b.dataset.to}: ${ideas[i]}`;
      i += 1;
      card.classList.add("out");
      setTimeout(() => {
        if (i < ideas.length) { title.textContent = ideas[i]; left.textContent = "1 idea waiting"; }
        else { title.textContent = "Inbox empty"; left.textContent = "0 ideas waiting"; to.forEach((c) => c.setAttribute("aria-disabled", "true")); }
        card.classList.remove("out");
      }, calm.matches ? 0 : 180);
    }));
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

  const nums = $$("[data-count]");
  if (nums.length && !calm.matches) {
    const fmt = (n) => Math.round(n).toLocaleString("en-US");
    nums.forEach((el) => {
      const end = +el.dataset.count;
      if (el.getBoundingClientRect().top > innerHeight) el.textContent = "0";
      seen(el, (on, io) => {
        if (!on) return;
        io.disconnect();
        const t0 = performance.now();
        const step = (t) => {
          const k = Math.min(1, (t - t0) / 600);
          el.textContent = fmt(end * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }, { threshold: 0.6 });
    });
  }

  if (!wide.matches) {
    $$("[data-fold]").forEach((d) => { d.open = false; });
    const fq = $("#faq-privacy");
    if (fq && location.hash !== "#faq-privacy") fq.open = false;
  } else {
    $$(".soon-list").forEach((d) => { d.open = false; });
  }
  const more = $(".w-more");
  $$("[data-plan]").forEach((a) => a.addEventListener("click", () => { if (more) more.open = true; }));

  const first = $("#first-open");
  const openFirst = () => { if (first && location.hash === "#first-open") first.open = true; };
  addEventListener("hashchange", openFirst);
  openFirst();
})();
