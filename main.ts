// PULSEBREAKER 60 — Entrypoint for make.fun Neon Arcade Sprint (Node 22, zero dependencies).
// Copies static offline browser game (`game/`) and headless-rendered screenshots (`screenshots/`)
// to `/output` (or `MAKEFUN_OUTPUT_DIR`) and writes `/output/dossier.json` deterministically via
// the unchanged vendored `vendor/makefun-game.ts` library.

import {
  closeSync,
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  openSync,
  readdirSync,
  readSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
  type DossierCaps,
} from './vendor/makefun-game.ts';

const repoRoot = fileURLToPath(new URL('.', import.meta.url));
const outputDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

const GATE_CAPS: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

export function exportPulsebreakerArtifact(targetDir: string = outputDir): void {
  mkdirSync(targetDir, { recursive: true });
  const outGame = join(targetDir, 'game');
  const outShots = join(targetDir, 'screenshots');
  rmSync(outGame, { recursive: true, force: true });
  rmSync(outShots, { recursive: true, force: true });

  cpSync(join(repoRoot, 'game'), outGame, { recursive: true });
  mkdirSync(outShots, { recursive: true });
  if (existsSync(join(repoRoot, 'screenshots'))) {
    cpSync(join(repoRoot, 'screenshots'), outShots, { recursive: true });
  }

  const dossierBytes = buildDossier(targetDir, GATE_CAPS);
  if (dossierBytes.byteLength > 1572864) {
    throw new DossierError(
      `buildDossier: dossier.json is ${dossierBytes.byteLength} bytes, exceeding 1.5 MiB gate cap`,
    );
  }
  writeFileSync(join(targetDir, 'dossier.json'), dossierBytes);
}

function collectGateDiagnostics(dir: string, caps: DossierCaps): string[] {
  const issues: string[] = [];
  const fmt = (v: number): string => v.toLocaleString('en-US');
  const gameDir = join(dir, 'game');
  try {
    if (!lstatSync(gameDir).isDirectory()) {
      issues.push('dossier: game/ is not a directory');
    }
  } catch {
    issues.push('dossier: game/ is missing');
  }

  const shotsDir = join(dir, 'screenshots');
  try {
    const entries = readdirSync(shotsDir, { withFileTypes: true })
      .filter((e) => e.isFile() && !e.name.startsWith('.'))
      .map((e) => e.name)
      .sort();
    const maxShots = Math.min(caps.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
    const maxBytes = Math.min(caps.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);
    if (entries.length === 0) issues.push('dossier: screenshots/ contains no images');
    if (entries.length > maxShots) issues.push(`dossier cap: screenshots/ has ${fmt(entries.length)} images (max ${fmt(maxShots)})`);
    const pngSig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of entries) {
      const full = join(shotsDir, name);
      const size = lstatSync(full).size;
      if (size > maxBytes) issues.push(`dossier cap: screenshots/${name} is ${fmt(size)} bytes (max ${fmt(maxBytes)})`);
      const magic = Buffer.alloc(8);
      const fd = openSync(full, 'r');
      try {
        readSync(fd, magic, 0, 8, 0);
      } finally {
        closeSync(fd);
      }
      const isPng = magic.equals(pngSig);
      const isJpg = magic[0] === 0xff && magic[1] === 0xd8 && magic[2] === 0xff;
      if (!isPng && !isJpg) {
        issues.push(`dossier: screenshots/${name} must be PNG or JPEG`);
      }
    }
  } catch {
    issues.push('dossier: screenshots/ cannot be read');
  }
  void GAME_PATH_MAX_BYTES;
  void INDEX_HTML_MAX_BYTES;
  return issues;
}

try {
  exportPulsebreakerArtifact(outputDir);
} catch (err) {
  if (err instanceof DossierError) {
    const details = collectGateDiagnostics(outputDir, GATE_CAPS);
    console.error(['main.ts: buildDossier failed:', ...details.map((d) => `  - ${d}`), `  (${err.message})`].join('\n'));
    process.exitCode = 1;
  } else {
    throw err;
  }
}
