// the bar's Buy key steps back to an outline while the Wake box's Buy key is on screen
const navBuy = document.getElementById("nav-buy"), boxBuy = document.querySelector(".wake .btn.primary");
if (navBuy && boxBuy && "IntersectionObserver" in window) {
  new IntersectionObserver(es => navBuy.classList.toggle("primary", !es[0].isIntersecting)).observe(boxBuy);
}

const heads = [...document.querySelectorAll("main h2")];
if (heads.length > 2 && !document.querySelector("main.index")) {
  const toc = document.createElement("nav"), list = document.createElement("ol"), rail = document.createElement("div");
  toc.className = "toc";
  toc.setAttribute("aria-label", "On this page");
  toc.innerHTML = '<p class="toc-h">On this page</p>';
  heads.forEach(h => {
    if (!h.id) h.id = h.textContent.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
    const li = document.createElement("li"), a = document.createElement("a");
    a.href = "#" + h.id;
    a.textContent = h.textContent;
    li.append(a);
    list.append(li);
  });
  toc.append(list);
  rail.className = "toc-rail";
  rail.append(toc);
  document.querySelector("main").append(rail);
  document.documentElement.classList.add("has-toc");
}

const wides = [...document.querySelectorAll("main pre, main .table")];
const cue = el => el.classList.toggle("more", el.scrollLeft + el.clientWidth < el.scrollWidth - 2);
wides.forEach(el => { cue(el); el.addEventListener("scroll", () => cue(el), { passive: true }); });
addEventListener("resize", () => wides.forEach(cue));
try {
  if (!localStorage.getItem("wg")) {
    localStorage.setItem("wg", "1");
    fetch("https://abacus.jasoncameron.dev/hit/wakebrain/visits-guidepages", { keepalive: true }).catch(() => {});
  }
} catch (e) {}
