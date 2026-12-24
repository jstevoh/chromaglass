/*
 * `npm run liveappvideo` (PLAN 13-native-9c): the page's half of the native
 * stream under the Metal plate.
 *
 * Since 13-native-6g the Metal plate draws the show in the native app, and
 * under it the page's canvas is empty (13-native-6c, the wall). The page's
 * live encoder read that canvas, so the app streamed a black picture with
 * the show's sound. The fix moves the picture to the app: the page asks it,
 * through the bridge's `live.video`, to encode the wall's own frames
 * (mac/Sources/ChromaGlassNative/SurfaceStreamer.swift), keeps sending the
 * sound, and lays the song caption, the show warning and the stand-by card
 * over the app's frames as pictures plus strengths (lib/liveAppVideo.ts).
 * The Swift half is checked by `npm run macshell` (the wire records, the
 * plan the app reads from the page's spec, the crop and the overlay body)
 * and, on a Mac, by the reading in docs/plan/needs/13-native-9c-mbp.md.
 *
 * This check runs the real LiveEncoder in Chromium, on an empty canvas with
 * a tone for its sound, against a made transport and a made door that keep
 * every call (scripts/liveappvideo-entry.ts). What it asks:
 *
 *  - The control, the same start without the door, sends video packets and
 *    says the page made the picture. Without it every "no video" line below
 *    could pass on an encoder that sends nothing at all.
 *  - With the door the app is asked once, with each output's id and size,
 *    the frame rate, the keyframe spacing and how long after the page's t0
 *    it was asked (the app stamps its frames on the page's clock, as the
 *    sound is). The page then makes no video: no packets, no video config;
 *    the sound still goes, at about the run's length.
 *  - A song caption reaches the app as a PNG the size of each output, then
 *    strengths as it fades in, then strength 0 when it is cleared. The
 *    stand-by card goes as a JPEG the size of each output and is taken off
 *    when stand-by ends. Stopping tells the app once, after the last
 *    overlay, so no layer is left on the next stream's frames.
 *  - The page's counts are the app's: its frames, skipped and keyframes are
 *    what the app's `state` said for that output, and it says the app made
 *    the picture.
 *  - An app that cannot make the picture (the door answers why) fails the
 *    start with its words, and no packet goes out.
 *  - 13-native-9c-3, the picture handed back. When the app's helper fails
 *    mid-set the page takes the plate back (6b-14e) and its canvas draws
 *    again, but the app's streamer, told nothing, repeated its last frame on
 *    every destination. A hand-back asked while the start is still under way
 *    is held and run once the start is done, so it never races the probe:
 *    the app is told to stop once and the page's own packets follow.
 *  - The whole console under a made Mac app: the real startLive and
 *    stopLive, the bridge's `live` on the window, two destinations (one
 *    portrait), and the take-back as the app's own window event. Before it
 *    the page sends no video; within 200 ms of it the app is told to stop;
 *    after it each output gets its video config before its first packet,
 *    that first packet is a keyframe (a decoder joining mid-stream needs
 *    one), and the picture keeps coming, the gap printed. The sound runs
 *    through it all from one start with no hole wider than 250 ms, since a
 *    restarted sound track would jump the stream's audio clock. The counts
 *    carry on from the app's, not from zero.
 *  - 13-native-9c-4, the Mixer stack under Metal: the app draws each plate
 *    of the stack, the page's stack canvas is black, so a 'stack' start is
 *    refused with liveShow's words, which the panel shows, and nothing goes
 *    out. After the take-back the page draws the stack again and the same
 *    start is not refused, so the refusal follows the plate, not the app.
 */
import { openLab } from './lab.mjs';
import { readFileSync } from 'node:fs';

