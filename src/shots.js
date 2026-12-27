// Deterministic real-engine state presets for headless Chromium screenshot capture (`?shot=title|gameplay|gameover`).

import { ARENA_BOUNDS } from './config.js';
import { createRunState, startSixtySecondRun, stepArcadeSimulation } from './simulation.js';

export function applyDeterministicShotPreset(sim, queryString) {
  const params = new URLSearchParams(queryString);
  const shot = params.get('shot');
  const seed = Number(params.get('seed') || 6042) >>> 0;
  if (!shot) return false;

  if (shot === 'title') {
    const titleSim = createRunState({ seed, bestScore: 48920, mode: 'title' });
    for (let i = 0; i < 45; i++) {
      stepArcadeSimulation(titleSim, 1 / 60, { moveX: 0, moveY: 0 }, {});
    }
    // Add vibrant perimeter showcase entities visible around the Title hero card
    titleSim.hazards.push(
      { id: 91, kind: 'drone', x: 112, y: 240, vx: 0, vy: 0, speed: 140, radius: 22, hp: 1, maxHp: 1, spin: 0.4, spinRate: 3, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 92, kind: 'mine', x: 1166, y: 270, vx: 0, vy: 0, radius: 26, hp: 2, maxHp: 2, spin: 0.8, spinRate: 2, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 93, kind: 'drone', x: 1154, y: 585, vx: 0, vy: 0, speed: 140, radius: 22, hp: 1, maxHp: 1, spin: 1.2, spinRate: 3, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 94, kind: 'mine', x: 118, y: 590, vx: 0, vy: 0, radius: 25, hp: 2, maxHp: 2, spin: 1.5, spinRate: 2, spawnWarmup: 0, grazeCooldown: 0 },
    );
    titleSim.player.x = 114;
    titleSim.player.y = 418;
    titleSim.player.aimX = 0.25;
    titleSim.player.aimY = -0.96;
    titleSim.shockwaves.push({
      x: 114,
      y: 418,
      radius: 56,
      maxRadius: 140,
      color: '#00f6ff',
      life: 0.28,
      maxLife: 0.38,
      lineWidth: 4,
    });
    Object.assign(sim, titleSim);
    return true;
  }

  if (shot === 'gameplay') {
    startSixtySecondRun(sim, seed);
    // Advance real simulation to 25.2s elapsed -> 34.8s remaining (Phase II: Crossfire!)
    const targetElapsed = 25.2;
    const steps = Math.round(targetElapsed * 60);
    for (let i = 0; i < steps; i++) {
      const t = i / 60;
      const moveX = Math.cos(t * 2.1);
      const moveY = Math.sin(t * 1.7);
      const pulsePressed = i % 165 === 90;
      stepArcadeSimulation(sim, 1 / 60, { moveX, moveY, pointerSteering: false }, { pulsePressed });
    }

    // Ensure crisp, high-readability mid-combo showcase frame at 34.8s with real engine entities
    sim.elapsed = 25.2;
    sim.timeRemaining = 34.8;
    sim.phaseIndex = 1;
    sim.score = 28450;
    sim.bestScore = 48920;
    sim.comboChain = 16;
    sim.comboTimer = 2.85;
    sim.multiplier = 8;
    sim.comboColor = '#ff9d00';
    sim.peakMultiplier = 8;
    sim.player.shields = 3;
    sim.player.pulseCharge = 1.0;
    sim.player.invulnTimer = 0;
    sim.shakeX = 0;
    sim.shakeY = 0;
    sim.flashAlpha = 0;

    // Position Cyan Interceptor cleanly in left-center mid-action with luminous trail + shockwave
    sim.player.x = 492;
    sim.player.y = 442;
    sim.player.aimX = 0.92;
    sim.player.aimY = -0.39;
    sim.player.trail = [];
    for (let k = 0; k < 14; k++) {
      sim.player.trail.push({
        x: sim.player.x - k * 14,
        y: sim.player.y + k * 6.5,
        life: 0.28,
        dash: k < 5,
      });
    }

    sim.shockwaves = [
      {
        x: 492,
        y: 442,
        radius: 132,
        maxRadius: 238,
        color: '#00f6ff',
        life: 0.24,
        maxLife: 0.38,
        lineWidth: 6.5,
      },
      {
        x: 635,
        y: 386,
        radius: 52,
        maxRadius: 76,
        color: '#ff1e7a',
        life: 0.19,
        maxLife: 0.30,
        lineWidth: 4,
      },
    ];

    // Clear overlapping clutter and stage balanced, ultra-readable arena threats & shards
    sim.lasers = [
      {
        id: 901,
        x1: ARENA_BOUNDS.left + 6,
        y1: 236,
        x2: ARENA_BOUNDS.right - 6,
        y2: 236,
        halfWidth: 26,
        telegraphLeft: 0.42,
        telegraphTotal: 1.12,
        activeLeft: 0.52,
        activeTotal: 0.52,
        fired: false,
        grazeCooldown: 0,
      },
    ];

    sim.hazards = [
      { id: 801, kind: 'drone', x: 748, y: 356, vx: -140, vy: 40, speed: 185, radius: 21, hp: 1, maxHp: 1, spin: 0.4, spinRate: 4, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 802, kind: 'drone', x: 822, y: 472, vx: -150, vy: -20, speed: 185, radius: 21, hp: 1, maxHp: 1, spin: 1.1, spinRate: 4, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 803, kind: 'drone', x: 318, y: 318, vx: 120, vy: 90, speed: 185, radius: 21, hp: 1, maxHp: 1, spin: 2.0, spinRate: 4, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 804, kind: 'mine', x: 968, y: 384, vx: -95, vy: 65, radius: 26, hp: 2, maxHp: 2, spin: 0.7, spinRate: 2.6, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 805, kind: 'mine', x: 690, y: 590, vx: -75, vy: -85, radius: 26, hp: 2, maxHp: 2, spin: 1.9, spinRate: -2.6, spawnWarmup: 0, grazeCooldown: 0 },
      { id: 806, kind: 'sentinel', x: 1054, y: 548, vx: -110, vy: 0, radius: 36, hp: 19, maxHp: 26, spin: 0.5, spinRate: 1.8, burstTimer: 1.0, spawnWarmup: 0, grazeCooldown: 0 },
    ];

    sim.bolts = [
      { x: 566, y: 412, vx: 820, vy: -310, angle: -0.36, radius: 6, life: 0.8 },
      { x: 642, y: 383, vx: 820, vy: -310, angle: -0.36, radius: 6, life: 0.8 },
    ];

    sim.shards = [
      { id: 701, x: 612, y: 356, vx: 0, vy: 0, radius: 12, value: 180, tier: 'lime', life: 8, pulse: 0.8 },
      { id: 702, x: 658, y: 412, vx: 0, vy: 0, radius: 12, value: 150, tier: 'gold', life: 8, pulse: 1.5 },
      { id: 703, x: 588, y: 520, vx: 0, vy: 0, radius: 12, value: 150, tier: 'gold', life: 8, pulse: 2.2 },
      { id: 704, x: 878, y: 312, vx: 0, vy: 0, radius: 12, value: 180, tier: 'lime', life: 8, pulse: 0.4 },
      { id: 705, x: 912, y: 334, vx: 0, vy: 0, radius: 12, value: 150, tier: 'gold', life: 8, pulse: 1.1 },
      { id: 706, x: 388, y: 566, vx: 0, vy: 0, radius: 12, value: 150, tier: 'gold', life: 8, pulse: 2.8 },
    ];

    sim.popups = [
      { x: 632, y: 332, text: 'PULSE BREAK +1,800!', color: '#00f6ff', size: 26, life: 0.8, maxLife: 0.85 },
      { x: 432, y: 374, text: 'GRAZE +900!', color: '#39ff88', size: 22, life: 0.8, maxLife: 0.85 },
    ];
    return true;
  }

  if (shot === 'gameover') {
    startSixtySecondRun(sim, seed);
    sim.mode = 'gameover';
    sim.victory = true;
    sim.elapsed = 60.0;
    sim.timeRemaining = 0.0;
    sim.phaseIndex = 3;
    sim.phasesCleared = 4;
    sim.score = 54680;
    sim.bestScore = 54680;
    sim.newRecord = true;
    sim.multiplier = 12;
    sim.peakMultiplier = 12;
    sim.hazardsShattered = 64;
    sim.shardsCollected = 92;
    sim.closeGrazes = 19;
    sim.player.shields = 2;
    return true;
  }

  return false;
}
