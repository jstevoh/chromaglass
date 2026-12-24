// The projector wall fed by the Metal plate's own frames (PLAN 13-native-1h): the parts of
// `npm run macshell` that ask about it. Kept beside macshell.mjs (which is over the size
// the repository lets a file grow past) and apart from macshell-plate.mjs, which two other
// pieces of work were editing on the day this was written.
//
// What was wrong. With the plate drawn by the Metal helper the page makes no GPU ask and
// its present step never runs, and that step was the only thing that painted a projector
// wall: the web-view wall through `__chromaglassMirror`, the Metal wall through the same
// tap and a read-back of the page's canvas. The dry run on the show Mac (2026-12-24) read
// both walls black under the helper's plate, and the Metal wall under the page's plate at
// 1280 x 720 enlarged to its 1920 x 1080 cap, which on a 4K projector the owner called
// grainy. The app now hands each surface the helper finishes to the projector's wall as
// well as to the plate under the page.
//
// Two parts:
//
//  wallsCore   no window, no GPU: the rule for which surface the helper may draw into
//              next when two walls show its frames (`PlateWalls.free`, asked through
//              `cgshell-probe platewalls`). Known answers, each with the case that would
//              pass a wrong rule named beside it.
//
//  wallInTheApp  the real app on a Mac: the show is sent to the wall from the palette
//              under the helper's plate, and the wall must be fed by the plate (no bytes
//              through the frame door), present frames, raise no GPU error and be lit.

export function wallsCore({ check, probeSays }) {
  const free = (carried, busy, taken = []) => {
    const r = probeSays('platewalls', 'free', JSON.stringify(carried), JSON.stringify(busy), JSON.stringify(taken));
    if (r.status !== 0) throw new Error(`cgshell-probe platewalls free: status ${r.status} ${r.stderr || r.stdout}`);
    return JSON.parse(r.stdout.trim().split('\n').pop()).free;
  };
  const is = (name, got, want) => check(`plate walls: ${name}`, got === want, `free ${got}, want ${want}`);

  // One wall is the rule the plate has always run: the surface shown longest ago that the
  // wall no longer holds. Surface 1 carried frame 5 (the oldest), and the wall still holds 5.
  is('one wall, the oldest surface it no longer holds', free([[7, 5, 6, 8]], [[5, 8]]), 2);
  is('one wall, an unshown surface before any shown one', free([[7, 0, 6, 0]], [[]]), 1);
  is('one wall, equal numbers go by index (the answer is the same every run)', free([[0, 0, 0, 0]], [[]], [0]), 1);
  is('a surface asked of the helper or held by a take is skipped', free([[1, 2, 3, 4]], [[]], [0, 1]), 2);
  is('one wall holding every frame: none is free', free([[1, 2, 3]], [[1, 2, 3]]), null);

  // Two walls. The control for each line is the same input with the second wall's busy
  // set empty, which a rule that asked only the first wall would answer the same way.
  // Surface 0 is the oldest on the first wall and free there, but the projector (the
  // second wall, numbering its own frames) still holds the frame it carried there, 41.
  const carried = [[3, 4, 5, 6], [41, 42, 43, 44]];
  is('two walls, control: the second wall holds nothing', free(carried, [[6], []]), 0);
  is('two walls, a surface the second wall still holds is not free', free(carried, [[6], [41]]), 1);
  is('two walls, the second wall holding two frames (a slow projector)', free(carried, [[6], [41, 42]]), 2);
  is('two walls, between them every surface held: none is free', free(carried, [[5, 6], [41, 42]], []), null);
  // The two walls number their frames apart, so the same number on both means nothing:
  // the first wall's 41 must not be read against the second wall's busy set.
  is('two walls, a number is read only against its own wall', free([[41, 50], [9, 8]], [[], [41]]), 0);
  // A wall that has only just joined has carried nothing (zeros): it holds no surface.
  is('two walls, a wall that just joined holds nothing', free([[3, 4, 5], [0, 0, 0]], [[3], [7, 8]]), 1);
  // A second wall's list that is short (a set of surfaces remade under it) is read as zeros.
  is('two walls, a short list is read as unshown', free([[3, 4, 5], [9]], [[], [9]]), 1);
  is('no wall at all: nothing to draw for', free([], []), null);

  // A wall fed by a half-float plate is read back as sixteen-bit floats (MetalProjector's
  // look). The decode is by hand, so it has its own known answers: white, black, a half,
  // twice white (headroom the look clamps), a negative, the smallest value there is, the
  // largest, and the two that are not numbers. A decode that dropped the hidden one of
  // the fraction would read 0x3e00 (1.5) as 0.5; one that used the wrong bias would read
  // white as 2 or as a half.
  const r = probeSays('platewalls', 'half', '15360', '0', '14336', '16384', '48128', '1', '31743', '31744', '32256', '15872');
  if (r.status !== 0) throw new Error(`cgshell-probe platewalls half: status ${r.status} ${r.stderr || r.stdout}`);
  const got = JSON.parse(r.stdout.trim().split('\n').pop()).values;
  const want = [1, 0, 0.5, 2, -1, 2 ** -24, 65504, 'inf', 'nan', 1.5];
  check('plate walls: half, a sixteen-bit float read by hand gives the value it holds (ten known answers)',
    want.every((w, i) => got[i] === w), `got ${JSON.stringify(got)}, want ${JSON.stringify(want)}`);

}
