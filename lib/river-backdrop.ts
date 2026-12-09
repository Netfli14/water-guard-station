// Landscape in instrument space. It redraws only when the viewport changes.
export function drawRiverBackdrop(ctx: CanvasRenderingContext2D, width: number, height: number) {
  const shore = height * .33;
  let seed = 518;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  const sky = ctx.createLinearGradient(0, 0, 0, shore);
  sky.addColorStop(0, "#101c33");
  sky.addColorStop(.68, "#35435b");
  sky.addColorStop(1, "#76677a");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, width, shore + 1);

  // A small pocket of dusk along the far bank.
  const glowX = width * .77;
  const glow = ctx.createRadialGradient(glowX, shore, 0, glowX, shore, width * .30);
  glow.addColorStop(0, "rgba(241,191,158,.64)");
  glow.addColorStop(.45, "rgba(225,150,160,.20)");
  glow.addColorStop(1, "rgba(225,150,160,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, width, shore);

  function bank(base: number, amp: number, phase: number, fill: string) {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, shore + 2);
    for (let x = 0; x <= width + 3; x += 3) {
      const u = x / width;
      const relief = .5 + .30 * Math.sin(10 * u + phase) + .20 * Math.sin(25 * u - phase);
      ctx.lineTo(x, shore - height * (base + amp * relief) - random() * .8);
    }
    ctx.lineTo(width + 3, shore + 2);
    ctx.closePath();
    ctx.fill();
  }
  bank(.017, .062, 1.8, "#4d5063");
  bank(.006, .045, -.8, "#323e52");
  bank(0, .017, 3.4, "#202f43");

  const water = ctx.createLinearGradient(0, shore, 0, height);
  water.addColorStop(0, "#4d5367");
  water.addColorStop(.14, "#303f58");
  water.addColorStop(.58, "#1a3049");
  water.addColorStop(1, "#101e34");
  ctx.fillStyle = water;
  ctx.fillRect(0, shore, width, height - shore);

  // Ripples broaden toward the viewer. Warm glints stay under the sky glow.
  ctx.lineCap = "round";
  for (let row = 0; row < 53; row++) {
    const depth = (row + .35) / 53;
    const y = shore + (height - shore) * depth ** 1.7;
    for (let x = -15; x < width;) {
      const length = (2 + 18 * depth ** 1.35) * (.6 + random() * 2.8);
      const light = Math.exp(-(((x - glowX) / (width * (.065 + .17 * depth))) ** 2));
      const alpha = .07 + random() * .14;
      ctx.strokeStyle = light > .43 && random() < light
        ? 'rgba(240,197,173,' + (alpha + .10 * light) + ')'
        : 'rgba(141,172,192,' + alpha + ')';
      ctx.lineWidth = .48 + depth * .68;
      const drift = (random() - .5) * depth * 2.7;
      ctx.beginPath();
      ctx.moveTo(x, y + drift);
      ctx.bezierCurveTo(x + length * .3, y - depth, x + length * .7, y + drift + depth, x + length, y);
      ctx.stroke();
      x += length + (1 + random() * 11) * (1 + depth * 4);
    }
  }
}
