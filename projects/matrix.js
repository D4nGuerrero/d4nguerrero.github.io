// Matrix rain backdrop for the project directory.
(function () {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  var GLYPHS = 'ｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄﾅﾆﾇﾈﾉﾊﾋﾌﾍﾎﾏﾐﾑﾒﾓﾔﾕﾖﾗﾘﾙﾚﾛﾜﾝ0123456789';
  var FRAME_MS = 50;
  var INK = '#101114';

  var canvas = document.createElement('canvas');
  canvas.className = 'matrix-rain';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.insertBefore(canvas, document.body.firstChild);
  var ctx = canvas.getContext('2d');

  var width = 0;
  var height = 0;
  var cell = 18;
  var rows = 0;
  var drops = [];
  var last = 0;
  var raf = 0;
  var running = false;

  function randomGlyph() {
    return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
  }

  function resize() {
    width = window.innerWidth;
    height = window.innerHeight;
    var dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    cell = width < 640 ? 14 : 18;
    ctx.font = cell + 'px ui-monospace, "Cascadia Mono", Consolas, monospace';
    ctx.textBaseline = 'top';
    rows = Math.ceil(height / cell);
    drops = [];
    for (var i = 0, cols = Math.ceil(width / cell); i < cols; i++) {
      drops.push(Math.floor(Math.random() * rows * 2 - rows));
    }
    ctx.fillStyle = INK;
    ctx.fillRect(0, 0, width, height);
  }

  function draw(now) {
    if (!running) return;
    raf = requestAnimationFrame(draw);
    if (now - last < FRAME_MS) return;
    last = now;

    ctx.fillStyle = 'rgba(16, 17, 20, 0.1)';
    ctx.fillRect(0, 0, width, height);

    for (var i = 0; i < drops.length; i++) {
      var row = drops[i];
      var x = i * cell;
      var tailY = (row - 1) * cell;
      var headY = row * cell;

      ctx.fillStyle = INK;
      ctx.fillRect(x, tailY, cell, cell);
      ctx.fillStyle = '#00ff41';
      ctx.fillText(randomGlyph(), x, tailY);

      ctx.fillStyle = INK;
      ctx.fillRect(x, headY, cell, cell);
      ctx.fillStyle = '#d6ffe0';
      ctx.fillText(randomGlyph(), x, headY);

      drops[i] = row > rows && Math.random() > 0.975
        ? -Math.floor(Math.random() * rows)
        : row + 1;
    }
  }

  function start() {
    if (running) return;
    running = true;
    last = 0;
    raf = requestAnimationFrame(draw);
  }

  function stop() {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) stop();
    else start();
  });

  resize();
  start();
})();
