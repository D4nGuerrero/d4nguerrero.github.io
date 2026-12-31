// LeetCode-style winter snowfall — only runs during winter season (Dec, Jan, Feb).
// ~200 canvas flakes, two pre-drawn sprites, cursor acts as an air current.
(function () {
  var month = new Date().getMonth(); // 0=Jan … 11=Dec
  var isWinter = month === 11 || month === 0 || month === 1;
  if (!isWinter) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var COUNT = 156, WIND_RADIUS = 190, MAX_WIND = 3.2;

  var canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:9999;';
  document.body.appendChild(canvas);
  var ctx = canvas.getContext('2d');
  var W = 0, H = 0;

  function makeSprite(soft, rgb) {
    var c = document.createElement('canvas'); c.width = c.height = 64;
    var g = c.getContext('2d');
    var grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    if (soft) {
      grad.addColorStop(0, 'rgba(' + rgb + ',0.85)');
      grad.addColorStop(0.4, 'rgba(' + rgb + ',0.35)');
      grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    } else {
      grad.addColorStop(0, 'rgba(' + rgb + ',1)');
      grad.addColorStop(0.5, 'rgba(' + rgb + ',0.9)');
      grad.addColorStop(1, 'rgba(' + rgb + ',0)');
    }
    g.fillStyle = grad; g.fillRect(0, 0, 64, 64);
    return c;
  }
  var sharp = makeSprite(false, '255,255,255'), soft = makeSprite(true, '255,255,255');
  // White flakes vanish on the light page, so they turn blue-gray below the hero.
  var sharpDay = makeSprite(false, '120,150,185'), softDay = makeSprite(true, '120,150,185');
  var page = document.getElementById('main');

  function resize() {
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth; H = window.innerHeight;
    canvas.width = W * dpr; canvas.height = H * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  resize();
  window.addEventListener('resize', resize);

  function makeFlake(anywhere) {
    var r = Math.random();
    var depth = r < 0.5 ? 0 : r < 0.85 ? 1 : 2; // far / mid / near
    return {
      x: Math.random() * W,
      y: anywhere ? Math.random() * H : -12,
      depth: depth,
      size: [2, 4, 9][depth] * 0.44 * (0.7 + Math.random() * 0.6),
      fall: [26, 44, 66][depth] * (0.75 + Math.random() * 0.5),
      vx: 0, vy: 0,
      swayPhase: Math.random() * Math.PI * 2,
      swayAmp: 6 + Math.random() * 14,
      alpha: [0.35, 0.55, 0.35][depth] * 0.65
    };
  }
  var flakes = [];
  for (var i = 0; i < COUNT; i++) flakes.push(makeFlake(true));

  var wind = { x: 0, y: 0 };
  var mouse = { x: -9999, y: -9999, px: -9999, py: -9999 };
  window.addEventListener('pointermove', function (e) {
    if (mouse.px > -9000) {
      wind.x = Math.max(-MAX_WIND, Math.min(MAX_WIND, (e.clientX - mouse.px) * 0.12));
      wind.y = Math.max(-MAX_WIND, Math.min(MAX_WIND, (e.clientY - mouse.py) * 0.12));
    }
    mouse.px = mouse.x = e.clientX;
    mouse.py = mouse.y = e.clientY;
  });

  var windScale = [0.56, 0.84, 1.22]; // parallax per depth layer
  var r2 = WIND_RADIUS * WIND_RADIUS;
  var running = true, last = performance.now();

  function step(now) {
    if (!running) return;
    var dt = Math.min((now - last) / 1000, 0.05); last = now;
    var t = now / 1000;
    ctx.clearRect(0, 0, W, H);
    var decay = Math.pow(0.92, dt * 60);
    wind.x *= decay; wind.y *= decay;
    var lerp = 1 - Math.pow(0.94, dt * 60);
    var pageTop = document.documentElement.dataset.theme === 'light' ? page.getBoundingClientRect().top : Infinity;
    for (var i = 0; i < flakes.length; i++) {
      var f = flakes[i];
      var dx = f.x - mouse.x, dy = f.y - mouse.y;
      var d2 = dx * dx + dy * dy;
      var influence = d2 < r2 * 4 ? Math.exp(-d2 / r2) : 0; // gaussian falloff
      var targetVx = wind.x * 60 * windScale[f.depth] * (0.25 + influence);
      var targetVy = f.fall + wind.y * 30 * windScale[f.depth] * influence;
      f.vx += (targetVx - f.vx) * lerp;
      f.vy += (targetVy - f.vy) * lerp;
      f.x += (f.vx + Math.sin(t * 1.4 + f.swayPhase) * f.swayAmp) * dt;
      f.y += f.vy * dt;
      if (f.y > H + 14) flakes[i] = f = makeFlake(false);
      if (f.x > W + 20) f.x = -20; else if (f.x < -20) f.x = W + 20;
      ctx.globalAlpha = f.alpha;
      var s = f.size * 2;
      var day = f.y > pageTop;
      ctx.drawImage(f.depth === 2 ? (day ? softDay : soft) : (day ? sharpDay : sharp), f.x - s / 2, f.y - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { running = false; }
    else if (!running) { running = true; last = performance.now(); requestAnimationFrame(step); }
  });
})();
