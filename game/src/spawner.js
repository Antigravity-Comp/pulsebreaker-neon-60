// 4-Phase Escalating Wave Spawner: Hunter Drones, Amber Splitter Mines, Telegraphed Laser Sweeps, and Overdrive Apex Sentinel.

import { ARENA_BOUNDS } from './config.js';

function pickPerimeterPoint(rng, margin = 24) {
  const side = rng.intRange(0, 3);
  if (side === 0) return { x: rng.range(ARENA_BOUNDS.left + 40, ARENA_BOUNDS.right - 40), y: ARENA_BOUNDS.top + margin };
  if (side === 1) return { x: rng.range(ARENA_BOUNDS.left + 40, ARENA_BOUNDS.right - 40), y: ARENA_BOUNDS.bottom - margin };
  if (side === 2) return { x: ARENA_BOUNDS.left + margin, y: rng.range(ARENA_BOUNDS.top + 40, ARENA_BOUNDS.bottom - 40) };
  return { x: ARENA_BOUNDS.right - margin, y: rng.range(ARENA_BOUNDS.top + 40, ARENA_BOUNDS.bottom - 40) };
}

export function spawnEscalatingWave(sim, phase) {
  const { rng, player } = sim;
  const roll = rng.nextFloat();

  // Spawn 2-4 Hunter Drones in flanking formation, avoiding spawning directly on top of player
  const squadCount = phase.index === 0 ? 2 : phase.index === 1 ? 3 : 4;
  for (let i = 0; i < squadCount; i++) {
    let pt = pickPerimeterPoint(rng, 26);
    if (Math.hypot(pt.x - player.x, pt.y - player.y) < 190) {
      pt.x = player.x < ARENA_BOUNDS.centerX ? ARENA_BOUNDS.right - 36 : ARENA_BOUNDS.left + 36;
    }
    const isAmberMine = i === 0 && roll < phase.mineChance;
    if (isAmberMine) {
      const angle = Math.atan2(ARENA_BOUNDS.centerY - pt.y, ARENA_BOUNDS.centerX - pt.x) + rng.range(-0.45, 0.45);
      const speed = 105 * phase.enemySpeedScale;
      sim.hazards.push({
        id: ++sim.entitySeq,
        kind: 'mine',
        x: pt.x,
        y: pt.y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 24,
        hp: 2,
        maxHp: 2,
        spin: rng.range(0, Math.PI * 2),
        spinRate: rng.pick([-2.6, 2.6]),
        spawnWarmup: 0.35,
        grazeCooldown: 0,
      });
    } else {
      const speed = rng.range(148, 196) * phase.enemySpeedScale;
      sim.hazards.push({
        id: ++sim.entitySeq,
        kind: 'drone',
        x: pt.x,
        y: pt.y,
        vx: 0,
        vy: 0,
        speed,
        radius: 19,
        hp: 1,
        maxHp: 1,
        spin: rng.range(0, Math.PI * 2),
        spinRate: 4.0,
        spawnWarmup: 0.30,
        grazeCooldown: 0,
      });
    }
  }

  // Bonus score shard cluster in open space to reward aggressive positioning
  if (sim.shards.length < 18 && rng.nextFloat() < 0.65) {
    const cx = rng.range(ARENA_BOUNDS.left + 130, ARENA_BOUNDS.right - 130);
    const cy = rng.range(ARENA_BOUNDS.top + 100, ARENA_BOUNDS.bottom - 100);
    for (let k = 0; k < 3; k++) {
      const ang = (Math.PI * 2 * k) / 3 + rng.range(-0.2, 0.2);
      sim.shards.push({
        id: ++sim.entitySeq,
        x: cx + Math.cos(ang) * 28,
        y: cy + Math.sin(ang) * 28,
        vx: Math.cos(ang) * 24,
        vy: Math.sin(ang) * 24,
        radius: 11,
        value: 150,
        tier: k === 0 ? 'lime' : 'gold',
        life: 9.5,
        pulse: rng.range(0, 6.28),
      });
    }
  }
}

export function spawnTelegraphedLaserSweep(sim, phase) {
  const { rng, player } = sim;
  const horizontal = rng.nextFloat() < 0.55;
  const halfWidth = phase.index >= 3 ? 30 : 26;
  if (horizontal) {
    const y = Math.max(
      ARENA_BOUNDS.top + 70,
      Math.min(ARENA_BOUNDS.bottom - 70, player.y + rng.range(-110, 110)),
    );
    sim.lasers.push({
      id: ++sim.entitySeq,
      x1: ARENA_BOUNDS.left + 6,
      y1: y,
      x2: ARENA_BOUNDS.right - 6,
      y2: y,
      halfWidth,
      telegraphLeft: 1.12,
      telegraphTotal: 1.12,
      activeLeft: 0.52,
      activeTotal: 0.52,
      fired: false,
      grazeCooldown: 0,
    });
  } else {
    const x = Math.max(
      ARENA_BOUNDS.left + 90,
      Math.min(ARENA_BOUNDS.right - 90, player.x + rng.range(-140, 140)),
    );
    sim.lasers.push({
      id: ++sim.entitySeq,
      x1: x,
      y1: ARENA_BOUNDS.top + 6,
      x2: x,
      y2: ARENA_BOUNDS.bottom - 6,
      halfWidth,
      telegraphLeft: 1.12,
      telegraphTotal: 1.12,
      activeLeft: 0.52,
      activeTotal: 0.52,
      fired: false,
      grazeCooldown: 0,
    });
  }
}

export function spawnOverdriveSentinel(sim) {
  if (sim.sentinelSpawned) return;
  sim.sentinelSpawned = true;
  sim.hazards.push({
    id: ++sim.entitySeq,
    kind: 'sentinel',
    x: ARENA_BOUNDS.centerX,
    y: ARENA_BOUNDS.top + 118,
    vx: 115,
    vy: 0,
    radius: 38,
    hp: 26,
    maxHp: 26,
    spin: 0,
    spinRate: 1.8,
    burstTimer: 1.4,
    spawnWarmup: 0.45,
    grazeCooldown: 0,
  });
  sim.popups.push({
    x: ARENA_BOUNDS.centerX,
    y: ARENA_BOUNDS.top + 68,
    text: 'OVERDRIVE 2X • APEX SENTINEL!',
    color: '#ffe600',
    size: 30,
    life: 1.8,
    maxLife: 1.8,
  });
}
