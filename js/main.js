import { GameState, StateMachine } from './state.js';
import {
  isMuted,
  toggleMute,
  playCircuitActivatedSound,
  playCircuitLockedSound,
  playActionTickSound,
  playThermalPulse,
  playWarningSound,
  playLevelCompleteSound,
  playVictorySound,
  playCaughtSound,
} from './audio.js';
import {
  LOGICAL_WIDTH,
  LOGICAL_HEIGHT,
  LightingZone,
  HUD_RECTS,
  isPointInRect,
  getOverlayButtonRects,
  getTutorialButtonRects,
  createStarfield,
  createShadowState,
  createBimetallicStrip,
  createCircuitState,
  spawnCircuitBurst,
  updateCircuitParticles,
  createSentryState,
  createNoiseState,
  isStripInTargetRange,
  getLightingZoneAt,
  clampToBalconyBounds,
  renderObservatoryBackdrop,
  renderCircuitSystem,
  renderBimetallicStrip,
  renderSentry,
  renderNoiseMeter,
  renderCountdownTimer,
  renderScoreBadge,
  renderWarningBanner,
  renderControlModeIndicator,
  renderMenuButton,
  renderMuteButton,
  renderTemperatureMeter,
  renderScannerBeam,
  renderBeacon,
  renderPlayer,
  renderOverlayCard,
  renderTutorialOverlay,
} from './observatory.js';

const LEVEL_DURATION_SECONDS = 90;
const BEST_SCORE_STORAGE_KEY = 'observatory_best_score';

function loadBestScore() {
  try {
    const raw = window.localStorage.getItem(BEST_SCORE_STORAGE_KEY);
    const parsed = Number.parseInt(raw || '0', 10);
    return Number.isFinite(parsed) && parsed > 0 ? parsed : 0;
  } catch {
    return 0;
  }
}

function saveBestScore(score) {
  try {
    window.localStorage.setItem(BEST_SCORE_STORAGE_KEY, String(Math.max(0, Math.round(score))));
  } catch {
    // Ignore storage quota / privacy mode restrictions
  }
}

const STRIP_TEMP_RATES = Object.freeze({
  [LightingZone.SUNLIGHT]: 12,
  [LightingZone.PENUMBRA]: 4.5,
  [LightingZone.UMBRA]: -10,
});

const LEVELS = [
  {
    name: 'Sector I — Outer Aperture',
    playerStart: { x: 220, y: 540 },
    beacon: { x: 1050, y: 195, radius: 18 },
    strip: { x: 450, y: 385, initialTemp: 35 },
    latch: { x: 535, y: 345 },
    shadowStartX: 870,
    noiseMultiplier: 1,
    sentry: {
      waypoints: [
        { x: 820, y: 155 },
        { x: 935, y: 155 },
        { x: 935, y: 300 },
        { x: 820, y: 300 },
      ],
      speed: 95,
      detectRadius: 74,
      warningRadius: 145,
    },
    beam: {
      x: 640,
      y: 375,
      baseAngle: -Math.PI * 0.5,
      sweepArc: 1.35,
      sweepSpeed: 1.05,
      halfFov: 0.24,
      range: 360,
    },
  },
  {
    name: 'Sector II — Zenith Meridian',
    playerStart: { x: 200, y: 190 },
    beacon: { x: 1070, y: 525, radius: 18 },
    strip: { x: 800, y: 385, initialTemp: 88 },
    latch: { x: 885, y: 345 },
    shadowStartX: 430,
    noiseMultiplier: 1.25,
    sentry: {
      waypoints: [
        { x: 825, y: 445 },
        { x: 955, y: 445 },
        { x: 955, y: 595 },
        { x: 825, y: 595 },
      ],
      speed: 120,
      detectRadius: 84,
      warningRadius: 155,
    },
    beam: {
      x: 640,
      y: 375,
      baseAngle: Math.PI * 0.25,
      sweepArc: 1.9,
      sweepSpeed: 1.35,
      halfFov: 0.26,
      range: 390,
    },
  },
];

const canvas = document.getElementById('game-canvas');
const ctx = canvas.getContext('2d');
const stars = createStarfield(120);

const keys = new Set();
let totalTime = 0;
let levelIndex = 0;
let controlMode = 'MOVE'; // 'MOVE' | 'SHADOW'
let activePointerAction = null; // 'HEAT' | 'COOL' | null
let hoveredControl = null; // 'HEAT' | 'COOL' | 'MODE' | 'MENU' | 'RESTART' | 'LATCH' | overlay btn id | null
let playerMoveTarget = null;
let caughtReason = 'SCANNER'; // 'SCANNER' | 'SENTRY' | 'NOISE' | 'TIMEOUT'
let tutorialOpen = false;
let paused = false;
let totalScore = 0;
let bestScore = loadBestScore();
let lastLevelResult = null;

const world = {
  player: { x: 220, y: 540, radius: 12, speed: 290 },
  beacon: { x: 1050, y: 195, radius: 18 },
  shadow: createShadowState(870),
  strip: createBimetallicStrip(450, 385, 35),
  circuit: createCircuitState(),
  sentry: createSentryState(LEVELS[0].sentry),
  noise: createNoiseState(),
  maxNoiseReached: 0,
  timeRemaining: LEVEL_DURATION_SECONDS,
  beam: {
    x: 640,
    y: 375,
    angle: 0,
    halfFov: 0.24,
    range: 360,
    alert: false,
  },
};

