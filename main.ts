// GLASSHOUSE — make.fun best-card-game entry program (Node 22, standard library only).
// Hook: every card you play cracks a card in their hand — play your cracked cards to save them,
// or let them leak life and shatter into their neighbours.
// Content: 624 distinct cards (4 houses x 13 ranks x 3 tempers x 4 panes), 48 families,
// 7-card hands, 24 life, 3 cracks shatter, rotating pane, house cycle, 4-rule AI.
// This program copies game/ and screenshots/ beside it to the output directory and writes
// dossier.json with the vendored make.fun library (vendor/makefun-game.ts, copied unchanged).
// Local run: mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts

import { cpSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildDossier, DossierError, type DossierCaps } from './vendor/makefun-game.ts';

const here = fileURLToPath(new URL('.', import.meta.url));
const out = process.env.MAKEFUN_OUTPUT_DIR ?? '/output';

mkdirSync(out, { recursive: true });
cpSync(join(here, 'game'), join(out, 'game'), { recursive: true });
mkdirSync(join(out, 'screenshots'), { recursive: true });
if (existsSync(join(here, 'screenshots'))) {
  cpSync(join(here, 'screenshots'), join(out, 'screenshots'), { recursive: true });
}

// The scorer's caps: at most 4 screenshots of 256 KiB, game tree within 993 files / 48 MiB.
const caps: DossierCaps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
};

try {
  const dossier = buildDossier(out, caps);
  writeFileSync(join(out, 'dossier.json'), dossier);
  const text = Buffer.from(dossier as unknown as Uint8Array).toString('utf8');
  const parsed = JSON.parse(text);
  const shots = parsed.images?.length ?? parsed.screenshots?.length ?? '?';
  console.log(`GLASSHOUSE dossier written: ${shots} screenshots, ${text.length} bytes, cover index ${parsed.cover ?? '?'}.`);
} catch (err) {
  if (err instanceof DossierError) {
    console.error(`dossier refused: ${err.message}`);
    process.exitCode = 1;
  } else {
    throw err;
  }
}
