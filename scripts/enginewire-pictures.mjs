import { bytesFromB64 } from '../src/engine/messages.ts';
import { wireOf } from '../src/engine/macWire.ts';
import { makeWorkerPictures } from '../src/engine/workerPictures.ts';
import { makePagePictures, logoPixels, MARK_PIXELS, POUR_PIXELS } from '../src/components/plateWorkerPictures.ts';
import { logoRevealInks } from '../src/lib/logoReveal.ts';
import { shrinkPixels } from '../src/lib/pixelBox.ts';

// A part of `npm run enginewire`, moved out of enginewire.mjs when that file stood 216 bytes
// under the 100 KB limit (13-native-6c-4). Its caller lends the `check` that prints and counts
// each line.

/*
  13-native-6c: the page's pictures for a thread that takes no bitmap. Until
  this item the page made a bitmap of every film and pour frame under the Mac
  app's door and `macThread` then dropped the message it rode in
  (`npm run metalpage` counted 109 in three seconds of a playing film and
  pour). The
  browser check holds the whole page; this holds the one function, with
  stand-in videos and a counted `createImageBitmap`, so a later edit that
  moves the gate is red here in a second and not only on main's deploy.

  The same four pictures are given twice. To a thread that takes bitmaps
  each is made and posted, which is the control: the stand-ins are videos
  the pump accepts and the counter counts. To one that does not, no bitmap
  is made, no frame is posted, the owner is told what it went without, and
  the film's kind still crosses, because the helper plays a file by its kind.

  The mark is the exception since PLAN 37x-12e. Reveal logo did nothing in
  the Mac app (the owner, 2026-12-23) and one cause was this gate: the
  helper never had the logo to pour. It goes now as its pixels in a line of
  text, read on the page at a bounded size. Node has no canvas, so the read
  is a stand-in here that hands back a pattern whose every byte is known
  (a red top half over a white bottom half, with a clear column at the
  right), and the lines below follow that pattern the whole way: off the
  page as a `pixels` picture, through the wire's JSON, into the engine's
  mark box, and through the ink split with no canvas, which is the realm
  the helper runs in. The controls: a logo larger than the bound is sent at
  the bound and never above its own size; a reader that cannot read sends
  nothing and the owner is told; a line cut short on the way leaves no
  mark; and a mark with neither picture nor pixels makes no ink.

  13-native-6c-4: a poured still goes the same way, and so does the logo
  poured with words. Until then the still was dropped at the door and named
  to the owner as one of three things the plate went without, and pixels
  that did arrive as a still were nobody's; this file held both as they
  were. Now the still's own bytes are followed to the act that pours them.
*/
export async function pictureChecks(check) {
  const was = globalThis.createImageBitmap;
  let made = 0;
  globalThis.createImageBitmap = () => { made++; return Promise.resolve({ width: 320, height: 180, close() { /* a stand-in holds nothing */ } }); };
  const settle = () => new Promise((r) => setTimeout(r, 0));
  const video = () => {
    const v = { readyState: 4, videoWidth: 320, paused: false, currentTime: 0, currentSrc: '', frames: 1, getVideoPlaybackQuality: () => ({ totalVideoFrames: v.frames }) };
    return v;
  };
  // The stand-in logo at any size: red over white, the last column clear.
  const pattern = (w, h) => {
    const data = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w - 1; x++) data.set(y < h / 2 ? [216, 30, 40, 255] : [255, 255, 255, 255], (y * w + x) * 4);
    return data;
  };
  const asked = [];
  const reader = (source, w, h) => { asked.push([w, h]); return { width: w, height: h, data: pattern(w, h) }; };
  // The still as the desk hands it over: every byte its own, no row like another.
  const STILL = { width: 6, height: 4, data: Uint8ClampedArray.from({ length: 6 * 4 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256)) };
  const run = async (carried, read = reader, size = [128, 32], poured = STILL) => {
    made = 0;
    const posts = []; const told = [];
    const fv = video(), pv = video();
    const pictures = makePagePictures((m) => posts.push(m), { filmRef: { current: { kind: 'file', video: fv } }, videoPourRef: { current: pv } },
      () => true, () => carried, (what) => told.push(what), read);
    for (let i = 0; i < 3; i++) { fv.frames++; pv.frames++; pictures.pump(); await settle(); }
    pictures.acts.injectImage(poured);
    pictures.acts.loadMark({}, size[0], size[1]);
    await settle();
    const count = (f) => posts.filter(f).length;
    return {
      made, told: [...new Set(told)].sort().join(', '),
      kinds: posts.filter((m) => m.type === 'command' && m.command.op === 'film').map((m) => m.command.kind).join(),
      film: count((m) => m.type === 'picture' && m.use === 'film'), pour: count((m) => m.type === 'picture' && m.use === 'pour'),
      image: count((m) => m.type === 'picture' && m.use === 'image'), mark: count((m) => m.type === 'picture' && m.use === 'mark'),
      markMsg: posts.find((m) => m.type === 'picture' && m.use === 'mark') ?? null,
      imageMsg: posts.find((m) => m.type === 'picture' && m.use === 'image') ?? null,
    };
  };
  const yes = await run(true);
  const no = await run(false);
  const big = await run(false, reader, [4096, 1024]);
  const small = await run(false, reader, [40, 10]);
  const blind = await run(false, () => null);
  globalThis.createImageBitmap = was;
  const show = (r) => `${r.made} bitmaps made; posted film kind [${r.kinds}], ${r.film} film frames, ${r.pour} pour frames, ${r.image} stills, ${r.mark} marks; told: ${r.told || 'nothing'}`;
  check('control: for a thread that takes bitmaps the page makes and posts each film frame, pour frame, still and mark',
    yes.made === 8 && yes.kinds === 'file' && yes.film === 3 && yes.pour === 3 && yes.image === 1 && yes.mark === 1 && yes.markMsg.picture.kind === 'bitmap' && yes.told === '', show(yes));
  check('6c: for a thread that takes none the page makes no bitmap and posts no film frame or pour frame, the still goes once and as pixels, and the film\'s kind still crosses',
    no.made === 0 && no.kinds === 'file' && no.film === 0 && no.pour === 0 && no.image === 1 && no.imageMsg.picture.kind === 'pixels', show(no));
  check('6c: and its owner is told each of the two it went without, and not the still',
    no.told === 'the film\'s frames, the poured video\'s frames', no.told || 'nothing');

  const pic = no.markMsg?.picture;
  const bytes = pic?.kind === 'pixels' ? bytesFromB64(pic.rgba) : new Uint8Array(0);
  const want = pattern(128, 32);
  check('37x-12e: to such a thread the mark goes once as its pixels, every byte as it was read, and the owner is not told it went without',
    no.mark === 1 && pic?.kind === 'pixels' && pic.width === 128 && pic.height === 32 && bytes.length === want.length && bytes.every((v, i) => v === want[i]) && !no.told.includes('the mark'),
    `${no.mark} posted, ${pic?.kind} ${pic?.width}x${pic?.height}, ${bytes.length} bytes of ${want.length}`);
  const bp = big.markMsg?.picture, sp = small.markMsg?.picture;
  check('37x-12e: a logo larger than the bound is read at the bound in its own shape, and a smaller one at its own size (never made larger)',
    bp?.width === 2048 && bp?.height === 512 && bp.width * bp.height <= MARK_PIXELS && sp?.width === 40 && sp?.height === 10,
    `4096x1024 sent as ${bp?.width}x${bp?.height} (${bp ? bp.width * bp.height : 0} of ${MARK_PIXELS} pixels, ${bp?.rgba.length} characters); 40x10 sent as ${sp?.width}x${sp?.height}`);
  check('control: a page that cannot read the logo\'s pixels posts no mark, and the owner is told',
    blind.mark === 0 && blind.told.includes('the mark'), show(blind));

  // The engine's side, in this realm: Node, where no canvas is, as the Mac app's helper is.
  const engine = (line) => {
    const state = { filmRef: { current: { kind: 'none', frame: null } }, pourFrameRef: { current: null }, markRef: { current: null }, videoPourReadsRef: { current: null } };
    let asks = 0;
    const poured = [];
    const pics = makeWorkerPictures(state, { loadMark() { asks++; }, injectImage(px) { asks++; poured.push(px); } });
    pics.picture(line);
    return { mark: state.markRef.current, seen: pics.seen, asks, poured, film: state.filmRef.current.frame };
  };
  const crossed = wireOf(no.markMsg);
  const got = crossed.line ? engine(JSON.parse(JSON.stringify(crossed.line))) : { mark: null, seen: null, asks: 0 };
  const mk = got.mark;
  check('37x-12e: the wire carries it as a line, and the engine keeps it as the mark\'s pixels with its shape, marked for the draw to upload, with no picture beside them and no act asked',
    !!crossed.line && !!mk && mk.source === null && mk.pixels.width === 128 && mk.pixels.height === 32 && mk.aspect === 4 && mk.dirty === true
      && mk.pixels.data.length === want.length && mk.pixels.data.every((v, i) => v === want[i]) && got.seen.got.mark === 1 && got.seen.mark?.aspect === 4 && got.asks === 0,
    `crossed ${crossed.line ? 'as a line' : `dropped (${crossed.drop})`}; mark ${mk ? `${mk.pixels?.width}x${mk.pixels?.height} aspect ${mk.aspect} source ${mk.source}` : 'none'}; acts asked ${got.asks}`);
  const torn = engine({ ...no.markMsg, picture: { ...pic, rgba: pic.rgba.slice(0, 4000) } });
  check('control: a line cut short leaves no mark', torn.mark === null && torn.seen.got.mark === 0,
    `cut short: mark ${torn.mark ? 'set' : 'none'}, ${torn.seen.got.mark} counted`);

  /*
    13-native-6c-4: the still. Its rows are followed as they were given,
    because the desk has turned them for the grid already and a second turn
    would pour it upside down: the line compares byte for byte, and its
    control is the same bytes with the rows turned over, which must differ.
  */
  const same = (a, b) => !!a && a.length === b.length && a.every((v, i) => v === b[i]);
  const turnedOver = (px) => { const d = new Uint8ClampedArray(px.data.length), row = px.width * 4; for (let y = 0; y < px.height; y++) d.set(px.data.subarray(y * row, (y + 1) * row), (px.height - 1 - y) * row); return d; };
  const overWire = (msg) => { const w = msg && wireOf(msg); return w?.line ? JSON.parse(JSON.stringify(w.line)) : null; };
  const stillLine = overWire(no.imageMsg);
  const still = stillLine ? engine(stillLine) : { poured: [], mark: null, seen: { got: {} } };
  const sp0 = still.poured[0];
  check('6c-4: a poured still crosses as a line and is poured once in the helper\'s realm, every byte and row where it was (control: its rows turned over are not the same)',
    still.poured.length === 1 && sp0.width === STILL.width && sp0.height === STILL.height && same(sp0.data, STILL.data) && !same(turnedOver(STILL), STILL.data)
      && still.mark === null && still.seen.got.image === 1 && still.seen.got.mark === 0,
    `${stillLine ? 'crossed' : 'dropped'}; poured ${still.poured.length} time(s), ${sp0?.width}x${sp0?.height}, bytes ${same(sp0?.data, STILL.data) ? 'the same' : 'different'}`);
  const cut = stillLine ? engine({ ...stillLine, picture: { ...stillLine.picture, rgba: stillLine.picture.rgba.slice(0, 40) } }) : { poured: [0] };
  const asFilm = stillLine ? engine({ ...stillLine, use: 'film' }) : { poured: [0] };
  check('control: a still cut short pours nothing, and pixels sent as a film\'s frame are nobody\'s',
    cut.poured.length === 0 && asFilm.poured.length === 0 && asFilm.film === null && asFilm.mark === null,
    `cut short: poured ${cut.poured.length}; as a film: poured ${asFilm.poured.length}, film frame ${asFilm.film ? 'set' : 'none'}`);

  /*
    A photo is made smaller on the page. The known answer is a
    cut-out's edge repeated: columns in turn solid (200, 100, 50) and clear black.
    Each pixel of the small one covers nearly three columns, so it is about half
    clear and still wholly the solid colour. The control is the plain average of
    two neighbours, which halves the colour too: the dark edge.
  */
  const BIG = { width: 3072, height: 1536, data: new Uint8ClampedArray(3072 * 1536 * 4) };
  for (let i = 0; i < 3072 * 1536; i++) if (i % 2 === 0) BIG.data.set([200, 100, 50, 255], i * 4);
  const shrunk = shrinkPixels(BIG, POUR_PIXELS);
  const off = (px, wantPx) => { let m = 0; for (let i = 0; i < px.length; i++) m = Math.max(m, Math.abs(px[i] - wantPx[i % 4])); return m; };
  const plain = [0, 1, 2, 3].map((c) => (BIG.data[c] + BIG.data[4 + c]) / 2);
  const bigStill = await run(false, reader, [128, 32], BIG);
  const bs = bigStill.imageMsg?.picture;
  check('6c-4: a still larger than the bound is sent at the bound in its own shape, its colour weighed by what is not clear (control: a plain average is half as bright)',
    bs?.kind === 'pixels' && bs.width * bs.height <= POUR_PIXELS && bs.width * bs.height > POUR_PIXELS * 0.98 && Math.abs(bs.width / bs.height - 2) < 0.02
      && same(bytesFromB64(bs.rgba), shrunk.data) && off(shrunk.data, [200, 100, 50, 127.5]) <= 40 && Math.abs(plain[0] - 200) > 90,
    `3072x1536 sent as ${bs?.width}x${bs?.height}; first pixel ${[...shrunk.data.slice(0, 4)].join('/')}, plain average ${plain.join('/')}`);

  // The logo poured with words: a picture is read, pixels go as they are, and one that cannot be read is null (its owner is told).
  const wordsPic = logoPixels({ source: { naturalHeight: 1024 }, aspect: 4 }, POUR_PIXELS, reader);
  const wordsPx = logoPixels({ source: null, pixels: { width: 6, height: 4, data: STILL.data }, aspect: 1.5 }, POUR_PIXELS, () => null);
  const wordsBlind = logoPixels({ source: { naturalHeight: 1024 }, aspect: 4 }, POUR_PIXELS, () => null);
  check('6c-4: the logo poured with words is read at the pour\'s size, one that is pixels already goes unread, and one that cannot be read is none',
    wordsPic?.width === 2048 && wordsPic.height === 512 && same(bytesFromB64(wordsPic.rgba), pattern(2048, 512)) && same(wordsPx && bytesFromB64(wordsPx.rgba), STILL.data) && wordsBlind === null,
    `4096x1024 read at ${wordsPic?.width}x${wordsPic?.height}; pixels ${wordsPx ? `${wordsPx.width}x${wordsPx.height}` : 'none'}; unreadable ${wordsBlind}`);

  /*
    And it pours: the reveal's ink split, here where `inkCanvas` is null. The
    known answer is the pattern's own. Laid 0.5 of a 64-cell plate across at
    four to one it is 32 cells by 8, centred: cells 16..47 across and 28..35
    up. Its top half is red and the plate counts rows up, so the red ink lies
    in rows 32..35 and the pale one in 28..31; the clear last column is a
    quarter of a cell here, so the inks are near halves (red a hue, white a
    neutral) and the right edge's cells are thinner than the rest.
  */
  const N = 64;
  const split = mk ? logoRevealInks(mk, 0.5, N) : { inks: [], union: new Float32Array(N * N), box: [0, 0, 0, 0] };
  const rows = (mask) => { const r = []; for (let j = 0; j < N; j++) { let t = 0; for (let i = 0; i < N; i++) t += mask[j * N + i]; if (t > 0.5) r.push(j); } return r.length ? `${r[0]}..${r[r.length - 1]}` : 'none'; };
  const cols = (mask) => { const c = []; for (let i = 0; i < N; i++) { let t = 0; for (let j = 0; j < N; j++) t += mask[j * N + i]; if (t > 0.5) c.push(i); } return c.length ? `${c[0]}..${c[c.length - 1]}` : 'none'; };
  /*
    Which ink is which is read from its colour, never from its place in the
    list. An ink's `rgb` is what it takes from white light, per channel: the
    white half takes almost nothing from any (measured 0.051/0.073/0.105), the
    red half almost no red and nearly all the green and blue
    (0.041/1.974/1.686). A sampler that swapped red and blue would make the
    hue ink take red instead, so the line holds the red ink's red under 0.2
    with both others more than 1 above it, and green above blue as the made
    red (216, 30, 40) has it. With no pale ink found the line is red: there
    is no falling back to the first.
  */
  const pale = split.inks.find((k) => k.rgb.every((v) => v < 0.15)), red = split.inks.find((k) => k !== pale);
  const isRed = !!red && red.rgb[0] < 0.2 && red.rgb[1] > red.rgb[0] + 1 && red.rgb[2] > red.rgb[0] + 1 && red.rgb[1] > red.rgb[2];
  const cover = split.union.reduce((t, v) => t + v, 0);
  check('37x-12e: with no canvas the ink split still makes the logo\'s two inks from those pixels, each where it lies and upright (known answer: a red top half over a white bottom half)',
    split.inks.length === 2 && !!pale && isRed && Math.abs(red.share - 0.5) < 0.01 && Math.abs(pale.share - 0.5) < 0.01
      && rows(red.mask) === '32..35' && rows(pale.mask) === '28..31' && cols(split.union) === '16..47' && Math.abs(cover - (32 - 0.25) * 8) < 0.5,
    `${split.inks.length} inks, shares ${split.inks.map((k) => k.share.toFixed(3)).join(' and ')}; the red ink takes ${red ? red.rgb.map((v) => v.toFixed(3)).join('/') : 'none'} and the pale ${pale ? pale.rgb.map((v) => v.toFixed(3)).join('/') : 'none'}; red in rows ${red ? rows(red.mask) : 'none'}, pale in rows ${pale ? rows(pale.mask) : 'none'}, columns ${cols(split.union)}, cover ${cover.toFixed(2)} cells (want ${(31.75 * 8).toFixed(2)})`);
  const turned = mk ? logoRevealInks(mk, 0.5, N, Math.PI / 2) : split;
  const none = logoRevealInks({ source: null, aspect: 4 }, 0.5, N);
  /*
    The union alone reads the same turned either way, so the line also holds
    which side each half lands on: a quarter turn this way puts the red half
    in columns 32..35 and the pale in 28..31 (measured), and the other way
    would swap them.
  */
  const tPale = turned.inks.find((k) => k.rgb.every((v) => v < 0.15)), tRed = turned.inks.find((k) => k !== tPale);
  check('37x-12e: turned a quarter it stands on end, the red half to one side (control: a mark with neither picture nor pixels makes no ink)',
    rows(turned.union) === '16..47' && cols(turned.union) === '28..35' && !!tPale && !!tRed && cols(tRed.mask) === '32..35' && cols(tPale.mask) === '28..31' && none.inks.length === 0,
    `turned: rows ${rows(turned.union)}, columns ${cols(turned.union)}, red in columns ${tRed ? cols(tRed.mask) : 'none'}, pale in columns ${tPale ? cols(tPale.mask) : 'none'}; neither: ${none.inks.length} inks`);
}
