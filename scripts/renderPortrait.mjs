/*
  `npm run render-app`'s item 8: the portrait film, and the free site's clamp on it (PLAN.md 34f-3).

  34f-3 added Portrait 1080 (1080x1920) and Portrait 720 (720x1280) to the song render, for a Reel,
  a Short or a Spotify Canvas, and taught the free site's clamp (`useSongRender`) to keep a portrait
  request portrait: a free visitor who asks for 1080x1920 gets 720x1280 with the ChromaGlass mark,
  not a 1280x720 landscape film of a portrait plate. The render panel's side of it (which sizes a
  free visitor may pick) is `npm run tiers` (16); what only a render can answer is what comes out,
  so this asks the film itself:

    a. on the app as the owner runs it, a 720x1280 render is a 720x1280 film (the size read from
       the file's own header, Matroska's PixelWidth/PixelHeight or the MP4's VisualSampleEntry, by
       the strict reader), drawn at 720x1280 and unmarked;
    b. on the free site (`?tierGates=1`), a 1080x1920 request comes out a 720x1280 film, drawn at
       720x1280, with the mark on.

  "Drawn at" and "with the mark" are what the render did, counted inside its frame loop, not what it
  meant to do. The render state also carries `renderedWidth` and `watermarked`, but those are the
  plan: the size handed to the encoder and the tier flag that decides whether the mark is drawn, and
  the film's header copies the encoder. A first draft of this file judged by them, and the check-skeptic
  pass showed what that let through: a free page whose mark step was lost (the call removed, or its 2D
  context coming back null so the raw frame is encoded) still said `watermarked: true`, and a plate
  that laid out landscape, stretched into 720x1280 by the mark's own `drawImage`, made a 720x1280
  film. So the render now counts `markedFrames` (frames that went through `drawChromaGlassWatermark`)
  and reads `drawnWidth`/`drawnHeight` off the plate's first frame before any copy, and these lines
  ask for every frame marked on the free page and none on the owner's, at the plate's own size.
  The mark's pixels are not read: the frames come back encoded, and a free page's plate is another
  page's plate, so no hash could tell a mark from a different swirl. The Record cap's mark (a
  different path, `useRecorder`) is `npm run tiers`' 23.5.

  Each render is a second long (`maxFrames`): the question is the size, not the song, and 720x1280
  is sixteen times the pixels of the harness's other renders.
*/
import { readWebm, readMp4 } from './media-read.mjs';
import { engineSide } from './engineside.mjs';

const PORTRAIT_FRAMES = 30;

async function renderOnce(page, { song, width, height, fps, seed }) {
  return page.evaluate(async ({ b64, width, height, fps, seed, maxFrames }) => {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    const r = await window.chromaglassRender({ song: bytes.buffer, width, height, fps, seed, maxFrames });
    return { phase: r.phase, message: r.message, format: r.format, bytes: r.bytes, frames: r.summary?.videoFrames ?? 0,
      renderedWidth: r.renderedWidth, renderedHeight: r.renderedHeight, watermarked: r.watermarked,
      markedFrames: r.markedFrames, drawnWidth: r.drawnWidth, drawnHeight: r.drawnHeight };
  }, { b64: song, width, height, fps, seed, maxFrames: PORTRAIT_FRAMES });
}

/** The film's picture size, read from its bytes by the strict reader; a string says why not. */
function filmSize(r) {
  if (!r.bytes) return 'no file came back';
  const reader = /MP4/.test(r.format ?? '') ? readMp4 : readWebm;
  try {
    const parsed = reader(new Uint8Array(Buffer.from(r.bytes, 'base64')));
    const v = parsed.tracks.find((t) => t.width !== undefined);
    return v ? { width: v.width, height: v.height } : 'no video track with a picture size';
  } catch (e) {
    return `the strict reader refused it: ${e.message}`;
  }
}

const said = (r, size) => `${r.phase}${r.phase === 'done' ? '' : ` (${r.message})`}; ${r.format}; ${r.frames} frames; ` +
  `film ${typeof size === 'string' ? size : `${size.width}x${size.height}`}; plate drew ${r.drawnWidth}x${r.drawnHeight}; ` +
  `encoder set ${r.renderedWidth}x${r.renderedHeight}; ${r.markedFrames} of ${r.frames} frames marked (tier flag ${r.watermarked})`;

/*
  `page` is render-app's own page (the app as the owner runs it, already settled); `url` is the page
  it was opened at, which this opens again with `&tierGates=1` for the free site; `settleMs` is how
  long render-app lets the app come up; `isGpu` is its test that the GPU solver is the one drawing.
*/
export async function portraitLines({ browser, page, url, song, fps, seed, settleMs, check, isGpu }) {
  const own = await renderOnce(page, { song, width: 720, height: 1280, fps, seed });
  const ownSize = filmSize(own);
  check('8a. a Portrait 720 render (720x1280) is a 720x1280 film, drawn at that size and unmarked',
    own.phase === 'done' && own.frames === PORTRAIT_FRAMES && typeof ownSize === 'object' &&
      ownSize.width === 720 && ownSize.height === 1280 &&
      own.drawnWidth === 720 && own.drawnHeight === 1280 &&
      own.renderedWidth === 720 && own.renderedHeight === 1280 && own.markedFrames === 0 && own.watermarked === false,
    said(own, ownSize));

  const free = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  try {
    // `url` carries `engine=worker` when the run has the word, and then the engine is asked in its worker.
    const side = engineSide(free);
    await free.goto(`${url}&tierGates=1`, { waitUntil: 'load' });
    await free.waitForTimeout(settleMs);
    await side.ready().catch((e) => console.log(`   the free page: ${e.message.split('\n')[0]}`));
    const engine = await side.evaluate(() => window.chromaglassDebug?.()?.engine ?? null).catch(() => null);
    if (!isGpu(engine)) {
      check('8b. on the free site, a Portrait 1080 request (1080x1920) is a 720x1280 film with the mark', false, `the free page came up on ${engine ?? 'no engine'}`);
      return;
    }
    const r = await renderOnce(free, { song, width: 1080, height: 1920, fps, seed });
    const size = filmSize(r);
    check('8b. on the free site, a Portrait 1080 request (1080x1920) is a 720x1280 film, drawn at that size, with the mark',
      r.phase === 'done' && r.frames === PORTRAIT_FRAMES && typeof size === 'object' &&
        size.width === 720 && size.height === 1280 &&
        r.drawnWidth === 720 && r.drawnHeight === 1280 &&
        r.renderedWidth === 720 && r.renderedHeight === 1280 && r.markedFrames === PORTRAIT_FRAMES && r.watermarked === true,
      said(r, size));
  } finally {
    await free.close();
  }
}
