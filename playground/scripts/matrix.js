// Matrix rain across the top half of the screen (the fade-out is a CSS mask in style.css)
const FONT_SIZE = 18;
const FRAME_MS = 50;
const GLYPHS = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモラリルレロワン0123456789';

const canvas = document.createElement('canvas');
canvas.className = 'matrix';
canvas.setAttribute('aria-hidden', 'true');
document.body.prepend(canvas);

const ctx = canvas.getContext('2d');
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

let width, height, rows, drops;
let lastFrame = 0;
let animationFrame = 0;
let running = false;

const randomGlyph = () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)];

function resize() {
  const dpr = window.devicePixelRatio || 1;
  width = canvas.clientWidth;
  height = canvas.clientHeight;
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  ctx.scale(dpr, dpr);
  ctx.font = `${FONT_SIZE}px monospace`;
  ctx.textBaseline = 'top';

  rows = Math.ceil(height / FONT_SIZE);
  // each column holds the row its leading glyph is on; negative = still waiting above the screen
  drops = Array.from({ length: Math.ceil(width / FONT_SIZE) }, () =>
    Math.floor(Math.random() * rows * 2 - rows)
  );
}

function drawGlyph(glyph, column, row, color) {
  // wipe the cell first so glyphs never smear over each other
  ctx.fillStyle = 'black';
  ctx.fillRect(column * FONT_SIZE, row * FONT_SIZE, FONT_SIZE, FONT_SIZE);
  ctx.fillStyle = color;
  ctx.fillText(glyph, column * FONT_SIZE, row * FONT_SIZE);
}

function draw(time) {
  if (!running) return;
  animationFrame = requestAnimationFrame(draw);
  if (reducedMotion.matches || time - lastFrame < FRAME_MS) return;
  lastFrame = time;

  // dim the previous frame a little, which leaves the trails
  ctx.fillStyle = 'rgba(0, 0, 0, 0.1)';
  ctx.fillRect(0, 0, width, height);

  drops.forEach((row, column) => {
    drawGlyph(randomGlyph(), column, row - 1, '#00ff41');
    drawGlyph(randomGlyph(), column, row, '#d6ffe0');
    drops[column] = row > rows ? -Math.floor(Math.random() * rows) : row + 1;
  });
}

function start() {
  if (running) return;
  running = true;
  canvas.classList.remove('is-off');
  ctx.clearRect(0, 0, width, height);
  lastFrame = 0;
  animationFrame = requestAnimationFrame(draw);
}

function stop() {
  if (!running) return;
  running = false;
  cancelAnimationFrame(animationFrame);
  canvas.classList.add('is-off');
}

function toggle() {
  if (running) stop();
  else start();
  return running;
}

// Small public hook so the developer console (or page code) can control the rain.
window.matrixRain = {
  start,
  stop,
  toggle,
  get running() {
    return running;
  },
};

window.addEventListener('resize', resize);
resize();
start();
