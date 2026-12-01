export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

const DOME_CENTER_X = LOGICAL_WIDTH * 0.5;
const DOME_CENTER_Y = LOGICAL_HEIGHT * 0.52;
const DOME_RADIUS = 315;

/**
 * Generates deterministic background stars inside the observatory sky.
 * @param {number} count
 */
export function createStarfield(count = 110) {
  const stars = [];
  let seed = 4219;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };

  for (let i = 0; i < count; i += 1) {
    stars.push({
      x: rand() * LOGICAL_WIDTH,
      y: rand() * LOGICAL_HEIGHT,
      radius: 0.7 + rand() * 1.6,
      baseAlpha: 0.25 + rand() * 0.65,
      phase: rand() * Math.PI * 2,
      speed: 0.8 + rand() * 1.8,
    });
  }
  return stars;
}

/**
 * Draws the dark observatory-dome backdrop, starfield, astrolabe rings, and slit ribs.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array} stars
 * @param {number} time
 */
export function renderObservatoryBackdrop(ctx, stars, time) {
  // Deep night sky gradient
  const skyGrad = ctx.createRadialGradient(
    DOME_CENTER_X,
    DOME_CENTER_Y - 40,
    40,
    DOME_CENTER_X,
    DOME_CENTER_Y,
    760
  );
  skyGrad.addColorStop(0, '#101d3a');
  skyGrad.addColorStop(0.55, '#081022');
  skyGrad.addColorStop(1, '#04070f');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Twinkling starfield
  for (const star of stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
    ctx.fillStyle = `rgba(214, 232, 255, ${(star.baseAlpha * twinkle).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.save();
  ctx.translate(DOME_CENTER_X, DOME_CENTER_Y);

  // Outer dome aperture shadow ring
  ctx.strokeStyle = 'rgba(92, 148, 230, 0.16)';
  ctx.lineWidth = 2;
  for (const r of [120, 215, DOME_RADIUS]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Subtle degree tick marks around the observatory dome perimeter
  ctx.strokeStyle = 'rgba(130, 178, 245, 0.22)';
  ctx.lineWidth = 1.25;
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const inner = deg % 45 === 0 ? DOME_RADIUS - 14 : DOME_RADIUS - 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
    ctx.lineTo(Math.cos(rad) * DOME_RADIUS, Math.sin(rad) * DOME_RADIUS);
    ctx.stroke();
  }

  // Architectural observatory dome ribs
  ctx.strokeStyle = 'rgba(72, 114, 180, 0.14)';
  ctx.lineWidth = 1.5;
  for (let i = 0; i < 6; i += 1) {
    const angle = (i * Math.PI) / 3 + 0.12;
    ctx.beginPath();
    ctx.moveTo(Math.cos(angle) * 60, Math.sin(angle) * 60);
    ctx.lineTo(Math.cos(angle) * 580, Math.sin(angle) * 580);
    ctx.stroke();
  }

  // Equatorial crosshair axes
  ctx.setLineDash([5, 8]);
  ctx.strokeStyle = 'rgba(120, 170, 240, 0.14)';
  ctx.beginPath();
  ctx.moveTo(-DOME_RADIUS - 40, 0);
  ctx.lineTo(DOME_RADIUS + 40, 0);
  ctx.moveTo(0, -DOME_RADIUS - 25);
  ctx.lineTo(0, DOME_RADIUS + 25);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.restore();
}

/**
 * Draws the sweeping observatory telescope scanner beam.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, angle: number, halfFov: number, range: number, alert: boolean }} beam
 */
export function renderScannerBeam(ctx, beam) {
  ctx.save();
  const grad = ctx.createRadialGradient(
    beam.x,
    beam.y,
    12,
    beam.x,
    beam.y,
    beam.range
  );

  if (beam.alert) {
    grad.addColorStop(0, 'rgba(255, 96, 112, 0.48)');
    grad.addColorStop(1, 'rgba(255, 72, 92, 0.02)');
  } else {
    grad.addColorStop(0, 'rgba(94, 206, 255, 0.30)');
    grad.addColorStop(1, 'rgba(94, 206, 255, 0.02)');
  }

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(beam.x, beam.y);
  ctx.arc(
    beam.x,
    beam.y,
    beam.range,
    beam.angle - beam.halfFov,
    beam.angle + beam.halfFov
  );
  ctx.closePath();
  ctx.fill();

  // Telescope mount hub
  ctx.fillStyle = '#1b2c4c';
  ctx.strokeStyle = beam.alert ? '#ff7084' : '#73c7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(beam.x, beam.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws the target celestial node.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, radius: number }} beacon
 * @param {number} time
 */
export function renderBeacon(ctx, beacon, time) {
  const pulse = 1 + 0.14 * Math.sin(time * 4);
  ctx.save();
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, beacon.radius * 1.45 * pulse, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#ffd666';
  ctx.beginPath();
  ctx.arc(beacon.x, beacon.y, beacon.radius * 0.65, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the player probe inside the dome.
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, radius: number }} player
 */
export function renderPlayer(ctx, player) {
  ctx.save();
  ctx.fillStyle = 'rgba(115, 226, 255, 0.22)';
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius * 1.65, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#8ef0ff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(player.x, player.y, player.radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

/**
 * Draws a centered modal panel for MENU, LEVEL_COMPLETE, CAUGHT, and VICTORY states.
 */
export function renderOverlayCard(
  ctx,
  { eyebrow, title, subtitle, prompt, accent = '#73c7ff' }
) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 8, 18, 0.72)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const cardW = 580;
  const cardH = 264;
  const cardX = (LOGICAL_WIDTH - cardW) * 0.5;
  const cardY = (LOGICAL_HEIGHT - cardH) * 0.5;

  ctx.fillStyle = 'rgba(12, 21, 42, 0.94)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.75;
  roundRect(ctx, cardX, cardY, cardW, cardH, 14);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';

  ctx.fillStyle = accent;
  ctx.font = '600 13px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(eyebrow.toUpperCase(), LOGICAL_WIDTH * 0.5, cardY + 52);

  ctx.fillStyle = '#f2f7ff';
  ctx.font = '700 38px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, LOGICAL_WIDTH * 0.5, cardY + 108);

  ctx.fillStyle = '#9bb2d4';
  ctx.font = '400 17px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(subtitle, LOGICAL_WIDTH * 0.5, cardY + 150);

  ctx.fillStyle = '#e6f0ff';
  ctx.font = '600 15px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(prompt, LOGICAL_WIDTH * 0.5, cardY + 212);

  ctx.restore();
}

function roundRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.lineTo(x + width - radius, y);
  ctx.quadraticCurveTo(x + width, y, x + width, y + radius);
  ctx.lineTo(x + width, y + height - radius);
  ctx.quadraticCurveTo(x + width, y + height, x + width - radius, y + height);
  ctx.lineTo(x + radius, y + height);
  ctx.quadraticCurveTo(x, y + height, x, y + height - radius);
  ctx.lineTo(x, y + radius);
  ctx.quadraticCurveTo(x, y, x + radius, y);
  ctx.closePath();
}
