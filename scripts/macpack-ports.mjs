/*
 * The plate's surfaces by mach port, tried between two real processes on the packed app
 * (PLAN 13-native-6a-1).
 *
 * What this reads. The app's binary carries a door, `--surface-ports-check`
 * (mac/Sources/CGSurfacePorts/CGSurfacePorts.c, `CGSurfacePortsCheck`), that plays both ends of
 * the channel the Metal plate uses when `CG_SURFACE_PORTS=1`: it makes one IOSurface that is
 * not global and draws a known picture into it, makes a second that is global (the control),
 * checks a bootstrap name in, and starts itself again as a second process that knows only
 * that name and the two surfaces' numbers. The second process must not find the first by
 * number (that is the whole point of dropping `kIOSurfaceIsGlobal`) and must find the control
 * by number (without it, "not found by number" would also be what a broken lookup says). It
 * must be handed the first through the name, read the same picture out of it at the same
 * size and draw another into it; must be refused a number the first process never made; and
 * must be told plainly when it asks a name nobody checked in. The first process then reads
 * the second's picture out of its own surface (the same memory came by port, not a copy),
 * finds that surface by number itself, prints one line of JSON and ends 0 only when every
 * one of those held.
 *
 * What it is and is not. The answering block is the check's own. The app's own answer
 * (PlateSurfacePorts.swift and the plate's closure: which pid may ask, how a number becomes
 * a surface) is held as text by scripts/surfaceportstest.mjs and runs only on the owner's
 * Mac. And a pull request's pack is ad hoc signed, without the hardened runtime, so the
 * hardened reading of this line is the release run's.
 *
 * Why the reading is here and not in macpack.mjs. That line's exit status would be enough for
 * a pass, and one number is a thin thing to hold a claim by: a door that printed nothing and
 * ended 0 (a build that dropped the body, the Linux stub) would pass it. So the bars are held
 * here, each by its own number, where a node check with no Mac can feed them made answers
 * (scripts/surfaceportstest.mjs): exactly one line, both asks seen, exactly one surface given,
 * no ask from a process that was not the child, the picture intact, and the child's own status
 * zero. macpack.mjs is also a few bytes from the size the repository warns at, so its side is
 * one line.
 *
 * The child's status is a set of bits, one per thing that went wrong, so a red line on the Mac
 * job says which without a second run. `CHILD_BITS` names them; the node check holds the names
 * and values equal to the `CHILD_…` constants in CGSurfacePorts.c, so the two cannot drift.
 *
 * What this does not prove: that Dawn's `importIOSurfaceByPort` (mac/dawn/DawnIOSurface.cpp)
 * turns the surface into a texture and draws into it. dawn.node is built only where a signing
 * identity and the build tools are, and the wall is the owner's Mac's to show
 * (docs/plan/needs/13-native-6a-1-ports-mbp.md).
 */

/** The check's line in `node scripts/macpack.mjs --check`. */
export const PORTS_LINE = 'a second process is handed a surface that is not global by mach port, and cannot find it by number';

/** The child's exit status, bit by bit (CGSurfacePorts.c's `CHILD_…`). */
export const CHILD_BITS = {
  CHILD_FOUND_BY_ID: [1, 'the surface that is not global was found by its number'],
  CHILD_NO_PORT_SURFACE: [2, 'no surface came by port'],
  CHILD_WRONG_SHAPE: [4, 'the surface that came by port has another size or format'],
  CHILD_WRONG_PICTURE: [8, 'the surface that came by port does not carry the picture drawn into it'],
  CHILD_ABSENT_NOT_REFUSED: [16, 'a number the app never made was not refused'],
  CHILD_MISSING_SERVICE_ANSWERED: [32, 'a name nobody checked in gave an answer'],
  CHILD_CONTROL_NOT_FOUND: [64, 'the control, a global surface, was not found by its number'],
  CHILD_USAGE: [128, 'the child was started with the wrong words'],
};

/** A child status in words: every bit that is set, or the status itself when it is none of them. */
export function childWords(status) {
  if (!Number.isInteger(status) || status < 0) return `the child ended ${status}`;
  if (status === 0) return 'the child ended 0';
  const said = Object.values(CHILD_BITS).filter(([bit]) => status & bit).map(([, words]) => words);
  const known = Object.values(CHILD_BITS).reduce((sum, [bit]) => sum | bit, 0);
  if (status & ~known) said.push(`status ${status} carries bits this check does not know`);
  return `the child ended ${status}: ${said.join('; ')}`;
}

/**
 * The verdict on one run of `ChromaGlassNative --surface-ports-check`: its exit status and all
 * it wrote to stdout. `ok` only when the run ended 0, wrote exactly one `surfacePorts` line, and
 * every number on that line is the one a working hand-over gives. `detail` is the line as read,
 * or what was wrong first.
 */
export function surfacePortsBars(status, stdout) {
  const lines = String(stdout ?? '').split('\n').filter((l) => l.includes('"surfacePorts"'));
  if (lines.length !== 1) return { ok: false, detail: `${lines.length} surfacePorts lines (one is expected); the run ended ${status}` };
  let said;
  try {
    said = JSON.parse(lines[0]).surfacePorts;
  } catch (e) {
    return { ok: false, detail: `the line is not JSON (${e.message}): ${lines[0].slice(0, 200)}` };
  }
  if (!said || typeof said !== 'object') return { ok: false, detail: `the line carries no surfacePorts object: ${lines[0].slice(0, 200)}` };
  const wrong = [];
  if (status !== 0) wrong.push(`the run ended ${status}`);
  if (said.ok !== true) wrong.push(said.why ? `not ok: ${said.why}${said.kernel !== undefined ? ` (kernel ${said.kernel})` : ''}` : 'the run did not call itself ok');
  if (said.spawned !== true) wrong.push('the second process was not started');
  if (said.child !== 0) wrong.push(childWords(said.child));
  if (said.asks !== 2) wrong.push(`${said.asks} asks reached the app (2 are expected: the surface it hands and a number it never made)`);
  if (said.gives !== 1) wrong.push(`${said.gives} surfaces were handed (1 is expected)`);
  if (said.strangers !== 0) wrong.push(`${said.strangers} asks came from a process that was not the child (0 are expected)`);
  if (said.drawn !== true) wrong.push('the picture the second process drew is not in the surface of the process that made it (a copy came by port, or nothing was drawn)');
  if (said.local !== true) wrong.push('the process that made the surface could not find it by number');
  const read = `child ${said.child}, asks ${said.asks}, gives ${said.gives}, strangers ${said.strangers}`;
  return wrong.length ? { ok: false, detail: `${wrong.join('; ')} (${read})` } : { ok: true, detail: read };
}
