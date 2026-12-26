#!/usr/bin/env node
/**
 * The Metal wall drawing a picture smaller than it was made
 * (`native/metal/CGWallShrink.h`, PLAN 13-native-1h-2b), against answers
 * worked by hand, in node:
 *
 *   npm run wallshrink
 *
 * What was wrong. While a 4K projector wall is up the plate is drawn at
 * 3840x2160, and the laptop shows the same surface in a box about 1326 pixels
 * wide. The laptop's layer read one linear tap for each of its pixels. A
 * linear tap blends the two pixels beside it, and here each pixel of the box
 * stands for 2.9 of the picture, so about a third of the picture was never
 * read at all. A bright thread one pixel wide shows on some of the box's
 * pixels and is missing from others, and as the liquid carries it along it
 * blinks: sparkle that is on the laptop and not on the wall.
 *
 * What changed. A smaller picture is the average of the light that falls on
 * each pixel: pixel `at` covers the source from `at * ratio` to
 * `(at + 1) * ratio`, and each source pixel counts by how much of it lies
 * inside. Every source pixel is then counted once, no more and no less, which
 * is what a lens does when it makes an image smaller. The rule is plain
 * arithmetic in one header, compiled here as C++ and handed to the Metal
 * compiler as text from the same lines.
 *
 * The answers, for 3840 to 1326 (ratio 640/221, 2.8959):
 *
 *   cover     A place pixel's shares add up to 1, and what a source pixel
 *             gives over the whole line, times the ratio, is 1. A width of
 *             2.8959 touches 4 source pixels at most.
 *   tap       The control, the wall as it was. 1326 taps read two pixels each,
 *             never the same one twice, so 2652 of 3840 are seen and 1188 are
 *             lost. `most` is a pixel under the middle of a tap: 2.896 times
 *             its light.
 *   average   None lost, each with its own light, 1. One-pixel stripes do not
 *             go flat, and this says so: a window 2.8959 wide over stripes of
 *             1 holds between 1 and 1.8959 of white, so the swing is
 *             0.8959 / 2.8959 = 0.309, against 0.99 or more for the tap.
 *
 * 3840 to 1920 is an even half: the tap falls between two pixels and is
 * already the average, so the two must agree. 3840 to 3839 has one place pixel
 * too few, the least shrink there is. 1326 to 1326 is no shrink: one read, the
 * pixel itself.
 *
 * What this does not show: the shader runs only on a Mac. The last part reads
 * the wall's source for the lines that put the rule to use, `npm run macshell`
 * builds it, and how the laptop's plate looks beside a lit wall is a reading
 * (`docs/plan/needs/13-native-1h-2b-mbp.md`).
 */
