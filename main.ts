// Lullock hand-in: this program is the entrypoint the scorer runs. It takes the
// finished game (game/, plain static files a browser can open with no network)
// and the screenshots/ beside it, copies both into the output directory the
// scorer hands us, and writes dossier.json there — the summary the judge reads.
// The dossier itself comes from the vendored make.fun library; this file only
// stages the files and reports, in plain words, every cap the entry would break
// when the library refuses it.
//
// Run it locally the way the scorer would:
//   MAKEFUN_OUTPUT_DIR=out node main.ts   (after mkdir -p out)
// and open the game itself with `node serve.ts` (http://localhost:8080).

import * as fs from 'node:fs';
import * as path from 'node:path';
import * as url from 'node:url';
import { buildDossier, DossierError, DOSSIER_MAX_BYTES, DOSSIER_MAX_IMAGES, GAME_PATH_MAX_BYTES, INDEX_HTML_MAX_BYTES, type DossierCaps } from './vendor/makefun-game.ts';

const sourceDir = url.fileURLToPath(new URL('.', import.meta.url));
const destDir = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

// The scorer's caps, as its gate.json states them: the text cap shapes the
// dossier's bytes; the rest refuse an entry the scorer would refuse — too many
// screenshots or one too big, too many files or bytes under game/, or a path
// under game/ longer than the cap. game/ is counted beside the output's own
// 1000-entry cap, screenshots/ and dossier.json included.
const gate: DossierCaps = {
  game_max_files: 993,
  game_max_bytes: 50_331_648,
  game_path_max_bytes: 1000,
  text_max_bytes: 163_840,
  screenshots: { max: 4, max_bytes: 262_144 },
};

fs.mkdirSync(destDir, { recursive: true });
fs.cpSync(path.join(sourceDir, 'game'), path.join(destDir, 'game'), { recursive: true });
fs.mkdirSync(path.join(destDir, 'screenshots'), { recursive: true });
if (fs.existsSync(path.join(sourceDir, 'screenshots'))) {
  fs.cpSync(path.join(sourceDir, 'screenshots'), path.join(destDir, 'screenshots'), { recursive: true });
}

try {
  fs.writeFileSync(path.join(destDir, 'dossier.json'), buildDossier(destDir, gate));
} catch (error) {
  if (!(error instanceof DossierError)) throw error;
  // buildDossier stops at the first thing it refuses; spell out every problem
  // instead, each with the cap it breaks, and fail. The grader keeps a run's
  // output, so a local run (above) is where you read this before submitting.
  console.error(explainRefusal(destDir, gate, error));
  process.exit(1);
}


// ---- saying no, fully: every cap the staged entry breaks, one line each ----

/**
 * Walk the staged output the way buildDossier walks it and list everything it
 * would refuse: a missing game/ or index.html, too many entries or bytes, a
 * path over the cap, a stray link or special file, and screenshots that break
 * their count, size, name or format rules. Each line names the path and the
 * cap it breaks. Only directory listings and each screenshot's first 8 bytes
 * are read.
 */
