// Player for the sample apps: plays the one on screen, with a scrubber and swipe.
(() => {
  const section = document.querySelector("#build");
  if (!section) return;

  const track = section.querySelector(".build-slides");
  const slides = [...section.querySelectorAll(".build-slide")];
  const play = section.querySelector(".build-play");
  const scrub = section.querySelector(".build-scrub");
  const prev = section.querySelector(".build-prev");
  const next = section.querySelector(".build-next");
  const count = section.querySelector(".build-count");
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;

  section.classList.add(still ? "build-still" : "build-live");
  section.querySelector(".build-controls").hidden = false;

  // All animations in a slide share one clock, so scrubbing sets the same time on each.
  const clips = slides.map((slide) => {
    const animations = still ? [] : slide.getAnimations({ subtree: true });
    const length = Math.max(1, ...animations.map((a) => a.effect.getComputedTiming().endTime));
    return { animations, length, time: 0 };
  });

  let index = 0;
  let playing = false;
  let onScreen = false;
  let wantsPlay = true; // false once someone pauses or scrubs
  let frame = 0;
  let last = 0;

  const clip = () => clips[index];
  const ended = () => clip().time >= clip().length;

  function render() {
    const { time, length } = clip();
    const done = time / length;
    scrub.value = Math.round(done * 1000);
    scrub.style.setProperty("--done", done * 100 + "%");
    scrub.setAttribute("aria-valuetext", Math.round(done * 100) + "%");
    const state = playing ? "pause" : ended() ? "replay" : "play";
    if (play.dataset.state !== state) {
      play.dataset.state = state;
      play.setAttribute("aria-label", { play: "Play", pause: "Pause", replay: "Replay" }[state]);
    }
  }

  function seek(time) {
    clip().time = Math.min(Math.max(time, 0), clip().length);
    for (const a of clip().animations) a.currentTime = clip().time;
    render();
  }

  function tick(now) {
    if (!playing) return;
    const step = Math.min(now - last, 50);
    last = now;
    seek(clip().time + step);
    if (ended()) stop();
    else frame = requestAnimationFrame(tick);
  }

  function start() {
    if (playing || still || ended()) return;
    playing = true;
    last = performance.now();
    frame = requestAnimationFrame(tick);
    render();
  }

  function stop() {
    playing = false;
    cancelAnimationFrame(frame);
    render();
  }

  function show(i) {
    stop();
    index = i;
    count.textContent = i + 1 + "/" + slides.length;
    prev.disabled = i === 0;
    next.disabled = i === slides.length - 1;
    wantsPlay = true;
    seek(0);
    if (onScreen) start();
  }

  const go = (i) => track.scrollTo({ left: i * track.clientWidth, behavior: still ? "instant" : "smooth" });

  play.addEventListener("click", () => {
    wantsPlay = !playing;
    if (playing) return stop();
    if (ended()) seek(0);
    start();
  });
  scrub.addEventListener("input", () => {
    const time = (scrub.value / 1000) * clip().length; // read first: stop() redraws the slider
    wantsPlay = false;
    stop();
    seek(time);
  });
  prev.addEventListener("click", () => go(index - 1));
  next.addEventListener("click", () => go(index + 1));

  track.addEventListener("scroll", () => {
    const i = Math.round(track.scrollLeft / track.clientWidth);
    if (i !== index && slides[i]) show(i);
  }, { passive: true });

  // Play only while the app is on screen.
  new IntersectionObserver(([entry]) => {
    onScreen = entry.isIntersecting;
    if (!onScreen) stop();
    else if (wantsPlay) start();
  }, { threshold: 0.45 }).observe(track);

  show(0);
})();
