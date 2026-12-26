import { readFileSync } from 'node:fs';
import { filmFrameIsNew, makeWorkerPictures } from '../src/engine/workerPictures.ts';

// A part of `npm run enginewire`, moved out of enginewire.mjs word for word when that file
// reached the 100 KB limit. Its caller lends the `check` that prints and counts each line.

/*
 * The film's frames on the worker refill one box (13-native-6b-3c). A film
 * sends thirty or sixty frames a second, and each one made a new `FilmFrame`
 * box and a new size pair, garbage for the worker's collector in the middle
 * of a show. Run the real `makeWorkerPictures` on a film of 120 frames (a
 * size change at frame 60) and a pour of 120: how many distinct boxes held
 * them, how many size pairs `seen` was given, and that nothing was lost by
 * the reuse: each frame's picture is the one the box holds after it, the one
 * before it is closed, `n` moves on by one, and the draw's count of frames
 * it copied up still counts.
 *
 * The draw went by the box itself to tell a new frame (`film.frame !==
 * filmUp`), which a refilled box defeats: the control is a reader by box
 * alone, which must see only the first of the 120 frames, and the draw's
 * own source must test `n` too (read, not built: the draw needs a device).
 */
export function filmBoxChecks(check) {
  const fakePic = (width, height) => ({ width, height, closed: false, close() { this.closed = true; } });
  const state = {
    filmRef: { current: { video: null, kind: 'file', stream: null, url: null, frame: null } },
    pourFrameRef: { current: null }, markRef: { current: null }, videoPourReadsRef: { current: 0 },
  };
  const pics = makeWorkerPictures(state, { loadMark() {}, injectImage() {} });
  const boxes = new Set(), sizes = new Set(), sent = [];
  let lost = 0, stepped = 0, byBox = 0, byN = 0, up = null, upN = 0, upBox = null;
  for (let i = 0; i < 120; i++) {
    const b = fakePic(i < 60 ? 640 : 1280, i < 60 ? 360 : 720);
    const before = state.filmRef.current.frame?.n ?? 0;
    pics.picture({ type: 'picture', use: 'film', picture: { kind: 'bitmap', bitmap: b, width: b.width, height: b.height } });
    sent.push(b);
    const f = state.filmRef.current.frame;
    boxes.add(f); sizes.add(pics.seen.filmSize);
    if (f.picture !== b || !f.fresh || (i > 0 && !sent[i - 1].closed)) lost++;
    if (f.n === before + 1) stepped++;
    // A draw every other frame: the draw's own rule (`filmFrameIsNew`, which draw.ts calls) and the control's (box alone).
    if (i % 2 === 0) {
      if (filmFrameIsNew(f, up, upN)) { byN++; f.fresh = false; up = f; upN = f.n; }
      if (f !== upBox) { byBox++; upBox = f; }
    }
  }
  const pourBoxes = new Set();
  for (let i = 0; i < 120; i++) {
    pics.pour({ bitmap: fakePic(320, 180), source: i < 60 ? 'a.mp4' : 'b.mp4' });
    pourBoxes.add(state.pourFrameRef.current);
  }
  const pourSource = state.pourFrameRef.current.source;
  pics.pour(null);
  // That the draw calls this rule, and remembers the count it took: comments of both kinds stripped first.
  const draw = readFileSync('src/engine/frame/draw.ts', 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/\/\/[^\n]*/g, '');
  const drawTestsN = /filmFrameIsNew\(film\.frame, filmUp, filmUpN\)/.test(draw) && /filmUpN = f\.n;/.test(draw);
  check('6b-3c: a film\'s 120 frames refill one box on the worker, and two size pairs for its two sizes',
    boxes.size === 1 && sizes.size === 2, `${boxes.size} film box(es), ${sizes.size} size pair(s), ${pourBoxes.size} pour box(es) over 120 frames each`);
  check('6b-3c: nothing is lost to the reuse (each frame held, the last closed, n steps by one, copies counted)',
    lost === 0 && stepped === 120 && pics.seen.filmCopied === 60 && pics.seen.got.film === 120,
    `${lost} lost, ${stepped}/120 stepped, ${pics.seen.filmCopied} counted copied of 60 drawn`);
  check('6b-3c: the pour refills one box too, carrying each new source, and lets it go when it stops',
    pourBoxes.size === 1 && pourSource === 'b.mp4' && state.pourFrameRef.current === null, `${pourBoxes.size} box(es), last source ${pourSource}`);
  check('6b-3c: the draw takes each new frame by its count: by box alone it would see 1 of 60 drawn',
    drawTestsN && byN === 60 && byBox === 1, `by box and count ${byN}, by box alone ${byBox} (the control); draw.ts calls filmFrameIsNew: ${drawTestsN}`);
}
