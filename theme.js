/*
 * Day / night switch for the homepage. Night is the default.
 *
 * Loaded in <head> so a saved choice applies before the first paint, which also
 * means only the artwork for the current theme is downloaded.
 */
(() => {
  const root = document.documentElement;
  const KEY = "theme";
  try {
    if (localStorage.getItem(KEY) === "light") root.dataset.theme = "light";
  } catch {}

  // The browser's own toolbar color on phones.
  const paintToolbar = () => {
    document.querySelector('meta[name="theme-color"]').content = isDay() ? "#f5f8fb" : "#101114";
  };
  const isDay = () => root.dataset.theme === "light";

  // Download the artwork before switching, so the scene never flashes empty.
  function loadArt(day) {
    const crop = matchMedia("(orientation: portrait)").matches ? "-portrait" : "";
    const files = Array.from({ length: 9 }, (_, i) => `parallax${i}${day ? "-day" : ""}${crop}`);
    if (day) files.push("rock-edge");
    return Promise.allSettled(files.map((file) => {
      const img = new Image();
      img.src = `images/${file}.webp`;
      return img.decode();
    }));
  }

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector(".theme-toggle");
    const label = () => button.setAttribute("aria-label", isDay() ? "Switch to night" : "Switch to day");
    label();
    paintToolbar();
    button.hidden = false;

    let busy = false;
    button.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      const day = !isDay();
      await loadArt(day);
      const apply = () => {
        if (day) root.dataset.theme = "light";
        else delete root.dataset.theme;
        label();
        paintToolbar();
      };
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        document.startViewTransition(apply);
      } else apply();
      try { localStorage.setItem(KEY, day ? "light" : "dark"); } catch {}
      busy = false;
    });
  });
})();