let failed = 0, passed = 0;
const check = (name, ok, detail = '') => {
  if (ok) passed++; else failed++;
  console.log(`${ok ? ' ok ' : ' FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// The stand-by film's mean luma (Rec. 709 weights on 0-255 sRGB), over the whole film at
// two frames a second: 93 to 102, mean 98 (measured 12-24 with ffmpeg, rgb24 at 96x72).
// If public/live/standby.mp4 is replaced, measure it again.
const STANDBY_FILM_LUMA = 98;

const { page, close } = await openLab({ entry: 'scripts/liveappvideo-entry.ts' });
// The stand-by card at the site's own path, as live.mjs serves it: the lab's server serves only its page.
await page.route('**/live/standby.mp4', (route) => route.fulfill({ status: 200, contentType: 'video/mp4', body: readFileSync('public/live/standby.mp4') }));
try {
  await page.evaluate(() => window.appVideoLab.setup());
  const lab = (fn, ...a) => page.evaluate(([f, a]) => window.appVideoLab[f](...a), [fn, a]);

  // --- The control: no door, the page encodes its own (empty) canvas ---------------------
  {
    const s = await lab('start', false);
    await wait(2000);
    const st = await lab('stop');
    const calls = await lab('calls');
    const video = calls.filter((c) => c.what === 'packet' && c.kind === 'video');
    check('the control (no door) starts', s.ok, s.error ?? '');
    check('the control sends video packets on both outputs', new Set(video.map((c) => c.output)).size === 2 && video.length > 20, `${video.length} packets on ${[...new Set(video.map((c) => c.output))].join(', ')}`);
    check('the control says the page made the picture', st?.pictureBy === 'page', `${st?.pictureBy}`);
  }

  // --- The app's picture: the door asked, the page sends sound and overlays --------------
  {
    const t = Date.now();
    const s = await lab('start', true);
    check('the stream starts with the app making the picture', s.ok, s.error ?? '');
    await wait(500);
    await lab('caption');
    await wait(1500);
    const uncapAt = await lab('uncaption');
    await wait(500);
    await lab('standby', true);
    await wait(2000);
    const unstandAt = await lab('standby', false);
    await wait(500);
    const st = await lab('state');
    const stopAt = await lab('now');
    await lab('stop');
    const ran = (Date.now() - t) / 1000;
    const calls = await lab('calls');

    const asks = calls.filter((c) => c.what === 'video');
    const spec = asks[0]?.spec;
    const outs = spec?.outputs ?? [];
    const sizeOf = Object.fromEntries(outs.map((o) => [o.id, `${o.width}x${o.height}`]));
    check('the app is asked once for the picture', asks.length === 1, `${asks.length} asks`);
    check('the ask names each output by id and size', sizeOf.landscape === '640x360' && sizeOf.portrait === '360x640' && outs.length === 2, JSON.stringify(sizeOf));
    check('the ask gives the frame rate and keyframe spacing', spec?.fps === 30 && spec?.keySeconds === 2, `fps ${spec?.fps}, key every ${spec?.keySeconds} s`);
    check('the ask says how long after the page\'s t0 it was made', typeof spec?.t0Ago === 'number' && spec.t0Ago >= 0 && spec.t0Ago < 1000, `${spec?.t0Ago?.toFixed?.(1)} ms`);

    const video = calls.filter((c) => c.what === 'packet' && c.kind === 'video');
    const vconf = calls.filter((c) => c.what === 'config' && c.video);
    const audio = calls.filter((c) => c.what === 'packet' && c.kind === 'audio');
    const aconf = calls.filter((c) => c.what === 'config' && c.audio);
    check('the page makes no video of its own', video.length === 0 && vconf.length === 0, `${video.length} packets, ${vconf.length} configs`);
    // Opus or AAC packets are 20-23 ms each: a run of `ran` seconds is about ran*45 of them; half that is the bar.
    const audioSpan = audio.length ? (audio[audio.length - 1].at - audio[0].at) / 1000 : 0;
    check('the page still sends the sound, about the run\'s length', aconf.length >= 1 && audioSpan > ran * 0.8 && audio.length > ran * 20, `${audio.length} packets over ${audioSpan.toFixed(1)} s of a ${ran.toFixed(1)} s run, ${aconf.length} config`);

    const overlays = calls.filter((c) => c.what === 'overlay');
    for (const id of ['landscape', 'portrait']) {
      const cap = overlays.filter((c) => c.output === id && c.layer === 'caption');
      const pic = cap.find((c) => c.image);
      const picIx = cap.indexOf(pic);
      const later = cap.slice(picIx + 1);
      const rose = later.filter((c) => !c.image && c.alpha > 0);
      // Drawn: the two lines of text and their card cover a few percent of the frame. A
      // blank PNG of the right size is 0 and a solid fill is 1; both fail.
      const drawn = pic?.image?.drawn ?? 0;
      check(`the caption reaches the ${id} output as a PNG its own size, with the card drawn on it`, pic?.image?.type === 'png' && `${pic.image.width}x${pic.image.height}` === sizeOf[id] && drawn > 0.003 && drawn < 0.5, pic ? `${pic.image?.type} ${pic.image?.width}x${pic.image?.height}, ${pic.image?.bytes} bytes, ${(drawn * 100).toFixed(1)}% drawn` : 'none');
      // The fade in is 200 ms (SONG_CAPTION_IN_MS): the picture goes once, then strengths up to 1.
      const top = Math.max(pic?.alpha ?? 0, ...rose.map((c) => c.alpha));
      check(`the ${id} caption fades in by strengths, not new pictures`, cap.filter((c) => c.image).length === 1 && top >= 0.95, `${cap.filter((c) => c.image).length} pictures, ${rose.length} strengths, top ${top.toFixed(2)}`);
      // clearSongCaption is a cut, so the strength 0 goes on the next tick (33 ms at 30/s).
      // It must come within 400 ms of the clear and well before the stop, whose clean-up
      // zeroes every layer itself and would otherwise pass this line on its own.
      const off = later.find((c) => c.alpha === 0);
      check(`the ${id} caption is taken off when cleared`, !!off && off.at >= uncapAt && off.at - uncapAt < 400 && off.at < stopAt, off ? `strength 0 ${(off.at - uncapAt).toFixed(0)} ms after the clear (stop at +${(stopAt - uncapAt).toFixed(0)} ms)` : 'never');

      const cov = overlays.filter((c) => c.output === id && c.layer === 'cover');
      const cpic = cov.filter((c) => c.image);
      // A black card is the fault this item fixes, so the card's luma must be the stand-by
      // film's. drawStandby fits the 960x720 film inside the output on black, so the card's
      // mean is STANDBY_FILM_LUMA times the share of the frame the film covers (0.75 of
      // 640x360, 0.42 of 360x640); within a quarter of that passes. A black card is 0, and
      // a card of the film over the whole frame (a wrong fit) is 1.3x or 2.4x too bright.
      const [w, h] = sizeOf[id].split('x').map(Number);
      const fit = Math.min(w / 960, h / 720);
      const want = STANDBY_FILM_LUMA * (960 * fit * 720 * fit) / (w * h);
      const lumas = cpic.map((c) => c.image.luma);
      const dim = Math.min(...lumas), bright = Math.max(...lumas);
      check(`the stand-by card reaches the ${id} output as a JPEG its own size, the film on it`, cpic.length >= 1 && cpic.every((c) => c.image.type === 'jpeg' && `${c.image.width}x${c.image.height}` === sizeOf[id] && c.alpha === 1) && dim > want * 0.75 && bright < want * 1.25,
        cpic.length ? `${cpic.length} pictures, ${cpic[0].image.width}x${cpic[0].image.height}, luma ${dim.toFixed(1)}..${bright.toFixed(1)} (want ${want.toFixed(1)})` : 'none');
      const coff = cov.find((c) => c.at >= unstandAt && c.alpha === 0);
      check(`the ${id} stand-by card is taken off when stand-by ends`, !!coff && !coff.image && coff.at - unstandAt < 400 && coff.at < stopAt && cov.filter((c) => c.at > coff.at && c.alpha > 0).length === 0, coff ? `strength 0 ${(coff.at - unstandAt).toFixed(0)} ms after stand-by ended` : 'never');
    }

    const stops = calls.filter((c) => c.what === 'videoStop');
    const stopIx = calls.findIndex((c) => c.what === 'videoStop');
    check('stopping tells the app once, after the last overlay', stops.length === 1 && calls.slice(stopIx + 1).every((c) => c.what !== 'overlay'), `${stops.length} stops, ${calls.slice(stopIx + 1).filter((c) => c.what === 'overlay').length} overlays after`);

    const land = st?.outputs?.find((o) => o.id === 'landscape');
    check('the page says the app made the picture', st?.pictureBy === 'app', `${st?.pictureBy}`);
    check('the page\'s counts are the app\'s', land?.frames === 4242 && land?.skipped === 7 && land?.keyframes === 21 && st?.frames === 4242, land ? `frames ${land.frames}, skipped ${land.skipped}, keys ${land.keyframes}` : 'no output');
  }

  // --- An app that cannot make the picture ------------------------------------------------
  {
    // Both ways a door can say no: answering its words, and throwing them (the real
    // bridge rejects when LiveHost replies with an error).
    for (const by of ['resolve', 'reject']) {
      const s = await lab('start', true, 'no plate to stream from', by);
      await wait(300);
      const calls = await lab('calls');
      await lab('stop');
      const packets = calls.filter((c) => c.what === 'packet');
      check(`an app that cannot make the picture fails the start with its words (${by}s)`, !s.ok && /no plate to stream from/.test(s.error ?? ''), s.error ?? 'started');
      check(`and nothing is sent (${by}s)`, packets.length === 0, `${packets.length} packets`);
    }
  }
  // --- The take-back held while the stream starts (13-native-9c-3) -----------------------
  {
    const s = await lab('startThenBack');
    await wait(1500);
    const st = await lab('state');
    await lab('stop');
    const calls = await lab('calls');
    const video = calls.filter((c) => c.what === 'packet' && c.kind === 'video');
    const stops = calls.filter((c) => c.what === 'videoStop');
    check('a take-back asked while the stream starts is held, then run once it is live', s.ok && stops.length === 1 && video.length > 10 && st?.pictureBy === 'page',
      `${s.error ?? 'started'}; ${stops.length} app stops, ${video.length} page video packets, picture by ${st?.pictureBy}`);
  }

  // --- The whole console under a made Mac app: the stack, then the take-back -------------
  {
    await lab('showSetup');
    check('the lab\'s page believes the Metal plate draws', await lab('metal') === true);

    // 13-native-9c-4: under the Metal plate the page's canvas is empty, so the mixer stack
    // (the plate with the desk's layers, drawn by the page) would stream black.
    const STACK = 'Mixer stack can\u2019t stream while the Mac app draws the plate';
    const refused = await lab('showStart', 'stack');
    const sent = (await lab('calls')).filter((c) => c.what === 'start' || c.what === 'video' || c.what === 'packet');
    check('13-native-9c-4: the stack is refused under the Metal plate, in words the panel shows, and nothing starts', !refused.ok && refused.error?.startsWith(STACK) && refused.shown?.startsWith(STACK) && sent.length === 0,
      `${refused.error ?? 'started'}; panel: ${refused.shown}; ${sent.length} calls sent`);

    // 13-native-9c-3: the plate taken back mid-stream. Before it the app makes the
    // picture (the page sends none: the control for the lines after); after it the page
    // makes its own, on the same stream, its first frame a keyframe.
    const s = await lab('showStart', 'plate');
    check('the plate streams with the app making the picture', s.ok, s.error ?? '');
    await wait(1500);
    const backAt = await lab('takeBack');
    await wait(2500);
    const st = await lab('showState');
    await lab('showStop');
    const calls = await lab('calls');
    const before = calls.filter((c) => c.at < backAt);
    const after = calls.filter((c) => c.at >= backAt);
    const pageVideo = (cs) => cs.filter((c) => c.what === 'packet' && c.kind === 'video');
    check('before the take-back the app makes the picture: the page sends no video', calls.filter((c) => c.what === 'video').length === 1 && pageVideo(before).length === 0 && before.filter((c) => c.what === 'config' && c.video).length === 0,
      `${pageVideo(before).length} page packets before`);
    const appStops = calls.filter((c) => c.what === 'videoStop');
    check('at the take-back the app\'s encoder is told to stop, once', appStops.length === 1 && appStops[0].at >= backAt && appStops[0].at - backAt < 200,
      appStops.map((c) => `+${(c.at - backAt).toFixed(0)} ms`).join(', ') || 'never');
    const gaps = {};
    for (const id of ['landscape', 'portrait']) {
      const v = pageVideo(after).filter((c) => c.output === id);
      const conf = after.filter((c) => c.what === 'config' && c.video && c.output === id);
      const gap = v.length ? v[0].at - backAt : Infinity;
      gaps[id] = gap;
      check(`after it the page encodes the ${id} output itself, a fresh config first and a keyframe first`, conf.length === 1 && conf[0].at <= (v[0]?.at ?? -1) && v[0]?.key === true && v.length > 30,
        `${conf.length} configs, ${v.length} packets, first ${v[0]?.key ? 'key' : 'not key'}`);
      // The gap is the encoder probe and the first picture's wait (pictureToPage's
      // comment): the stream holds the app's last frame that long. Two seconds is
      // the bar: past it a viewer's player shows a stall.
      check(`the ${id} output's picture is back within 2 s of the take-back`, gap < 2000, `${gap.toFixed(0)} ms`);
    }
    const audio = calls.filter((c) => c.what === 'packet' && c.kind === 'audio').map((c) => c.at);
    const near = audio.filter((t) => t > backAt - 500 && t < backAt + 1500);
    const hole = near.slice(1).reduce((m, t, i) => Math.max(m, t - near[i]), 0);
    check('the sound goes on through the take-back on the same stream (one start, no hole)', calls.filter((c) => c.what === 'start').length === 1 && near.length > 20 && hole < 250,
      `${near.length} sound packets around it, widest hole ${hole.toFixed(0)} ms`);
    check('the page says it makes the picture now, and when it took it back', st?.pictureBy === 'page' && typeof st?.pictureBackMs === 'number' && Math.abs(st.pictureBackMs - backAt) < 2000,
      `${st?.pictureBy}, back at ${st?.pictureBackMs?.toFixed?.(0)} ms (event at ${backAt.toFixed(0)} ms)`);
    // pictureGapMs is the hand-back's own length, from the event to the page's
    // encoders made; the first page packet comes after it (a tick and an
    // encode later), so it can be no longer than the gap measured from the
    // packets, and the probe alone takes more than a frame. The frames due in
    // it are counted skipped: at thirty a second, at least its length in frames.
    const gapMs = st?.pictureGapMs;
    check('13-native-9c-3: the state says how long the picture was held, no longer than the packets show', typeof gapMs === 'number' && gapMs > 1000 / 30 && gapMs <= gaps.landscape && gapMs <= gaps.portrait,
      `held ${gapMs?.toFixed?.(0)} ms (packets ${gaps.landscape.toFixed(0)} / ${gaps.portrait.toFixed(0)} ms)`);
    const land = st?.outputs?.find((o) => o.id === 'landscape');
    const port = st?.outputs?.find((o) => o.id === 'portrait');
    const heldFrames = Math.round((gapMs ?? 0) * 30 / 1000);
    check('the frames due while the picture was held are counted skipped on each output', heldFrames > 0 && land?.skipped >= 7 + heldFrames && port?.skipped >= heldFrames,
      `${heldFrames} frames held; skipped ${land?.skipped} (the app had 7) and ${port?.skipped}`);
    check('the counts carry the app\'s frames on with the page\'s', land?.frames > 4242 && land?.keyframes > 21,
      land ? `frames ${land.frames}, keys ${land.keyframes} (the app had 4242, 21)` : 'no output');
    check('after the take-back the page no longer believes the Metal plate draws', await lab('metal') === false);
    const stack = await lab('showStart', 'stack');
    await wait(300);
    await lab('showStop');
    check('13-native-9c-4: once the page draws the plate again the stack is not refused', stack.ok === true && !(stack.error ?? '').startsWith(STACK), stack.error ?? 'started');
    console.log(`      picture back after ${gaps.landscape.toFixed(0)} ms (landscape), ${gaps.portrait.toFixed(0)} ms (portrait)`);
  }
} finally {
  await close();
}

console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed === 0 ? 0 : 1);
