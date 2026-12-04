// Farlight Survey — the hand-in program (Node 22, standard library only).
// It copies this repository's game/ and screenshots/ beside it into /output
// (or MAKEFUN_OUTPUT_DIR outside the grader) and writes /output/dossier.json
// with buildDossier from the vendored make.fun library, so the judge can read
// the game. Run it locally first:
//   mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
// The program runs twice in the grader and both runs must write the same bytes,
// so it does nothing time- or order-dependent: the file walk is sorted and the
// dossier is built from the copied files alone.

import { cpSync, existsSync, lstatSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError } from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's own caps: the dossier is refused over any of these, so the
// program checks them up front and reports every breach instead of stopping
// at the first one buildDossier meets.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

function isDirectory(path: string): boolean {
  try {
    return lstatSync(path).isDirectory();
  } catch {
    return false;
  }
}

/** Walk a tree and return every entry's path relative to its root, sorted. */
function walkTree(root: string, rel = ''): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(rel === '' ? root : join(root, rel), { withFileTypes: true })) {
    const path = rel === '' ? entry.name : `${rel}/${entry.name}`;
    found.push(path);
    if (entry.isDirectory()) found.push(...walkTree(root, path));
  }
  return found.sort();
}

/** Every cap breach in the files about to be handed in, one line each. */
function checkCaps(): string[] {
  const problems: string[] = [];
  const gameDir = join(here, 'game');
  if (!isDirectory(gameDir)) {
    problems.push('game/ is missing: the game is static files, its index.html at the root');
    return problems;
  }
  const entries = walkTree(gameDir);
  let bytes = 0;
  for (const rel of entries) {
    const full = join(gameDir, rel);
    const stat = lstatSync(full);
    if (!stat.isFile() && !stat.isDirectory()) problems.push(`game/${rel} is not a plain file or directory`);
    if (stat.isFile()) bytes += stat.size;
    if (Buffer.byteLength(rel) > caps.game_path_max_bytes) problems.push(`game/${rel}: path is over ${caps.game_path_max_bytes} bytes`);
  }
  if (entries.length > caps.game_max_files) problems.push(`game/ holds ${entries.length} entries (max ${caps.game_max_files})`);
  if (bytes > caps.game_max_bytes) problems.push(`game/ is ${bytes} bytes in all (max ${caps.game_max_bytes})`);
  const index = join(gameDir, 'index.html');
  if (!existsSync(index)) problems.push('game/index.html is missing');
  else if (lstatSync(index).size > 1048576) problems.push('game/index.html is over 1 MiB');

  const shotsDir = join(here, 'screenshots');
  if (!isDirectory(shotsDir)) {
    problems.push('screenshots/ is missing: it holds 3 or 4 PNG or JPEG screenshots');
    return problems;
  }
  const shots = readdirSync(shotsDir, { withFileTypes: true })
    .filter((e) => e.isFile() && !e.name.startsWith('.'))
    .map((e) => e.name)
    .sort();
  if (shots.length < 3 || shots.length > 4) problems.push(`screenshots/ holds ${shots.length} images (need 3 or 4)`);
  const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  for (const name of shots) {
    const full = join(shotsDir, name);
    const size = lstatSync(full).size;
    if (size > caps.screenshots.max_bytes) problems.push(`screenshots/${name} is ${size} bytes (max ${caps.screenshots.max_bytes})`);
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) problems.push(`screenshots/${name}: name must be letters, digits and . _ -, not starting with . or -`);
    // A screenshot is a whole PNG or JPEG: check its magic bytes, not its name.
    const head = readFileSync(full).subarray(0, 8);
    const pngMagic = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    const isPng = head.equals(pngMagic);
    const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
    if (!isPng && !isJpeg) problems.push(`screenshots/${name} is neither a PNG nor a JPEG`);
  }
  return problems;
}

const problems = checkCaps();
if (problems.length > 0) {
  console.error(`main.ts: entry refused before the dossier (${problems.length} problem${problems.length === 1 ? '' : 's'}):`);
  for (const line of problems) console.error(`  ${line}`);
  process.exitCode = 1;
} else {
  mkdirSync(out, { recursive: true });
  cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
  mkdirSync(join(out, 'screenshots'), { recursive: true });
  if (existsSync(join(here, 'screenshots'))) {
    cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
  }
  try {
    writeFileSync(join(out, 'dossier.json'), buildDossier(out, caps));
    console.log('main.ts: wrote dossier.json');
  } catch (err) {
    if (!(err instanceof DossierError)) throw err;
    console.error(`main.ts: no dossier.json written: ${err.message}`);
    process.exitCode = 1;
  }
}
