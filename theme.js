/*
 * Night / alpine / day switch for the homepage. Night is the default.
 *
 * Loaded in <head> so a saved choice applies before the first paint, which also
 * means only the artwork for the current theme is downloaded.
 */
(() => {
  const root = document.documentElement;
  const KEY = "theme";
  const next = { dark: "alpine", alpine: "light", light: "dark" };
  const names = { dark: "night", alpine: "alpine daylight", light: "original day" };
  let scene = "dark";
  function setScene(value) {
    scene = value;
    if (scene === "dark") delete root.dataset.theme;
    else root.dataset.theme = "light";
    if (scene === "alpine") root.dataset.scene = scene;
    else delete root.dataset.scene;
  }
  try {
    const saved = localStorage.getItem(KEY);
    if (saved === "light" || saved === "alpine") setScene(saved);
  } catch {}

  // The browser's own toolbar color on phones.
  const paintToolbar = () => {
    document.querySelector('meta[name="theme-color"]').content = isDay() ? "#f5f8fb" : "#101114";
  };
  const isDay = () => root.dataset.theme === "light";

  // Download the artwork before switching, so the scene never flashes empty.
  function loadArt(value) {
    const day = value !== "dark";
    const crop = matchMedia("(orientation: portrait)").matches ? "-portrait" : "";
    const files = Array.from({ length: 9 }, (_, i) => `parallax${i}${value === "alpine" ? "-alpine" : day ? "-day" : ""}${crop}`);
    if (value === "alpine") files[0] = "alpine" + crop;
    if (day) files.push("rock-edge");
    return Promise.allSettled(files.map((file) => {
      const img = new Image();
      img.src = `images/${file}.webp`;
      return img.decode();
    }));
  }

  document.addEventListener("DOMContentLoaded", () => {
    const button = document.querySelector(".theme-toggle");
    const label = () => {
      button.title = "Switch to " + names[next[scene]];
      button.setAttribute("aria-label", button.title);
    };
    label();
    paintToolbar();
    button.hidden = false;

    let busy = false;
    button.addEventListener("click", async () => {
      if (busy) return;
      busy = true;
      const target = next[scene];
      await loadArt(target);
      const apply = () => {
        setScene(target);
        label();
        paintToolbar();
      };
      if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
        await document.startViewTransition(apply).updateCallbackDone;
      } else apply();
      try { localStorage.setItem(KEY, target); } catch {}
      busy = false;
    });
  });
})();
