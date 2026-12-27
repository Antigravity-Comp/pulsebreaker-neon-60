// Deterministic Test Suite for PULSEBREAKER 60 (`node --test`).

import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { ESCALATION_PHASES_60S, GAME_DURATION_SECONDS } from '../game/src/config.js';
import { applyDeterministicShotPreset } from '../game/src/shots.js';
import {
  computeLetterRank,
  createRunState,
  firePulseShockwave,
  startSixtySecondRun,
  stepArcadeSimulation,
} from '../game/src/simulation.js';

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));

test('deterministic simulation reproduces identical 60fps state for identical seed & inputs', () => {
  const runOnce = () => {
    const sim = createRunState({ seed: 6042, mode: 'title' });
    startSixtySecondRun(sim, 6042);
    for (let i = 0; i < 600; i++) {
      const moveX = Math.cos(i * 0.05);
      const moveY = Math.sin(i * 0.04);
      stepArcadeSimulation(sim, 1 / 60, { moveX, moveY }, { pulsePressed: i === 120 });
    }
    return {
      score: sim.score,
      px: sim.player.x,
      py: sim.player.y,
      combo: sim.comboChain,
      hazards: sim.hazards.length,
    };
  };

  assert.deepEqual(runOnce(), runOnce());
});

test('4-phase 60-second escalation progresses cleanly through Overdrive and completes at 60.0s', () => {
  const sim = createRunState({ seed: 9001, mode: 'playing' });
  startSixtySecondRun(sim, 9001);

  const seenPhases = new Set();
  const totalSteps = Math.ceil(GAME_DURATION_SECONDS * 60) + 2400;
  for (let i = 0; i < totalSteps && sim.mode === 'playing'; i++) {
    // Keep shields intact in test harness to verify full 60-second timer completion & Phase IV boss spawn
    sim.player.shields = 3;
    stepArcadeSimulation(
      sim,
      1 / 60,
      { moveX: Math.sin(i * 0.07), moveY: Math.cos(i * 0.05) },
      { pulsePressed: i % 150 === 0 },
    );
    seenPhases.add(sim.phaseIndex);
  }

  assert.equal(sim.mode, 'gameover');
  assert.equal(sim.victory, true);
  assert.equal(sim.phasesCleared, ESCALATION_PHASES_60S.length);
  assert.equal(sim.sentinelSpawned, true);
  assert.deepEqual([...seenPhases].sort(), [0, 1, 2, 3]);
  assert.ok(sim.score > 0);
  assert.ok(['S+', 'S', 'A', 'B', 'C'].includes(computeLetterRank(sim.score).grade));

  // Verify instant restart trigger resets into fresh 60s run
  stepArcadeSimulation(sim, 1 / 60, { moveX: 0, moveY: 0 }, { restartPressed: true });
  assert.equal(sim.mode, 'playing');
  assert.equal(sim.timeRemaining, GAME_DURATION_SECONDS);
});

test('Pulse Shockwave Nova shatters nearby hazards into score shards and increments combo', () => {
  const sim = createRunState({ seed: 42, mode: 'playing' });
  startSixtySecondRun(sim, 42);
  sim.hazards.push({
    id: 500,
    kind: 'drone',
    x: sim.player.x + 60,
    y: sim.player.y,
    vx: 0,
    vy: 0,
    speed: 140,
    radius: 20,
    hp: 1,
    maxHp: 1,
    spin: 0,
    spinRate: 2,
    spawnWarmup: 0,
    grazeCooldown: 0,
  });
  sim.player.pulseCharge = 1.0;
  const fired = firePulseShockwave(sim, null);
  assert.equal(fired, true);
  assert.ok(sim.hazardsShattered >= 1);
  assert.ok(sim.score > 0);
  assert.ok(sim.shards.length >= 2);
});

test('shot presets and twice-run main.ts produce byte-identical dossier.json within gate caps', () => {
  for (const q of ['?shot=title&seed=6042', '?shot=gameplay&seed=6042', '?shot=gameover&seed=6042']) {
    const sim = createRunState({ seed: 6042, mode: 'title' });
    assert.equal(applyDeterministicShotPreset(sim, q), true);
  }

  const outA = mkdtempSync(join(tmpdir(), 'pulsebreaker-outA-'));
  const outB = mkdtempSync(join(tmpdir(), 'pulsebreaker-outB-'));
  try {
    execFileSync(process.execPath, [join(repoRoot, 'main.ts')], {
      env: { ...process.env, MAKEFUN_OUTPUT_DIR: outA },
    });
    execFileSync(process.execPath, [join(repoRoot, 'main.ts')], {
      env: { ...process.env, MAKEFUN_OUTPUT_DIR: outB },
    });

    const bytesA = readFileSync(join(outA, 'dossier.json'));
    const bytesB = readFileSync(join(outB, 'dossier.json'));
    assert.equal(Buffer.compare(bytesA, bytesB), 0, 'Both main.ts runs must emit identical dossier.json bytes');
    assert.ok(bytesA.length <= 1572864, `dossier.json (${bytesA.length} B) must be <= 1.5 MiB`);

    const shots = readdirSync(join(outA, 'screenshots')).filter((f) => !f.startsWith('.')).sort();
    assert.deepEqual(shots, ['01-title.png', '02-gameplay.png', '03-gameover.png']);
  } finally {
    rmSync(outA, { recursive: true, force: true });
    rmSync(outB, { recursive: true, force: true });
  }
});
