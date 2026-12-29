/**
 * The plate before the lamp (PLAN.md 18b), for `npm run lampzero` and for
 * `node scripts/lampwhere.mjs`: today's plate shader with every line the lamp
 * added taken out, the composites put back to what they were, built as a
 * second lab by an esbuild plugin. Each edit says how many places it must
 * find; a refactor that moves one makes this throw rather than quietly
 * compare a shader with itself.
 *
 * Every file under src/gpu/wgsl is asked, not only the plate's passes. Until
 * 2026-12-26 only wgsl/plate/ was, and the reads that had grown in the files
 * beside it (the bubble's window, its wall in the closeup, Dark Field's wall,
 * a glint's filter, the interface's decode) stayed in the control, where a
 * fault in one is in both labs alike. No read of U.lampGround is left now,
 * in any file, the three composites' own among them.
 *
 * Two things that does not say. A line that adds the lamp's light without
 * naming U.lampGround stays in both labs, and nothing here can know it. And
 * lampzero pours dye on a plate with no bubble, closeup, oil or ferrofluid,
 * so the edits in those files are made and not yet drawn (PLAN 19ak-98).
 *
 * `npm run lampcontrol` makes these edits without drawing anything, in under
 * a second, on every pull request. The check that uses them runs on main
 * only, twelve minutes of it, and first drew half of them before it found an
 * edit had missed: a lamp line that came on 2026-12-25 (#2347) and two that
 * moved the next day (#2408) left it unable to build for a day.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';

function paren(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')' && --depth === 0) return i;
  }
  throw new Error('lamp: unbalanced parentheses in the plate shader');
}
/** The top-level arguments of the call whose '(' is at `open`. */
function args(src, open) {
  const close = paren(src, open), out = [];
  let depth = 0, from = open + 1;
  for (let i = open + 1; i < close; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')') depth--;
    else if (src[i] === ',' && depth === 0) { out.push(src.slice(from, i).trim()); from = i + 1; }
  }
  out.push(src.slice(from, close).trim());
  return { close, out };
}

/** Where Lamp Ground is named and not read: the uniform's own row in the layout. */
const LAYOUT = new Set(['plateFields.ts']);
/** The files the lamp is in, from src/gpu/wgsl: each must be in the build, or its edits were never made. */
export const LAMP_FILES = ['plate/layer0.ts', 'plate/layer1.ts', 'plate/phaseChem.ts', 'plate/shared.ts', 'plate/detail.ts', 'plate/display.ts',
  'plate/bubblesDrops.ts', 'bubbleOptics.ts', 'closeupDepth.ts', 'plateDarkField.ts', 'glint.ts', 'plateInterface.ts', 'ferroDrop.ts'];

/**
 * One shader file's text without the lamp. `file` is its path from
 * src/gpu/wgsl. Throws one error naming every edit that missed in it, so a
 * line that moved is mended in one go, not found one run at a time.
 */
