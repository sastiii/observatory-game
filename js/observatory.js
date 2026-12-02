export const LOGICAL_WIDTH = 1280;
export const LOGICAL_HEIGHT = 720;

const DOME_CENTER_X = LOGICAL_WIDTH * 0.5;
const DOME_CENTER_Y = LOGICAL_HEIGHT * 0.52;
const DOME_RADIUS = 315;

// Eclipse & shadow zone geometry (dark navy, violet, golden sunlight palette)
const ECLIPSE_POS = { x: 82, y: 92 };

export const LightingZone = Object.freeze({
  SUNLIGHT: 'SUNLIGHT',
  PENUMBRA: 'PENUMBRA',
  UMBRA: 'UMBRA',
});

export function createShadowState(startX = 870) {
  return {
    x: startX,
    targetX: startX,
    y: 385,
    umbraRx: 165,
    umbraRy: 118,
    penumbraRx: 325,
    penumbraRy: 235,
    minX: 250,
    maxX: 1030,
    speed: 340,
    isAdjusting: false,
  };
}

const DEFAULT_SHADOW = createShadowState();

/**
 * Determines which lighting zone (UMBRA, PENUMBRA, or SUNLIGHT) a point lies in.
 * Designed so the upcoming temperature system can query any position cleanly.
 * @param {number} x
 * @param {number} y
 * @param {ReturnType<typeof createShadowState>} [shadow]
 * @returns {'SUNLIGHT' | 'PENUMBRA' | 'UMBRA'}
 */
export function getLightingZoneAt(x, y, shadow = DEFAULT_SHADOW) {
  const dx = x - shadow.x;
  const dy = y - shadow.y;
  const umbraNorm = (dx / shadow.umbraRx) ** 2 + (dy / shadow.umbraRy) ** 2;
  if (umbraNorm <= 1) {
    return LightingZone.UMBRA;
  }
  const penumbraNorm =
    (dx / shadow.penumbraRx) ** 2 + (dy / shadow.penumbraRy) ** 2;
  if (penumbraNorm <= 1) {
    return LightingZone.PENUMBRA;
  }
  return LightingZone.SUNLIGHT;
}

// Chamfered octagonal stone balcony terrace bounds (keeps all playable sectors on deck)
const BALCONY_BOUNDS = {
  left: 28,
  right: 1252,
  top: 64,
  bottom: 696,
  chamferX: 148,
  chamferY: 121,
};

/**
 * Clamps a point (x, y) inside the chamfered octagonal observatory balcony terrace.
 * @param {number} x
 * @param {number} y
 * @param {number} [margin]
 * @returns {{ x: number, y: number }}
 */
export function clampToBalconyBounds(x, y, margin = 20) {
  const l = BALCONY_BOUNDS.left + margin;
  const r = BALCONY_BOUNDS.right - margin;
  const t = BALCONY_BOUNDS.top + margin;
  const b = BALCONY_BOUNDS.bottom - margin;
  const cx = Math.max(24, BALCONY_BOUNDS.chamferX - margin * 0.45);
  const cy = Math.max(24, BALCONY_BOUNDS.chamferY - margin * 0.45);

  let px = Math.max(l, Math.min(r, x));
  let py = Math.max(t, Math.min(b, y));

  const corners = [
    { u: (px - l) / cx, v: (py - t) / cy, apply: (u, v) => { px = l + u * cx; py = t + v * cy; } },
    { u: (r - px) / cx, v: (py - t) / cy, apply: (u, v) => { px = r - u * cx; py = t + v * cy; } },
    { u: (r - px) / cx, v: (b - py) / cy, apply: (u, v) => { px = r - u * cx; py = b - v * cy; } },
    { u: (px - l) / cx, v: (b - py) / cy, apply: (u, v) => { px = l + u * cx; py = b - v * cy; } },
  ];

  for (const corner of corners) {
    if (corner.u + corner.v < 1) {
      const shift = (1 - corner.u - corner.v) * 0.5;
      const u = Math.max(0, Math.min(1, corner.u + shift));
      const v = 1 - u;
      corner.apply(u, v);
      break;
    }
  }

  return { x: px, y: py };
}

const SUNLIGHT_MOTES = createSunlightMotes(20);

function createSunlightMotes(count) {
  const motes = [];
  let seed = 9173;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i += 1) {
    motes.push({
      dist: 130 + rand() * 680,
      offsetNorm: (rand() - 0.5) * 1.4,
      radius: 1.1 + rand() * 1.9,
      alpha: 0.25 + rand() * 0.45,
      speed: 0.6 + rand() * 1.1,
      phase: rand() * Math.PI * 2,
    });
  }
  return motes;
}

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
      tint: rand() > 0.78 ? 'gold' : rand() > 0.45 ? 'violet' : 'cool',
    });
  }
  return stars;
}

/**
 * Traces the chamfered octagonal observatory balcony terrace path.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} [inset]
 */
function traceBalconyPath(ctx, inset = 0) {
  const l = BALCONY_BOUNDS.left + inset;
  const r = BALCONY_BOUNDS.right - inset;
  const t = BALCONY_BOUNDS.top + inset;
  const b = BALCONY_BOUNDS.bottom - inset;
  const cx = Math.max(24, BALCONY_BOUNDS.chamferX - inset * 0.45);
  const cy = Math.max(24, BALCONY_BOUNDS.chamferY - inset * 0.45);

  ctx.beginPath();
  ctx.moveTo(l + cx, t);
  ctx.lineTo(r - cx, t);
  ctx.lineTo(r, t + cy);
  ctx.lineTo(r, b - cy);
  ctx.lineTo(r - cx, b);
  ctx.lineTo(l + cx, b);
  ctx.lineTo(l, b - cy);
  ctx.lineTo(l, t + cy);
  ctx.closePath();
}

/**
 * Renders the deep navy and violet night sky, stars, and upper-left solar eclipse.
 */
