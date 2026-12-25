/*
 * The film's frames on the Mac helper (PLAN 13-native-6b-3): IOSurfaces the
 * app decodes a film into, opened as textures on the engine's own device.
 *
 * What it was. The page plays a film as a `<video>` and copies a frame of it
 * into the plate every frame it plays; a worker's engine is sent each frame
 * as an ImageBitmap the page made (PLAN 50d-5e-2). The helper has neither: no
 * page, no `<video>`, and a bitmap is a CPU copy of a megabyte or eight a
 * frame across a pipe, which is the cost the Metal plate is there to drop.
 * The Mac app decodes the film itself (AVFoundation, mac/Sources/
 * ChromaGlassNative/FilmFrames.swift) into CVPixelBuffers backed by
 * IOSurfaces, and names each new frame's surface on the engine lane as a
 * `picture` whose `picture` is `{kind:'surface', id, width, height}`. The
 * engine hands that reference to this module (`opener`, passed through
 * openApp to runEngine), which gives back a HostPicture the draw opens on its
 * device and blits into the plate's film texture (WebGPUPlate.setSourceTexture):
 * no pixel of the film reaches the CPU on either side.
 *
 * How a surface is opened from its number is not this file's: it takes the
 * plate's own road (`surfaceRoute`, dawnplate-surfaces.mjs), by number while
 * the app makes its surfaces global and by mach port when it named a service
 * (13-native-6a-1b). Until then the film was opened by number whatever the
 * app said, so its frames had to stay global after the plate's did not. A
 * dawn.node that cannot take the road the app asked for stops the helper at
 * its first open, on the plate's surfaces, with the reason; here the same
 * error is met at the frame, which `opener` leaves undrawn with the reason in
 * `lastError`, and never turned into a lookup by number.
 *
 * Why a cache of imports and not one import a frame. AVFoundation decodes into
 * a pool of a few buffers and hands them round, so the same dozen surfaces
 * recur all film long. Importing one is a SharedTextureMemory and a texture,
 * cheap but not free, and an import a frame would make sixty a second for
 * the garbage collector to find. The imports are kept by surface id, the
 * least recently drawn dropped (and its texture destroyed) past CAP, so the
 * film's memory is flat however long it plays (S16's film-keep: a film that
 * held every frame it showed grew without end). An import belongs to the
 * device it was made on: after a lost device (13-native-6b-11) the engine's
 * next device opens the same id, finds the import on the old one, and
 * imports again, counted in `reimports`.
 *
 * What is counted, for the reads and for the MacBook Pro's sixty-second
 * reading (docs/plan/needs/13-native-6b-3-film-mbp.md): frames named, frames
 * drawn (opened by the draw for the first time), frames skipped (closed by
 * the next one before any draw opened them: the plate's dropped frames,
 * which a film at the screen's rate should never have), and each drawn
 * frame's age, from the line that named it reaching the helper to the draw
 * that took it up, in milliseconds.
 *
 * The cloud's stand-in. A dawn.node with no importIOSurface (the npm one, on
 * Linux) cannot open a surface, so a check names stand-ins instead: a frame
 * lane line `{"film":{"id":7,"width":64,"height":36,"colour":[r,g,b]}}`
 * makes surface 7 a texture of a known colour, which an open on a device
 * clears to that colour on the GPU (an IOSurface's content is the app's to
 * change between frames; a later line with a new colour stands for the app
 * having decoded into it again). Everything after that is the Mac's path: the
 * same `picture` lines, the same cache, the same blit, the same counts. The
 * stand-in is made in bgra8unorm, the format the app's buffers are decoded in
 * (kCVPixelFormatType_32BGRA), so the blit reads the same swizzle.
 */

import { SURFACE_SERVICE, surfaceRoute } from './dawnplate-surfaces.mjs';

/* Imports kept at once: AVFoundation's pool for a playing item is some six to ten buffers. */
const CAP = 12;

/**
 * The opener the engine is given, and what it counted.
 * `dawn` is the module the helper loaded; `now` its clock in milliseconds;
 * `env` where the app's service is named.
 */
