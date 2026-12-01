let audioCtx = null;
let lastWarningAt = 0;
let lastThermalAt = 0;
let muted = loadSavedMuteState();

function loadSavedMuteState() {
  try {
    return typeof window !== 'undefined' && window.localStorage?.getItem('observatory_muted') === '1';
  } catch {
    return false;
  }
}

export function isMuted() {
  return muted;
}

export function setMuted(value) {
  muted = Boolean(value);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem('observatory_muted', muted ? '1' : '0');
    }
  } catch {
    // Ignore storage quota / privacy mode errors
  }
  return muted;
}

export function toggleMute() {
  return setMuted(!muted);
}

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext || window.webkitAudioContext;
  if (!Ctor) return null;
  if (!audioCtx) {
    try {
      audioCtx = new Ctor();
    } catch {
      return null;
    }
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

function playTone(freq, duration, { type = 'sine', volume = 0.08, delay = 0, endFreq = null } = {}) {
  if (muted) return;
  const ctx = getAudioContext();
  if (!ctx) return;

  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();

  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (endFreq !== null) {
    osc.frequency.exponentialRampToValueAtTime(Math.max(20, endFreq), start + duration);
  }

  gain.gain.setValueAtTime(0.0001, start);
  gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, start + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(start);
  osc.stop(start + duration + 0.02);
}

/**
 * Ascending chime played when the bimetallic circuit latch activates.
 */
export function playCircuitActivatedSound() {
  const notes = [523.25, 659.25, 783.99, 1046.5];
  notes.forEach((freq, idx) => {
    playTone(freq, 0.22, {
      type: 'triangle',
      volume: 0.09,
      delay: idx * 0.065,
    });
  });
}

/**
 * Brief low muted tone when attempting to latch outside the 65-75 target range.
 */
export function playCircuitLockedSound() {
  playTone(190, 0.14, { type: 'sawtooth', volume: 0.04, endFreq: 145 });
}

/**
 * Subtle mechanical feedback when triggering Heat or Cool actions.
 * @param {boolean} isHeat
 */
export function playActionTickSound(isHeat) {
  playTone(isHeat ? 420 : 290, 0.06, {
    type: 'sine',
    volume: 0.035,
    endFreq: isHeat ? 500 : 235,
  });
}

/**
 * Throttled thermal hum/chime while holding Heat or Cool controls.
 * @param {boolean} isHeat
 */
export function playThermalPulse(isHeat) {
  const now = performance.now();
  if (now - lastThermalAt < 260) return;
  lastThermalAt = now;
  playTone(isHeat ? 360 : 240, 0.1, {
    type: 'sine',
    volume: 0.025,
    endFreq: isHeat ? 430 : 190,
  });
}

/**
 * Throttled caution ping for high noise or approaching sentry warnings.
 */
export function playWarningSound() {
  const now = performance.now();
  if (now - lastWarningAt < 900) return;
  lastWarningAt = now;
  playTone(620, 0.11, { type: 'triangle', volume: 0.05 });
}

/**
 * Uplifting two-step chime when clearing an observatory sector.
 */
export function playLevelCompleteSound() {
  const notes = [587.33, 739.99, 880];
  notes.forEach((freq, idx) => {
    playTone(freq, 0.24, {
      type: 'triangle',
      volume: 0.08,
      delay: idx * 0.08,
    });
  });
}

/**
 * Celebratory celestial arpeggio when completing all sectors.
 */
export function playVictorySound() {
  const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  notes.forEach((freq, idx) => {
    playTone(freq, 0.3, {
      type: 'triangle',
      volume: 0.09,
      delay: idx * 0.09,
    });
  });
}

/**
 * Descending alert tone when caught by scanner, sentry, or maximum noise.
 */
export function playCaughtSound() {
  playTone(440, 0.16, { type: 'sawtooth', volume: 0.07, endFreq: 260 });
  playTone(260, 0.24, { type: 'sawtooth', volume: 0.07, delay: 0.14, endFreq: 130 });
}
