// the bar's Buy key steps back to an outline while the Wake box's Buy key is on screen
const navBuy = document.getElementById("nav-buy"), boxBuy = document.querySelector(".wake .btn.primary");
if (navBuy && boxBuy && "IntersectionObserver" in window) {
  new IntersectionObserver(es => navBuy.classList.toggle("primary", !es[0].isIntersecting)).observe(boxBuy);
}