function isShiftHeld() {
  return keys.has('ShiftLeft') || keys.has('ShiftRight');
}

function isShadowControlActive() {
  return controlMode === 'SHADOW' || isShiftHeld();
}

function updateStripTemperature(dt) {
  const zone = getLightingZoneAt(world.strip.x, world.strip.y, world.shadow);
  const rate = STRIP_TEMP_RATES[zone] ?? 0;
  world.strip.zone = zone;
  world.strip.rate = rate;
  world.strip.temp = Math.max(
    world.strip.minTemp,
    Math.min(world.strip.maxTemp, world.strip.temp + rate * dt)
  );

  // Smooth spring interpolation for visual strip bending animation
  const stiffness = 75;
  const damping = 14;
  const accel = (world.strip.temp - world.strip.visualTemp) * stiffness - world.strip.visualVel * damping;
  world.strip.visualVel += accel * dt;
  world.strip.visualTemp += world.strip.visualVel * dt;
}

function stepShadowToward(goalX, stepAmount) {
  const clampedGoal = Math.max(world.shadow.minX, Math.min(world.shadow.maxX, goalX));
  const delta = clampedGoal - world.shadow.targetX;
  if (Math.abs(delta) <= stepAmount) {
    world.shadow.targetX = clampedGoal;
  } else {
    world.shadow.targetX += Math.sign(delta) * stepAmount;
  }
}

function isHeatingActive() {
  return keys.has('KeyH') || activePointerAction === 'HEAT';
}

function isCoolingActive() {
  return keys.has('KeyC') || activePointerAction === 'COOL';
}

function activateCircuit() {
  if (world.circuit.activated) return;
  world.circuit.activated = true;
  world.circuit.latchProgress = 1;
  world.circuit.flashTimer = 0.7;
  world.circuit.lockedHintTimer = 0;
  spawnCircuitBurst(world.circuit, world.circuit.x, world.circuit.y, 20, '#7cf2c2');
  spawnCircuitBurst(world.circuit, world.beacon.x, world.beacon.y, 16, '#ffd666');
  playCircuitActivatedSound();
}

function tryManualLatch() {
  if (world.circuit.activated) return;
  if (isStripInTargetRange(world.strip.temp)) {
    activateCircuit();
  } else {
    world.circuit.lockedHintTimer = 1.6;
    playCircuitLockedSound();
  }
}

function updateCircuitLatch(dt) {
  updateCircuitParticles(world.circuit, dt);
  if (world.circuit.flashTimer > 0) {
    world.circuit.flashTimer = Math.max(0, world.circuit.flashTimer - dt);
  }
  if (world.circuit.lockedHintTimer > 0) {
    world.circuit.lockedHintTimer = Math.max(0, world.circuit.lockedHintTimer - dt);
  }

  if (world.circuit.activated) return;

  if (isStripInTargetRange(world.strip.temp)) {
    world.circuit.latchProgress = Math.min(1, world.circuit.latchProgress + dt / 0.6);
    if (world.circuit.latchProgress >= 1) {
      activateCircuit();
    }
  } else {
    world.circuit.latchProgress = Math.max(0, world.circuit.latchProgress - dt * 1.5);
  }
}

function updateSentryPatrol(dt) {
  const s = world.sentry;
  const target = s.waypoints[s.waypointIndex];
  const dx = target.x - s.x;
  const dy = target.y - s.y;
  const dist = Math.hypot(dx, dy);
  const step = s.speed * dt;

  if (dist > 0.001) {
    s.angle = Math.atan2(dy, dx);
  }

  if (dist <= step) {
    s.x = target.x;
    s.y = target.y;
    s.waypointIndex = (s.waypointIndex + 1) % s.waypoints.length;
  } else {
    s.x += (dx / dist) * step;
    s.y += (dy / dist) * step;
  }

  const distToPlayer = Math.hypot(
    world.player.x - s.x,
    world.player.y - s.y
  );
  s.approaching = distToPlayer <= s.warningRadius;
}

function isPlayerInsideSentryRange() {
  const dist = Math.hypot(
    world.player.x - world.sentry.x,
    world.player.y - world.sentry.y
  );
  return dist <= world.sentry.detectRadius + world.player.radius * 0.45;
}

function addNoise(amount) {
  world.noise.level = Math.max(
    world.noise.min,
    Math.min(world.noise.max, world.noise.level + amount)
  );
}

function getSunlightGoalX() {
  return world.strip.x < LOGICAL_WIDTH * 0.5 ? 900 : 350;
}

function updateNoise(dt, { heating, cooling, shadowAdjusting, playerMoving }) {
  const mult = LEVELS[levelIndex].noiseMultiplier ?? 1;
  if (heating || cooling) {
    world.noise.makingNoise = true;
    addNoise(18 * mult * dt);
  } else if (shadowAdjusting) {
    world.noise.makingNoise = true;
    addNoise(14 * mult * dt);
  } else {
    world.noise.makingNoise = false;
    const decayRate = playerMoving ? 10 : 16;
    addNoise(-decayRate * dt);
  }
}