export function makeFilmSurfaces(dawn, now = () => performance.now(), env = process.env) {
  /* Real where the module can import at all, or the app named a service: a named service is never answered by a stand-in. */
  const real = typeof dawn.importIOSurface === 'function' || !!env[SURFACE_SERVICE]?.trim();
  /* Stand-ins by id (the cloud's surfaces): their size and colour, and a count that changes with the colour. */
  const standIns = new Map();
  /* Imports by id, in the order they were last drawn (a Map keeps insertion order: drawn again is deleted and set). */
  const imports = new Map();
  /*
   * `drawn` is a frame whose blit landed on the plate (the draw's `drew(true)`),
   * not one that only opened: an import whose blit failed put nothing there, so
   * it is `blitFailed`. An undrawn frame let go is one of three things, kept
   * apart so the Mac's sixty-second reading of `skipped` is the drops alone:
   * `skipped` (the plate drew on and a newer frame replaced it: a real drop),
   * `skippedOff` (the film went off) and `skippedLost` (closed while the
   * engine's device was lost, when nothing could draw it; the helper says so
   * through `down`).
   */
  const counts = { named: 0, drawn: 0, blitFailed: 0, skipped: 0, skippedOff: 0, skippedLost: 0, imports: 0, reimports: 0, evicted: 0, refused: 0, ageSum: 0, ageMax: 0, lastError: null };
  let down = false;

  /*
   * One import: the IOSurface on this device, or a stand-in made on it.
   * `begin` and `end` bracket the blit's read, as Dawn's shared memory asks
   * (begin says the surface holds a frame, not garbage, so nothing is cleared).
   */
  function importOn(device, id, width, height) {
    if (real) {
      const imp = surfaceRoute(dawn, env).open(device, id, width, height, 'bgra8unorm');
      return { device, texture: imp.texture, width, height, ver: 0, begin: () => imp.begin(true), end: () => { imp.end(); } };
    }
    const s = standIns.get(id);
    if (!s || s.width !== width || s.height !== height) return null;
    const texture = device.createTexture({ label: `film stand-in ${id}`, size: [width, height], format: 'bgra8unorm', usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING });
    return { device, texture, width, height, ver: -1, begin: () => true, end: () => {} };
  }

  // The stand-in's colour put into its texture on the GPU, when the line that named it changed it since.
  function paint(entry, id) {
    const s = standIns.get(id);
    if (real || !s || entry.ver === s.ver) return;
    const [r, g, b] = s.colour;
    const encoder = entry.device.createCommandEncoder({ label: `film stand-in ${id} paint` });
    encoder.beginRenderPass({ colorAttachments: [{ view: entry.texture.createView(), loadOp: 'clear', storeOp: 'store', clearValue: { r, g, b, a: 1 } }] }).end();
    entry.device.queue.submit([encoder.finish()]);
    entry.ver = s.ver;
  }

  function opened(device, id, width, height) {
    let e = imports.get(id);
    if (e && (e.device !== device || e.width !== width || e.height !== height)) {
      // Another device (lost and replaced) or the app's pool remade at another size: the old import is dead.
      if (e.device !== device) counts.reimports++;
      e.texture.destroy();
      imports.delete(id);
      e = null;
    }
    if (!e) {
      e = importOn(device, id, width, height);
      if (!e) return null;
      counts.imports++;
      while (imports.size >= CAP) {
        const [oldId, old] = imports.entries().next().value;
        old.texture.destroy();
        imports.delete(oldId);
        counts.evicted++;
      }
    } else imports.delete(id);
    imports.set(id, e);
    paint(e, id);
    return e;
  }

  /** The engine's SurfaceOpener (src/engine/workerPictures.ts): a reference named on the lane made a picture the draw can open. */
  const opener = (ref) => {
    if (!(ref.id > 0) || !(ref.width > 0) || !(ref.height > 0)) { counts.refused++; return null; }
    if (!real && !standIns.has(ref.id)) { counts.refused++; return null; }
    counts.named++;
    const named = now();
    let drawn = false;
    return {
      kind: 'host', id: ref.id, width: ref.width, height: ref.height,
      open(device) {
        let e;
        try { e = opened(device, ref.id, ref.width, ref.height); } catch (err) { counts.lastError = String(err?.message ?? err).slice(0, 300); return null; }
        return e;
      },
      drew(ok) {
        if (!ok) { counts.blitFailed++; return; }
        if (drawn) return;
        drawn = true;
        counts.drawn++;
        const age = now() - named;
        counts.ageSum += age;
        if (age > counts.ageMax) counts.ageMax = age;
      },
      close(off) {
        if (drawn) return;
        if (off) counts.skippedOff++;
        else if (down) counts.skippedLost++;
        else counts.skipped++;
      },
    };
  };

  return {
    opener,
    /** The helper's word that the engine's device is lost (true) or back (false): a frame let go meanwhile was not a drop. */
    down(is) { down = !!is; },
    /** A frame lane `film` line: a stand-in surface named or repainted (the cloud only; the Mac's surfaces are the app's). */
    standIn({ id, width, height, colour }) {
      if (real) return { error: 'this helper opens the app\'s IOSurfaces: no stand-ins' };
      if (!(id > 0) || !(width > 0) || !(height > 0) || !Array.isArray(colour) || colour.length < 3) return { error: 'a stand-in needs an id, a size and a colour' };
      const was = standIns.get(id);
      standIns.set(id, { width, height, colour: colour.map(Number), ver: (was?.ver ?? 0) + 1 });
      return { film: id };
    },
    /** What the reads say of the film: counts, ages and the imports held now. */
    report() {
      const { ageSum, ...rest } = counts;
      return { ...rest, ageMean: counts.drawn ? +(ageSum / counts.drawn).toFixed(2) : null, ageMax: +counts.ageMax.toFixed(2), held: imports.size, cap: CAP, real };
    },
  };
}