function listProblems(destDir: string, gate: DossierCaps): string[] {
  const problems: string[] = [];
  const fmt = (value: number): string => value.toLocaleString('en-US');
  const gameDir = path.join(destDir, 'game');
  const shotDir = path.join(destDir, 'screenshots');
  const maxEntries = gate.game_max_files ?? Number.POSITIVE_INFINITY;
  const maxGameBytes = gate.game_max_bytes ?? Number.POSITIVE_INFINITY;
  const maxPath = gate.game_path_max_bytes ?? GAME_PATH_MAX_BYTES;
  const maxShots = Math.min(gate.screenshots?.max ?? DOSSIER_MAX_IMAGES, DOSSIER_MAX_IMAGES);
  const maxShotBytes = Math.min(gate.screenshots?.max_bytes ?? DOSSIER_MAX_BYTES, DOSSIER_MAX_BYTES);

  const isDir = (p: string): boolean => {
    try {
      return fs.lstatSync(p).isDirectory();
    } catch {
      return false;
    }
  };

  if (!isDir(gameDir)) {
    problems.push('game/ is missing or not a directory (it holds the static files, index.html at its root)');
  } else {
    const seen: { rel: string; bytes: number }[] = [];
    const perTop = new Map<string, number>();
    let total = 0;
    let entries = 0;
    const tooLong: string[] = [];
    const walk = (dir: string, rel: string): void => {
      let children: fs.Dirent[];
      try {
        children = fs.readdirSync(dir, { withFileTypes: true });
      } catch {
        problems.push(`${rel === '' ? 'game/' : `game/${rel}/`} cannot be read`);
        return;
      }
      for (const child of children) {
        const relPath = rel === '' ? child.name : `${rel}/${child.name}`;
        const shown = `game/${relPath}`;
        const pathBytes = Buffer.byteLength(relPath);
        if (pathBytes > maxPath) {
          tooLong.push(`${shown} is a path of ${fmt(pathBytes)} bytes (max ${fmt(maxPath)})`);
        }
        entries += 1;
        const top = relPath.split('/')[0] as string;
        perTop.set(top, (perTop.get(top) ?? 0) + 1);
        const full = path.join(gameDir, relPath);
        const stat = fs.lstatSync(full);
        if (stat.isDirectory()) {
          walk(full, relPath);
        } else if (stat.isFile()) {
          seen.push({ rel: relPath, bytes: stat.size });
          total += stat.size;
        } else {
          problems.push(`${shown} is a link or special file (game/ holds plain files and directories only)`);
        }
      }
    };
    walk(gameDir, '');
    for (const line of tooLong.slice(0, 5)) problems.push(line);
    if (tooLong.length > 5) problems.push(`... and ${fmt(tooLong.length - 5)} more paths under game/ over ${fmt(maxPath)} bytes`);
    if (entries > maxEntries) {
      const biggest = [...perTop.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([top, count]) => `game/${top}/ (${fmt(count)})`);
      problems.push(`game/ has ${fmt(entries)} files and directories (max ${fmt(maxEntries)})${biggest.length > 0 ? `; the most in ${biggest.join(', ')}` : ''}`);
    }
    if (total > maxGameBytes) {
      const largest = [...seen].sort((a, b) => b.bytes - a.bytes).slice(0, 3).map((f) => `game/${f.rel} (${fmt(f.bytes)} bytes)`);
      problems.push(`game/'s files come to ${fmt(total)} bytes (max ${fmt(maxGameBytes)}); the largest: ${largest.join(', ')}`);
    }
    const index = seen.find((f) => f.rel === 'index.html');
    if (isDir(path.join(gameDir, 'index.html'))) {
      problems.push('game/index.html is a directory, not the page');
    } else if (index === undefined) {
      problems.push("game/index.html is missing (the page a browser opens, at game/'s root)");
    } else if (index.bytes > INDEX_HTML_MAX_BYTES) {
      problems.push(`game/index.html is ${fmt(index.bytes)} bytes (max ${fmt(INDEX_HTML_MAX_BYTES)})`);
    }
  }

  if (!isDir(shotDir)) {
    problems.push('screenshots/ is missing or not a directory (it holds the PNG or JPEG screenshots, the first by name the cover)');
  } else {
    let names: string[];
    try {
      names = fs.readdirSync(shotDir, { withFileTypes: true }).filter((e) => e.isFile() && !e.name.startsWith('.')).map((e) => e.name).sort();
    } catch {
      problems.push('screenshots/ cannot be read');
      names = [];
    }
    if (names.length === 0) problems.push('screenshots/ holds no image (the first by name is the cover)');
    if (names.length > maxShots) problems.push(`screenshots/ has ${fmt(names.length)} files (max ${fmt(maxShots)}): ${names.join(', ')}`);
    const pngHead = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    for (const name of names) {
      if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
        problems.push(`screenshots/${name}: a name is letters, digits and . _ -, 1 to 128 characters, not starting with . or -`);
      }
      const shotPath = path.join(shotDir, name);
      const shotBytes = fs.lstatSync(shotPath).size;
      if (shotBytes > maxShotBytes) problems.push(`screenshots/${name} is ${fmt(shotBytes)} bytes (max ${fmt(maxShotBytes)})`);
      const head = Buffer.alloc(8);
      const fd = fs.openSync(shotPath, 'r');
      try {
        fs.readSync(fd, head, 0, 8, 0);
      } finally {
        fs.closeSync(fd);
      }
      const isJpeg = head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff;
      if (!head.equals(pngHead) && !isJpeg) {
        problems.push(`screenshots/${name} is neither a PNG nor a JPEG (screenshots/ holds only the images: keep a file such as shots.json beside it)`);
      }
    }
  }
  return problems;
}

/** What this program prints when buildDossier refuses: every problem found, then the library's own words. */
function explainRefusal(destDir: string, gate: DossierCaps, error: Error): string {
  let found: string[] = [];
  try {
    found = listProblems(destDir, gate);
  } catch {
    // A file that went away mid-walk: the library's own words below still name what it refused.
  }
  if (found.length === 0) return `main.ts: no dossier.json written: ${error.message}`;
  return [
    `main.ts: no dossier.json written: this entry is refused (${found.length === 1 ? '1 reason' : `${found.length} reasons`}):`,
    ...found.map((problem) => `  ${problem}`),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}
