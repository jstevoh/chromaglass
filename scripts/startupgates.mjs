/**
 * `npm run startup`'s reading, in part 5 (every look opened on its own), of
 * the parts that start when their kernels are built (PLAN.md 53-12d-4,
 * `PipelineCache.startsBuilt` in `src/gpu/kit.ts`): the oil's surface
 * levelling and the dye's slump. Beside startup.mjs, which is over 100 KB
 * and may not grow; `unusedParts` below was moved out of it to make the room.
 *
 * What part 5 could not see before this. It reads `?asked`: every pipeline a
 * look asks for in its first steps, held against what the show built before
 * the look opened. A part that waits for its kernels is kept out of that
 * list while it finds them built, on purpose, or the check would call the
 * wait a leak. But then a part that never starts reads the same as one that
 * waited a second and started: nothing asked early, nothing built on the
 * frame, every line green, and the levelling off for the whole show. That
 * was the check's review of 53-12d-4 (2026-12-25): with the test in
 * `SurfaceHeight.step` made to answer "not yet" for ever, parts 3 and 5
 * would both have passed.
 *
 * So the cache writes the other half down (`PipelineLedger.gated`): every
 * name a waiting part is waiting on, and the moment the part first found
 * them all built. Three things are held to it here.
 *
 *   - Some look has such a part. If none does, the ledger is not being
 *     written (or the parts wait for nothing any more, and this reading
 *     should go with them), and the two lines below would pass on nothing.
 *   - In every look, each name started, or was asked for, before the look's
 *     time ran out. Started: its part found all of its kernels built.
 *     Asked for: it was built on the frame, which is the old way and no
 *     wait at all; the line beside this one ("asked for what it had not
 *     waited for") is the one that fails on that. Neither: the part was
 *     still waiting when the look was given up on. The look's other
 *     readings are taken when its window closes (forty steps and three
 *     seconds), as they were; only then does `gateWait` go on waiting for
 *     a part that has not started, to the look's cap (STARTUP_LOOK_CAP,
 *     twenty seconds from the page's load) and no further. A Mac is
 *     expected to have the twelve kernels in about a second, so it waits
 *     for nothing. Software WebGPU does not: measured 2026-12-25 on a
 *     cloud machine, Classic's slump started 28 s after its first step and
 *     its levelling 190 s after (nine kernels at about eighteen seconds
 *     each, one at a time behind the show), so there this line fails at
 *     any cap under about 210 s, and says how late the latest part was.
 *     That is the truth about that machine, not a fault in the check: a
 *     cloud run that wants this line needs STARTUP_LOOK_CAP=240.
 *   - No look's opening waited for one of the names. That is the count this
 *     was done for (`npm run openingtime -- --bar`): a kernel put back on
 *     the opening's list builds before the first step, its part starts at
 *     once, and nothing above would say the twelve had come back. The line
 *     that finds a part waited for and never asked (`unusedParts`) leaves
 *     out what every look waits for, and so would not have said it either.
 *
 * Each rule has a made-up look below that breaks it (`gateControls`), read
 * on every run. The two faults in the code itself (the levelling's kernels
 * never read as built, the slump's kernels put back on the opening's list)
 * were put in by hand and read through `gateWait` and `gates` on Classic;
 * what each printed is in the plan's log for 53-12d-4.
 *
 * What the time written down is, exactly: the first moment `startsBuilt`
 * found every kernel of the part built, which is the answer its caller
 * starts on. That the caller then runs the part is not read here; for the
 * levelling it is `npm run surfaceheight` part (e), whose last line holds
 * the surface to have moved off the oil once the wait is over.
 */

/**
 * The other way round from "asked for what it had not waited for": a part
 * some look waits for that no look asked for. Either the split waits for
 * what nothing opens with, or the window closed before the part switched on
 * in the look that has it, and then that line measured nothing for the
 * part. Parts every look waits for are left out: those are waited for
 * whether used or not (the projector's pass, which a show with nothing set
 * never asks for, is one).
 */
