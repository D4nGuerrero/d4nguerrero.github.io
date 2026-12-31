/*
 * Keeps the mobile address bar still while the hero parallax plays.
 *
 * Mobile browsers slide the address bar away when the document scrolls, which
 * resizes the screen and makes the parallax jump. They leave it alone when an
 * element scrolls. So <body> does the scrolling through the hero, and once
 * scrolling comes to rest past it, the document takes over at the same position
 * and the address bar behaves normally. Coming back up reverses the swap.
 *
 * It also pauses the hero while the page is pinch-zoomed, because redrawing
 * every layer at the zoomed size is slow.
 *
 * Loaded in <head> so the first paint is already in the right mode.
 */
(() => {
  const root = document.documentElement;
  const HOLD = "hold-address-bar";
  const KEY = "hero-scroll-y";

  if (
    !matchMedia("(pointer: coarse)").matches ||
    matchMedia("(prefers-reduced-motion: reduce)").matches ||
    !CSS.supports("animation-timeline: scroll()") ||
    !CSS.supports("height: 100svh")
  ) return;

  const holding = () => root.classList.contains(HOLD);
  const scrollY = () => (holding() ? document.body.scrollTop : window.scrollY);
  const scroller = () => (holding() ? document.body : window);
  let heroHeight = 0;

  function setHold(on) {
    const top = scrollY();
    root.classList.toggle(HOLD, on);
    scroller().scrollTo({ top, behavior: "instant" });
  }

  // Swap only at rest: changing scrollers mid-swipe would cut the swipe short.
  function settle() {
    if (touching) return;
    if (zoomed()) {
      pause(true);
      return; // Leave the scrollers alone until the zoom ends.
    }
    const inHero = scrollY() < heroHeight;
    // window.innerHeight grows when the address bar is hidden; wait until it is back.
    const barShown = window.innerHeight <= heroHeight + 1;
    if (holding() && !inHero) setHold(false);
    else if (!holding() && inHero && barShown) setHold(true);
  }

  // While zoomed the layers hold still and the content slides over them. Scrolling
  // above the paused position would uncover their bottom edges, so let them move
  // again until that scroll stops.
  const zoomed = () => (window.visualViewport?.scale ?? 1) > 1.01;
  let pausedAt = 0;
  function pause(on) {
    if (on) pausedAt = scrollY();
    root.classList.toggle("hero-paused", on);
  }
  function onZoom() {
    if (zoomed() === root.classList.contains("hero-paused")) return;
    pause(zoomed());
    settleSoon();
  }
  function onScroll() {
    if (root.classList.contains("hero-paused") && scrollY() < pausedAt) pause(false);
    settleSoon();
  }

  let touching = false;
  let timer;
  const settleSoon = () => {
    clearTimeout(timer);
    timer = setTimeout(settle, 150);
  };

  // The browser can only restore the document's position, so keep our own.
  const navigation = performance.getEntriesByType("navigation")[0]?.type;
  let restoreY = 0;
  try {
    if (navigation === "reload" || navigation === "back_forward") {
      restoreY = Number(sessionStorage.getItem(KEY)) || 0;
    }
  } catch {}

  root.classList.add(HOLD);

  document.addEventListener("DOMContentLoaded", () => {
    const scene = document.querySelector(".parallax-scene");
    const measure = () => { heroHeight = scene.offsetHeight; };
    measure();
    if (restoreY && !location.hash) {
      history.scrollRestoration = "manual";
      document.body.scrollTo({ top: restoreY, behavior: "instant" });
    }

    // Capture catches both scrollers; the timer covers browsers without scrollend.
    document.addEventListener("scroll", onScroll, { capture: true, passive: true });
    addEventListener("touchstart", () => { touching = true; clearTimeout(timer); }, { passive: true });
    for (const type of ["touchend", "touchcancel"]) {
      addEventListener(type, (e) => {
        touching = e.touches.length > 0;
        settleSoon();
      }, { passive: true });
    }
    window.visualViewport?.addEventListener("resize", onZoom);
    addEventListener("resize", () => { measure(); settleSoon(); });
    settleSoon();
  });

  addEventListener("pagehide", () => {
    try { sessionStorage.setItem(KEY, String(Math.round(scrollY()))); } catch {}
  });
})();
