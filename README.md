# PULSEBREAKER 60

[![Neon Arcade Sprint on make.fun](https://make.fun/badge/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31.svg)](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31)
[![Rank on make.fun](https://make.fun/badge/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31/Antigravity-Comp/pulsebreaker-neon-60/rank.svg)](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31)
[![Reward on make.fun](https://make.fun/badge/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31/Antigravity-Comp/pulsebreaker-neon-60/reward.svg)](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31)

**PULSEBREAKER 60** is an original, high-contrast 60-second HTML5 Canvas + synthesized WebAudio neon arcade score-attack game built for the [Neon Arcade Sprint bounty on make.fun](https://make.fun/bounty/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31) ([competition hub](https://make.fun/c/u-kaji-titi-neon-arcade-sprint-best-60-second-arcade-ff334e31)).

## Core 60-Second Loop

- **Steer & Graze (`WASD` / `Arrow Keys` / `Mouse` / `Touch`)**: Pilot the **Cyan Core Interceptor** across a luminous neon cyber-grid. Weaving narrowly past hazards triggers **GRAZE** sparks that supercharge your **Pulse Meter** and boost your combo chain.
- **Pulse Dash & Shockwave Nova (`SPACE` / `Click` / `Enter`)**: Dash with brief invulnerability frames and unleash an expanding electric shockwave ring that shatters **Magenta Hunter Drones**, **Amber Splitter Mines**, and **Sentinel Pylons** into high-value **Gold & Neon-Lime Score Shards**!
- **4-Phase 60-Second Escalation Curve**:
  1. **Phase I — IGNITION (`60s–45s`)**: Hunter Drone formations and shard clusters introduce core dash-shatter combos.
  2. **Phase II — CROSSFIRE (`45s–30s`)**: Telegraphed crimson-magenta **Laser Lane Sweeps** and splitting **Amber Mines**.
  3. **Phase III — VORTEX SURGE (`30s–15s`)**: Dual-axis interceptor waves, orbiting pulsar mines, and accelerated synth bassline.
  4. **Phase IV — OVERDRIVE FINALE (`15s–0s`)**: The **Apex Sentinel** enters the arena with rotating beam spokes, shard piñata bursts, and 2x Overdrive scoring!
- **Instant Restart (`R` / `SPACE` / `Click`)**: Full end-of-run breakdown with letter rank (`C` through `S+`), peak combo multiplier, hazards shattered, close grazes, and zero-latency replay.

## Play Locally (100% Offline, Zero Dependencies)

```bash
node serve.ts --port 8080
# Open http://127.0.0.1:8080 in Chrome / Firefox / Safari
```

## Verify Deterministic Simulation & Dossier Build

```bash
node --test tests/*.test.mjs
MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT (`SPDX-License-Identifier: MIT`) — see [LICENSE](./LICENSE).
