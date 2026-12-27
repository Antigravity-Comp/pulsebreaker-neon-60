// PULSEBREAKER 60 — Core Arcade Constants, 4-Phase 60s Escalation Curve, and High-Contrast Neon Palette.

export const VIEWPORT_WIDTH = 1280;
export const VIEWPORT_HEIGHT = 800;

export const ARENA_BOUNDS = Object.freeze({
  left: 54,
  top: 106,
  right: 1226,
  bottom: 732,
  width: 1172,
  height: 626,
  centerX: 640,
  centerY: 419,
});

export const GAME_DURATION_SECONDS = 60.0;
export const FIXED_TIMESTEP_SECONDS = 1 / 60;
export const PLAYER_MAX_SHIELDS = 3;

export const NEON_PALETTE = Object.freeze({
  bgDeep: '#050613',
  bgMid: '#0b0c26',
  gridCyan: 'rgba(0, 246, 255, 0.14)',
  gridOverdrive: 'rgba(216, 75, 255, 0.22)',
  playerCyan: '#00f6ff',
  playerCore: '#ffffff',
  playerTrail: '#00d2ff',
  pulseViolet: '#8c52ff',
  hazardMagenta: '#ff1e7a',
  hazardCrimson: '#ff174e',
  hazardAmber: '#ff9d00',
  bossViolet: '#d946ef',
  shardGold: '#ffe600',
  shardLime: '#39ff88',
  hudPanel: 'rgba(8, 12, 32, 0.86)',
  hudBorder: 'rgba(0, 246, 255, 0.55)',
  textBright: '#f4fbff',
  textMuted: '#93b4d8',
});

export const ESCALATION_PHASES_60S = Object.freeze([
  {
    index: 0,
    id: 'ignition',
    label: 'PHASE I • IGNITION',
    shortLabel: 'I: IGNITION',
    startElapsed: 0,
    endElapsed: 15,
    spawnInterval: 1.18,
    laserInterval: 999,
    mineChance: 0.22,
    enemySpeedScale: 1.0,
    scoreBonusScale: 1.0,
    bpm: 124,
    accent: '#00f6ff',
  },
  {
    index: 1,
    id: 'crossfire',
    label: 'PHASE II • CROSSFIRE',
    shortLabel: 'II: CROSSFIRE',
    startElapsed: 15,
    endElapsed: 30,
    spawnInterval: 0.88,
    laserInterval: 4.4,
    mineChance: 0.34,
    enemySpeedScale: 1.18,
    scoreBonusScale: 1.25,
    bpm: 130,
    accent: '#ff9d00',
  },
  {
    index: 2,
    id: 'vortex',
    label: 'PHASE III • VORTEX SURGE',
    shortLabel: 'III: VORTEX',
    startElapsed: 30,
    endElapsed: 45,
    spawnInterval: 0.68,
    laserInterval: 3.1,
    mineChance: 0.42,
    enemySpeedScale: 1.35,
    scoreBonusScale: 1.5,
    bpm: 136,
    accent: '#ff1e7a',
  },
  {
    index: 3,
    id: 'overdrive',
    label: 'PHASE IV • OVERDRIVE FINALE',
    shortLabel: 'IV: OVERDRIVE 2X',
    startElapsed: 45,
    endElapsed: 60,
    spawnInterval: 0.54,
    laserInterval: 2.4,
    mineChance: 0.46,
    enemySpeedScale: 1.52,
    scoreBonusScale: 2.0,
    bpm: 144,
    accent: '#ffe600',
  },
]);

export const COMBO_TIERS = Object.freeze([
  { minChain: 0, multiplier: 1, color: '#00f6ff' },
  { minChain: 3, multiplier: 2, color: '#39ff88' },
  { minChain: 7, multiplier: 4, color: '#ffe600' },
  { minChain: 13, multiplier: 8, color: '#ff9d00' },
  { minChain: 22, multiplier: 12, color: '#ff1e7a' },
  { minChain: 34, multiplier: 16, color: '#e879f9' },
]);

export const RANK_THRESHOLDS = Object.freeze([
  { grade: 'S+', minScore: 45000, title: 'NEON APEX LEGEND', color: '#ffe600' },
  { grade: 'S', minScore: 32000, title: 'OVERDRIVE ACE', color: '#00f6ff' },
  { grade: 'A', minScore: 20000, title: 'PULSE COMMANDER', color: '#39ff88' },
  { grade: 'B', minScore: 10000, title: 'GRID STRIKER', color: '#ff9d00' },
  { grade: 'C', minScore: 0, title: 'ROOKIE PILOT', color: '#ff1e7a' },
]);