function loadLevel(index) {
  const cfg = LEVELS[index];
  world.player.x = cfg.playerStart.x;
  world.player.y = cfg.playerStart.y;
  world.beacon.x = cfg.beacon.x;
  world.beacon.y = cfg.beacon.y;
  world.beacon.radius = cfg.beacon.radius;
  const startShadowX = cfg.shadowStartX ?? 870;
  world.shadow.x = startShadowX;
  world.shadow.targetX = startShadowX;
  world.shadow.isAdjusting = false;
  world.strip = createBimetallicStrip(
    cfg.strip.x,
    cfg.strip.y,
    cfg.strip.initialTemp
  );
  world.strip.zone = getLightingZoneAt(world.strip.x, world.strip.y, world.shadow);
  world.strip.rate = STRIP_TEMP_RATES[world.strip.zone] ?? 0;
  world.circuit = createCircuitState(cfg.latch.x, cfg.latch.y);
  world.sentry = createSentryState(cfg.sentry);
  world.noise = createNoiseState();
  world.maxNoiseReached = 0;
  world.timeRemaining = LEVEL_DURATION_SECONDS;
  caughtReason = 'SCANNER';
  paused = false;
  controlMode = 'MOVE';
  activePointerAction = null;
  playerMoveTarget = null;
  keys.clear();
  world.beam.x = cfg.beam.x;
  world.beam.y = cfg.beam.y;
  world.beam.halfFov = cfg.beam.halfFov;
  world.beam.range = cfg.beam.range;
  world.beam.angle = cfg.beam.baseAngle;
  world.beam.alert = false;
}

function recordLevelCompletionScore() {
  const timeLeft = Math.max(0, world.timeRemaining);
  const peakNoise = Math.round(world.maxNoiseReached);
  const baseScore = 1000;
  const timeBonus = Math.round(timeLeft * 15);
  const stealthBonus = Math.round((100 - peakNoise) * 8);
  const levelScore = baseScore + timeBonus + stealthBonus;
  totalScore += levelScore;
  if (totalScore > bestScore) {
    bestScore = totalScore;
    saveBestScore(bestScore);
  }
  lastLevelResult = {
    levelScore,
    baseScore,
    timeBonus,
    stealthBonus,
    timeLeft: Math.round(timeLeft),
    peakNoise,
  };
}

function restartCurrentLevel() {
  if (fsm.current === GameState.LEVEL_COMPLETE && lastLevelResult) {
    totalScore = Math.max(0, totalScore - lastLevelResult.levelScore);
    lastLevelResult = null;
  }
  if (fsm.current === GameState.PLAYING) {
    loadLevel(levelIndex);
  } else {
    fsm.transition(GameState.PLAYING);
  }
}

function togglePause(forceState = null) {
  if (fsm.current !== GameState.PLAYING) return;
  paused = forceState === null ? !paused : Boolean(forceState);
  activePointerAction = null;
  if (paused) {
    keys.clear();
  }
}

