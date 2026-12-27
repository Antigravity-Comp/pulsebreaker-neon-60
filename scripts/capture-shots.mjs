// Headless Chromium Screenshot Renderer for PULSEBREAKER 60 (Node 22 standard library only).
// Renders `shots.json` (`01-title.png`, `02-gameplay.png`, `03-gameover.png`) at exact 1280x800 (1x DPR)
// directly from live `game/index.html` and verifies PNG IHDR dimensions and <= 256 KiB cap.

import { execFile } from 'node:child_process';
import { createReadStream, existsSync, mkdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { extname, join, normalize, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const execFileAsync = promisify(execFile);

const repoRoot = resolve(fileURLToPath(new URL('..', import.meta.url)));
const gameRoot = join(repoRoot, 'game');
const shotsDir = join(repoRoot, 'screenshots');
const shotsSpec = JSON.parse(readFileSync(join(repoRoot, 'shots.json'), 'utf8'));

const CHROME_CANDIDATES = [
  process.env.CHROME_BIN,
  '/home/jorrit/.cache/ms-playwright/chromium_headless_shell-1259/chrome-headless-shell-linux64/chrome-headless-shell',
  '/home/jorrit/.cache/ms-playwright/chromium-1259/chrome-linux64/chrome',
].filter(Boolean);

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};

function startStaticServer() {
  return new Promise((resolvePromise) => {
    const srv = createServer((req, res) => {
      const url = new URL(req.url ?? '/', 'http://127.0.0.1');
      let pathname = decodeURIComponent(url.pathname);
      if (pathname.endsWith('/')) pathname += 'index.html';
      const target = resolve(join(gameRoot, normalize(pathname)));
      if (target !== gameRoot && !target.startsWith(gameRoot + sep)) {
        res.writeHead(403).end('Forbidden');
        return;
      }
      try {
        const st = statSync(target);
        if (!st.isFile()) throw new Error('not file');
        res.writeHead(200, {
          'content-type': MIME[extname(target).toLowerCase()] ?? 'application/octet-stream',
          'content-length': st.size,
          'cache-control': 'no-store',
        });
        createReadStream(target).pipe(res);
      } catch {
        res.writeHead(404).end('Not found');
      }
    });
    srv.listen(0, '127.0.0.1', () => {
      const addr = srv.address();
      resolvePromise({ server: srv, port: addr.port });
    });
  });
}

function readPngDimensions(buf) {
  const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (buf.length < 24 || !buf.subarray(0, 8).equals(sig)) {
    throw new Error('Invalid PNG signature');
  }
  return {
    width: buf.readUInt32BE(16),
    height: buf.readUInt32BE(20),
  };
}

function findChromeBinary() {
  for (const c of CHROME_CANDIDATES) {
    if (c && existsSync(c)) return c;
  }
  throw new Error('No headless Chromium binary found');
}

const chromeBin = findChromeBinary();
const workTmp = join(repoRoot, '.tmp', `shot-run-${process.pid}`);
mkdirSync(workTmp, { recursive: true });
mkdirSync(shotsDir, { recursive: true });

// Configure fontconfig so headless Chromium renders crisp DejaVu Sans / system glyphs even in minimal containers
const fontCacheDir = join(workTmp, 'fontcache');
mkdirSync(fontCacheDir, { recursive: true });
const fontsConfPath = join(workTmp, 'fonts.conf');
writeFileSync(
  fontsConfPath,
  `<?xml version="1.0"?>
<!DOCTYPE fontconfig SYSTEM "urn:fontconfig:fonts.dtd">
<fontconfig>
  <dir>/usr/share/fonts</dir>
  <dir>/tmp/libs/usr/share/fonts</dir>
  <cachedir>${fontCacheDir}</cachedir>
</fontconfig>
`,
);

const extraLdPaths = [
  '/tmp/libs/usr/lib/x86_64-linux-gnu',
  '/tmp/libs/lib/x86_64-linux-gnu',
  process.env.LD_LIBRARY_PATH,
]
  .filter(Boolean)
  .join(':');

const { server, port } = await startStaticServer();

try {
  const isHeadlessShell = chromeBin.includes('chrome-headless-shell');
  for (const shot of shotsSpec) {
    const dest = join(shotsDir, shot.name);
    const url = `http://127.0.0.1:${port}/index.html${shot.query}`;
    const profileDir = join(workTmp, shot.name.replace(/[^a-z0-9]/gi, '_'));
    mkdirSync(profileDir, { recursive: true });

    await execFileAsync(
      chromeBin,
      [
        ...(isHeadlessShell ? [] : ['--headless=new']),
        '--no-sandbox',
        '--no-zygote',
        '--disable-gpu',
        '--disable-dev-shm-usage',
        '--hide-scrollbars',
        '--mute-audio',
        '--force-device-scale-factor=1',
        '--window-size=1280,800',
        '--virtual-time-budget=400',
        `--user-data-dir=${profileDir}`,
        `--screenshot=${dest}`,
        url,
      ],
      {
        env: {
          ...process.env,
          LD_LIBRARY_PATH: extraLdPaths,
          FONTCONFIG_FILE: fontsConfPath,
        },
        timeout: 15000,
      },
    );

    const pngBytes = readFileSync(dest);
    const dims = readPngDimensions(pngBytes);
    if (dims.width !== 1280 || dims.height !== 800) {
      throw new Error(`${shot.name}: expected 1280x800, got ${dims.width}x${dims.height}`);
    }
    if (pngBytes.length > 262144) {
      throw new Error(`${shot.name}: ${pngBytes.length} bytes exceeds 256 KiB cap`);
    }
    console.log(`Captured ${shot.name}: ${dims.width}x${dims.height}, ${(pngBytes.length / 1024).toFixed(1)} KiB`);
  }
} finally {
  server.close();
  rmSync(workTmp, { recursive: true, force: true });
}