function renderEclipseSky(ctx, stars, time) {
  const skyGrad = ctx.createRadialGradient(
    ECLIPSE_POS.x + 80,
    ECLIPSE_POS.y + 40,
    30,
    DOME_CENTER_X,
    DOME_CENTER_Y,
    920
  );
  skyGrad.addColorStop(0, '#2e1d54');
  skyGrad.addColorStop(0.32, '#14173c');
  skyGrad.addColorStop(0.68, '#090e24');
  skyGrad.addColorStop(1, '#040611');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Atmospheric violet & golden nebula wisps in distant sky corners
  const nebulaBands = [
    { x: 1120, y: 120, r: 290, inner: 'rgba(116, 74, 210, 0.14)', outer: 'rgba(116, 74, 210, 0)' },
    { x: 140, y: 630, r: 260, inner: 'rgba(84, 108, 212, 0.12)', outer: 'rgba(84, 108, 212, 0)' },
    { x: 640, y: 55, r: 240, inner: 'rgba(255, 204, 102, 0.08)', outer: 'rgba(255, 204, 102, 0)' },
  ];
  for (const neb of nebulaBands) {
    const nebGrad = ctx.createRadialGradient(neb.x, neb.y, 10, neb.x, neb.y, neb.r);
    nebGrad.addColorStop(0, neb.inner);
    nebGrad.addColorStop(1, neb.outer);
    ctx.fillStyle = nebGrad;
    ctx.beginPath();
    ctx.arc(neb.x, neb.y, neb.r, 0, Math.PI * 2);
    ctx.fill();
  }

  for (const star of stars) {
    const twinkle = 0.55 + 0.45 * Math.sin(time * star.speed + star.phase);
    const alpha = (star.baseAlpha * twinkle).toFixed(3);
    if (star.tint === 'gold') {
      ctx.fillStyle = `rgba(255, 224, 148, ${alpha})`;
    } else if (star.tint === 'violet') {
      ctx.fillStyle = `rgba(196, 172, 255, ${alpha})`;
    } else {
      ctx.fillStyle = `rgba(214, 232, 255, ${alpha})`;
    }
    ctx.beginPath();
    ctx.arc(star.x, star.y, star.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Solar eclipse in the open upper-left sky beyond the balcony corner
  ctx.save();
  const coronaPulse = 1 + 0.04 * Math.sin(time * 2.1);

  const outerGlow = ctx.createRadialGradient(
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    18,
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    145 * coronaPulse
  );
  outerGlow.addColorStop(0, 'rgba(255, 230, 145, 0.58)');
  outerGlow.addColorStop(0.32, 'rgba(245, 166, 56, 0.30)');
  outerGlow.addColorStop(0.68, 'rgba(138, 86, 224, 0.18)');
  outerGlow.addColorStop(1, 'rgba(132, 82, 214, 0)');
  ctx.fillStyle = outerGlow;
  ctx.beginPath();
  ctx.arc(ECLIPSE_POS.x, ECLIPSE_POS.y, 145 * coronaPulse, 0, Math.PI * 2);
  ctx.fill();

  // Golden corona ring
  ctx.strokeStyle = 'rgba(255, 222, 128, 0.90)';
  ctx.lineWidth = 3.4;
  ctx.beginPath();
  ctx.arc(ECLIPSE_POS.x, ECLIPSE_POS.y, 29 * coronaPulse, 0, Math.PI * 2);
  ctx.stroke();

  // Rotating golden-violet solar flare spikes
  for (let i = 0; i < 12; i += 1) {
    const a = (i * Math.PI) / 6 + time * 0.05;
    const isMajor = i % 2 === 0;
    const len = isMajor ? 58 + 5 * Math.sin(time * 2 + i) : 42;
    ctx.strokeStyle = isMajor
      ? 'rgba(255, 222, 132, 0.44)'
      : 'rgba(186, 148, 255, 0.30)';
    ctx.lineWidth = isMajor ? 1.6 : 1.1;
    ctx.beginPath();
    ctx.moveTo(ECLIPSE_POS.x + Math.cos(a) * 28, ECLIPSE_POS.y + Math.sin(a) * 28);
    ctx.lineTo(ECLIPSE_POS.x + Math.cos(a) * len, ECLIPSE_POS.y + Math.sin(a) * len);
    ctx.stroke();
  }

  // Dark lunar disc
  ctx.fillStyle = '#050714';
  ctx.beginPath();
  ctx.arc(ECLIPSE_POS.x, ECLIPSE_POS.y, 26, 0, Math.PI * 2);
  ctx.fill();

  // Crisp golden diamond-ring rim accent
  ctx.strokeStyle = '#fff0b8';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(ECLIPSE_POS.x, ECLIPSE_POS.y, 26.5, 0.15, 1.35);
  ctx.stroke();
  ctx.restore();
}

/**
 * Renders the stone balcony terrace, masonry tiles, central walkway, and parapet.
 */
function renderBalconyArchitecture(ctx) {
  ctx.save();

  // Drop shadow of balcony terrace into the surrounding night sky
  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 24;
  ctx.fillStyle = '#0d1229';
  traceBalconyPath(ctx, 0);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Clip interior stone floor details to the balcony terrace
  ctx.save();
  traceBalconyPath(ctx, 4);
  ctx.clip();

  // Base dark navy-violet stone floor gradient
  const floorGrad = ctx.createRadialGradient(
    DOME_CENTER_X - 90,
    DOME_CENTER_Y - 60,
    50,
    DOME_CENTER_X,
    DOME_CENTER_Y,
    720
  );
  floorGrad.addColorStop(0, '#1e224b');
  floorGrad.addColorStop(0.55, '#141938');
  floorGrad.addColorStop(1, '#0c1026');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  // Staggered stone masonry tiles (deterministic shading, zero runtime randomness)
  const tileW = 76;
  const tileH = 44;
  const stonePalette = ['#151b3a', '#181f43', '#1c214a', '#121733'];
  for (let row = 1; row <= 16; row += 1) {
    const y = row * tileH;
    const offset = (row % 2) * (tileW * 0.5);
    for (let col = -1; col <= 17; col += 1) {
      const x = col * tileW + offset;
      const hash = ((row * 37 + col * 19) & 3);
      ctx.fillStyle = stonePalette[hash];
      ctx.fillRect(x + 1, y + 1, tileW - 2, tileH - 2);

      // Subtle top bevel on each stone slab
      ctx.fillStyle = 'rgba(148, 136, 224, 0.05)';
      ctx.fillRect(x + 2, y + 2, tileW - 4, 2);
    }
  }

  // Stone mortar grid lines
  ctx.strokeStyle = 'rgba(5, 8, 20, 0.58)';
  ctx.lineWidth = 1.25;
  for (let row = 1; row <= 16; row += 1) {
    const y = row * tileH;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(LOGICAL_WIDTH, y);
    ctx.stroke();

    const offset = (row % 2) * (tileW * 0.5);
    for (let col = -1; col <= 17; col += 1) {
      const x = col * tileW + offset;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x, y + tileH);
      ctx.stroke();
    }
  }

  // Central Walkway (grand north-south ceremonial aisle + subtle east-west cross-aisle)
  renderCentralWalkway(ctx);

  // Subtle inlaid astrolabe rings & degree ticks etched into the stone floor
  ctx.save();
  ctx.translate(DOME_CENTER_X, DOME_CENTER_Y);

  ctx.strokeStyle = 'rgba(138, 114, 214, 0.18)';
  ctx.lineWidth = 1.6;
  for (const r of [120, 215, DOME_RADIUS]) {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(245, 198, 96, 0.22)';
  ctx.lineWidth = 1.25;
  for (let deg = 0; deg < 360; deg += 15) {
    const rad = (deg * Math.PI) / 180;
    const inner = deg % 45 === 0 ? DOME_RADIUS - 14 : DOME_RADIUS - 7;
    ctx.beginPath();
    ctx.moveTo(Math.cos(rad) * inner, Math.sin(rad) * inner);
    ctx.lineTo(Math.cos(rad) * DOME_RADIUS, Math.sin(rad) * DOME_RADIUS);
    ctx.stroke();
  }

  ctx.setLineDash([5, 8]);
  ctx.strokeStyle = 'rgba(164, 138, 232, 0.14)';
  ctx.beginPath();
  ctx.moveTo(-DOME_RADIUS - 40, 0);
  ctx.lineTo(DOME_RADIUS + 40, 0);
  ctx.moveTo(0, -DOME_RADIUS - 25);
  ctx.lineTo(0, DOME_RADIUS + 25);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  ctx.restore(); // End interior balcony clip

  // Stone balustrade border, recessed ledge shadow, & golden brass inner trim
  ctx.strokeStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.lineWidth = 18;
  traceBalconyPath(ctx, 6);
  ctx.stroke();

  ctx.strokeStyle = '#252a54';
  ctx.lineWidth = 13;
  traceBalconyPath(ctx, 2);
  ctx.stroke();

  ctx.strokeStyle = '#3d447e';
  ctx.lineWidth = 3;
  traceBalconyPath(ctx, -2);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(245, 196, 92, 0.38)';
  ctx.lineWidth = 1.5;
  traceBalconyPath(ctx, 8);
  ctx.stroke();

  // Carved stone parapet pillars along balcony corners and edges
  const pillars = [
    [176, 64],
    [400, 64],
    [880, 64],
    [1104, 64],
    [1252, 185],
    [1252, 380],
    [1252, 575],
    [1104, 696],
    [880, 696],
    [400, 696],
    [176, 696],
    [28, 575],
    [28, 380],
    [28, 185],
  ];
  for (const [px, py] of pillars) {
    ctx.fillStyle = '#272c58';
    ctx.strokeStyle = '#525898';
    ctx.lineWidth = 1.5;
    ctx.fillRect(px - 8, py - 8, 16, 16);
    ctx.strokeRect(px - 8, py - 8, 16, 16);

    ctx.fillStyle = 'rgba(255, 212, 112, 0.52)';
    ctx.fillRect(px - 3, py - 3, 6, 6);
  }

  // Decorative inlaid brass corner medallions inside the 4 terrace corners
  const medallions = [
    [168, 148],
    [1112, 148],
    [1112, 612],
    [168, 612],
  ];
  for (const [mx, my] of medallions) {
    ctx.strokeStyle = 'rgba(245, 196, 92, 0.22)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(mx, my, 12, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = 'rgba(138, 114, 214, 0.16)';
    ctx.beginPath();
    ctx.arc(mx, my, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

/**
 * Renders the central stone walkway and dais leading across the balcony floor.
 */
function renderCentralWalkway(ctx) {
  const walkX = DOME_CENTER_X - 48;
  const walkW = 96;
  const crossY = DOME_CENTER_Y - 34;
  const crossH = 68;

  // Subtle horizontal cross-walkway
  ctx.fillStyle = '#1e234d';
  ctx.fillRect(BALCONY_BOUNDS.left, crossY, BALCONY_BOUNDS.right - BALCONY_BOUNDS.left, crossH);
  ctx.strokeStyle = 'rgba(245, 196, 92, 0.24)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(BALCONY_BOUNDS.left, crossY);
  ctx.lineTo(BALCONY_BOUNDS.right, crossY);
  ctx.moveTo(BALCONY_BOUNDS.left, crossY + crossH);
  ctx.lineTo(BALCONY_BOUNDS.right, crossY + crossH);
  ctx.stroke();

  // Primary vertical central walkway
  const walkGrad = ctx.createLinearGradient(walkX, 0, walkX + walkW, 0);
  walkGrad.addColorStop(0, '#1e224b');
  walkGrad.addColorStop(0.5, '#2b2d61');
  walkGrad.addColorStop(1, '#1e224b');
  ctx.fillStyle = walkGrad;
  ctx.fillRect(walkX, BALCONY_BOUNDS.top, walkW, BALCONY_BOUNDS.bottom - BALCONY_BOUNDS.top);

  // Carved walkway flagstones
  ctx.strokeStyle = 'rgba(10, 12, 30, 0.65)';
  ctx.lineWidth = 1.5;
  for (let y = 84; y < BALCONY_BOUNDS.bottom; y += 36) {
    ctx.beginPath();
    ctx.moveTo(walkX + 4, y);
    ctx.lineTo(walkX + walkW - 4, y);
    ctx.stroke();

    // Alternating gold-violet center inlay dot
    ctx.fillStyle = 'rgba(255, 212, 112, 0.25)';
    ctx.beginPath();
    ctx.arc(DOME_CENTER_X, y - 18, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Golden brass walkway curb rails
  ctx.strokeStyle = 'rgba(245, 198, 96, 0.5)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(walkX, BALCONY_BOUNDS.top);
  ctx.lineTo(walkX, BALCONY_BOUNDS.bottom);
  ctx.moveTo(walkX + walkW, BALCONY_BOUNDS.top);
  ctx.lineTo(walkX + walkW, BALCONY_BOUNDS.bottom);
  ctx.stroke();

  // Central raised stone dais around the scanner mount
  ctx.fillStyle = '#262958';
  ctx.strokeStyle = 'rgba(255, 212, 112, 0.45)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(DOME_CENTER_X, DOME_CENTER_Y, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(164, 138, 232, 0.32)';
  ctx.lineWidth = 1.25;
  ctx.beginPath();
  ctx.arc(DOME_CENTER_X, DOME_CENTER_Y, 38, 0, Math.PI * 2);
  ctx.stroke();
}

/**
 * Renders visually distinct lighter penumbra and dark umbra eclipse shadow zones on the balcony.
 */
function renderEclipseShadowZones(ctx, shadow, isShadowMode) {
  ctx.save();
  traceBalconyPath(ctx, 4);
  ctx.clip();

  // Horizontal eclipse shadow slide track (subtle guide when adjusting shadow)
  if (isShadowMode) {
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.24)';
    ctx.lineWidth = 1.5;
    ctx.setLineDash([4, 6]);
    ctx.beginPath();
    ctx.moveTo(shadow.minX, shadow.y);
    ctx.lineTo(shadow.maxX, shadow.y);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // 1. Soft Outer Atmospheric Feather (smooth transition from Sunlight into Penumbra)
  ctx.save();
  ctx.translate(shadow.x, shadow.y);
  ctx.scale(1, shadow.penumbraRy / shadow.penumbraRx);

  const outerFeatherR = shadow.penumbraRx * 1.16;
  const featherGrad = ctx.createRadialGradient(
    0,
    0,
    shadow.penumbraRx * 0.72,
    0,
    0,
    outerFeatherR
  );
  featherGrad.addColorStop(0, 'rgba(90, 58, 178, 0.42)');
  featherGrad.addColorStop(0.55, 'rgba(72, 46, 148, 0.24)');
  featherGrad.addColorStop(0.82, 'rgba(48, 34, 108, 0.10)');
  featherGrad.addColorStop(1, 'rgba(28, 22, 72, 0)');
  ctx.fillStyle = featherGrad;
  ctx.beginPath();
  ctx.arc(0, 0, outerFeatherR, 0, Math.PI * 2);
  ctx.fill();

  // Lighter Penumbra Zone (broad twilight-violet partial shadow)
  const penumbraGrad = ctx.createRadialGradient(
    0,
    0,
    shadow.umbraRx * 0.85,
    0,
    0,
    shadow.penumbraRx
  );
  penumbraGrad.addColorStop(0, 'rgba(54, 34, 118, 0.62)');
  penumbraGrad.addColorStop(0.55, 'rgba(94, 62, 184, 0.42)');
  penumbraGrad.addColorStop(0.88, 'rgba(74, 48, 152, 0.26)');
  penumbraGrad.addColorStop(1, 'rgba(66, 44, 142, 0.06)');
  ctx.fillStyle = penumbraGrad;
  ctx.beginPath();
  ctx.arc(0, 0, shadow.penumbraRx, 0, Math.PI * 2);
  ctx.fill();

  // Crisp penumbra boundary ring so the lighter violet zone reads clearly
  ctx.strokeStyle = isShadowMode
    ? 'rgba(255, 214, 102, 0.72)'
    : 'rgba(196, 162, 255, 0.50)';
  ctx.lineWidth = isShadowMode ? 2.4 : 1.8;
  ctx.setLineDash([8, 6]);
  ctx.beginPath();
  ctx.arc(0, 0, shadow.penumbraRx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();

  // 2. Smooth Penumbra-to-Umbra Feather + Dark Umbra Core
  ctx.save();
  ctx.translate(shadow.x, shadow.y);
  ctx.scale(1, shadow.umbraRy / shadow.umbraRx);

  const umbraFeatherR = shadow.umbraRx * 1.24;
  const umbraFeather = ctx.createRadialGradient(
    0,
    0,
    shadow.umbraRx * 0.72,
    0,
    0,
    umbraFeatherR
  );
  umbraFeather.addColorStop(0, 'rgba(6, 7, 22, 0.64)');
  umbraFeather.addColorStop(0.55, 'rgba(16, 12, 42, 0.36)');
  umbraFeather.addColorStop(1, 'rgba(32, 22, 74, 0)');
  ctx.fillStyle = umbraFeather;
  ctx.beginPath();
  ctx.arc(0, 0, umbraFeatherR, 0, Math.PI * 2);
  ctx.fill();

  const umbraGrad = ctx.createRadialGradient(0, 0, 18, 0, 0, shadow.umbraRx);
  umbraGrad.addColorStop(0, 'rgba(2, 3, 12, 0.92)');
  umbraGrad.addColorStop(0.72, 'rgba(4, 6, 18, 0.86)');
  umbraGrad.addColorStop(0.92, 'rgba(10, 9, 30, 0.70)');
  umbraGrad.addColorStop(1, 'rgba(18, 14, 46, 0.35)');
  ctx.fillStyle = umbraGrad;
  ctx.beginPath();
  ctx.arc(0, 0, shadow.umbraRx, 0, Math.PI * 2);
  ctx.fill();

  // Crisp violet-gold umbra rim separating dark umbra from lighter penumbra
  ctx.strokeStyle = isShadowMode
    ? 'rgba(255, 214, 102, 0.85)'
    : 'rgba(148, 110, 238, 0.62)';
  ctx.lineWidth = isShadowMode ? 2.5 : 1.9;
  ctx.beginPath();
  ctx.arc(0, 0, shadow.umbraRx, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Subtle zone tags inside penumbra and umbra for clear visual distinction
  ctx.textAlign = 'center';
  ctx.font = '600 11px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = 'rgba(218, 198, 255, 0.74)';
  ctx.fillText('PENUMBRA', shadow.x, shadow.y - shadow.penumbraRy + 22);

  ctx.fillStyle = 'rgba(164, 140, 232, 0.72)';
  ctx.fillText('UMBRA', shadow.x, shadow.y + shadow.umbraRy - 14);

  // Left/right shift arrow cues when adjusting shadow
  if (isShadowMode) {
    ctx.fillStyle = 'rgba(255, 214, 102, 0.9)';
    ctx.font = '700 20px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('‹', shadow.x - shadow.umbraRx - 20, shadow.y + 7);
    ctx.fillText('›', shadow.x + shadow.umbraRx + 20, shadow.y + 7);
  }

  ctx.restore();
}

/**
 * Renders the golden sunlight illumination and diagonal sunlight beam across the balcony floor.
 */
function renderSunlightBeam(ctx, time) {
  ctx.save();
  traceBalconyPath(ctx, 4);
  ctx.clip();

  // Warm ambient sunlight sheen across un-shadowed stone
  const ambientSun = ctx.createLinearGradient(0, 64, LOGICAL_WIDTH, LOGICAL_HEIGHT);
  ambientSun.addColorStop(0, 'rgba(255, 214, 112, 0.14)');
  ambientSun.addColorStop(0.55, 'rgba(255, 196, 78, 0.08)');
  ambientSun.addColorStop(1, 'rgba(245, 166, 56, 0.03)');
  ctx.fillStyle = ambientSun;
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const beamAngle = 0.67;
  const beamLength = 940;
  const halfSpread = 0.23;

  // Outer warm golden atmospheric beam
  const outerGrad = ctx.createRadialGradient(
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    30,
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    beamLength
  );
  outerGrad.addColorStop(0, 'rgba(255, 224, 128, 0.34)');
  outerGrad.addColorStop(0.45, 'rgba(255, 202, 82, 0.18)');
  outerGrad.addColorStop(0.85, 'rgba(245, 166, 56, 0.06)');
  outerGrad.addColorStop(1, 'rgba(245, 166, 56, 0)');

  ctx.fillStyle = outerGrad;
  ctx.beginPath();
  ctx.moveTo(ECLIPSE_POS.x, ECLIPSE_POS.y);
  ctx.arc(
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    beamLength,
    beamAngle - halfSpread,
    beamAngle + halfSpread
  );
  ctx.closePath();
  ctx.fill();

  // Inner concentrated golden shaft
  const innerGrad = ctx.createRadialGradient(
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    30,
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    beamLength * 0.86
  );
  innerGrad.addColorStop(0, 'rgba(255, 238, 168, 0.32)');
  innerGrad.addColorStop(0.5, 'rgba(255, 212, 102, 0.15)');
  innerGrad.addColorStop(1, 'rgba(255, 200, 82, 0)');

  ctx.fillStyle = innerGrad;
  ctx.beginPath();
  ctx.moveTo(ECLIPSE_POS.x, ECLIPSE_POS.y);
  ctx.arc(
    ECLIPSE_POS.x,
    ECLIPSE_POS.y,
    beamLength * 0.86,
    beamAngle - halfSpread * 0.5,
    beamAngle + halfSpread * 0.5
  );
  ctx.closePath();
  ctx.fill();

  // Soft golden edge highlights
  ctx.strokeStyle = 'rgba(255, 224, 130, 0.22)';
  ctx.lineWidth = 1.5;
  for (const edgeAngle of [beamAngle - halfSpread, beamAngle + halfSpread]) {
    ctx.beginPath();
    ctx.moveTo(
      ECLIPSE_POS.x + Math.cos(edgeAngle) * 40,
      ECLIPSE_POS.y + Math.sin(edgeAngle) * 40
    );
    ctx.lineTo(
      ECLIPSE_POS.x + Math.cos(edgeAngle) * (beamLength * 0.82),
      ECLIPSE_POS.y + Math.sin(edgeAngle) * (beamLength * 0.82)
    );
    ctx.stroke();
  }

  // Animated golden dust motes drifting inside the sunlight beam
  for (const mote of SUNLIGHT_MOTES) {
    const drift = Math.sin(time * mote.speed + mote.phase) * 10;
    const angle = beamAngle + mote.offsetNorm * (halfSpread * 0.72);
    const mx = ECLIPSE_POS.x + Math.cos(angle) * mote.dist + drift;
    const my = ECLIPSE_POS.y + Math.sin(angle) * mote.dist - drift * 0.5;
    const fade = 0.65 + 0.35 * Math.sin(time * (mote.speed * 1.4) + mote.phase);
    ctx.fillStyle = `rgba(255, 232, 150, ${(mote.alpha * fade).toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(mx, my, mote.radius, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle zone tag inside the golden sunlight beam
  ctx.fillStyle = 'rgba(255, 232, 152, 0.72)';
  ctx.font = '600 11px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('SUNLIGHT', 265, 224);

  ctx.restore();
}

/**
 * Renders a decorative brass-and-navy refractor telescope on the north balcony overlook.
 */
function renderDecorativeTelescope(ctx) {
  const tx = DOME_CENTER_X;
  const ty = 64;
  const aimAngle = Math.atan2(ECLIPSE_POS.y - ty, ECLIPSE_POS.x - tx);

  ctx.save();
  ctx.translate(tx, ty);

  // Stone overlook platform & vernier degree ring under the telescope
  ctx.fillStyle = '#242854';
  ctx.strokeStyle = 'rgba(255, 212, 112, 0.48)';
  ctx.lineWidth = 1.75;
  ctx.beginPath();
  ctx.arc(0, 0, 26, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = 'rgba(176, 152, 240, 0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(0, 0, 20, 0, Math.PI * 2);
  ctx.stroke();
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 4) {
    ctx.beginPath();
    ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.lineTo(Math.cos(a) * 22, Math.sin(a) * 22);
    ctx.stroke();
  }

  // Cast shadow on pedestal
  ctx.fillStyle = 'rgba(4, 6, 18, 0.55)';
  ctx.beginPath();
  ctx.ellipse(6, 7, 17, 10, 0.2, 0, Math.PI * 2);
  ctx.fill();

  // Tripod / brass azimuth base legs
  ctx.strokeStyle = '#c89638';
  ctx.lineWidth = 3;
  for (const legAngle of [-2.35, -0.78, Math.PI * 0.5]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(Math.cos(legAngle) * 16, Math.sin(legAngle) * 16);
    ctx.stroke();
  }

  // Rotated optical tube aimed toward the eclipse
  ctx.save();
  ctx.rotate(aimAngle);

  // Main navy-violet enamel telescope barrel
  ctx.fillStyle = '#1b224b';
  ctx.strokeStyle = '#f0c05a';
  ctx.lineWidth = 1.5;
  ctx.fillRect(-14, -6, 38, 12);
  ctx.strokeRect(-14, -6, 38, 12);

  // Brass flared objective dew shield
  ctx.fillStyle = '#d9a441';
  ctx.fillRect(22, -7.5, 11, 15);
  ctx.strokeStyle = '#ffe59c';
  ctx.lineWidth = 1;
  ctx.strokeRect(22, -7.5, 11, 15);

  // Golden glass lens glint
  ctx.fillStyle = 'rgba(255, 232, 148, 0.78)';
  ctx.fillRect(32, -5.5, 2.5, 11);

  // Brass mid-mount collar & rear eyepiece
  ctx.fillStyle = '#e8b954';
  ctx.fillRect(-2, -7, 6, 14);
  ctx.fillStyle = '#c49134';
  ctx.fillRect(-22, -3, 8, 6);

  // Small parallel finder scope
  ctx.fillStyle = '#2d356b';
  ctx.strokeStyle = '#e8b954';
  ctx.lineWidth = 1;
  ctx.fillRect(-4, -10.5, 18, 3.5);
  ctx.strokeRect(-4, -10.5, 18, 3.5);

  ctx.restore();

  // Center brass pivot cap
  ctx.fillStyle = '#f4c762';
  ctx.beginPath();
  ctx.arc(0, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * Draws the dark observatory-dome backdrop, eclipse sky, stone balcony,
 * central walkway, golden sunlight beam, movable umbra/penumbra zones, and decorative telescope.
 * @param {CanvasRenderingContext2D} ctx
 * @param {Array} stars
 * @param {number} time
 * @param {ReturnType<typeof createShadowState>} [shadow]
 * @param {boolean} [isShadowMode]
 */
export function renderObservatoryBackdrop(
  ctx,
  stars,
  time,
  shadow = DEFAULT_SHADOW,
  isShadowMode = false
) {
  renderEclipseSky(ctx, stars, time);
  renderBalconyArchitecture(ctx);
  renderSunlightBeam(ctx, time);
  renderEclipseShadowZones(ctx, shadow, isShadowMode);
  renderDecorativeTelescope(ctx);
}

export const HUD_RECTS = Object.freeze({
  zoneBadge: { x: 24, y: LOGICAL_HEIGHT - 29, w: 156, h: 24 },
  coolBtn: { x: 190, y: LOGICAL_HEIGHT - 30, w: 86, h: 26 },
  heatBtn: { x: 282, y: LOGICAL_HEIGHT - 30, w: 86, h: 26 },
  modePill: { x: 378, y: LOGICAL_HEIGHT - 30, w: 472, h: 26 },
  tempPanel: { x: 860, y: LOGICAL_HEIGHT - 30, w: 396, h: 26 },
  muteBtn: { x: 966, y: 14, w: 94, h: 28 },
  pauseBtn: { x: 874, y: 14, w: 84, h: 28 },
  restartBtn: { x: 1068, y: 14, w: 92, h: 28 },
  menuBtn: { x: 1168, y: 14, w: 86, h: 28 },
});

export function isPointInRect(px, py, rect) {
  return (
    px >= rect.x &&
    px <= rect.x + rect.w &&
    py >= rect.y &&
    py <= rect.y + rect.h
  );
}

/**
 * Creates the bimetallic strip temperature state on the observatory balcony.
 * @param {number} [x]
 * @param {number} [y]
 * @param {number} [initialTemp]
 */
export function createBimetallicStrip(x = 450, y = 385, initialTemp = 35) {
  return {
    x,
    y,
    temp: initialTemp,
    visualTemp: initialTemp,
    visualVel: 0,
    minTemp: 0,
    maxTemp: 100,
    zone: LightingZone.SUNLIGHT,
    rate: 0,
  };
}

export const TARGET_TEMP_MIN = 65;
export const TARGET_TEMP_MAX = 75;

export const LATCH_POS = Object.freeze({ x: 535, y: 345, radius: 22 });

/**
 * Creates the circuit latch puzzle state connected to the bimetallic strip.
 */
export function createCircuitState(x = LATCH_POS.x, y = LATCH_POS.y) {
  return {
    x,
    y,
    radius: LATCH_POS.radius,
    activated: false,
    latchProgress: 0, // 0..1 charging progress while strip is inside 65-75
    flashTimer: 0, // visual burst timer upon activation
    lockedHintTimer: 0, // brief reminder if player tries activating outside 65-75
    particles: [], // activation spark particles
  };
}

/**
 * Spawns glowing spark burst particles for circuit or beacon activation.
 */
export function spawnCircuitBurst(circuit, x, y, count = 18, color = '#7cf2c2') {
  for (let i = 0; i < count; i += 1) {
    const angle = (Math.PI * 2 * i) / count + (i % 3) * 0.12;
    const speed = 48 + (i % 5) * 26;
    circuit.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      life: 0.55 + (i % 4) * 0.14,
      maxLife: 0.55 + (i % 4) * 0.14,
      radius: 1.8 + (i % 3) * 0.9,
      color,
    });
  }
}

/**
 * Updates active circuit burst particles using delta-time.
 */
export function updateCircuitParticles(circuit, dt) {
  for (let i = circuit.particles.length - 1; i >= 0; i -= 1) {
    const p = circuit.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vx *= Math.exp(-3.2 * dt);
    p.vy *= Math.exp(-3.2 * dt);
    p.life -= dt;
    if (p.life <= 0) {
      circuit.particles.splice(i, 1);
    }
  }
}

/**
 * Returns true when the bimetallic strip temperature is within the target 65-75 band.
 * @param {number} temp
 */
export function isStripInTargetRange(temp) {
  return temp >= TARGET_TEMP_MIN && temp <= TARGET_TEMP_MAX;
}

/**
 * Computes the normalized bending percentage (0-100) from strip temperature.
 * @param {number} temp
 */
export function getBendingLevel(temp) {
  return Math.round(Math.max(0, Math.min(100, temp)));
}

/**
 * Renders clickable Cool/Heat controls, the control-mode indicator pill,
 * and the player's current lighting zone badge.
 */
export function renderControlModeIndicator(
  ctx,
  {
    isShadowMode,
    shiftHeld,
    playerZone,
    heatingActive = false,
    coolingActive = false,
    hoveredControl = null,
  }
) {
  ctx.save();
  ctx.textBaseline = 'middle';

  // 1. Bottom-left compact lighting zone badge
  if (playerZone) {
    const zoneColors = {
      [LightingZone.SUNLIGHT]: { border: '#ffd666', text: '#ffe8a3', dot: '#ffd666' },
      [LightingZone.PENUMBRA]: { border: '#b894ff', text: '#decbff', dot: '#b894ff' },
      [LightingZone.UMBRA]: { border: '#7b5cd6', text: '#b5a2f2', dot: '#4d3696' },
    };
    const palette = zoneColors[playerZone] ?? zoneColors[LightingZone.SUNLIGHT];
    const z = HUD_RECTS.zoneBadge;

    ctx.fillStyle = 'rgba(8, 12, 30, 0.88)';
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1.25;
    roundRect(ctx, z.x, z.y, z.w, z.h, 12);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = palette.dot;
    ctx.beginPath();
    ctx.arc(z.x + 14, z.y + z.h * 0.5, 4, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'left';
    ctx.font = '600 11px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = palette.text;
    ctx.fillText(`ZONE: ${playerZone}`, z.x + 24, z.y + z.h * 0.5 + 0.5);
  }

  // 2. Clickable Cool (C) and Heat (H) buttons
  const drawActionButton = (rect, label, active, hovered, color, isHeat) => {
    ctx.fillStyle = active
      ? isHeat
        ? 'rgba(72, 48, 18, 0.94)'
        : 'rgba(22, 38, 78, 0.94)'
      : hovered
        ? 'rgba(22, 28, 60, 0.95)'
        : 'rgba(8, 12, 30, 0.90)';
    ctx.strokeStyle = active || hovered ? color : 'rgba(130, 152, 214, 0.45)';
    ctx.lineWidth = active || hovered ? 1.6 : 1.25;
    roundRect(ctx, rect.x, rect.y, rect.w, rect.h, 13);
    ctx.fill();
    ctx.stroke();

    // Small Canvas icon (sun circle for Heat, crescent/cool circle for Cool)
    const iconX = rect.x + 15;
    const iconY = rect.y + rect.h * 0.5;
    if (isHeat) {
      ctx.fillStyle = '#ffd666';
      ctx.beginPath();
      ctx.arc(iconX, iconY, 4.2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#82d4ff';
      ctx.beginPath();
      ctx.arc(iconX, iconY, 4.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(8, 12, 30, 0.95)';
      ctx.beginPath();
      ctx.arc(iconX + 2.2, iconY - 1.2, 3.2, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.textAlign = 'left';
    ctx.font = '600 11px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = active || hovered ? '#ffffff' : '#dce8ff';
    ctx.fillText(label, rect.x + 25, iconY + 0.5);
  };

  drawActionButton(
    HUD_RECTS.coolBtn,
    'Cool (C)',
    coolingActive,
    hoveredControl === 'COOL',
    '#73c7ff',
    false
  );
  drawActionButton(
    HUD_RECTS.heatBtn,
    'Heat (H)',
    heatingActive,
    hoveredControl === 'HEAT',
    '#ffd666',
    true
  );

  // 3. Center bottom pill: clickable Control Mode Indicator
  const pill = HUD_RECTS.modePill;
  const modeHover = hoveredControl === 'MODE';

  ctx.fillStyle = modeHover ? 'rgba(18, 24, 54, 0.95)' : 'rgba(8, 12, 30, 0.90)';
  ctx.strokeStyle = isShadowMode ? '#ffd666' : '#73c7ff';
  ctx.lineWidth = modeHover ? 2 : 1.5;
  roundRect(ctx, pill.x, pill.y, pill.w, pill.h, 13);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isShadowMode ? '#ffd666' : '#8ef0ff';
  ctx.beginPath();
  ctx.arc(pill.x + 16, pill.y + pill.h * 0.5, 4.5, 0, Math.PI * 2);
  ctx.fill();

  ctx.textAlign = 'center';
  ctx.font = '600 11px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = isShadowMode ? '#ffe79c' : '#d8f4ff';

  const modeLabel = isShadowMode
    ? shiftHeld
      ? 'ADJUSTING SHADOW (Shift: A/D or ←/→) • Click/Drag'
      : 'ADJUSTING SHADOW (A/D or ←/→) • Tab/E or Click: Move'
    : 'MOVING PLAYER (WASD/Arrows or Click) • Tab/E: Shadow';
  ctx.fillText(modeLabel, pill.x + pill.w * 0.5 + 6, pill.y + pill.h * 0.5 + 0.5);

  ctx.restore();
}

/**
 * Renders the top-right clickable Menu and Restart buttons.
 */
export function renderMenuButton(
  ctx,
  isHovered = false,
  showRestart = false,
  restartHovered = false,
  showPause = false,
  pauseHovered = false,
  isPaused = false
) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11px "Inter", "Segoe UI", system-ui, sans-serif';

  if (showPause) {
    const pr = HUD_RECTS.pauseBtn;
    ctx.fillStyle = pauseHovered
      ? 'rgba(28, 38, 78, 0.95)'
      : isPaused
        ? 'rgba(24, 52, 74, 0.95)'
        : 'rgba(10, 15, 36, 0.85)';
    ctx.strokeStyle = pauseHovered
      ? '#7cf2c2'
      : isPaused
        ? '#7cf2c2'
        : 'rgba(115, 199, 255, 0.5)';
    ctx.lineWidth = pauseHovered || isPaused ? 1.6 : 1.2;
    roundRect(ctx, pr.x, pr.y, pr.w, pr.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = pauseHovered || isPaused ? '#ffffff' : '#bce6ff';
    ctx.fillText(
      isPaused ? 'Resume (P)' : 'Pause (P)',
      pr.x + pr.w * 0.5,
      pr.y + pr.h * 0.5 + 0.5
    );
  }

  if (showRestart) {
    const rr = HUD_RECTS.restartBtn;
    ctx.fillStyle = restartHovered ? 'rgba(28, 38, 78, 0.95)' : 'rgba(10, 15, 36, 0.85)';
    ctx.strokeStyle = restartHovered ? '#ffd666' : 'rgba(255, 214, 102, 0.45)';
    ctx.lineWidth = restartHovered ? 1.6 : 1.2;
    roundRect(ctx, rr.x, rr.y, rr.w, rr.h, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = restartHovered ? '#ffffff' : '#ffe8a3';
    ctx.fillText('Restart (R)', rr.x + rr.w * 0.5, rr.y + rr.h * 0.5 + 0.5);
  }

  const r = HUD_RECTS.menuBtn;
  ctx.fillStyle = isHovered ? 'rgba(24, 34, 72, 0.95)' : 'rgba(10, 15, 36, 0.85)';
  ctx.strokeStyle = isHovered ? '#9ed6ff' : 'rgba(130, 168, 224, 0.45)';
  ctx.lineWidth = isHovered ? 1.6 : 1.2;
  roundRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = isHovered ? '#ffffff' : '#cfe2ff';
  ctx.fillText('Esc: Menu', r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
  ctx.restore();
}

/**
 * Renders the top-right clickable Sound Mute/Unmute toggle button.
 */
export function renderMuteButton(ctx, muted = false, isHovered = false) {
  const r = HUD_RECTS.muteBtn;
  ctx.save();
  ctx.fillStyle = isHovered
    ? 'rgba(28, 38, 78, 0.95)'
    : muted
      ? 'rgba(38, 18, 28, 0.88)'
      : 'rgba(10, 15, 36, 0.85)';
  ctx.strokeStyle = isHovered
    ? '#ffffff'
    : muted
      ? '#ff8598'
      : 'rgba(124, 242, 194, 0.55)';
  ctx.lineWidth = isHovered ? 1.6 : 1.2;
  roundRect(ctx, r.x, r.y, r.w, r.h, 8);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '600 11px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = muted ? '#ffb4c0' : '#b8f7de';
  ctx.fillText(muted ? 'Muted (M)' : 'Sound (M)', r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
  ctx.restore();
}

/**
 * Renders the 90-second countdown timer pill beside the noise meter.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} timeRemaining
 * @param {number} time
 */
export function renderCountdownTimer(ctx, timeRemaining, time = 0) {
  const clamped = Math.max(0, timeRemaining);
  const secs = Math.ceil(clamped);
  const mins = Math.floor(secs / 60);
  const rem = secs % 60;
  const formatted = `${mins}:${String(rem).padStart(2, '0')}`;

  const isCritical = clamped <= 10;
  const isLow = clamped <= 25;

  const w = 110;
  const h = 24;
  const x = LOGICAL_WIDTH - 26 - 250 - 10 - w;
  const y = 48;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;
  const pulse = isCritical ? 0.65 + 0.35 * Math.sin(time * 10) : 1;
  ctx.fillStyle = isCritical
    ? 'rgba(42, 14, 24, 0.94)'
    : isLow
      ? 'rgba(38, 28, 12, 0.92)'
      : 'rgba(8, 12, 30, 0.90)';
  ctx.strokeStyle = isCritical
    ? `rgba(255, 96, 120, ${pulse.toFixed(3)})`
    : isLow
      ? '#ffd666'
      : 'rgba(130, 168, 224, 0.48)';
  ctx.lineWidth = isCritical || isLow ? 1.6 : 1.25;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Subtle time-remaining progress underline
  const timeFrac = Math.max(0, Math.min(1, clamped / 90));
  ctx.fillStyle = isCritical ? '#ff5a76' : isLow ? '#ffd666' : 'rgba(115, 199, 255, 0.55)';
  ctx.fillRect(x + 12, y + h - 3.5, (w - 24) * timeFrac, 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 11.5px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = isCritical ? '#ff94a8' : isLow ? '#ffe494' : '#dce8ff';
  ctx.fillText(`TIME ${formatted}`, x + w * 0.5, y + h * 0.5 - 0.5);
  ctx.restore();
}

/**
 * Renders the player's cumulative score pill beside the countdown timer.
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} score
 */
export function renderScoreBadge(ctx, score) {
  const w = 114;
  const h = 24;
  const x = LOGICAL_WIDTH - 26 - 250 - 10 - 110 - 10 - w;
  const y = 48;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = 'rgba(8, 12, 30, 0.90)';
  ctx.strokeStyle = 'rgba(124, 242, 194, 0.52)';
  ctx.lineWidth = 1.25;
  roundRect(ctx, x, y, w, h, 12);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 11px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = '#9ff5d4';
  ctx.fillText(`SCORE ${score}`, x + w * 0.5, y + h * 0.5 + 0.5);
  ctx.restore();
}

/**
 * Draws the bimetallic strip apparatus on the observatory balcony.
 * The strip bends smoothly according to temperature (0..100).
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof createBimetallicStrip>} strip
 * @param {number} time
 */
export function renderBimetallicStrip(ctx, strip, time) {
  const animTemp = strip.visualTemp ?? strip.temp;
  const animRatio = Math.max(0, Math.min(1, animTemp / strip.maxTemp));
  const ratio = Math.max(0, Math.min(1, strip.temp / strip.maxTemp));
  const activeQuiver =
    strip.zone === LightingZone.SUNLIGHT
      ? 0.45 * Math.sin(time * 15)
      : strip.zone === LightingZone.UMBRA
        ? 0.25 * Math.sin(time * 10)
        : 0;
  const bend = (animRatio - 0.3) * 18 + activeQuiver; // Smooth spring-damped flex
  const bendLevel = getBendingLevel(strip.temp);
  const displayTemp = Math.round(strip.temp);
  const inTarget = isStripInTargetRange(strip.temp);

  ctx.save();
  ctx.translate(strip.x, strip.y);

  // Subtle thermal halo around the sensor based on temperature / target match
  const glowRadius = inTarget
    ? 38 + 5 * Math.sin(time * 5)
    : 30 + 6 * Math.sin(time * 3);
  const glowGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, glowRadius);
  if (inTarget) {
    glowGrad.addColorStop(0, 'rgba(94, 245, 176, 0.44)');
    glowGrad.addColorStop(1, 'rgba(94, 245, 176, 0)');
  } else if (ratio > 0.65) {
    glowGrad.addColorStop(0, 'rgba(255, 168, 64, 0.34)');
    glowGrad.addColorStop(1, 'rgba(255, 130, 48, 0)');
  } else if (ratio < 0.3) {
    glowGrad.addColorStop(0, 'rgba(115, 198, 255, 0.28)');
    glowGrad.addColorStop(1, 'rgba(115, 198, 255, 0)');
  } else {
    glowGrad.addColorStop(0, 'rgba(184, 148, 255, 0.24)');
    glowGrad.addColorStop(1, 'rgba(184, 148, 255, 0)');
  }
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.arc(0, 0, glowRadius, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing emerald target resonance ring when inside 65-75
  if (inTarget) {
    const ringRadius = 25 + 2.5 * Math.sin(time * 6);
    ctx.strokeStyle = 'rgba(124, 242, 194, 0.88)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, ringRadius, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Brass & dark-navy instrument base pad
  ctx.fillStyle = '#192044';
  ctx.strokeStyle = inTarget ? '#7cf2c2' : '#d9a441';
  ctx.lineWidth = inTarget ? 2.2 : 1.75;
  ctx.beginPath();
  ctx.arc(0, 0, 21, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Target contact switch node positioned at the 70-degree bend height
  const targetBendY = -((0.7 - 0.3) * 18);
  ctx.fillStyle = inTarget ? '#7cf2c2' : 'rgba(124, 242, 194, 0.35)';
  ctx.strokeStyle = inTarget ? '#ffffff' : 'rgba(124, 242, 194, 0.6)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.arc(16, targetBendY, inTarget ? 3.8 : 2.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Anchor clamp on the left side of the base
  ctx.fillStyle = '#e8b954';
  ctx.fillRect(-15, -5, 6, 10);

  // Two bonded metal ribbons forming the bimetallic strip (gold/copper + steel-violet)
  const tipX = 15;
  const tipY = -bend;
  const ctrlX = 2;
  const ctrlY = -bend * 0.38;

  // Lower brass/copper layer (expands more when heated)
  ctx.strokeStyle = inTarget ? '#7cf2c2' : ratio > 0.7 ? '#ff8e53' : '#f0be59';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-10, 1.8);
  ctx.quadraticCurveTo(ctrlX, ctrlY + 1.8, tipX, tipY + 1.8);
  ctx.stroke();

  // Upper cool steel/violet layer
  ctx.strokeStyle = inTarget ? '#e2fff2' : '#9ec8ff';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-10, -1.2);
  ctx.quadraticCurveTo(ctrlX, ctrlY - 1.2, tipX, tipY - 1.2);
  ctx.stroke();

  // Tip indicator dot
  ctx.fillStyle = inTarget ? '#ffffff' : ratio > 0.65 ? '#ffd666' : '#cfe6ff';
  ctx.beginPath();
  ctx.arc(tipX, tipY, 2.5, 0, Math.PI * 2);
  ctx.fill();

  // Rising golden thermal shimmer arcs in Sunlight or subtle frost ticks in cold Umbra
  if (strip.zone === LightingZone.SUNLIGHT && strip.temp < 99) {
    for (let i = 0; i < 2; i += 1) {
      const lift = ((time * 18 + i * 9) % 18);
      const alpha = (1 - lift / 18) * 0.45;
      ctx.strokeStyle = `rgba(255, 214, 102, ${alpha.toFixed(3)})`;
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(2 + i * 6, -12 - lift, 4, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (strip.zone === LightingZone.UMBRA && strip.temp < 45) {
    ctx.strokeStyle = 'rgba(148, 214, 255, 0.45)';
    ctx.lineWidth = 1.1;
    for (let i = 0; i < 4; i += 1) {
      const a = (i * Math.PI) / 2 + time * 0.4;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * 23, Math.sin(a) * 23);
      ctx.lineTo(Math.cos(a) * 27, Math.sin(a) * 27);
      ctx.stroke();
    }
  }

  // Compact status label beneath the strip pedestal showing zone, temp, and bending level
  const rateHint =
    strip.zone === LightingZone.SUNLIGHT
      ? '▲▲'
      : strip.zone === LightingZone.PENUMBRA
        ? '▲'
        : '▼';
  ctx.textAlign = 'center';
  ctx.font = '600 10px "Inter", "Segoe UI", system-ui, sans-serif';
  if (inTarget) {
    ctx.fillStyle = '#7cf2c2';
    ctx.fillText(
      `TARGET 65-75 ✓ • ${displayTemp}° (BEND ${bendLevel}%)`,
      0,
      34
    );
  } else {
    ctx.fillStyle =
      strip.zone === LightingZone.SUNLIGHT
        ? 'rgba(255, 224, 130, 0.92)'
        : strip.zone === LightingZone.PENUMBRA
          ? 'rgba(214, 190, 255, 0.92)'
          : 'rgba(148, 196, 255, 0.92)';
    ctx.fillText(
      `STRIP • ${strip.zone} ${rateHint} • ${displayTemp}° (BEND ${bendLevel}%)`,
      0,
      33
    );
  }

  ctx.restore();
}

/**
 * Displays the bimetallic strip temperature and bending level numerically and with a visual meter bar,
 * highlighting the 65-75 target range with clear visual feedback.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof createBimetallicStrip>} strip
 * @param {number} [time]
 */
export function renderTemperatureMeter(ctx, strip, time = 0) {
  const ratio = Math.max(0, Math.min(1, strip.temp / strip.maxTemp));
  const displayTemp = Math.round(strip.temp);
  const bendLevel = getBendingLevel(strip.temp);
  const inTarget = isStripInTargetRange(strip.temp);

  const panel = HUD_RECTS.tempPanel;

  ctx.save();

  // Target-range confirmation pill directly above the meter when inside 65-75
  if (inTarget) {
    const badgeW = 212;
    const badgeH = 22;
    const badgeX = panel.x + (panel.w - badgeW) * 0.5;
    const badgeY = panel.y - 28;
    const pulseAlpha = 0.8 + 0.2 * Math.sin(time * 6);

    ctx.fillStyle = 'rgba(10, 32, 30, 0.94)';
    ctx.strokeStyle = `rgba(124, 242, 194, ${pulseAlpha.toFixed(3)})`;
    ctx.lineWidth = 1.6;
    roundRect(ctx, badgeX, badgeY, badgeW, badgeH, 11);
    ctx.fill();
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 11px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7cf2c2';
    ctx.fillText(
      'TARGET RANGE 65–75 ✓',
      badgeX + badgeW * 0.5,
      badgeY + badgeH * 0.5 + 0.5
    );
  }

  // Outer panel pill with subtle depth shadow
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;
  ctx.fillStyle = inTarget ? 'rgba(10, 26, 36, 0.94)' : 'rgba(8, 12, 30, 0.92)';
  ctx.strokeStyle = inTarget
    ? '#7cf2c2'
    : strip.zone === LightingZone.SUNLIGHT
      ? '#ffd666'
      : strip.zone === LightingZone.PENUMBRA
        ? '#b894ff'
        : '#73c7ff';
  ctx.lineWidth = inTarget ? 2.1 : 1.4;
  roundRect(ctx, panel.x, panel.y, panel.w, panel.h, 13);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Numeric temperature on left
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 11px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = inTarget
    ? '#7cf2c2'
    : ratio > 0.7
      ? '#ffd666'
      : ratio < 0.3
        ? '#98d8ff'
        : '#e6dcff';
  ctx.fillText(
    `TEMP ${displayTemp}/100`,
    panel.x + 12,
    panel.y + panel.h * 0.5 + 0.5
  );

  // Visual meter track
  const barX = panel.x + 108;
  const barY = panel.y + 8;
  const barW = 148;
  const barH = 10;

  ctx.fillStyle = 'rgba(22, 28, 58, 0.95)';
  ctx.strokeStyle = 'rgba(130, 152, 214, 0.35)';
  ctx.lineWidth = 1;
  roundRect(ctx, barX, barY, barW, barH, 5);
  ctx.fill();
  ctx.stroke();

  // Target zone band (65-75) marked cleanly inside the meter track
  const targetStart = barX + barW * (TARGET_TEMP_MIN / strip.maxTemp);
  const targetWidth = barW * ((TARGET_TEMP_MAX - TARGET_TEMP_MIN) / strip.maxTemp);
  ctx.fillStyle = inTarget
    ? 'rgba(124, 242, 194, 0.38)'
    : 'rgba(124, 242, 194, 0.18)';
  ctx.fillRect(targetStart, barY + 1, targetWidth, barH - 2);

  // Filled thermal gradient bar
  const fillW = Math.max(0, barW * ratio);
  if (fillW > 1) {
    const barGrad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    barGrad.addColorStop(0, '#6ec6ff');
    barGrad.addColorStop(0.5, '#b68cff');
    barGrad.addColorStop(0.7, '#7cf2c2');
    barGrad.addColorStop(0.84, '#ffd166');
    barGrad.addColorStop(1, '#ff7854');

    ctx.fillStyle = barGrad;
    roundRect(ctx, barX, barY, fillW, barH, 5);
    ctx.fill();
  }

  // Crisp target tick lines at 65 and 75 on top of the bar
  ctx.strokeStyle = inTarget ? '#ffffff' : 'rgba(124, 242, 194, 0.85)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(targetStart, barY - 1.5);
  ctx.lineTo(targetStart, barY + barH + 1.5);
  ctx.moveTo(targetStart + targetWidth, barY - 1.5);
  ctx.lineTo(targetStart + targetWidth, barY + barH + 1.5);
  ctx.stroke();

  // Bending level + heating/cooling arrow on right
  const rateSymbol =
    strip.zone === LightingZone.SUNLIGHT
      ? '▲▲'
      : strip.zone === LightingZone.PENUMBRA
        ? '▲'
        : '▼';

  ctx.textAlign = 'right';
  ctx.font = '700 11px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = inTarget ? '#7cf2c2' : '#dce8ff';
  ctx.fillText(
    `BEND ${bendLevel}% ${rateSymbol}`,
    panel.x + panel.w - 12,
    panel.y + panel.h * 0.5 + 0.5
  );

  ctx.restore();
}

function getPointAlongPolyline(points, distance) {
  let remaining = distance;
  for (let i = 0; i < points.length - 1; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    const segLen = Math.hypot(b.x - a.x, b.y - a.y);
    if (remaining <= segLen && segLen > 0) {
      const t = remaining / segLen;
      return {
        x: a.x + (b.x - a.x) * t,
        y: a.y + (b.y - a.y) * t,
      };
    }
    remaining -= segLen;
  }
  return points[points.length - 1];
}

function getPolylineLength(points) {
  let total = 0;
  for (let i = 0; i < points.length - 1; i += 1) {
    total += Math.hypot(points[i + 1].x - points[i].x, points[i + 1].y - points[i].y);
  }
  return total;
}

/**
 * Renders the circuit conduit, latch relay connected to the bimetallic strip,
 * and animated activation lights / energy pulses toward the beacon.
 */
export function renderCircuitSystem(ctx, strip, circuit, beacon, time) {
  const inTarget = isStripInTargetRange(strip.temp);
  const contactX = strip.x + 16;
  const contactY = strip.y - (0.7 - 0.3) * 18;

  const inputWire = [
    { x: contactX, y: contactY },
    { x: contactX + 16, y: contactY },
    { x: circuit.x - 22, y: circuit.y },
  ];

  const outputWire =
    circuit.x < DOME_CENTER_X
      ? [
          { x: circuit.x + 20, y: circuit.y },
          { x: 576, y: circuit.y },
          { x: 576, y: 315 },
          { x: 705, y: 315 },
          { x: 705, y: beacon.y },
          { x: beacon.x, y: beacon.y },
        ]
      : [
          { x: circuit.x + 20, y: circuit.y },
          { x: circuit.x + 54, y: circuit.y },
          { x: circuit.x + 54, y: beacon.y },
          { x: beacon.x, y: beacon.y },
        ];

  const drawWire = (pts, strokeStyle, lineWidth, dashed = false) => {
    ctx.strokeStyle = strokeStyle;
    ctx.lineWidth = lineWidth;
    ctx.setLineDash(dashed ? [6, 6] : []);
    ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i += 1) {
      ctx.lineTo(pts[i].x, pts[i].y);
    }
    ctx.stroke();
    ctx.setLineDash([]);
  };

  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. Input wire (Bimetallic strip contact -> Circuit Latch)
  drawWire(inputWire, 'rgba(18, 24, 52, 0.9)', 5);
  if (circuit.activated || inTarget) {
    drawWire(inputWire, 'rgba(124, 242, 194, 0.45)', 4.5);
    drawWire(inputWire, '#7cf2c2', 1.8);
  } else {
    drawWire(inputWire, 'rgba(116, 136, 198, 0.42)', 1.8, true);
  }

  // 2. Output conduit (Circuit Latch -> Beacon)
  drawWire(outputWire, 'rgba(16, 22, 48, 0.85)', 5.5);
  if (circuit.activated) {
    const pulseGlow = 0.45 + 0.25 * Math.sin(time * 5);
    drawWire(outputWire, 'rgba(124, 242, 194, 0.18)', 11);
    drawWire(outputWire, `rgba(124, 242, 194, ${pulseGlow.toFixed(3)})`, 5.5);
    drawWire(outputWire, '#a8ffe0', 2);

    // Animated traveling light beads along the powered circuit conduit
    const totalLen = getPolylineLength(outputWire);
    const beadCount = 5;
    for (let i = 0; i < beadCount; i += 1) {
      const dist = ((time * 220 + (i * totalLen) / beadCount) % totalLen);
      const pos = getPointAlongPolyline(outputWire, dist);
      ctx.fillStyle = '#fff5bd';
      ctx.shadowColor = '#7cf2c2';
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(pos.x, pos.y, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  } else {
    drawWire(outputWire, 'rgba(104, 122, 182, 0.35)', 1.6, true);
  }

  // Render glowing circuit spark particles
  if (circuit.particles && circuit.particles.length > 0) {
    for (const p of circuit.particles) {
      const alpha = Math.max(0, p.life / p.maxLife);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 8;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // Junction node LEDs along the output conduit
  for (let i = 1; i < outputWire.length - 1; i += 1) {
    const node = outputWire[i];
    ctx.fillStyle = circuit.activated ? '#7cf2c2' : '#2a3362';
    ctx.strokeStyle = circuit.activated ? '#ffffff' : 'rgba(130, 152, 214, 0.45)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(node.x, node.y, 3.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // 3. Circuit Latch Relay Housing at (circuit.x, circuit.y)
  ctx.save();
  ctx.translate(circuit.x, circuit.y);

  // Activation shockwave flash ring
  if (circuit.flashTimer > 0) {
    const progress = 1 - circuit.flashTimer / 0.7;
    ctx.strokeStyle = `rgba(124, 242, 194, ${(1 - progress).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + progress * 46, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Outer charging progress arc when inside 65-75
  if (!circuit.activated && inTarget && circuit.latchProgress > 0) {
    ctx.strokeStyle = '#7cf2c2';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(
      0,
      0,
      23,
      -Math.PI * 0.5,
      -Math.PI * 0.5 + Math.PI * 2 * Math.min(1, circuit.latchProgress)
    );
    ctx.stroke();
  }

  // Relay stone & brass casing
  ctx.fillStyle = circuit.activated ? '#102c32' : '#182044';
  ctx.strokeStyle = circuit.activated
    ? '#7cf2c2'
    : inTarget
      ? '#ffd666'
      : '#6e7eb8';
  ctx.lineWidth = circuit.activated || inTarget ? 2.2 : 1.5;
  roundRect(ctx, -18, -16, 36, 32, 8);
  ctx.fill();
  ctx.stroke();

  // Mechanical latch lever arm (open at -38 deg, snapped closed at 0 deg when activated)
  const leverAngle = circuit.activated ? 0 : -0.66;
  ctx.fillStyle = '#e8b954';
  ctx.beginPath();
  ctx.arc(-9, 2, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(9, 2, 3, 0, Math.PI * 2);
  ctx.fill();

  ctx.save();
  ctx.translate(-9, 2);
  ctx.rotate(leverAngle);
  ctx.strokeStyle = circuit.activated ? '#7cf2c2' : '#ffd666';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(18, 0);
  ctx.stroke();
  ctx.restore();

  // Status indicator LED on top of the latch housing
  ctx.fillStyle = circuit.activated
    ? '#7cf2c2'
    : inTarget
      ? '#ffd666'
      : '#ff7084';
  ctx.beginPath();
  ctx.arc(0, -8, 3.2, 0, Math.PI * 2);
  ctx.fill();

  // Latch caption beneath the relay
  ctx.textAlign = 'center';
  ctx.font = '600 10px "Inter", "Segoe UI", system-ui, sans-serif';
  if (circuit.activated) {
    ctx.fillStyle = '#7cf2c2';
    ctx.fillText('CIRCUIT LATCHED ✓', 0, 28);
  } else if (inTarget) {
    ctx.fillStyle = '#ffd666';
    ctx.fillText('LATCH READY (F / Click)', 0, 28);
  } else {
    ctx.fillStyle = 'rgba(155, 178, 212, 0.82)';
    ctx.fillText('LATCH (65–75)', 0, 28);
  }

  // Blocked activation hint if user tried clicking/pressing F outside 65-75
  if (circuit.lockedHintTimer > 0) {
    ctx.fillStyle = 'rgba(32, 14, 28, 0.92)';
    ctx.strokeStyle = '#ff7084';
    ctx.lineWidth = 1.25;
    roundRect(ctx, -96, -42, 192, 20, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#ffb4c0';
    ctx.font = '700 10px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('REACH TEMP 65–75 TO LATCH', 0, -29);
  }

  ctx.restore();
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

  // Crisp optical edge rays & outer range arc for exact visibility
  ctx.strokeStyle = beam.alert
    ? 'rgba(255, 112, 132, 0.55)'
    : 'rgba(115, 210, 255, 0.34)';
  ctx.lineWidth = 1.4;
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
  ctx.stroke();

  // Rotating observatory scanner turret aligned with beam.angle
  ctx.save();
  ctx.translate(beam.x, beam.y);
  ctx.rotate(beam.angle);
  ctx.fillStyle = '#1b264d';
  ctx.strokeStyle = beam.alert ? '#ff7084' : '#e8b954';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-4, -5.5, 22, 11);
  ctx.strokeRect(-4, -5.5, 22, 11);

  // Glowing objective lens tip
  ctx.fillStyle = beam.alert ? '#ff8fa3' : '#94e4ff';
  ctx.fillRect(16, -4, 3, 8);
  ctx.restore();

  // Telescope mount hub & center lens dot
  ctx.fillStyle = '#1b2c4c';
  ctx.strokeStyle = beam.alert ? '#ff7084' : '#73c7ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(beam.x, beam.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = beam.alert ? '#ff7084' : '#73c7ff';
  ctx.beginPath();
  ctx.arc(beam.x, beam.y, 3.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * Draws the target celestial node (locked until the bimetallic circuit latches).
 * @param {CanvasRenderingContext2D} ctx
 * @param {{ x: number, y: number, radius: number }} beacon
 * @param {number} time
 * @param {boolean} [unlocked]
 */
export function renderBeacon(ctx, beacon, time, unlocked = true) {
  const pulse = 1 + 0.14 * Math.sin(time * 4);
  ctx.save();
  if (unlocked) {
    const aura = ctx.createRadialGradient(
      beacon.x,
      beacon.y,
      4,
      beacon.x,
      beacon.y,
      beacon.radius * 2.4 * pulse
    );
    aura.addColorStop(0, 'rgba(255, 228, 130, 0.45)');
    aura.addColorStop(0.5, 'rgba(124, 242, 194, 0.22)');
    aura.addColorStop(1, 'rgba(124, 242, 194, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 2.4 * pulse, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = 'rgba(255, 214, 102, 0.72)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 1.45 * pulse, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = '#ffd666';
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 0.68, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#fff8dc';
    ctx.beginPath();
    ctx.arc(beacon.x - 2, beacon.y - 2, beacon.radius * 0.26, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = '700 10px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = '#7cf2c2';
    ctx.fillText('BEACON ACTIVE', beacon.x, beacon.y + beacon.radius + 16);
  } else {
    ctx.strokeStyle = 'rgba(145, 168, 214, 0.45)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 1.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = 'rgba(255, 214, 102, 0.36)';
    ctx.beginPath();
    ctx.arc(beacon.x, beacon.y, beacon.radius * 0.58, 0, Math.PI * 2);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.font = '600 10px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillStyle = 'rgba(176, 196, 232, 0.78)';
    ctx.fillText('POWER LOCKED', beacon.x, beacon.y + beacon.radius + 16);
  }
  ctx.restore();
}

export function createSentryState({
  waypoints = [
    { x: 820, y: 155 },
    { x: 935, y: 155 },
    { x: 935, y: 300 },
    { x: 820, y: 300 },
  ],
  speed = 95,
  detectRadius = 74,
  warningRadius = 145,
} = {}) {
  const start = waypoints[0];
  return {
    x: start.x,
    y: start.y,
    waypoints,
    waypointIndex: 1 % waypoints.length,
    angle: 0,
    speed,
    detectRadius,
    warningRadius,
    alert: false,
    approaching: false,
  };
}

/**
 * Draws the patrolling sentry, its fixed patrol route, and its detection radius ring.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof createSentryState>} sentry
 * @param {number} time
 */
export function renderSentry(ctx, sentry, time) {
  ctx.save();

  // Fixed patrol route loop
  if (sentry.waypoints.length > 1) {
    ctx.strokeStyle = 'rgba(255, 112, 144, 0.20)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(sentry.waypoints[0].x, sentry.waypoints[0].y);
    for (let i = 1; i < sentry.waypoints.length; i += 1) {
      ctx.lineTo(sentry.waypoints[i].x, sentry.waypoints[i].y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // Acoustic/proximity detection zone ring
  const pulse = 1 + 0.03 * Math.sin(time * 5);
  const detectFill = sentry.alert
    ? 'rgba(255, 72, 98, 0.28)'
    : sentry.approaching
      ? 'rgba(255, 180, 72, 0.18)'
      : 'rgba(255, 96, 128, 0.12)';
  const detectStroke = sentry.alert
    ? '#ff5a76'
    : sentry.approaching
      ? 'rgba(255, 196, 84, 0.78)'
      : 'rgba(255, 112, 144, 0.52)';

  // Outer proximity warning ring when player approaches sentry
  if (sentry.approaching && !sentry.alert) {
    ctx.strokeStyle = 'rgba(255, 214, 102, 0.45)';
    ctx.lineWidth = 1.4;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.arc(sentry.x, sentry.y, sentry.warningRadius, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  ctx.fillStyle = detectFill;
  ctx.strokeStyle = detectStroke;
  ctx.lineWidth = sentry.alert || sentry.approaching ? 2 : 1.5;
  ctx.beginPath();
  ctx.arc(sentry.x, sentry.y, sentry.detectRadius * pulse, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Sentry armored body rotated along patrol heading
  ctx.save();
  ctx.translate(sentry.x, sentry.y);
  ctx.rotate(sentry.angle);

  // Chassis base
  ctx.fillStyle = '#1b1d3f';
  ctx.strokeStyle = sentry.alert ? '#ff7084' : '#e07a9c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(0, 0, 14, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // Acoustic sensor fins
  ctx.fillStyle = '#c45b82';
  ctx.fillRect(-5, -17, 10, 4);
  ctx.fillRect(-5, 13, 10, 4);

  // Forward scanner visor
  ctx.fillStyle = sentry.alert ? '#ff4d6d' : '#ff9eb5';
  ctx.beginPath();
  ctx.arc(6, 0, 4.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Label beneath sentry
  ctx.textAlign = 'center';
  ctx.font = '600 10px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = sentry.alert
    ? '#ff8598'
    : sentry.approaching
      ? '#ffd666'
      : 'rgba(255, 174, 196, 0.88)';
  ctx.fillText('SENTRY', sentry.x, sentry.y + 26);

  // Pulsing '!' alert badge above sentry when approaching or triggered
  if (sentry.approaching || sentry.alert) {
    const badgeAlpha = 0.72 + 0.28 * Math.sin(time * 9);
    ctx.fillStyle = sentry.alert
      ? `rgba(255, 90, 118, ${badgeAlpha.toFixed(3)})`
      : `rgba(255, 214, 102, ${badgeAlpha.toFixed(3)})`;
    ctx.beginPath();
    ctx.arc(sentry.x, sentry.y - 26, 8, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#090e24';
    ctx.textBaseline = 'middle';
    ctx.font = '800 11px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText('!', sentry.x, sentry.y - 25.5);
  }

  ctx.restore();
}

/**
 * Creates the acoustic noise meter state (0..100).
 */
export function createNoiseState() {
  return {
    level: 0,
    min: 0,
    max: 100,
    highThreshold: 70,
    makingNoise: false,
  };
}

/**
 * Renders the upper-right noise meter bar and numeric readout.
 * @param {CanvasRenderingContext2D} ctx
 * @param {ReturnType<typeof createNoiseState>} noise
 * @param {number} [time]
 */
export function renderNoiseMeter(ctx, noise, time = 0) {
  const ratio = Math.max(0, Math.min(1, noise.level / noise.max));
  const displayNoise = Math.round(noise.level);
  const isHigh = noise.level >= noise.highThreshold;

  const panelW = 250;
  const panelH = 24;
  const panelX = LOGICAL_WIDTH - 26 - panelW;
  const panelY = 48;

  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
  ctx.shadowBlur = 8;

  const pulse = isHigh ? 0.65 + 0.35 * Math.sin(time * 9) : 1;
  ctx.fillStyle = isHigh ? 'rgba(38, 14, 24, 0.94)' : 'rgba(8, 12, 30, 0.90)';
  ctx.strokeStyle = isHigh
    ? `rgba(255, 112, 132, ${pulse.toFixed(3)})`
    : noise.makingNoise
      ? '#ffd666'
      : 'rgba(130, 168, 224, 0.48)';
  ctx.lineWidth = isHigh || noise.makingNoise ? 1.7 : 1.25;
  roundRect(ctx, panelX, panelY, panelW, panelH, 12);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Label on left with active pulse dot when generating noise
  if (noise.makingNoise) {
    ctx.fillStyle = isHigh ? '#ff7084' : '#ffd666';
    ctx.beginPath();
    ctx.arc(panelX + 10, panelY + panelH * 0.5, 3, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '700 10.5px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = isHigh ? '#ff94a8' : '#cfe2ff';
  ctx.fillText('NOISE', panelX + (noise.makingNoise ? 17 : 12), panelY + panelH * 0.5 + 0.5);

  // Visual meter track
  const barX = panelX + 56;
  const barY = panelY + 7.5;
  const barW = 124;
  const barH = 9;

  ctx.fillStyle = 'rgba(20, 26, 52, 0.95)';
  ctx.strokeStyle = 'rgba(130, 152, 214, 0.32)';
  ctx.lineWidth = 1;
  roundRect(ctx, barX, barY, barW, barH, 4.5);
  ctx.fill();
  ctx.stroke();

  // Filled noise bar
  const fillW = Math.max(0, barW * ratio);
  if (fillW > 1) {
    const grad = ctx.createLinearGradient(barX, 0, barX + barW, 0);
    grad.addColorStop(0, '#73c7ff');
    grad.addColorStop(0.55, '#b894ff');
    grad.addColorStop(0.75, '#ffd166');
    grad.addColorStop(1, '#ff5a76');
    ctx.fillStyle = grad;
    roundRect(ctx, barX, barY, fillW, barH, 4.5);
    ctx.fill();
  }

  // Threshold marker at 70%
  const threshX = barX + barW * (noise.highThreshold / noise.max);
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.75)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(threshX, barY - 1);
  ctx.lineTo(threshX, barY + barH + 1);
  ctx.stroke();

  // Numeric readout on right
  ctx.textAlign = 'right';
  ctx.font = '700 10.5px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = isHigh ? '#ff8598' : '#dce8ff';
  ctx.fillText(
    `${displayNoise}/100`,
    panelX + panelW - 11,
    panelY + panelH * 0.5 + 0.5
  );

  ctx.restore();
}

/**
 * Displays a clear top-center warning banner when the sentry approaches or noise becomes high.
 */
export function renderWarningBanner(
  ctx,
  { highNoise, sentryApproaching },
  time = 0
) {
  if (!highNoise && !sentryApproaching) return;

  const message =
    highNoise && sentryApproaching
      ? 'WARNING: SENTRY NEAR & HIGH NOISE!'
      : highNoise
        ? 'WARNING: HIGH NOISE — SENTRY ALERT!'
        : 'WARNING: SENTRY APPROACHING!';

  const bannerW = 330;
  const bannerH = 26;
  const bannerX = (LOGICAL_WIDTH - bannerW) * 0.5;
  const bannerY = 96;
  const pulse = 0.72 + 0.28 * Math.sin(time * 9);

  ctx.save();
  ctx.fillStyle = highNoise
    ? 'rgba(46, 12, 24, 0.92)'
    : 'rgba(42, 28, 12, 0.92)';
  ctx.strokeStyle = highNoise
    ? `rgba(255, 96, 120, ${pulse.toFixed(3)})`
    : `rgba(255, 214, 102, ${pulse.toFixed(3)})`;
  ctx.lineWidth = 1.6;
  roundRect(ctx, bannerX, bannerY, bannerW, bannerH, 13);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '700 11.5px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillStyle = highNoise ? '#ff9eb0' : '#ffe494';
  ctx.fillText(message, LOGICAL_WIDTH * 0.5, bannerY + bannerH * 0.5 + 0.5);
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
/**
 * Computes clickable button rects centered inside an overlay card.
 * @param {number} count
 * @param {number} [cardH]
 */
export function getOverlayButtonRects(count, cardH = 306) {
  const cardY = (LOGICAL_HEIGHT - cardH) * 0.5;
  const btnW = count >= 3 ? 170 : 206;
  const btnH = 36;
  const gap = 16;
  const totalW = count * btnW + (count - 1) * gap;
  const startX = (LOGICAL_WIDTH - totalW) * 0.5;
  const y = cardY + cardH - 56;
  const rects = [];
  for (let i = 0; i < count; i += 1) {
    rects.push({ x: startX + i * (btnW + gap), y, w: btnW, h: btnH });
  }
  return rects;
}

/**
 * Draws a centered modal panel for MENU, LEVEL_COMPLETE, CAUGHT, and VICTORY states,
 * with optional stat chips and clickable action buttons.
 */
export function renderOverlayCard(
  ctx,
  {
    eyebrow,
    title,
    subtitle,
    prompt,
    accent = '#73c7ff',
    stats = null,
    buttons = null,
    hoveredButtonId = null,
  }
) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.72)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const hasExtras = Boolean((stats && stats.length) || (buttons && buttons.length));
  const cardW = 660;
  const cardH = hasExtras ? 306 : 264;
  const cardX = (LOGICAL_WIDTH - cardW) * 0.5;
  const cardY = (LOGICAL_HEIGHT - cardH) * 0.5;

  ctx.shadowColor = 'rgba(0, 0, 0, 0.65)';
  ctx.shadowBlur = 28;
  ctx.fillStyle = 'rgba(12, 16, 40, 0.95)';
  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.75;
  roundRect(ctx, cardX, cardY, cardW, cardH, 14);
  ctx.fill();
  ctx.stroke();
  ctx.shadowBlur = 0;

  // Subtle decorative eclipse emblem flanking the eyebrow label
  ctx.strokeStyle = 'rgba(255, 214, 102, 0.35)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(cardX + 48, cardY + 42);
  ctx.lineTo(LOGICAL_WIDTH * 0.5 - 110, cardY + 42);
  ctx.moveTo(LOGICAL_WIDTH * 0.5 + 110, cardY + 42);
  ctx.lineTo(cardX + cardW - 48, cardY + 42);
  ctx.stroke();

  ctx.textAlign = 'center';

  ctx.fillStyle = accent;
  ctx.font = '600 13px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(eyebrow.toUpperCase(), LOGICAL_WIDTH * 0.5, cardY + 46);

  ctx.fillStyle = '#f2f7ff';
  ctx.font = '700 36px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(title, LOGICAL_WIDTH * 0.5, cardY + 98);

  ctx.fillStyle = '#9bb2d4';
  ctx.font = '400 16px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText(subtitle, LOGICAL_WIDTH * 0.5, cardY + 138);

  if (stats && stats.length > 0) {
    const statText = stats.join('   •   ');
    ctx.fillStyle = 'rgba(20, 28, 62, 0.9)';
    ctx.strokeStyle = 'rgba(140, 174, 234, 0.35)';
    ctx.lineWidth = 1;
    roundRect(ctx, cardX + 36, cardY + 162, cardW - 72, 34, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#e6f0ff';
    ctx.font = '600 13px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.textBaseline = 'middle';
    ctx.fillText(statText, LOGICAL_WIDTH * 0.5, cardY + 179);
    ctx.textBaseline = 'alphabetic';
  }

  if (buttons && buttons.length > 0) {
    const rects = getOverlayButtonRects(buttons.length, cardH);
    ctx.textBaseline = 'middle';
    buttons.forEach((btn, idx) => {
      const r = rects[idx];
      const hovered = hoveredButtonId === btn.id;
      const btnColor = btn.accent || accent;
      ctx.fillStyle = hovered ? 'rgba(30, 42, 86, 0.98)' : 'rgba(18, 25, 56, 0.94)';
      ctx.strokeStyle = hovered ? '#ffffff' : btnColor;
      ctx.lineWidth = hovered ? 2 : 1.4;
      roundRect(ctx, r.x, r.y, r.w, r.h, 10);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = hovered ? '#ffffff' : '#f0f6ff';
      ctx.font = '600 13px "Inter", "Segoe UI", system-ui, sans-serif';
      ctx.fillText(btn.label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
    });
    ctx.textBaseline = 'alphabetic';
  } else if (prompt) {
    ctx.fillStyle = '#e6f0ff';
    ctx.font = '600 15px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(prompt, LOGICAL_WIDTH * 0.5, cardY + cardH - 42);
  }

  ctx.restore();
}

export function getTutorialButtonRects() {
  const cardH = 516;
  const cardY = (LOGICAL_HEIGHT - cardH) * 0.5;
  const btnW = 200;
  const btnH = 36;
  const gap = 18;
  const startX = (LOGICAL_WIDTH - (btnW * 2 + gap)) * 0.5;
  const y = cardY + cardH - 54;
  return [
    { x: startX, y, w: btnW, h: btnH },
    { x: startX + btnW + gap, y, w: btnW, h: btnH },
  ];
}

/**
 * Draws the interactive tutorial overlay explaining sunlight, shadows,
 * temperature, bending, circuits, and noise.
 */
export function renderTutorialOverlay(ctx, hoveredButtonId = null) {
  ctx.save();
  ctx.fillStyle = 'rgba(4, 6, 18, 0.80)';
  ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

  const cardW = 880;
  const cardH = 516;
  const cardX = (LOGICAL_WIDTH - cardW) * 0.5;
  const cardY = (LOGICAL_HEIGHT - cardH) * 0.5;

  ctx.fillStyle = 'rgba(11, 16, 40, 0.96)';
  ctx.strokeStyle = '#73c7ff';
  ctx.lineWidth = 1.75;
  roundRect(ctx, cardX, cardY, cardW, cardH, 16);
  ctx.fill();
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd666';
  ctx.font = '600 12px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('OBSERVATORY FIELD MANUAL', LOGICAL_WIDTH * 0.5, cardY + 34);

  ctx.fillStyle = '#f2f7ff';
  ctx.font = '700 28px "Inter", "Segoe UI", system-ui, sans-serif';
  ctx.fillText('How to Solve the Eclipse Puzzle', LOGICAL_WIDTH * 0.5, cardY + 68);

  const topics = [
    {
      title: '1. Sunlight',
      color: '#ffd666',
      lines: [
        'Golden eclipse sunlight heats',
        'the bimetallic strip rapidly (▲▲).',
      ],
      icon: 'sun',
    },
    {
      title: '2. Shadows (Penumbra & Umbra)',
      color: '#b894ff',
      lines: [
        'Shift shadows with Tab/E + A/D:',
        'Penumbra heats slowly (▲); Umbra cools (▼).',
      ],
      icon: 'shadow',
    },
    {
      title: '3. Temperature (0–100)',
      color: '#8ef0ff',
      lines: [
        'Use Heat (H) & Cool (C) to keep',
        'TEMP inside 65–75 before the 90s timer ends.',
      ],
      icon: 'temp',
    },
    {
      title: '4. Strip Bending',
      color: '#ff9e66',
      lines: [
        'Heat curls the two-metal strip upward',
        '(BEND %). At 65–75 it aligns the switch.',
      ],
      icon: 'bend',
    },
    {
      title: '5. Circuits & Latch',
      color: '#7cf2c2',
      lines: [
        'Hold 65–75 (or press F / click Latch)',
        'to power the circuit and unlock the Beacon.',
      ],
      icon: 'circuit',
    },
    {
      title: '6. Noise & Sentry',
      color: '#ff7084',
      lines: [
        'Heat/Cool creates Noise (wait idle to drop).',
        '100 Noise or Sentry/Scanner contact = Game Over!',
      ],
      icon: 'noise',
    },
  ];

  const cols = 2;
  const boxW = 396;
  const boxH = 102;
  const gapX = 24;
  const gapY = 16;
  const gridStartX = cardX + (cardW - (boxW * cols + gapX)) * 0.5;
  const gridStartY = cardY + 96;

  topics.forEach((topic, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const bx = gridStartX + col * (boxW + gapX);
    const by = gridStartY + row * (boxH + gapY);

    ctx.fillStyle = 'rgba(18, 24, 54, 0.92)';
    ctx.strokeStyle = 'rgba(130, 168, 224, 0.30)';
    ctx.lineWidth = 1.2;
    roundRect(ctx, bx, by, boxW, boxH, 10);
    ctx.fill();
    ctx.stroke();

    // Small custom Canvas icon on left of box
    const ix = bx + 26;
    const iy = by + 32;
    ctx.save();
    if (topic.icon === 'sun') {
      ctx.fillStyle = '#ffd666';
      ctx.beginPath();
      ctx.arc(ix, iy, 9, 0, Math.PI * 2);
      ctx.fill();
    } else if (topic.icon === 'shadow') {
      ctx.fillStyle = '#b894ff';
      ctx.beginPath();
      ctx.arc(ix, iy, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#070a1c';
      ctx.beginPath();
      ctx.arc(ix + 4, iy - 2, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (topic.icon === 'temp') {
      ctx.strokeStyle = '#8ef0ff';
      ctx.lineWidth = 2;
      roundRect(ctx, ix - 4, iy - 10, 8, 20, 4);
      ctx.stroke();
      ctx.fillStyle = '#ffd666';
      ctx.fillRect(ix - 2, iy - 2, 4, 10);
    } else if (topic.icon === 'bend') {
      ctx.strokeStyle = '#ff9e66';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ix - 9, iy + 5);
      ctx.quadraticCurveTo(ix, iy + 2, ix + 9, iy - 7);
      ctx.stroke();
    } else if (topic.icon === 'circuit') {
      ctx.strokeStyle = '#7cf2c2';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(ix - 10, iy);
      ctx.lineTo(ix + 10, iy);
      ctx.stroke();
      ctx.fillStyle = '#7cf2c2';
      ctx.beginPath();
      ctx.arc(ix, iy, 4.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.strokeStyle = '#ff7084';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ix, iy, 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(ix, iy, 9, -0.7, 0.7);
      ctx.stroke();
    }
    ctx.restore();

    ctx.textAlign = 'left';
    ctx.fillStyle = topic.color;
    ctx.font = '700 13.5px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(topic.title, bx + 48, by + 31);

    ctx.fillStyle = '#c8d8f4';
    ctx.font = '400 12.5px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(topic.lines[0], bx + 48, by + 57);
    ctx.fillText(topic.lines[1], bx + 48, by + 77);
  });

  const btnRects = getTutorialButtonRects();
  const buttons = [
    { id: 'TUTORIAL_START', label: 'Start Game (Enter)', accent: '#7cf2c2' },
    { id: 'TUTORIAL_BACK', label: 'Back to Menu (Esc / T)', accent: '#73c7ff' },
  ];

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  buttons.forEach((btn, idx) => {
    const r = btnRects[idx];
    const hovered = hoveredButtonId === btn.id;
    ctx.fillStyle = hovered ? 'rgba(30, 42, 86, 0.98)' : 'rgba(18, 25, 56, 0.94)';
    ctx.strokeStyle = hovered ? '#ffffff' : btn.accent;
    ctx.lineWidth = hovered ? 2 : 1.4;
    roundRect(ctx, r.x, r.y, r.w, r.h, 10);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = hovered ? '#ffffff' : '#f0f6ff';
    ctx.font = '600 13px "Inter", "Segoe UI", system-ui, sans-serif';
    ctx.fillText(btn.label, r.x + r.w * 0.5, r.y + r.h * 0.5 + 0.5);
  });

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
