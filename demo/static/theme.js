// Appearance: the theme picker in Settings. Each card is drawn with that theme's own tokens.
(() => {
  const THEMES = [["system", "Match system", "Light or dark, following macOS"], ["pine", "Night", "Dark. Paper notes on deep green"], ["paper", "Morning", "Light. Green ink, the map on a dark slab"]];
  const root = document.documentElement;
  const mock = theme => {
    const m = el("span", "th-mock"); m.dataset.theme = theme;
    m.append(el("i", "th-bar"), el("i", "th-title"), el("i", "th-card"), el("i", "th-row"), el("i", "th-row"), el("i", "th-light"));
    return m;
  };
  addEventListener("wake-theme", () => { if (typeof ember !== "undefined") ember.redraw(); });

  window.pickTheme = async t => {
    const was = root.dataset.pref;
    if (t === was) return;
    wakeTheme(t);
    try { await api("/api/theme", { method: "POST", body: JSON.stringify({ theme: t }) }); }
    catch (err) { wakeTheme(was); toast(err.message); }
  };

  window.themeSection = () => {
    const host = el("section", "group th"), grid = el("div", "th-grid");
    grid.setAttribute("role", "radiogroup"); grid.setAttribute("aria-label", "Theme");
    const paint = () => grid.querySelectorAll("button").forEach(b => { const on = b.dataset.t === root.dataset.pref; b.setAttribute("aria-checked", String(on)); b.tabIndex = on ? 0 : -1; });
    const repaint = () => grid.isConnected ? paint() : removeEventListener("wake-theme", repaint);
    addEventListener("wake-theme", repaint);
    function choose(t, b) { if (t !== root.dataset.pref) { pickTheme(t); b.focus(); } }
    THEMES.forEach(([t, name, line]) => {
      const b = el("button", "th-opt"), pre = el("span", "th-pre"), txt = el("span", "th-txt");
      b.type = "button"; b.dataset.t = t; b.setAttribute("role", "radio");
      pre.append(...(t === "system" ? [mock("paper"), mock("pine")] : [mock(t)]));
      txt.append(el("b", null, name), el("span", null, line));
      b.append(pre, txt);
      b.onclick = () => choose(t, b);
      b.onkeydown = e => {
        const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
        if (!d) return;
        e.preventDefault();
        const all = [...grid.children], next = all[(all.indexOf(b) + d + all.length) % all.length];
        choose(next.dataset.t, next);
      };
      grid.append(b);
    });
    paint();
    host.append(el("h3", null, "Appearance"), el("p", "nothing", "Pick a theme. In the demo it lasts until you close the tab."), grid);
    return host;
  };
})();