export function beforeLamp(file, source) {
  const misses = [];
  let s = source;
  const rewriteCalls = (fn, n, to) => {
    let at = 0, done = 0;
    const call = new RegExp(`(?<![\\w])${fn}\\(`, 'g');
    for (;;) {
      call.lastIndex = at;
      const m = call.exec(s);
      if (!m) break;
      // Not the declaration.
      if (s.slice(Math.max(0, m.index - 3), m.index) === 'fn ') { at = m.index + 1; continue; }
      const { close, out } = args(s, m.index + fn.length);
      const rep = to(out);
      s = s.slice(0, m.index) + rep + s.slice(close + 1);
      at = m.index + rep.length;
      done++;
    }
    if (done !== n) misses.push(`rewrote ${done} of ${n} ${fn} calls`);
  };
  const edit = (what, re, to, n) => {
    const found = s.match(re)?.length ?? 0;
    if (found !== n) misses.push(`found ${found} of ${n} ${what}`);
    s = s.replace(re, to);
  };
  // Every select(a, b, U.lampGround > 0.001) back to `a`, its arm at Lamp Ground 0.
  const selects = (what, n) => {
    let at = 0, done = 0;
    const call = /(?<![\w])select\(/g;
    for (;;) {
      call.lastIndex = at;
      const m = call.exec(s);
      if (!m) break;
      const { close, out } = args(s, m.index + 'select'.length);
      if (out.length === 3 && out[2] === 'U.lampGround > 0.001') {
        s = s.slice(0, m.index) + out[0] + s.slice(close + 1);
        at = m.index + out[0].length;
        done++;
      } else at = m.index + 1;
    }
    if (done !== n) misses.push(`found ${done} of ${n} ${what}`);
  };
  if (file === 'plate/layer0.ts') {
    edit('lamp grounds', /\n[ \t]*if \(U\.lampGround > 0\.001\) \{ lampBg = [^\n]*\}/g, '', 1);
    // The glow's filter (48c-3) took the lamp's select out of the onGround call it sat in as its own
    // `let glowT0`, where the onGround rewrite below (which drops the third argument) no longer
    // reaches it. At Lamp Ground 0 the select picks its first argument; before the lamp that was all
    // there was.
    selects('lamp selects', 1);
    // The front plate hands its milk over by name (#2408), so its call is onMilkyGround's; the first
    // three arguments are onGround's. The plate these labs draw has no milk in it, so `painted` is
    // this mix, written out rather than left to the function so that a slip in the function shows.
    rewriteCalls('onMilkyGround', 1, (x) => `mix(${x[0]}, ${x[1]}.rgb, ${x[1]}.a)`);
    // The faint veil the dye scatters under the lamp (38h-16s, #2408): the lamp's light, whole.
    edit('veils of the dye under the lamp', /\n[ \t]*if \(U\.lampGround > 0\.001 && any\(dyeThr0 < [^\n]*\{\n(?:(?![ \t]*\}\n)[^\n]*\n)*[ \t]*\}(?=\n)/g, '', 1);
  } else if (file === 'plate/phaseChem.ts') {
    edit('front plate levels', /mixLevelled\(groundOf\(bgColor\)/g, 'mixLevelled(bgColor', 1);
    rewriteCalls('chemOnGround', 3, (x) => x[1]);
  } else if (file === 'plate/shared.ts' || file === 'plate/detail.ts') {
    // Since the plankton glow (48c-3, #1148) the two decodes run for the glow too: the dye above
    // the plankton filters its blue, so the same Beer-Lambert decode is wanted when Glow is up even
    // with the lamp off. Only the lamp's half of the guard is the lamp's line; the glow's half stays,
    // so the control is today's plate without the lamp, not today's plate without the lamp and the
    // glow's filter. With Glow at 0 (every look lampzero draws) both halves are false and the decode
    // is dead in both labs, as it was before the glow. A bubble asks for it too, on either ground
    // (wantThrough, 38h-16r, #2408): it looks through the liquid whatever the plate stands on, so that
    // half stays with the glow's. The black light asks for it as well (62-1): a dye glows by how much
    // of it there is, and it is as little the lamp's as the plankton is, so its half stays too. And so does the
    // black water (62-2), which asks how much was poured to say how far the ink was pushed aside.
    // The side lamps (62-4) ask what dye their own light crossed, so theirs stays as well.
    edit('decodes through the lamp', /\n([ \t]*)if \(U\.lampGround > 0\.001(?: \|\| (U\.glow > 0\.001(?: \|\| U\.uvLamp > 0\.001)?(?: \|\| U\.inkWater > 0\.001)?(?: \|\| U\.edgeLamp > 0\.001)?(?: \|\| wantThrough)?))?\) \{ (dyeThrough = [^\n]*\})/g,
      (_, indent, others, body) => (others ? `\n${indent}if (${others}) { ${body}` : ''), 1);
    if (file === 'plate/shared.ts') {
      // The Exposure as the iris on the lamp (PLAN 12-tv-loops-5n-g, #1627) added two lamp lines here.
      // The decode's depth fades from the stretch (dye drawn as light on black, the Exposure a level
      // and a gain on the dye) to the plain Beer-Lambert depth by Lamp Ground's share; before the lamp
      // there was only the stretch, so `plain` goes back to `onBlack`, the line it was until #1627.
      // And irisGain, the gain on the lamp's light, goes whole: its one caller (display.ts) is taken
      // out below, and before the lamp there was no light for an iris to open on. Both are counted,
      // so a rename makes this throw rather than leave the live line in the control.
      edit('decode depths faded by the lamp', /let plain = mix\(onBlack, td \* 2\.8, clamp\(U\.lampGround, 0\.0, 1\.0\)\);/g, 'let plain = onBlack;', 1);
      edit('irises on the lamp', /\nfn irisGain\(\) -> f32 \{[\s\S]*?\n\}/g, '', 1);
      // The composites' own lamp lines. Most calls to them are written out by hand in their files, but
      // the bubbles' bare ground (groundOf) and any call still to come are not, and each of the three
      // is, without this one line, what was painted before the lamp.
      edit("composites' lamp lines", /\n[ \t]*if \(U\.lampGround > 0\.001\) \{ return (?:onWall\()?mixLight\([^\n]*, U\.lampGround\)\)?; \}/g, '', 3);
    }
  } else if (file === 'plate/display.ts') {
    // The iris itself (12-tv-loops-5n-g): the display pass multiplies the finished light by irisGain on
    // the lamp ground only. Before the lamp the pass had no such line, and at Lamp Ground 0 the live
    // line's guard is false, so lampzero still holds the live plate at Lamp Ground 0 to the plate
    // without it, byte for byte, with an Exposure up or not.
    edit('irises on the lamp', /\n[ \t]*if \(U\.exposure > 0\.001 && U\.lampGround > 0\.001\) \{ outColor \*= irisGain\(\); \}/g, '', 1);
  } else if (file === 'plate/bubblesDrops.ts') {
    // A dyed drop's own glow fades as the ground turns to the lamp (PLAN 38h-2): before the lamp, it was whole.
    edit('dyed drops through the lamp', / \* \(1\.0 - U\.lampGround\)/g, '', 1);
    // The camera's bubble carried a lamp line of its own from 47b-5 (#1960) to 38h-18h: it was laid over the
    // plate at the Bubbles dial's strength, and whole only under Dark Field on the lamp ground. It is whole on
    // every ground now, at every setting, so there is no lamp in how solid it is and nothing here to take out.
    // The light a bubble's rim throws beside it (38h-16ap, #2347), laid over the lamp ground only: `landed`
    // carries Lamp Ground as a factor, so at 0 the block is never entered, and before the lamp it was not there.
    edit("rims' light landed on the lamp ground", /\n[ \t]*let landed = [^\n]* \* U\.lampGround;\n[ \t]*if \(landed > 0\.0\) \{\n(?:(?![ \t]*\}\n)[^\n]*\n)*[ \t]*\}(?=\n)/g, '', 1);
    // 4 total since 38h-18i (1 in layer0.ts, 3 here): the closeup bubble's window reads the liquid through
    // onGround (38h-7), and so does the liquid outside the rim in a pixel the rim crosses.
    rewriteCalls('onGround', 3, (x) => `mix(${x[0]}, ${x[1]}.rgb, ${x[1]}.a)`);
  } else if (file === 'plate/layer1.ts') {
    edit('back plates through the lamp', /if \(U\.lampGround > 0\.001\) \{[\s\S]*?\} else \{\n\s*outColor = painted1;\n\s*\}/g, 'outColor = painted1;', 1);
  } else if (file === 'bubbleOptics.ts') {
    // A bubble's window on the dye-as-light ground is what it was; the lamp's crossfade over it goes.
    edit('windows on the lamp', /\n[ \t]*if \(U\.lampGround <= 0\.001\) \{ return onDye; \}\n[ \t]*return onWall\(mixLight\(onDye, lampT, U\.lampGround\)\);/g, '\n  return onDye;', 1);
  } else if (file === 'closeupDepth.ts') {
    // The bubble's wall up close: the pad under it and the liquid's filter are weighed by Lamp Ground
    // against a white light (1.0) and the painted column, which are what is left.
    edit('walls lit by the lamp', /mix\((1\.0|vec3f\(1\.0\)), (?:lamp|backLamp|padLight\(back\)), U\.lampGround\)/g, (_, x) => x, 4);
    edit('columns that are the lamp alone', /\n[ \t]*if \(U\.lampGround >= 0\.999\) \{ return lit; \}/g, '', 1);
    edit('columns through the lamp', /return mixLight\(painted, lit, U\.lampGround\);/g, 'return painted;', 1);
  } else if (file === 'plateDarkField.ts') {
    edit("dark walls through the lamp's liquid", /mix\(vec3f\(1\.0\), rimCol, clamp\(U\.lampGround, 0\.0, 1\.0\)\)/g, 'vec3f(1.0)', 1);
  } else if (file === 'glint.ts') {
    edit('glints filtered on the lamp', /mix\(vec3f\(1\.0\), clamp\(lin, vec3f\(0\.0\), vec3f\(1\.0\)\), clamp\(U\.lampGround, 0\.0, 1\.0\)\)/g, 'vec3f(1.0)', 1);
  } else if (file === 'plateInterface.ts') {
    edit('body liquids through the lamp', /\n[ \t]*if \(U\.lampGround > 0\.001\) \{ through = lampThrough\(unit, depth\); \}/g, '', 1);
  } else if (file === 'ferroDrop.ts') {
    rewriteCalls('onGround', 1, (x) => `mix(${x[0]}, ${x[1]}.rgb, ${x[1]}.a)`);
  }
  const left = s.match(/\blampGround\b/g)?.length ?? 0;
  if (left && !LAYOUT.has(file)) misses.push(`left ${left} read${left > 1 ? 's' : ''} of the lamp`);
  if (misses.length) throw new Error(`lamp: the before-lamp control, in wgsl/${file}: ${misses.join('; ')} (scripts/lampcontrol.mjs)`);
  return s;
}

export const BEFORE_LAMP = {
  name: 'before-lamp',
  setup(b) {
    const loaded = new Set();
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/].+\.ts$/ }, (a) => {
      const file = a.path.replaceAll('\\', '/').split('src/gpu/wgsl/').at(-1);
      loaded.add(file);
      return { contents: beforeLamp(file, readFileSync(a.path, 'utf8')), loader: 'ts' };
    });
    // A file renamed takes its edits with it: its lamp lines would be refused under the new name, but a
    // file whose edits are only calls (ferroDrop.ts) would pass by unread.
    b.onEnd(() => {
      const unread = LAMP_FILES.filter((f) => !loaded.has(f));
      if (unread.length) return { errors: [{ text: `lamp: the before-lamp control's build never loads wgsl/${unread.join(', wgsl/')}` }] };
    });
  },
};

/**
 * The control's lab bundle, built and thrown away: under a second, and every
 * edit that missed is in the one error. Asked before either lab draws, so a
 * line that moved is said at once and not after the first lab's looks.
 */
export async function lampControlBuilds() {
  const { outputFiles } = await build({ entryPoints: [fileURLToPath(new URL('./lab-entry.ts', import.meta.url))], bundle: true, format: 'esm', write: false, logLevel: 'silent', plugins: [BEFORE_LAMP] });
  return outputFiles[0].text;
}

export const RED = [0.05, 1.6, 1.6], YELLOW = [0.02, 0.1, 1.6], BLUE = [1.6, 0.9, 0.25], TEAL = [1.2, 0.3, 0.8];
/** The plate for check 1 (and lampwhere): four pools, a pale one, and two dyes overlapping. */
export const POOLS = [[0.3, 0.3, 0.14, RED, 1.4], [0.7, 0.3, 0.14, YELLOW, 1.4], [0.3, 0.7, 0.14, BLUE, 1.4], [0.7, 0.7, 0.14, TEAL, 0.6],
  [0.47, 0.5, 0.1, RED, 0.3], [0.55, 0.5, 0.1, BLUE, 0.3]];
