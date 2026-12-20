#!/usr/bin/env node
/**
 * Does a projector window from another build say so? (PLAN 14k)
 *
 *   npm run castbuild
 *
 * The receiver's hello carries its build and the sender compares it with its
 * own. Known answers, no browser and no GPU:
 *
 *   tag        this page's tag is `<version>+<solver digest>` (outside a Vite
 *              build both halves are the harness defaults, never empty)
 *   same       a hello that names this page's own build says nothing
 *   other      a hello that names another build says which, whether the
 *              version or only the solver digest differs (a pull request's app
 *              and the website share a version, so the digest alone must show)
 *   older      a hello with no build at all is "an older build", never silence:
 *              a window from before the field existed is the case this is for
 *   hostile    a garbled or enormous tag is cut before it reaches the screen
 *   wiring     the receiver sends its tag on both of its hellos (the
 *              Presentation connection and the BroadcastChannel), and the
 *              sender reads it on both of its hello handlers: the pure answers
 *              above are no use if one door still says a bare hello
 */
import { readFileSync } from 'node:fs';
import { castBuildNote, castBuildTag } from '../src/lib/castBuild.ts';

let failed = 0;
function check(name, ok, detail = '') {
  if (!ok) failed++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
}

const mine = '1.3.2360+a1b2c3d4';

const tag = castBuildTag();
check('tag is version+digest', /^[^+]+\+[^+]+$/.test(tag), tag);
check('same build says nothing', castBuildNote(mine, mine) === null);
check('this page against itself says nothing', castBuildNote(tag, tag) === null);
check('another version is named', castBuildNote(mine, '1.3.2301+a1b2c3d4') === '1.3.2301+a1b2c3d4');
check('same version, other solver digest is named', castBuildNote('1.3.0+aaaa', '1.3.0+bbbb') === '1.3.0+bbbb');
check('no build is an older build', /older build/.test(castBuildNote(mine, undefined) ?? ''));
check('an empty build is an older build', /older build/.test(castBuildNote(mine, '') ?? ''));
check('a non-string build is an older build', /older build/.test(castBuildNote(mine, 7) ?? ''));
const long = castBuildNote(mine, 'x'.repeat(5000));
check('an enormous tag is cut', typeof long === 'string' && long.length <= 41, `${long?.length} chars`);

const src = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8');
const receiver = src('src/components/CastDisplay.tsx');
const sender = src('src/hooks/useCastSession.ts');
check('receiver: Presentation hello carries the build', /JSON\.stringify\(\{ type: 'hello', build: castBuildTag\(\) \}/.test(receiver));
check('receiver: BroadcastChannel hello carries the build', /bc\.postMessage\(\{ type: 'hello', build: castBuildTag\(\) \}/.test(receiver));
check('receiver: no bare hello left', !/\{ type: 'hello' \}/.test(receiver));
check('sender: BroadcastChannel hello is compared', /type === 'hello'\) onHello\(e\.data\.build\)/.test(sender));
check('sender: Presentation hello is compared', /type === 'hello'\) onHello\(msg\.build\)/.test(sender));
check('sender: no hello still goes straight to the snapshot', !/type === 'hello'\) readyRef\.current\(\)/.test(sender));

process.exit(failed ? 1 : 0);
