// PULSEBREAKER 60 — Main Browser Entrypoint (Fixed-Step 60fps Loop, Responsive HiDPI Canvas, Offline High-Score Storage).

import { ArcadeAudioEngine } from './audio.js';
import { FIXED_TIMESTEP_SECONDS, VIEWPORT_HEIGHT, VIEWPORT_WIDTH } from './config.js';
import { createArcadeInputController } from './input.js';
import { renderArcadeFrame } from './render.js';
import { applyDeterministicShotPreset } from './shots.js';
import { createRunState, startSixtySecondRun, stepArcadeSimulation } from './simulation.js';

const BEST_SCORE_KEY = 'pulsebreaker60.bestScore';

function readStoredBestScore() {
  try {
    const val = Number(window.localStorage.getItem(BEST_SCORE_KEY) || 0);
    return Number.isFinite(val) && val > 0 ? Math.floor(val) : 0;
  } catch {
    return 0;
  }
}

function writeStoredBestScore(score) {
  try {
    window.localStorage.setItem(BEST_SCORE_KEY, String(Math.floor(score)));
  } catch {
    // Offline/sandboxed contexts without storage remain playable
  }
}

export function triggerInstantRestart(sim, seed) {
  return startSixtySecondRun(sim, seed);
}

export function bootPulsebreaker60() {
  const canvas = document.getElementById('game');
  const statusEl = document.getElementById('status');
  const ctx = canvas.getContext('2d', { alpha: false });

  const audio = new ArcadeAudioEngine();
  const input = createArcadeInputController();
  const sim = createRunState({
    seed: (Date.now() & 0xffffffff) >>> 0,
    bestScore: readStoredBestScore(),
    mode: 'title',
  });

  let savedBest = sim.bestScore;
  let lastMode = '';

  function resizeCanvas() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const winW = window.innerWidth || VIEWPORT_WIDTH;
    const winH = window.innerHeight || VIEWPORT_HEIGHT;
    const scale = Math.min(winW / VIEWPORT_WIDTH, winH / VIEWPORT_HEIGHT);
    const cssW = Math.max(320, Math.round(VIEWPORT_WIDTH * scale));
    const cssH = Math.max(200, Math.round(VIEWPORT_HEIGHT * scale));

    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    const targetW = Math.round(VIEWPORT_WIDTH * dpr);
    const targetH = Math.round(VIEWPORT_HEIGHT * dpr);
    if (canvas.width !== targetW || canvas.height !== targetH) {
      canvas.width = targetW;
      canvas.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  window.addEventListener('resize', resizeCanvas);
  resizeCanvas();

  // Deterministic screenshot render mode (`?shot=title|gameplay|gameover&seed=6042`)
  if (applyDeterministicShotPreset(sim, window.location.search)) {
    renderArcadeFrame(ctx, sim, false);
    window.__PULSEBREAKER_READY__ = true;
    return;
  }

  input.bindKeyboardAndPointerControls(canvas, () => audio.unlock());

  let lastTimestamp = performance.now();
  let accumulator = 0;

  function runFixedStepLoop(now) {
    const frameDt = Math.min(0.1, Math.max(0, (now - lastTimestamp) / 1000));
    lastTimestamp = now;
    accumulator += frameDt;

    while (accumulator >= FIXED_TIMESTEP_SECONDS) {
      const triggers = input.consumeFrameTriggers();
      if (triggers.muteToggled) {
        audio.toggleMute();
      }
      stepArcadeSimulation(sim, FIXED_TIMESTEP_SECONDS, input.state, triggers, audio);
      accumulator -= FIXED_TIMESTEP_SECONDS;
    }

    if (sim.bestScore > savedBest) {
      savedBest = sim.bestScore;
      writeStoredBestScore(savedBest);
    }

    if (statusEl && sim.mode !== lastMode) {
      lastMode = sim.mode;
      statusEl.textContent =
        sim.mode === 'title'
          ? 'PULSEBREAKER 60 Title Screen. Press Space or Click to start 60-second run.'
          : sim.mode === 'playing'
            ? '60-second sprint active.'
            : `Run ended. Final score ${sim.score}. Press R or Space to play again.`;
    }

    renderArcadeFrame(ctx, sim, audio.muted);
    window.requestAnimationFrame(runFixedStepLoop);
  }

  renderArcadeFrame(ctx, sim, audio.muted);
  window.__PULSEBREAKER_READY__ = true;
  window.requestAnimationFrame(runFixedStepLoop);
}

bootPulsebreaker60();