import { spawnSync } from 'node:child_process';
import { existsSync, lstatSync, mkdtempSync, readFileSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

let failed = 0;
const line = (ok, what, got) => {
  if (!ok) failed++;
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${what}${got !== undefined ? ` (${got})` : ''}`);
};
const finish = () => {
  console.log(failed ? `\n${failed} failed` : '\nall ok');
  process.exit(failed ? 1 : 0);
};

/* No compiler is a red line, never a skip: a check that skips is green on the
 * day the rule breaks. */
const compiler = [process.env.CXX, 'c++', 'clang++', 'g++'].filter(Boolean)
  .find(c => spawnSync(c, ['--version'], { encoding: 'utf8' }).status === 0);
line(!!compiler, 'a C++ compiler is here to build the rule', compiler);
if (!compiler) finish();

const folder = mkdtempSync(join(tmpdir(), 'wallshrink-'));
const source = join(root, 'scripts/wallshrinktest.cc');
const include = ['-I', join(root, 'native/metal')];
const binary = join(folder, process.platform === 'win32' ? 'wallshrink.exe' : 'wallshrink');
const built = spawnSync(compiler, ['-std=c++17', '-O1', '-Wall', '-Wextra', '-Werror', ...include, source, '-o', binary], { encoding: 'utf8' });
const old = spawnSync(compiler, ['-std=c++11', '-Wall', '-Wextra', '-Werror', '-fsyntax-only', ...include, source], { encoding: 'utf8' });
line(built.status === 0, 'the rule builds without a warning', built.stderr?.trim().split('\n')[0] || undefined);
line(old.status === 0, 'and at C++11, the oldest the app and the addon build with', old.stderr?.trim().split('\n')[0] || undefined);
const ran = built.status === 0 ? spawnSync(binary, [], { encoding: 'utf8' }) : { stdout: '' };
rmSync(folder, { recursive: true, force: true });

const got = new Map();
for (const row of ran.stdout.split('\n')) {
  const [word, name, ...rest] = row.split(' ');
  if (word === 'words') got.set('words', row.slice(6));
  else if (word) got.set(`${word} ${name}`, Object.fromEntries(rest.map(r => r.split('=')).map(([k, v]) => [k, Number(v)])));
}
const say = o => (o ? Object.entries(o).map(([k, v]) => `${k}=${v}`).join(' ') : 'no line');
const holds = (key, ok, what) => line(!!got.get(key) && ok(got.get(key)), what, say(got.get(key)));
const near = (a, b, by) => Math.abs(a - b) <= by;

for (const [name, reads] of [['3840to1326', 4], ['3840to1920', 2], ['3840to3839', 2], ['1326to1326', 1]]) {
  /* A float holds 3840 to about a four-thousandth, so a share can be off by
   * that much and no rule in float could do better. */
  holds(`cover ${name}`, c => c.shareErr <= 0.0005 && c.lightErr <= 0.0005 && c.reads === reads,
    `${name}: a pixel's shares add up to 1, every source pixel is counted once, ${reads} read${reads > 1 ? 's' : ''} at most`);
  holds(`average ${name}`, a => a.lost === 0 && near(a.least, 1, 0.001) && near(a.most, 1, 0.001),
    `${name}: a bright pixel keeps its light wherever it stands`);
}
holds('tap 3840to1326', t => t.lost === 1188 && t.least === 0 && near(t.most, 2.896, 0.02) && t.swing > 0.99,
  'the control: one tap loses 1188 of 3840 pixels and makes others 2.9 times too bright');
holds('average 3840to1326', a => near(a.swing, 0.309, 0.002), 'one-pixel stripes swing 0.309, the hand answer, and not the whole range');
holds('tap 3840to1920', t => t.lost === 0 && t.swing < 0.001, 'at an even half the tap was already right');
holds('average 3840to1920', a => a.swing < 0.001, 'and the average agrees with it: stripes are flat grey');
holds('average 1326to1326', a => a.swing === 1, 'at the same size every pixel is itself');

/* The rule as text is what the Metal compiler gets, so it must hold the three
 * functions, and nothing a comment or a directive would have broken. */
const words = got.get('words') || '';
line(['cgWallShrinkFirst', 'cgWallShrinkLast', 'cgWallShrinkShare'].every(f => words.includes(`${f}(`)) && !/[#]|\/\/|\/\*/.test(words),
  'the text for the Metal compiler holds the same three functions', `${words.length} characters`);

/* The wall's own lines, with comments and white space out. */
const wall = readFileSync(join(root, 'native/metal/CGMetalWall.mm'), 'utf8')
  .replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '').replace(/\s+/g, '');
const pins = [
  ['the rule\'s text goes to the Metal compiler ahead of the wall\'s shader',
    '[devicenewLibraryWithSource:[@(cgWallShrinkMetal)stringByAppendingString:WALL_SHADER]'],
  ['the shader sums over the pixels the rule names, no further than the visible edge',
    'for(inty=cgWallShrinkFirst(at.y,shrink.ratio.y);y<=cgWallShrinkLast(at.y,shrink.ratio.y);y++){for(intx=cgWallShrinkFirst(at.x,shrink.ratio.x);x<=cgWallShrinkLast(at.x,shrink.ratio.x);x++){'],
  ['it averages light, not the coded numbers',
    'sum+=srgb_decode(src.read(uint2(min(int2(x,y),last))).rgb)*(cgWallShrinkShare(x,at.x,shrink.ratio.x)*cgWallShrinkShare(y,at.y,shrink.ratio.y));'],
  ['and codes the average once', 'returnfloat4(srgb_encode(sum),1.0);'],
  ['a pixel counts from the corner of the picture, not of the screen', 'int2at=int2(in.position.xy-shrink.origin);'],
  ['a smaller picture takes the average, at either depth, and the same size takes one pixel for one',
    'if(!larger){constBOOLsmaller=ow<vw||oh<vh;used=smaller?4:3;if(smaller)last=half?_pipelineShrinkHalf:_pipelineShrink;}'],
  ['only a picture that is no larger either way is averaged', 'BOOLlarger=ow>vw||oh>vh;'],
  ['the pipeline that was chosen is the one that draws to the screen',
    '[selfdraw:showncrop:shownCropinto:drawable.textureviewport:viewportshrink:shrinkwith:laston:commands];'],
  ['the 8-bit averaging pipeline is made from the averaging shader',
    'pd.fragmentFunction=[librarynewFunctionWithName:@"wall_shrink"];_pipelineShrink=_pipeline?[_devicenewRenderPipelineStateWithDescriptor:pderror:&error]:nil;'],
  ['and the half-float one',
    'pd.fragmentFunction=[librarynewFunctionWithName:@"wall_shrink"];_pipelineShrinkHalf=plain?[_devicenewRenderPipelineStateWithDescriptor:pderror:&error]:nil;'],
  /* The order of the three pairs is the order of `shrink[6]` above; swapped, every pixel reads the wrong patch. */
  ['the shader names the numbers in the order they are sent', 'structWallShrink{packed_float2origin,ratio,visible;};'],
  ['the last pixel is one short of the size, and the sum starts from dark', 'int2last=int2(float2(shrink.visible))-1;float3sum=0.0;for('],
  ['the curve is taken off', 'srgb_decode(float3c){float3a=abs(c);returnsign(c)*select(pow((a+0.055)/1.055,2.4),a/12.92,a<=0.04045);}'],
  ['and put back', 'srgb_encode(float3c){float3a=abs(c);returnsign(c)*select(1.055*pow(a,1.0/2.4)-0.055,a*12.92,a<=0.0031308);}'],
  ['the shader is told the box and the shrink', 'constfloatshrink[6]={(float)viewport.originX,(float)viewport.originY,(float)vw/ow,(float)vh/oh,(float)vw,(float)vh};'],
  ['every draw carries it', '[encodersetFragmentBytes:shrinklength:6*sizeof(float)atIndex:0];'],
  ['the stats say which', '@"one-to-one",@"averaged"'],
];
for (const [what, run] of pins) line(wall.includes(run), `CGMetalWall.mm: ${what}`);
line(wall.split('newFunctionWithName:@"wall_shrink"').length === 3, 'CGMetalWall.mm: both depths build the averaging pipeline');

/* The app builds its own folder, by links, and a header without one is a build
 * that fails only on a Mac. */
const link = join(root, 'mac/Sources/CGMetalWall/CGWallShrink.h');
const there = existsSync(link) && lstatSync(link).isSymbolicLink();
line(there && realpathSync(link) === realpathSync(join(root, 'native/metal/CGWallShrink.h')), 'the app\'s copy of the header is a link to this one');
finish();
