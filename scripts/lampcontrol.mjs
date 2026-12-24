/**
 * The plate before the lamp (PLAN.md 18b), for `npm run lamp`'s first check
 * and for `node scripts/lampwhere.mjs`: today's wgsl/plate.ts with every line
 * the lamp added taken out, the composites put back to what they were, built
 * as a second lab by an esbuild plugin. Each edit says how many places it
 * must find; a refactor that moves one makes this throw rather than quietly
 * compare a shader with itself.
 */
import { readFileSync } from 'node:fs';

function paren(src, open) {
  let depth = 0;
  for (let i = open; i < src.length; i++) {
    if (src[i] === '(') depth++;
    else if (src[i] === ')' && --depth === 0) return i;
  }
  throw new Error('lamp: unbalanced parentheses in plate.ts');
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
export const BEFORE_LAMP = {
  name: 'before-lamp',
  setup(b) {
    const rewriteCalls = (s, fn, n, to, file) => {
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
      if (done !== n) throw new Error(`lamp: the before-lamp control rewrote ${done} of ${n} ${fn} calls in ${file}`);
      return s;
    };
    b.onLoad({ filter: /src[\\/]gpu[\\/]wgsl[\\/]plate[\\/][^\\/]+\.ts$/ }, (a) => {
      const file = a.path.replaceAll('\\', '/').split('/').slice(-2).join('/');
      let s = readFileSync(a.path, 'utf8');
      const edit = (what, re, to, n) => {
        const found = s.match(re)?.length ?? 0;
        if (found !== n) throw new Error(`lamp: the before-lamp control found ${found} of ${n} ${what} in wgsl/${file}`);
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
        if (done !== n) throw new Error(`lamp: the before-lamp control found ${done} of ${n} ${what} in wgsl/${file}`);
      };
      if (file === 'plate/layer0.ts') {
        edit('lamp grounds', /\n[ \t]*if \(U\.lampGround > 0\.001\) \{ lampBg = [^\n]*\}/g, '', 1);
        // The glow's filter (48c-3) took the lamp's select out of the onGround call it sat in as its own
        // `let glowT0`, where the onGround rewrite below (which drops the third argument) no longer
        // reaches it. At Lamp Ground 0 the select picks its first argument; before the lamp that was all
        // there was.
        selects('lamp selects', 1);
        s = rewriteCalls(s, 'onGround', 1, (x) => `mix(${x[0]}, ${x[1]}.rgb, ${x[1]}.a)`, file);
      } else if (file === 'plate/phaseChem.ts') {
        edit('front plate levels', /mixLevelled\(groundOf\(bgColor\)/g, 'mixLevelled(bgColor', 1);
        s = rewriteCalls(s, 'chemOnGround', 3, (x) => x[1], file);
      } else if (file === 'plate/shared.ts' || file === 'plate/detail.ts') {
        // Since the plankton glow (48c-3, #1148) the two decodes run for the glow too: the dye above
        // the plankton filters its blue, so the same Beer-Lambert decode is wanted when Glow is up even
        // with the lamp off. Only the lamp's half of the guard is the lamp's line; the glow's half stays,
        // so the control is today's plate without the lamp, not today's plate without the lamp and the
        // glow's filter. With Glow at 0 (every look lampzero draws) both halves are false and the decode
        // is dead in both labs, as it was before the glow.
        edit('decodes through the lamp', /\n([ \t]*)if \(U\.lampGround > 0\.001( \|\| U\.glow > 0\.001)?\) \{ (dyeThrough = [^\n]*\})/g,
          (_, indent, glow, body) => (glow ? `\n${indent}if (U.glow > 0.001) { ${body}` : ''), 1);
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
        // The camera's bubble drawn whole under Dark Field on the lamp ground (47b-5, #1960): before the lamp
        // the camera's bubble mixed by its own strength only, and at Lamp Ground 0 the live mix's weight is 0,
        // so the control drops the outer mix and keeps its first argument.
        edit('camera bubble whole on the dark lamp', /mix\((opac \* U\.bubbleStrength \* mix\(0\.7, 1\.0, filmT\)), opac, U\.darkField \* U\.lampGround\)/g, (_, x) => x, 1);
        // 3 total since 38h-7 (1 in layer0.ts, 2 here): the closeup bubble's window reads the liquid through onGround too.
        s = rewriteCalls(s, 'onGround', 2, (x) => `mix(${x[0]}, ${x[1]}.rgb, ${x[1]}.a)`, file);
      } else if (file === 'plate/layer1.ts') {
        edit('back plates through the lamp', /if \(U\.lampGround > 0\.001\) \{[\s\S]*?\} else \{\n\s*outColor = painted1;\n\s*\}/g, 'outColor = painted1;', 1);
      }
      if (/U\.lampGround/.test(s.replace(/fn (?:onGround|chemOnGround|groundOf)\([\s\S]*?\n\}/g, ''))) {
        throw new Error(`lamp: the before-lamp control left a read of U.lampGround outside the two composites in ${file}`);
      }
      return { contents: s, loader: 'ts' };
    });
  },
};

export const RED = [0.05, 1.6, 1.6], YELLOW = [0.02, 0.1, 1.6], BLUE = [1.6, 0.9, 0.25], TEAL = [1.2, 0.3, 0.8];
/** The plate for check 1 (and lampwhere): four pools, a pale one, and two dyes overlapping. */
export const POOLS = [[0.3, 0.3, 0.14, RED, 1.4], [0.7, 0.3, 0.14, YELLOW, 1.4], [0.3, 0.7, 0.14, BLUE, 1.4], [0.7, 0.7, 0.14, TEAL, 0.6],
  [0.47, 0.5, 0.1, RED, 0.3], [0.55, 0.5, 0.1, BLUE, 0.3]];
