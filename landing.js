document.documentElement.classList.add("js");
const panes = document.querySelectorAll("[data-pane]");
document.querySelectorAll("[data-show]").forEach(b => b.addEventListener("click", () => {
  document.querySelectorAll("[data-show]").forEach(x => x.setAttribute("aria-pressed", x === b));
  panes.forEach(p => p.toggleAttribute("hidden", p.dataset.pane !== b.dataset.show));
}));

// the promise travels: the first time the story scrolls into view, each moment lights in turn; at rest all three show
const demo = document.getElementById("demo"), todo = document.getElementById("todo"), receipt = document.querySelector(".receipt"), replay = document.getElementById("replay");
if (demo && todo) {
  const steps = [...demo.children], still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let timers = [];
  const at = (ms, fn) => timers.push(setTimeout(fn, still ? 0 : ms));
  const play = () => {
    timers.forEach(clearTimeout); timers = [];
    demo.classList.add("playing", "reset"); receipt.classList.add("hide"); replay.hidden = true;
    steps.forEach(s => s.classList.remove("on"));
    todo.classList.add("wait");
    void demo.offsetWidth;
    at(200, () => { steps[0].classList.add("on"); demo.classList.remove("reset"); });
    at(1300, () => steps[1].classList.add("on"));
    at(2500, () => steps[2].classList.add("on"));
    at(3000, () => todo.classList.remove("wait"));
    at(3400, () => { receipt.classList.remove("hide"); demo.classList.remove("playing"); replay.hidden = false; });
  };
  replay.addEventListener("click", play);
  if ("IntersectionObserver" in window) {
    const seen = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { seen.disconnect(); play(); } }, { threshold: 0.4 });
    seen.observe(demo);
  } else play();
}

// themes: the switch restyles the page and swaps every app shot for the same screen in that theme
const shots = () => document.querySelectorAll("img[data-shot]"), theme = () => document.documentElement.dataset.theme;
const reshoot = () => shots().forEach(i => { i.src = `img/app/${theme()}/${i.dataset.shot}.webp`; });
document.querySelectorAll("[data-set-theme]").forEach(b => b.addEventListener("click", () => {
  document.documentElement.dataset.theme = b.dataset.setTheme;
  document.querySelector('meta[name="theme-color"]').content = b.dataset.setTheme === "paper" ? "#eceae1" : "#0b2219";
  document.querySelectorAll("[data-set-theme]").forEach(x => x.setAttribute("aria-checked", x === b));
  reshoot();
}));

// the bar's Buy key turns amber only while no other Buy key is on screen
const navBuy = document.getElementById("nav-buy"), buys = [document.getElementById("hero-acts"), document.getElementById("price-buy")].filter(Boolean);
if (navBuy && "IntersectionObserver" in window) {
  const showing = new Set(), io = new IntersectionObserver(es => {
    es.forEach(e => e.isIntersecting ? showing.add(e.target) : showing.delete(e.target));
    navBuy.classList.toggle("primary", !showing.size);
  });
  buys.forEach(b => io.observe(b));
}

// the tour: a tab picks the screen; arrow keys move between tabs
const tabs = [...document.querySelectorAll(".tour-list [role=tab]")], tourImg = document.getElementById("tour-img"), cap = document.createElement("figcaption");
document.getElementById("tour-shot").append(cap);
const pickTab = (t, focus) => {
  tabs.forEach(x => { x.setAttribute("aria-selected", x === t); x.tabIndex = x === t ? 0 : -1; });
  tourImg.dataset.shot = t.dataset.shot; tourImg.alt = t.dataset.alt; tourImg.src = `img/app/${theme()}/${t.dataset.shot}.webp`;
  cap.textContent = t.querySelector("span").textContent;
  if (focus) t.focus();
};
tabs.forEach((t, i) => {
  t.addEventListener("click", () => pickTab(t));
  t.addEventListener("keydown", e => { const d = { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }[e.key]; if (d) { e.preventDefault(); pickTab(tabs[(i + d + tabs.length) % tabs.length], true); } });
});
if (tabs.length) cap.textContent = tabs[0].querySelector("span").textContent;