function configureCanvasScale() {
  const rawDpr = Number(window.devicePixelRatio);
  const dpr = Number.isFinite(rawDpr) && rawDpr > 0 ? Math.min(Math.max(rawDpr, 1), 2) : 1;
  canvas.width = LOGICAL_WIDTH * dpr;
  canvas.height = LOGICAL_HEIGHT * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

function normalizeAngle(angle) {
  let a = angle;
  while (a > Math.PI) a -= Math.PI * 2;
  while (a < -Math.PI) a += Math.PI * 2;
  return a;
}

function isPlayerInsideBeam() {
  const dx = world.player.x - world.beam.x;
  const dy = world.player.y - world.beam.y;
  const dist = Math.hypot(dx, dy);
  if (dist > world.beam.range + world.player.radius * 0.5) {
    return false;
  }
  const angleToPlayer = Math.atan2(dy, dx);
  const delta = Math.abs(normalizeAngle(angleToPlayer - world.beam.angle));
  return delta <= world.beam.halfFov;
}

function isPlayerAtBeacon() {
  const dx = world.player.x - world.beacon.x;
  const dy = world.player.y - world.beacon.y;
  return Math.hypot(dx, dy) <= world.player.radius + world.beacon.radius;
}

function renderHud(context) {
  context.save();
  context.fillStyle = 'rgba(205, 224, 255, 0.88)';
  context.font = '600 14px "Inter", "Segoe UI", system-ui, sans-serif';
  context.textAlign = 'left';
  context.fillText(LEVELS[levelIndex].name, 28, 34);

  context.font = '600 12px "Inter", "Segoe UI", system-ui, sans-serif';
  context.fillStyle = world.circuit.activated ? '#7cf2c2' : '#ffd666';
  context.fillText(
    world.circuit.activated
      ? 'CIRCUIT: LATCHED ✓  (Reach Golden Beacon)'
      : 'CIRCUIT: LOCKED  (Bring Strip to 65–75 to Latch)',
    28,
    54
  );

  context.textAlign = 'right';
  context.fillStyle = 'rgba(145, 174, 216, 0.85)';
  context.font = '500 12px "Inter", "Segoe UI", system-ui, sans-serif';
  context.fillText(
    'H: Heat | C: Cool | F: Latch | Tab: Shadow',
    HUD_RECTS.pauseBtn.x - 14,
    30
  );
  context.restore();
}

const fsm = new StateMachine(GameState.MENU, {
  [GameState.MENU]: {
    onEnter() {
      levelIndex = 0;
      totalScore = 0;
      lastLevelResult = null;
      tutorialOpen = false;
      loadLevel(levelIndex);
    },
    render(context) {
      renderObservatoryBackdrop(context, stars, totalTime, world.shadow, false);
      if (tutorialOpen) {
        renderTutorialOverlay(context, hoveredControl);
      } else {
        const menuStats = [
          'Move: WASD / Click',
          'H / C: Heat & Cool',
          'F: Latch  |  P: Pause',
        ];
        if (bestScore > 0) {
          menuStats.push(`Best: ${bestScore}`);
        }
        renderOverlayCard(context, {
          eyebrow: 'Observatory Dome',
          title: 'Nocturne Meridian',
          subtitle: 'Balance eclipse shadows, latch the 65–75 circuit, avoid sentry & scanner.',
          stats: menuStats,
          buttons: [
            { id: 'START', label: 'Start Game (Enter)', accent: '#7cf2c2' },
            { id: 'TUTORIAL', label: 'Tutorial (T)', accent: '#ffd666' },
          ],
          hoveredButtonId: hoveredControl,
          accent: '#73c7ff',
        });
      }
      renderMuteButton(context, isMuted(), hoveredControl === 'MUTE');
    },
  },

  [GameState.PLAYING]: {
    onEnter(prevState) {
      if (prevState === GameState.MENU || prevState === GameState.VICTORY) {
        levelIndex = 0;
        totalScore = 0;
        lastLevelResult = null;
      }
      loadLevel(levelIndex);
    },
    update(dt, elapsed) {
      if (paused) return;

      let moveX = 0;
      let moveY = 0;
      if (keys.has('ArrowLeft') || keys.has('KeyA')) moveX -= 1;
      if (keys.has('ArrowRight') || keys.has('KeyD')) moveX += 1;
      if (keys.has('ArrowUp') || keys.has('KeyW')) moveY -= 1;
      if (keys.has('ArrowDown') || keys.has('KeyS')) moveY += 1;

      const heating = isHeatingActive();
      const cooling = isCoolingActive();

      if (heating && !cooling) {
        stepShadowToward(getSunlightGoalX(), world.shadow.speed * dt);
        world.shadow.isAdjusting = true;
        playThermalPulse(true);
      } else if (cooling && !heating) {
        stepShadowToward(world.strip.x, world.shadow.speed * dt);
        world.shadow.isAdjusting = true;
        playThermalPulse(false);
      } else if (isShadowControlActive()) {
        if (moveX !== 0) {
          world.shadow.targetX = Math.max(
            world.shadow.minX,
            Math.min(
              world.shadow.maxX,
              world.shadow.targetX + moveX * world.shadow.speed * dt
            )
          );
          world.shadow.isAdjusting = true;
        } else {
          world.shadow.isAdjusting = false;
        }
      } else {
        world.shadow.isAdjusting = false;
        if (moveX !== 0 || moveY !== 0) {
          playerMoveTarget = null;
          const len = Math.hypot(moveX, moveY);
          world.player.x += (moveX / len) * world.player.speed * dt;
          world.player.y += (moveY / len) * world.player.speed * dt;
        } else if (playerMoveTarget) {
          const dx = playerMoveTarget.x - world.player.x;
          const dy = playerMoveTarget.y - world.player.y;
          const dist = Math.hypot(dx, dy);
          const step = world.player.speed * dt;
          if (dist <= step) {
            world.player.x = playerMoveTarget.x;
            world.player.y = playerMoveTarget.y;
            playerMoveTarget = null;
          } else {
            world.player.x += (dx / dist) * step;
            world.player.y += (dy / dist) * step;
          }
        }

        const clamped = clampToBalconyBounds(
          world.player.x,
          world.player.y,
          world.player.radius + 10
        );
        world.player.x = clamped.x;
        world.player.y = clamped.y;
      }

      // Smoothly ease the eclipse shadow toward its target position every frame
      const shadowEase = 1 - Math.exp(-12 * dt);
      world.shadow.x += (world.shadow.targetX - world.shadow.x) * shadowEase;

      const playerMoving =
        !isShadowControlActive() &&
        !heating &&
        !cooling &&
        (moveX !== 0 || moveY !== 0 || Boolean(playerMoveTarget));

      updateStripTemperature(dt);
      updateCircuitLatch(dt);
      updateSentryPatrol(dt);
      updateNoise(dt, {
        heating,
        cooling,
        shadowAdjusting: isShadowControlActive() && moveX !== 0,
        playerMoving,
      });
      world.maxNoiseReached = Math.max(world.maxNoiseReached, world.noise.level);

      world.timeRemaining = Math.max(0, world.timeRemaining - dt);
      if (world.timeRemaining <= 0) {
        caughtReason = 'TIMEOUT';
        playCaughtSound();
        fsm.transition(GameState.CAUGHT);
        return;
      }

      const cfg = LEVELS[levelIndex].beam;
      world.beam.angle = cfg.baseAngle + Math.sin(elapsed * cfg.sweepSpeed) * cfg.sweepArc;

      if (world.noise.level >= world.noise.max) {
        world.sentry.alert = true;
        caughtReason = 'NOISE';
        playCaughtSound();
        fsm.transition(GameState.CAUGHT);
        return;
      }

      if (world.noise.level >= world.noise.highThreshold || world.sentry.approaching) {
        playWarningSound();
      }

      if (isPlayerInsideBeam()) {
        world.beam.alert = true;
        caughtReason = 'SCANNER';
        playCaughtSound();
        fsm.transition(GameState.CAUGHT);
        return;
      }

      if (isPlayerInsideSentryRange()) {
        world.sentry.alert = true;
        caughtReason = 'SENTRY';
        playCaughtSound();
        fsm.transition(GameState.CAUGHT);
        return;
      }

      if (isPlayerAtBeacon()) {
        if (!world.circuit.activated) {
          world.circuit.lockedHintTimer = Math.max(world.circuit.lockedHintTimer, 0.4);
        } else {
          recordLevelCompletionScore();
          if (levelIndex + 1 < LEVELS.length) {
            playLevelCompleteSound();
            fsm.transition(GameState.LEVEL_COMPLETE);
          } else {
            playVictorySound();
            fsm.transition(GameState.VICTORY);
          }
        }
      }
    },
    render(context) {
      const shadowMode = isShadowControlActive();
      const playerZone = getLightingZoneAt(
        world.player.x,
        world.player.y,
        world.shadow
      );
      renderObservatoryBackdrop(
        context,
        stars,
        totalTime,
        world.shadow,
        shadowMode || isHeatingActive() || isCoolingActive()
      );
      renderCircuitSystem(
        context,
        world.strip,
        world.circuit,
        world.beacon,
        totalTime
      );
      renderBimetallicStrip(context, world.strip, totalTime);
      renderScannerBeam(context, world.beam);
      renderSentry(context, world.sentry, totalTime);
      renderBeacon(context, world.beacon, totalTime, world.circuit.activated);
      renderPlayer(context, world.player);
      renderHud(context);
      renderMenuButton(
        context,
        hoveredControl === 'MENU',
        true,
        hoveredControl === 'RESTART',
        true,
        hoveredControl === 'PAUSE',
        paused
      );
      renderMuteButton(context, isMuted(), hoveredControl === 'MUTE');
      renderScoreBadge(context, totalScore);
      renderCountdownTimer(context, world.timeRemaining, totalTime);
      renderNoiseMeter(context, world.noise, totalTime);
      renderWarningBanner(
        context,
        {
          highNoise: world.noise.level >= world.noise.highThreshold,
          sentryApproaching: world.sentry.approaching,
        },
        totalTime
      );
      renderControlModeIndicator(context, {
        isShadowMode: shadowMode,
        shiftHeld: isShiftHeld(),
        playerZone,
        heatingActive: isHeatingActive(),
        coolingActive: isCoolingActive(),
        hoveredControl,
      });
      renderTemperatureMeter(context, world.strip, totalTime);

      if (paused) {
        renderOverlayCard(context, {
          eyebrow: LEVELS[levelIndex].name,
          title: 'Simulation Paused',
          subtitle: 'Observatory dome timer, thermal physics, and sentry patrol are suspended.',
          stats: [
            `Time Left: ${Math.ceil(world.timeRemaining)}s`,
            `Strip: ${Math.round(world.strip.temp)}°`,
            `Noise: ${Math.round(world.noise.level)}/100`,
          ],
          buttons: [
            { id: 'RESUME', label: 'Resume (P)', accent: '#7cf2c2' },
            { id: 'RETRY', label: 'Restart Level (R)', accent: '#ffd666' },
            { id: 'MENU', label: 'Main Menu (Esc)', accent: '#73c7ff' },
          ],
          hoveredButtonId: hoveredControl,
          accent: '#73c7ff',
        });
        renderMenuButton(
          context,
          hoveredControl === 'MENU',
          true,
          hoveredControl === 'RESTART',
          true,
          hoveredControl === 'PAUSE',
          paused
        );
        renderMuteButton(context, isMuted(), hoveredControl === 'MUTE');
      }
    },
  },

  [GameState.LEVEL_COMPLETE]: {
    render(context) {
      renderObservatoryBackdrop(context, stars, totalTime, world.shadow, false);
      renderCircuitSystem(
        context,
        world.strip,
        world.circuit,
        world.beacon,
        totalTime
      );
      renderBimetallicStrip(context, world.strip, totalTime);
      renderScannerBeam(context, world.beam);
      renderSentry(context, world.sentry, totalTime);
      renderBeacon(context, world.beacon, totalTime, world.circuit.activated);
      renderPlayer(context, world.player);
      const res = lastLevelResult ?? {
        levelScore: 0,
        timeLeft: Math.round(world.timeRemaining),
        peakNoise: Math.round(world.maxNoiseReached),
      };
      renderOverlayCard(context, {
        eyebrow: LEVELS[levelIndex].name,
        title: 'Sector Cleared',
        subtitle: 'Circuit stabilized and beacon telemetry synchronized.',
        stats: [
          `Time Left: ${res.timeLeft}s`,
          `Peak Noise: ${res.peakNoise}/100`,
          `Sector: +${res.levelScore}`,
          `Total: ${totalScore}`,
        ],
        buttons: [
          { id: 'NEXT', label: 'Next Level (Enter)', accent: '#7cf2c2' },
          { id: 'RETRY', label: 'Restart Level (R)', accent: '#ffd666' },
          { id: 'MENU', label: 'Main Menu (Esc)', accent: '#73c7ff' },
        ],
        hoveredButtonId: hoveredControl,
        accent: '#ffd666',
      });
      renderMenuButton(context, hoveredControl === 'MENU');
      renderMuteButton(context, isMuted(), hoveredControl === 'MUTE');
    },
  },

  [GameState.CAUGHT]: {
    render(context) {
      renderObservatoryBackdrop(context, stars, totalTime, world.shadow, false);
      renderCircuitSystem(
        context,
        world.strip,
        world.circuit,
        world.beacon,
        totalTime
      );
      renderBimetallicStrip(context, world.strip, totalTime);
      renderScannerBeam(context, world.beam);
      renderSentry(context, world.sentry, totalTime);
      renderBeacon(context, world.beacon, totalTime, world.circuit.activated);
      renderPlayer(context, world.player);
      const caughtCopy =
        caughtReason === 'TIMEOUT'
          ? {
              eyebrow: 'Game Over — Time Expired',
              title: 'Eclipse Window Closed',
              subtitle: 'The 90-second eclipse countdown ran out before beacon lock.',
            }
          : caughtReason === 'SENTRY'
            ? {
                eyebrow: 'Game Over — Sentry Perimeter',
                title: 'Detected by Sentry',
                subtitle: 'You entered the patrolling observatory sentry detection zone.',
              }
            : caughtReason === 'NOISE'
              ? {
                  eyebrow: 'Game Over — Acoustic Alert',
                  title: 'Heard by Sentry',
                  subtitle: 'Excessive Heat/Cool noise reached 100 and drew the sentry.',
                }
              : {
                  eyebrow: 'Game Over — Optical Intrusion',
                  title: 'Spotted by Scanner',
                  subtitle: 'The observatory dome spotlight locked onto your trajectory.',
                };
      renderOverlayCard(context, {
        ...caughtCopy,
        stats: [
          `Time Left: ${Math.ceil(world.timeRemaining)}s`,
          `Noise: ${Math.round(world.noise.level)}/100`,
          `Strip: ${Math.round(world.strip.temp)}°`,
        ],
        buttons: [
          { id: 'RETRY', label: 'Restart Level (R)', accent: '#ff7084' },
          { id: 'MENU', label: 'Main Menu (Esc)', accent: '#73c7ff' },
        ],
        hoveredButtonId: hoveredControl,
        accent: '#ff7084',
      });
      renderMenuButton(context, hoveredControl === 'MENU');
      renderMuteButton(context, isMuted(), hoveredControl === 'MUTE');
    },
  },

  [GameState.VICTORY]: {
    render(context) {
      renderObservatoryBackdrop(context, stars, totalTime, world.shadow, false);
      const res = lastLevelResult ?? {
        levelScore: 0,
        timeLeft: Math.round(world.timeRemaining),
        peakNoise: Math.round(world.maxNoiseReached),
      };
      renderOverlayCard(context, {
        eyebrow: 'All Observatory Sectors Cleared',
        title: 'Final Victory',
        subtitle: 'Every eclipse bimetallic circuit and celestial beacon is online!',
        stats: [
          `Final Sector: +${res.levelScore}`,
          `Time Left: ${res.timeLeft}s`,
          `Total: ${totalScore}`,
          `Best: ${bestScore}`,
        ],
        buttons: [
          { id: 'PLAY_AGAIN', label: 'Play Again (Enter)', accent: '#7cf2c2' },
          { id: 'MENU', label: 'Main Menu (Esc)', accent: '#73c7ff' },
        ],
        hoveredButtonId: hoveredControl,
        accent: '#7cf2c2',
      });
      renderMenuButton(context, hoveredControl === 'MENU');
      renderMuteButton(context, isMuted(), hoveredControl === 'MUTE');
    },
  },
});

function handleConfirmAction() {
  switch (fsm.current) {
    case GameState.MENU:
      fsm.transition(GameState.PLAYING);
      break;
    case GameState.LEVEL_COMPLETE:
      levelIndex += 1;
      fsm.transition(GameState.PLAYING);
      break;
    case GameState.CAUGHT:
      fsm.transition(GameState.PLAYING);
      break;
    case GameState.VICTORY:
      fsm.transition(GameState.PLAYING);
      break;
    default:
      break;
  }
}

function getCanvasLogicalPoint(event) {
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) {
    return { x: 0, y: 0 };
  }
  return {
    x: ((event.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
    y: ((event.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
  };
}

function isPointNearLatch(pt) {
  return Math.hypot(pt.x - world.circuit.x, pt.y - world.circuit.y) <= world.circuit.radius + 6;
}

function getHoveredControlId(pt) {
  if (isPointInRect(pt.x, pt.y, HUD_RECTS.muteBtn)) {
    return 'MUTE';
  }
  if (fsm.current !== GameState.MENU && isPointInRect(pt.x, pt.y, HUD_RECTS.menuBtn)) {
    return 'MENU';
  }
  if (fsm.current === GameState.MENU) {
    if (tutorialOpen) {
      const [startRect, backRect] = getTutorialButtonRects();
      if (isPointInRect(pt.x, pt.y, startRect)) return 'TUTORIAL_START';
      if (isPointInRect(pt.x, pt.y, backRect)) return 'TUTORIAL_BACK';
      return null;
    }
    const [startRect, tutRect] = getOverlayButtonRects(2, 306);
    if (isPointInRect(pt.x, pt.y, startRect)) return 'START';
    if (isPointInRect(pt.x, pt.y, tutRect)) return 'TUTORIAL';
    return 'OVERLAY';
  }
  if (fsm.current === GameState.LEVEL_COMPLETE) {
    const [nextRect, retryRect, menuRect] = getOverlayButtonRects(3, 306);
    if (isPointInRect(pt.x, pt.y, nextRect)) return 'NEXT';
    if (isPointInRect(pt.x, pt.y, retryRect)) return 'RETRY';
    if (isPointInRect(pt.x, pt.y, menuRect)) return 'MENU';
    return 'OVERLAY';
  }
  if (fsm.current === GameState.VICTORY) {
    const [againRect, menuRect] = getOverlayButtonRects(2, 306);
    if (isPointInRect(pt.x, pt.y, againRect)) return 'PLAY_AGAIN';
    if (isPointInRect(pt.x, pt.y, menuRect)) return 'MENU';
    return 'OVERLAY';
  }

  if (fsm.current === GameState.CAUGHT) {
    const [retryRect, menuRect] = getOverlayButtonRects(2, 306);
    if (isPointInRect(pt.x, pt.y, retryRect)) return 'RETRY';
    if (isPointInRect(pt.x, pt.y, menuRect)) return 'MENU';
    return 'OVERLAY';
  }
  if (fsm.current !== GameState.PLAYING) {
    return 'OVERLAY';
  }
  if (isPointInRect(pt.x, pt.y, HUD_RECTS.pauseBtn)) return 'PAUSE';
  if (isPointInRect(pt.x, pt.y, HUD_RECTS.restartBtn)) return 'RESTART';
  if (paused) {
    const [resumeRect, retryRect, menuRect] = getOverlayButtonRects(3, 306);
    if (isPointInRect(pt.x, pt.y, resumeRect)) return 'RESUME';
    if (isPointInRect(pt.x, pt.y, retryRect)) return 'RETRY';
    if (isPointInRect(pt.x, pt.y, menuRect)) return 'MENU';
    return 'OVERLAY';
  }
  if (isPointInRect(pt.x, pt.y, HUD_RECTS.coolBtn)) return 'COOL';
  if (isPointInRect(pt.x, pt.y, HUD_RECTS.heatBtn)) return 'HEAT';
  if (isPointInRect(pt.x, pt.y, HUD_RECTS.modePill)) return 'MODE';
  if (isPointNearLatch(pt)) return 'LATCH';
  return null;
}

canvas.addEventListener('pointermove', (event) => {
  const pt = getCanvasLogicalPoint(event);
  hoveredControl = getHoveredControlId(pt);
  canvas.style.cursor = hoveredControl ? 'pointer' : 'default';
});

canvas.addEventListener('pointerdown', (event) => {
  if (event.button !== 0) return;
  canvas.focus({ preventScroll: true });
  const pt = getCanvasLogicalPoint(event);

  if (isPointInRect(pt.x, pt.y, HUD_RECTS.muteBtn)) {
    toggleMute();
    return;
  }

  if (fsm.current !== GameState.MENU && isPointInRect(pt.x, pt.y, HUD_RECTS.menuBtn)) {
    fsm.transition(GameState.MENU);
    return;
  }

  if (fsm.current === GameState.MENU) {
    if (tutorialOpen) {
      const [startRect, backRect] = getTutorialButtonRects();
      if (isPointInRect(pt.x, pt.y, startRect)) {
        tutorialOpen = false;
        handleConfirmAction();
      } else if (isPointInRect(pt.x, pt.y, backRect)) {
        tutorialOpen = false;
      }
      return;
    }
    const [startRect, tutRect] = getOverlayButtonRects(2, 306);
    if (isPointInRect(pt.x, pt.y, tutRect)) {
      tutorialOpen = true;
    } else if (isPointInRect(pt.x, pt.y, startRect)) {
      handleConfirmAction();
    } else {
      handleConfirmAction();
    }
    return;
  }

  if (fsm.current === GameState.LEVEL_COMPLETE) {
    const [nextRect, retryRect, menuRect] = getOverlayButtonRects(3, 306);
    if (isPointInRect(pt.x, pt.y, menuRect)) {
      fsm.transition(GameState.MENU);
    } else if (isPointInRect(pt.x, pt.y, retryRect)) {
      restartCurrentLevel();
    } else if (isPointInRect(pt.x, pt.y, nextRect)) {
      handleConfirmAction();
    } else {
      handleConfirmAction();
    }
    return;
  }

  if (fsm.current === GameState.VICTORY) {
    const [againRect, menuRect] = getOverlayButtonRects(2, 306);
    if (isPointInRect(pt.x, pt.y, menuRect)) {
      fsm.transition(GameState.MENU);
    } else if (isPointInRect(pt.x, pt.y, againRect)) {
      handleConfirmAction();
    } else {
      handleConfirmAction();
    }
    return;
  }

  if (fsm.current === GameState.CAUGHT) {
    const [retryRect, menuRect] = getOverlayButtonRects(2, 306);
    if (isPointInRect(pt.x, pt.y, menuRect)) {
      fsm.transition(GameState.MENU);
    } else if (isPointInRect(pt.x, pt.y, retryRect)) {
      restartCurrentLevel();
    } else {
      restartCurrentLevel();
    }
    return;
  }

  if (fsm.current !== GameState.PLAYING) {
    handleConfirmAction();
    return;
  }

  if (isPointInRect(pt.x, pt.y, HUD_RECTS.pauseBtn)) {
    togglePause();
    return;
  }

  if (isPointInRect(pt.x, pt.y, HUD_RECTS.restartBtn)) {
    restartCurrentLevel();
    return;
  }

  if (paused) {
    const [resumeRect, retryRect, menuRect] = getOverlayButtonRects(3, 306);
    if (isPointInRect(pt.x, pt.y, menuRect)) {
      fsm.transition(GameState.MENU);
    } else if (isPointInRect(pt.x, pt.y, retryRect)) {
      restartCurrentLevel();
    } else if (isPointInRect(pt.x, pt.y, resumeRect)) {
      togglePause(false);
    }
    return;
  }

  if (isPointInRect(pt.x, pt.y, HUD_RECTS.coolBtn)) {
    activePointerAction = 'COOL';
    stepShadowToward(world.strip.x, 165);
    addNoise(5 * (LEVELS[levelIndex].noiseMultiplier ?? 1));
    playActionTickSound(false);
    return;
  }

  if (isPointInRect(pt.x, pt.y, HUD_RECTS.heatBtn)) {
    activePointerAction = 'HEAT';
    stepShadowToward(getSunlightGoalX(), 165);
    addNoise(5 * (LEVELS[levelIndex].noiseMultiplier ?? 1));
    playActionTickSound(true);
    return;
  }

  if (isPointInRect(pt.x, pt.y, HUD_RECTS.modePill)) {
    controlMode = controlMode === 'MOVE' ? 'SHADOW' : 'MOVE';
    playerMoveTarget = null;
    return;
  }

  if (isPointNearLatch(pt)) {
    tryManualLatch();
    return;
  }

  // Balcony click: slide shadow in Shadow mode, or walk player in Move mode
  if (isShadowControlActive()) {
    world.shadow.targetX = Math.max(
      world.shadow.minX,
      Math.min(world.shadow.maxX, pt.x)
    );
  } else {
    playerMoveTarget = clampToBalconyBounds(pt.x, pt.y, world.player.radius + 10);
  }
});

canvas.addEventListener('pointerleave', () => {
  hoveredControl = null;
  activePointerAction = null;
  canvas.style.cursor = 'default';
});

window.addEventListener('pointerup', () => {
  activePointerAction = null;
});

window.addEventListener('pointercancel', () => {
  activePointerAction = null;
});

window.addEventListener('keydown', (event) => {
  if (
    ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(
      event.code
    )
  ) {
    event.preventDefault();
  }

  keys.add(event.code);

  if (event.repeat) return;

  if (event.code === 'KeyM') {
    toggleMute();
    return;
  }

  if (fsm.current === GameState.PLAYING) {
    if (event.code === 'KeyP') {
      togglePause();
      return;
    }
    if (paused) {
      if (event.code === 'KeyR') {
        restartCurrentLevel();
      } else if (event.code === 'Enter' || event.code === 'Space') {
        togglePause(false);
      } else if (event.code === 'Escape') {
        fsm.transition(GameState.MENU);
      }
      return;
    }
    if (event.code === 'Tab' || event.code === 'KeyE') {
      controlMode = controlMode === 'MOVE' ? 'SHADOW' : 'MOVE';
      playerMoveTarget = null;
      return;
    }
    if (event.code === 'KeyH') {
      stepShadowToward(getSunlightGoalX(), 165);
      addNoise(5 * (LEVELS[levelIndex].noiseMultiplier ?? 1));
      playActionTickSound(true);
      return;
    }
    if (event.code === 'KeyC') {
      stepShadowToward(world.strip.x, 165);
      addNoise(5 * (LEVELS[levelIndex].noiseMultiplier ?? 1));
      playActionTickSound(false);
      return;
    }
    if (event.code === 'KeyF') {
      tryManualLatch();
      return;
    }
    if (event.code === 'KeyR') {
      restartCurrentLevel();
      return;
    }
  } else if (
    event.code === 'KeyR' &&
    (fsm.current === GameState.CAUGHT || fsm.current === GameState.LEVEL_COMPLETE)
  ) {
    restartCurrentLevel();
    return;
  } else if (event.code === 'KeyT' && fsm.current === GameState.MENU) {
    tutorialOpen = !tutorialOpen;
    return;
  }

  if (event.code === 'Enter' || event.code === 'Space') {
    if (fsm.current === GameState.MENU && tutorialOpen) {
      tutorialOpen = false;
    }
    handleConfirmAction();
  } else if (event.code === 'Escape') {
    if (fsm.current === GameState.MENU && tutorialOpen) {
      tutorialOpen = false;
    } else if (fsm.current !== GameState.MENU) {
      fsm.transition(GameState.MENU);
    }
  }
});

window.addEventListener('keyup', (event) => {
  keys.delete(event.code);
});

window.addEventListener('blur', () => {
  keys.clear();
  activePointerAction = null;
  if (fsm.current === GameState.PLAYING) {
    togglePause(true);
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden && fsm.current === GameState.PLAYING) {
    togglePause(true);
  }
});

window.addEventListener('resize', configureCanvasScale);
if (typeof ResizeObserver !== 'undefined') {
  const observer = new ResizeObserver(configureCanvasScale);
  observer.observe(canvas);
}

configureCanvasScale();
canvas.focus({ preventScroll: true });

let lastTimestamp = performance.now();

function gameLoop(timestamp) {
  const rawDt = (timestamp - lastTimestamp) / 1000;
  lastTimestamp = timestamp;
  // Clamp delta-time to prevent large simulation jumps after tab switches.
  const dt = Math.min(Math.max(rawDt, 0), 0.05);

  totalTime += dt;
  fsm.update(dt);
  fsm.render(ctx);

  requestAnimationFrame(gameLoop);
}

requestAnimationFrame(gameLoop);
