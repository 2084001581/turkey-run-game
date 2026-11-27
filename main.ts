// Turkey Run — Thanksgiving Escape: the entrypoint for turkey-run-game-01.
//
// The game itself is plain static files in game/ (index.html plus its ES
// modules, no library, no network request), and this program hands it in: it
// copies game/ and screenshots/ from beside this file to the output directory
// and writes output/dossier.json, the summary the judge reads, with the
// vendored make.fun library (vendor/makefun-game.ts, kept as the kit ships
// it). It runs on Node 22 with the standard library only.
//
// Serve the game locally with `node serve.ts`, then open http://localhost:8080.
// Outside the grader's container, MAKEFUN_OUTPUT_DIR stands in for /output:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier } from './vendor/makefun-game.ts';

// The scorer's own caps (reference/gate.json): only text_max_bytes shapes the
// dossier's bytes; the others refuse an entry the scorer would refuse — more
// than 4 screenshots or one over 256 KiB; more than 993 files in game/ or
// 48 MiB of game files in all, or a path under game/ over 1000 bytes.
const DOSSIER_LIMITS = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

function countFiles(dir) {
  let files = 0;
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    files += entry.isDirectory() ? countFiles(path) : 1;
  }
  return files;
}

function handIn() {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  const gameFiles = countFiles(join(out, 'game'));
  const shotFiles = readdirSync(join(out, 'screenshots')).filter((name) => !name.startsWith('.'));
  if (gameFiles > DOSSIER_LIMITS.game_max_files) {
    throw new Error(`game/ holds ${gameFiles} files, over the ${DOSSIER_LIMITS.game_max_files} cap`);
  }
  if (shotFiles.length < 3 || shotFiles.length > DOSSIER_LIMITS.screenshots.max) {
    throw new Error(`screenshots/ holds ${shotFiles.length} images, need 3 or 4`);
  }
  for (const name of shotFiles) {
    const size = statSync(join(out, 'screenshots', name)).size;
    if (size > DOSSIER_LIMITS.screenshots.max_bytes) {
      throw new Error(`screenshot ${name} is ${size} bytes, over the 256 KiB cap`);
    }
  }
  writeFileSync(join(out, 'dossier.json'), buildDossier(out, DOSSIER_LIMITS));
  console.log(`handed in: ${gameFiles} game files, ${shotFiles.length} screenshots -> ${out}`);
}

handIn();
