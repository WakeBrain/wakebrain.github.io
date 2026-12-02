(() => {
  const calm = matchMedia("(prefers-reduced-motion: reduce)"), wide = matchMedia("(min-width: 900px)");
  const $ = (s) => document.querySelector(s);

  // the job, played once: a session ends, the note is written, the to-do closes, the note lights on the map
  const job = $("#job"), hero = $(".hero"), replay = $("#replay"), lines = [...document.querySelectorAll(".vault .ln")];
  const T = { s1: 600, s2: 1750, line0: 1950, lineGap: 420, s4: 4000, s5: 4500, end: 6000 };
  let timers = [];
  const remeasure = () => { if (!wide.matches && window.wakeField) window.wakeField.measure(); };
  function play() {
    if (!job || calm.matches) return;
    timers.forEach(clearTimeout); timers = [];
    hero.classList.remove("s1", "s2", "s4", "s5");
    hero.classList.add("play");
    lines.forEach((l) => l.classList.remove("w", "cur"));
    replay.disabled = true;
    remeasure();
    const t0 = performance.now();
    document.dispatchEvent(new CustomEvent("wake:play", { detail: t0 }));
    const at = (ms, fn) => timers.push(setTimeout(fn, ms));
    at(T.s1, () => hero.classList.add("s1"));
    at(T.s2, () => hero.classList.add("s2"));
    lines.forEach((l, i) => at(T.line0 + i * T.lineGap, () => { lines.forEach((x) => x.classList.remove("cur")); l.classList.add("w", "cur"); remeasure(); }));
    at(T.s4, () => { hero.classList.add("s4"); lines.forEach((x) => x.classList.remove("cur")); });
    at(T.s5, () => hero.classList.add("s5"));
    at(T.end, () => { replay.disabled = false; });
  }
  if (replay) replay.addEventListener("click", play);
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(() => requestAnimationFrame(play));

  // Try the demo: on a wide screen it scrolls to the demo section on this page; on a phone it opens demo/
  document.querySelectorAll("[data-demo]").forEach((a) => a.addEventListener("click", (e) => {
    const target = document.getElementById("try");
    if (!wide.matches || !target) return;
    e.preventDefault();
    target.scrollIntoView({ behavior: calm.matches ? "auto" : "smooth" });
    closeMenu();
  }));

  // phone menu
  const menuBtn = $("#menu-btn"), links = $("#nav-links");
  const closeMenu = () => { if (!menuBtn) return; links.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); };
  if (menuBtn) {
    menuBtn.addEventListener("click", () => { const open = !links.classList.contains("open"); links.classList.toggle("open", open); menuBtn.setAttribute("aria-expanded", String(open)); });
    links.addEventListener("click", (e) => { if (e.target.closest("a")) closeMenu(); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && links.classList.contains("open")) { closeMenu(); menuBtn.focus(); } });
  }

  // the bar's Buy key is amber only while no other Buy key is on screen
  const navBuy = $("#nav-buy"), buys = [$("#hero-acts"), $("#price-buy")].filter(Boolean);
  if (navBuy && "IntersectionObserver" in window) {
    const showing = new Set(), io = new IntersectionObserver((es) => {
      es.forEach((e) => (e.isIntersecting ? showing.add(e.target) : showing.delete(e.target)));
      navBuy.classList.toggle("primary", !showing.size);
      navBuy.classList.toggle("quiet", !!showing.size);
    });
    buys.forEach((b) => io.observe(b));
  }

  // section heads come in once
  const seen = "IntersectionObserver" in window && new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("in"); seen.unobserve(e.target); } }), { rootMargin: "0px 0px -10% 0px" });
  const watch = () => document.querySelectorAll(".reveal:not(.in)").forEach((el) => (seen ? seen.observe(el) : el.classList.add("in")));
  watch();
  addEventListener("load", watch);
})();
