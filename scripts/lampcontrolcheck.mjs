#!/usr/bin/env node
/**
 * The plate before the lamp can still be made from today's shaders.
 *
 *   npm run lampcontrol     (no browser, no GPU; about two seconds)
 *
 * `npm run lampzero` holds Lamp Ground 0 to the plate as it was before the
 * lamp, against a second lab whose shader has the lamp's lines taken out by
 * matching their text (lampcontrol.mjs). A lamp line that is added, or one
 * that moves, needs its edit there, and the edits throw when one misses.
 * But lampzero takes twelve minutes and runs on main only, so nothing said
 * so on the pull request that did it: #2347 added one on 2026-12-25 and
 * #2408 added one and moved two the next day, both green, and from the
 * first of them main could not ask the question at all. This asks the half
 * that needs no picture, on every pull request.
 *
 * What it cannot say is that an edit gives the right line back. A wrong one
 * draws another picture at Lamp Ground 0, and that is lampzero's to see, on
 * what lampzero draws.
 *
 * The faults are put into the shaders' text in memory, never on disk. A
 * lamp line nobody wrote an edit for is added to every shader file, the
 * ones with no lamp in them too, since the next one may land anywhere. And
 * every read of the lamp there is today is respelled with brackets, one at
 * a time: the same shader, in text most edits do not match. Three sit deep
 * in a block that is taken out whole, and there the respelling goes with it:
 * the control must then be today's, letter for letter.
 */
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { beforeLamp, lampControlBuilds, LAMP_FILES } from './lampcontrol.mjs';

let bad = 0;
const check = (name, ok, detail = '') => {
  if (!ok) bad++;
  console.log(` ${ok ? 'ok  ' : 'FAIL'} ${name}${detail ? ` — ${detail}` : ''}`);
};

const ROOT = fileURLToPath(new URL('../src/gpu/wgsl/', import.meta.url));
const files = readdirSync(ROOT, { recursive: true }).map((f) => f.replaceAll('\\', '/')).filter((f) => f.endsWith('.ts')).sort();
const text = new Map(files.map((f) => [f, readFileSync(ROOT + f, 'utf8')]));
/** What the control says of one file: '' when it takes it. */
const refusal = (file, src) => { try { beforeLamp(file, src); return ''; } catch (e) { return e.message; } };

// Every file first and every miss in it, so the whole of what moved is read in one run.
const missed = files.map((f) => refusal(f, text.get(f))).filter(Boolean);
check("every line of the lamp's is found where its edit looks, and none is left", missed.length === 0, missed.join('\n        ') || `${files.length} shader files, the lamp in ${LAMP_FILES.length}`);

// And through the bundler, as lampzero builds it: each file the lamp is in is one the lab loads. To the
// bundler the shader is a string, so whether it is still a shader is the next line's.
let built = '';
try { await lampControlBuilds(); } catch (e) { built = e.message; }
check('the control builds as the lab builds it, and loads every file the lamp is in', !built, built.split('\n').slice(0, 6).join('\n        '));

// Short of compiling it (that takes a browser): an edit takes out whole brackets, and a function it
// takes out (irisGain) is called nowhere in what is left. Either would fail in the lab, after the first
// lab's looks.
const wreck = (edited) => {
  const count = (s, c) => s.split(c).length - 1;
  const open = files.filter((f) => ['()', '{}', '[]'].some(([a, b]) => count(edited.get(f), a) - count(edited.get(f), b) !== count(text.get(f), a) - count(text.get(f), b)));
  const fns = (texts) => new Set([...texts.values()].flatMap((s) => [...s.matchAll(/\bfn (\w+)\(/g)].map((m) => m[1])));
  const kept = fns(edited), gone = [...fns(text)].filter((n) => !kept.has(n));
  const called = gone.filter((n) => files.some((f) => new RegExp(`\\b${n}\\(`).test(edited.get(f))));
  return { gone, wrong: [...open.map((f) => `brackets in ${f}`), ...called.map((n) => `${n} is called and gone`)] };
};
if (missed.length === 0) {
  const edited = new Map(files.map((f) => [f, beforeLamp(f, text.get(f))]));
  const { gone, wrong } = wreck(edited);
  // The two ways to spoil it, put in: a bracket too many, and a second caller for what was taken out.
  const spoil = (f, line) => wreck(new Map(edited).set(f, edited.get(f) + line)).wrong.length;
  const told = spoil('plate/shared.ts', '\nlet plain = (onBlack;') === 1 && gone.length > 0 && spoil('plate/display.ts', `\noutColor *= ${gone[0]}();`) === 1;
  check('what is left is still whole: brackets in pairs, no call to a function taken out', wrong.length === 0 && told, wrong.join(', ') || (told ? `${gone.join(', ')} taken out` : 'a planted fault was let by'));
}

// The layout's file is left out: it names the uniform and reads nothing, so the control lets it by.
const READ = 'U.lampGround';
const shaders = files.filter((f) => f !== 'plateFields.ts');
const deaf = shaders.filter((f) => !/left 1 read of the lamp/.test(refusal(f, `${text.get(f)}\n  if (${READ} > 0.5) { outColor = lampBg; }\n`)));
check('a lamp line with no edit is refused, in any shader file', shaders.length > 50 && deaf.length === 0, deaf.length ? `let by in ${deaf.join(', ')}` : `${shaders.length} files`);

const passed = [];
let respelled = 0, refused = 0;
for (const f of shaders) {
  const src = text.get(f);
  for (let at = src.indexOf(READ); at >= 0; at = src.indexOf(READ, at + 1)) {
    respelled++;
    const moved = `${src.slice(0, at)}(${READ})${src.slice(at + READ.length)}`;
    if (refusal(f, moved)) refused++;
    else if (beforeLamp(f, moved) !== beforeLamp(f, src)) passed.push(`${f}:${src.slice(0, at).split('\n').length}`);
  }
}
check('a lamp line whose text moved is refused, or goes with the block it is in', refused > 20 && passed.length === 0, passed.length ? `let by at ${passed.join(', ')}` : `${respelled} reads one at a time, ${refused} refused`);

if (bad) console.log('\nThe edits are in scripts/lampcontrol.mjs: one per lamp line, with how many it must find. Then `npm run lampzero` says whether the picture is right.');
process.exit(bad ? 1 : 0);
