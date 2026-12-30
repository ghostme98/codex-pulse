// A folded mesh of particles. Only decoration, never used to represent data.
(() => {
  const canvas = document.getElementById('wave');
  const ctx = canvas.getContext('2d');
  const { sin, cos, exp, PI } = Math;
  let width, height, visible = true, frame, last = 0, phase = 0;
  let pointer = 0, tilt = 0;
  let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const dots = Array.from({length: 230}, () =>
    [Math.random(), Math.random(), Math.random(), Math.random() * PI * 2]);

  function paint(t) {
    if (!width || !height) return;
    ctx.clearRect(0, 0, width, height);
    ctx.globalCompositeOperation = 'lighter';
    const spacing = Math.max(3.4, width / 245);
    const columns = Math.ceil(width / spacing) + 1;
    const size = Math.min(1, width / 510);
    const glowX = .69 + sin(t * .32) * .035;
    const glow = ctx.createRadialGradient(width*glowX, height*.51, 1,
      width*glowX, height*.51, width*.36);
    glow.addColorStop(0, 'rgba(140,230,26,.088)');
    glow.addColorStop(1, 'rgba(104,180,26,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0,0,width,height);

    for (const [x, y, r, f] of dots) {
      const px = ((x + t * .006 * (r + .25)) % 1) * width;
      const py = (y + .05 * sin(t * .6 + f)) * height;
      ctx.fillStyle = '#c1ff51';
      ctx.globalAlpha = (.25 + .22 * sin(t + f)) * r + .07;
      const d = .55 + 1.45 * r;
      ctx.fillRect(px,py,d,d);
      if (r > .91) {
        ctx.globalAlpha *= .09;
        ctx.fillRect(px-2,py-2,d+4,d+4);
      }
    }
    // The two surfaces have different phases and refract through one another.
    for (let layer = 0; layer < 2; layer++) {
      const rows = layer ? 56 : 34;
      for (let k = 0; k <= rows; k++) {
        const z = k / rows, depth = z - .5;
        const edge = Math.pow(Math.abs(depth * 2), 5);
        const strength = layer ? (.23 + .35 * edge + .14 * z) : (.105 + .18 * edge);
        const drift = sin(t * .4 + z * 2) * .025;
        const offset = (k * .4 + t * .6) % 1;
        const radius = (layer ? 1.28 : 1.02) * (1 + z * .35 + .32 * edge) * (.6 + size * .4);
        ctx.fillStyle = layer ? (z > .77 ? '#a7f32a' : '#bdff50') : '#6fed65';
        ctx.strokeStyle = layer ? '#b7ff32' : '#6be94d';
        const filament = k % 3 === 0 || k === rows;
        if (filament) ctx.beginPath();
        for (let j = -1; j <= columns; j++) {
          const x = (j + offset) * spacing, u = x / width;
          const a = u + drift + depth * (layer ? .185 : -.15);
          const crest = exp(-((a - .711 + .025 * cos(t * .45)) ** 2) * 93);
          const ripple = sin(14.1 * a - t * .48 + .55 * sin(t * .44));
          let y;
          if (layer) {
            y = .67 + .12 * ripple + .07 * sin(23 * a - 1.9 - .49*t)
                - .435 * crest + .065 * sin(7 * a + t * .4)
                + depth * (.40 + .17 * cos(12 * u + 1.3 + t * .3))
                + .09 * sin(8 * a - .7 + 5 * z + .3*t) - .14 * sin(4.2*z + 1.1*u);
          } else {
            y = .625 - .16 * sin(11.4 * a + 3.1 + .22*t)
                + .105 * sin(18 * a + .37*t + z * 3.8)
                + depth * .46 - .14 * cos(18 * u - 1.2 + .23*t) * sin(4*z);
          }
          y = (y + tilt * (.045 + .08 * depth) * sin(8*u + z)) * height;
          ctx.globalAlpha = Math.min(.96, strength * (.77 + .28 * cos(z * 7 - 8*u + t*.7) + .25 * crest));
          ctx.fillRect(x, y, radius, radius);
          if (filament) ctx.lineTo(x + radius / 2, y + radius / 2);
        }
        if (filament) {
          ctx.globalAlpha = strength * (edge > .92 ? .68 : .32);
          ctx.lineWidth = edge > .92 ? 1.15 : .65;
          ctx.stroke();
        }
      }
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }
  function animate(now) {
    if (now - last > 1000/26) {
      phase += Math.min(70, now-last) * .001;
      last = now;
      tilt += (pointer - tilt) * .075;
      paint(phase);
    }
    frame = requestAnimationFrame(animate);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (!paused && visible && !document.hidden) frame = requestAnimationFrame(animate);
  }
  window.pulseWave = {
    get paused() { return paused; },
    set paused(value) { paused = value; update(); }
  };
  new ResizeObserver(() => {
    const scale = Math.min(2, devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    canvas.width = Math.round(width*scale);
    canvas.height = Math.round(height*scale);
    ctx.setTransform(scale,0,0,scale,0,0);
    paint(phase);
  }).observe(canvas);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    update();
  }).observe(canvas);
  canvas.parentElement.addEventListener('pointermove', e => {
    pointer = (e.clientY - canvas.getBoundingClientRect().top)/height * 2 - 1;
  });
  canvas.parentElement.addEventListener('pointerleave', () => { pointer = 0; });
  document.addEventListener('visibilitychange', update);
})();
