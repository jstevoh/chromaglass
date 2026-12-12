/*
  Seed, Clear and Drain reach the frame loop (panel.mjs's "reads Drain live"
  lines), since 50d-5b as the engine's messages: the page posts each rise of
  a counter, from an effect on the prop itself (`components/plateInbox.ts`),
  as presses the engine's inbox counts into the box the loop compares
  (`engine/inbox.ts`). Here rather than in panel.mjs, which is at its size
  ceiling. `loop` is `frameLoopSource()`; the host is read from `root`.
*/
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const host = (root) => readFileSync(join(root, 'src/components/plateInbox.ts'), 'utf8');

/** Drain and Clear: posted on each change of their props, counted by the inbox. */
export const drainClearPressed = (loop, root) => {
  const h = host(root);
  return /useEffect\(\(\) => \{ press\('drain', 'drains', drainTrigger\); \}, \[drainTrigger\]\);/.test(h)
    && /press\('clear', 'clears', clearTrigger\);\s*\}, \[clearTrigger\]\);/.test(h)
    && /case 'drain': drainTriggerRef\.current\+\+;/.test(loop)
    && /case 'clear': clearTriggerRef\.current\+\+;/.test(loop);
};

/** Seed the same way. */
export const seedPressed = (loop, root) =>
  /useEffect\(\(\) => \{ press\('seed', 'seeds', seedCount\); \}, \[seedCount\]\);/.test(host(root))
  && /case 'seed': seedCountRef\.current\+\+;/.test(loop);
