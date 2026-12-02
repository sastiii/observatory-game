import { GameState, StateMachine } from './state.js';
import {
  LightingZone,
  createShadowState,
  getLightingZoneAt,
  createBimetallicStrip,
  isStripInTargetRange,
  getBendingLevel,
  createCircuitState,
  spawnCircuitBurst,
  updateCircuitParticles,
  clampToBalconyBounds,
  getOverlayButtonRects,
  isPointInRect,
} from './observatory.js';

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed');
  }
}

function assertEqual(actual, expected, label) {
  if (actual !== expected) {
    throw new Error(`${label}: expected ${String(expected)}, got ${String(actual)}`);
  }
}

const tests = [
  {
    name: 'StateMachine enforces valid transitions and accumulates elapsed time',
    run() {
      const log = [];
      const fsm = new StateMachine(GameState.MENU, {
        [GameState.MENU]: {
          onEnter: () => log.push('enter:MENU'),
          onExit: () => log.push('exit:MENU'),
        },
        [GameState.PLAYING]: {
          onEnter: (prev) => log.push(`enter:PLAYING(${prev})`),
        },
        [GameState.LEVEL_COMPLETE]: {},
        [GameState.VICTORY]: {},
        [GameState.CAUGHT]: {},
      });

      assertEqual(fsm.current, GameState.MENU, 'initial state');
      assertEqual(fsm.transition(GameState.MENU), false, 'self-transition returns false');

      let threw = false;
      try {
        fsm.transition(GameState.VICTORY);
      } catch {
        threw = true;
      }
      assert(threw, 'MENU -> VICTORY must throw');

      assert(fsm.transition(GameState.PLAYING), 'MENU -> PLAYING succeeds');
      fsm.update(0.25);
      fsm.update(0.25);
      assert(Math.abs(fsm.elapsedInState - 0.5) < 1e-6, 'elapsedInState tracks dt');
      assert(fsm.transition(GameState.LEVEL_COMPLETE), 'PLAYING -> LEVEL_COMPLETE succeeds');
      assert(fsm.transition(GameState.VICTORY), 'LEVEL_COMPLETE -> VICTORY succeeds');
      assert(fsm.transition(GameState.MENU), 'VICTORY -> MENU succeeds');
      assertEqual(log[0], 'enter:MENU', 'onEnter fired at construction');
      assertEqual(log[1], 'exit:MENU', 'onExit fired on leave');
      assertEqual(log[2], 'enter:PLAYING(MENU)', 'onEnter received previous state');
    },
  },
  {
    name: 'getLightingZoneAt classifies UMBRA, PENUMBRA, and SUNLIGHT rings accurately',
    run() {
      const shadow = createShadowState(600);
      assertEqual(
        getLightingZoneAt(shadow.x, shadow.y, shadow),
        LightingZone.UMBRA,
        'shadow center is UMBRA'
      );
      assertEqual(
        getLightingZoneAt(shadow.x + 220, shadow.y, shadow),
        LightingZone.PENUMBRA,
        'mid-band is PENUMBRA'
      );
      assertEqual(
        getLightingZoneAt(shadow.x + 360, shadow.y, shadow),
        LightingZone.SUNLIGHT,
        'far region is SUNLIGHT'
      );
    },
  },
  {
    name: 'Bimetallic strip target range (65-75) and bending level clamping work at edges',
    run() {
      const strip = createBimetallicStrip(450, 385, 35);
      assertEqual(strip.temp, 35, 'initial strip temp');
      assert(!isStripInTargetRange(64.9), '64.9 is below target');
      assert(isStripInTargetRange(65), '65 is in target');
      assert(isStripInTargetRange(70), '70 is in target');
      assert(isStripInTargetRange(75), '75 is in target');
      assert(!isStripInTargetRange(75.1), '75.1 is above target');

      assertEqual(getBendingLevel(-12), 0, 'negative bends clamp to 0');
      assertEqual(getBendingLevel(70.4), 70, 'mid temperature rounds cleanly');
      assertEqual(getBendingLevel(132), 100, 'over-range bends clamp to 100');
    },
  },
  {
    name: 'Circuit burst particles spawn cleanly and expire over delta-time',
    run() {
      const circuit = createCircuitState(535, 345);
      spawnCircuitBurst(circuit, 535, 345, 14, '#7cf2c2');
      assertEqual(circuit.particles.length, 14, 'spawned particle count');

      const firstX = circuit.particles[0].x;
      updateCircuitParticles(circuit, 0.1);
      assert(circuit.particles[0].x !== firstX, 'particle position moves on update');

      // Advance past max particle lifetime (~1.0s)
      for (let i = 0; i < 20; i += 1) {
        updateCircuitParticles(circuit, 0.1);
      }
      assertEqual(circuit.particles.length, 0, 'expired particles are pruned');
    },
  },
  {
    name: 'clampToBalconyBounds preserves valid deck coordinates and enforces chamfered corners',
    run() {
      const inside = clampToBalconyBounds(640, 380, 22);
      assertEqual(inside.x, 640, 'interior x untouched');
      assertEqual(inside.y, 380, 'interior y untouched');

      const topLeftCorner = clampToBalconyBounds(30, 66, 22);
      const l = 28 + 22;
      const t = 64 + 22;
      const cx = Math.max(24, 148 - 22 * 0.45);
      const cy = Math.max(24, 121 - 22 * 0.45);
      const chamferValue = (topLeftCorner.x - l) / cx + (topLeftCorner.y - t) / cy;
      assert(
        chamferValue >= 0.999,
        `top-left chamfer constraint satisfied (got ${chamferValue.toFixed(3)})`
      );

      const bottomRight = clampToBalconyBounds(2000, 2000, 22);
      assert(bottomRight.x <= 1252 - 22, 'right edge clamped');
      assert(bottomRight.y <= 696 - 22, 'bottom edge clamped');
    },
  },
  {
    name: 'Overlay button rects are non-overlapping and match point hit-testing',
    run() {
      const rects = getOverlayButtonRects(3, 306);
      assertEqual(rects.length, 3, 'three overlay rects generated');
      assert(rects[0].x + rects[0].w < rects[1].x, 'button 0 and 1 do not overlap');
      assert(rects[1].x + rects[1].w < rects[2].x, 'button 1 and 2 do not overlap');

      const center = {
        x: rects[1].x + rects[1].w * 0.5,
        y: rects[1].y + rects[1].h * 0.5,
      };
      assert(isPointInRect(center.x, center.y, rects[1]), 'center hits middle button');
      assert(!isPointInRect(center.x, center.y, rects[0]), 'center misses adjacent button');
    },
  },
];

const list = document.getElementById('test-results');
const summary = document.getElementById('summary');
let passed = 0;
let failed = 0;

for (const testCase of tests) {
  const item = document.createElement('li');
  try {
    testCase.run();
    passed += 1;
    item.className = 'pass';
    item.textContent = `PASS: ${testCase.name}`;
  } catch (err) {
    failed += 1;
    item.className = 'fail';
    item.textContent = `FAIL: ${testCase.name} — ${err.message}`;
  }
  list.appendChild(item);
}

summary.textContent = `${passed} passed, ${failed} failed (total ${tests.length})`;
document.body.dataset.status = failed === 0 ? 'PASS' : 'FAIL';
document.title = `[${failed === 0 ? 'PASS' : 'FAIL'}] Observatory Game — Unit Tests`;