export function unusedParts(measured) {
  const waitedBy = (k) => measured.filter((e) => e.waitedFor.includes(k)).length;
  const own = [...new Set(measured.flatMap((e) => e.waitedFor))].filter((k) => waitedBy(k) < measured.length);
  const askedAny = new Set(measured.flatMap((e) => e.asked));
  return own.filter((k) => !askedAny.has(k));
}

/**
 * Run in the look's page after its window's readings are taken: waits while
 * a part that starts when built has not started, to `capMs` from the page's
 * load, and gives the ledger's list as it then stands (each name, and when
 * its part started in ms from load, 0 for not yet), or null where the page
 * keeps none. A second `page.evaluate`, so the window the other readings
 * use ends where it always did. Self-contained: it is sent to the page as
 * its own source.
 */
export async function gateWait(capMs) {
  const gated = () => window.chromaglassDebug?.()?.pipelines?.()?.ledger?.gated;
  while ([...(gated() ?? [])].some(([, at]) => !at) && performance.now() < capMs) await new Promise((r) => setTimeout(r, 100));
  return gated() ? [...gated()] : null;
}

/**
 * The three rules above over the looks that were measured. Each look carries
 * `gated`: `[name, at]` pairs as the ledger holds them (`at` 0 while the part
 * is still waiting), or null where no part waited.
 */
export function gates(measured) {
  const names = new Set(measured.flatMap((e) => (e.gated ?? []).map(([k]) => k)));
  const has = measured.filter((e) => e.gated?.length);
  const stuck = [];
  const waited = [];
  for (const e of measured) {
    const asked = new Set(e.asked);
    const never = (e.gated ?? []).filter(([k, at]) => !(at > 0) && !asked.has(k)).map(([k]) => k);
    if (never.length) stuck.push(`${e.id} (${never.join(', ')})`);
    const back = e.waitedFor.filter((k) => names.has(k));
    if (back.length) waited.push(`${e.id} (${back.join(', ')})`);
  }
  const few = (list) => `${list.slice(0, 4).join('; ')}${list.length > 4 ? `; and ${list.length - 4} more looks` : ''}`;
  return {
    ok: names.size > 0 && stuck.length === 0 && waited.length === 0,
    detail: (names.size ? `; ${names.size} kernels start when built, in ${has.length} looks` : '; no part that starts when built was seen waiting in any look')
      + (stuck.length ? `; not started when the look's time ran out, and never asked for: ${few(stuck)}` : '')
      + (waited.length ? `; back on the opening's list: ${few(waited)}` : ''),
  };
}

/**
 * The reading above, held against five made-up looks: one whose part started
 * and one whose kernel was built on the frame (both fine here), and one for
 * each rule broken. Returns `check`'s three arguments.
 */
export function gateControls() {
  const look = (gated, asked = [], waitedFor = ['plate/display']) => [{ id: 'made-up', gated, asked, waitedFor }];
  const k = 'surfaceHeight/surfaceSmooth';
  const rows = [
    ['a part that started', gates(look([[k, 812]])).ok, true],
    ['a kernel built on the frame', gates(look([[k, 0]], [k])).ok, true],
    ['a part that never started', gates(look([[k, 0]])).ok, false],
    ["a kernel back on the opening's list", gates(look([[k, 812]], [], ['plate/display', k])).ok, false],
    ['no part waiting at all', gates(look(null)).ok, false],
  ];
  const wrong = rows.filter(([, got, want]) => got !== want);
  return [
    'control: the reading of the parts that start when built passes a part that started and fails one that never did, one back on the opening\'s list, and none at all (made-up looks)',
    wrong.length === 0,
    wrong.length ? `read wrongly: ${wrong.map(([what, got]) => `${what} read ${got ? 'ok' : 'FAIL'}`).join('; ')}` : `${rows.length} made-up looks read as they should`,
  ];
}
