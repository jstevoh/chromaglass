/*
 * The plate's surfaces by mach port, tried between two real processes on the packed app
 * (PLAN 13-native-6a-1).
 *
 * What this reads. The app's binary carries a door, `--surface-ports-check`
 * (mac/Sources/CGSurfacePorts/CGSurfacePorts.c, `CGSurfacePortsCheck`), that plays both ends of
 * the hand-over the Metal plate uses when `CG_SURFACE_PORTS=1`: it makes two IOSurfaces that
 * are not global, draws a known picture into the first, checks a bootstrap name in, and starts
 * itself again as a second process that knows only that name and the two surfaces' numbers.
 * The second process must find neither by number (that is the whole point of dropping
 * `kIOSurfaceIsGlobal`), must be handed the first through the name and read the same picture
 * out of it at the same size, must be refused the second, which the first process chose not to
 * hand, and must be told plainly when it asks a name nobody checked in. Its control is a third
 * surface that is global, which the number does find: without it, "not found by number" would
 * also be what a broken lookup says. The first process then prints one line of JSON and ends 0
 * only when every one of those held.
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
export const PORTS_LINE = 'a second process is handed the plate\'s surface by mach port, and cannot find it by number';

/** The child's exit status, bit by bit (CGSurfacePorts.c's `CHILD_…`). */
export const CHILD_BITS = {
  CHILD_FOUND_BY_ID: [1, 'the surface that is not global was found by its number'],
  CHILD_NO_PORT_SURFACE: [2, 'no surface came by port'],
  CHILD_WRONG_SHAPE: [4, 'the surface that came by port has another size or format'],
  CHILD_WRONG_PICTURE: [8, 'the surface that came by port does not carry the picture drawn into it'],
  CHILD_ABSENT_NOT_REFUSED: [16, 'a surface the app did not hand was not refused'],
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
  if (said.asks !== 2) wrong.push(`${said.asks} asks reached the app (2 are expected: the surface it hands and the one it does not)`);
  if (said.gives !== 1) wrong.push(`${said.gives} surfaces were handed (1 is expected)`);
  if (said.strangers !== 0) wrong.push(`${said.strangers} asks came from a process that was not the child (0 are expected)`);
  if (said.drawn !== true) wrong.push('the surface lost its picture in the process that made it');
  if (said.local !== true) wrong.push('the process that made the surface could not find it by number');
  const read = `child ${said.child}, asks ${said.asks}, gives ${said.gives}, strangers ${said.strangers}`;
  return wrong.length ? { ok: false, detail: `${wrong.join('; ')} (${read})` } : { ok: true, detail: read };
}
