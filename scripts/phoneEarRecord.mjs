/**
 * The phone's ear and recorder sheets (`npm run phone`, portrait 390×844):
 * the Sound sheet's Song Detection, Listen and Recalibrate room (PLAN 44k-10b),
 * and the Record sheet's sound, quality, frame rate, format and kept Takes
 * (PLAN 44k-11a). Called from phoneSheets.mjs, since phone.mjs is over its
 * size ceiling and may not grow (`npm run sizes`).
 *
 * Why these lines. 44k-10b and 44k-11a put on the phone what the desks and the
 * assistant already had: the ear's switches (components/phone/PhoneSoundEar.tsx)
 * and the recorder's options and Takes (PhoneRecordExtras.tsx), both driving the
 * same doors as the desks (app/earNow.ts `askEar`, app/recordNow.ts `askRecord`).
 * The assistant-ear and assistant-record harnesses test those doors through
 * stand-ins; nothing tapped the phone's controls, so a control whose onClick lost
 * its call (or called the wrong door) drew a switch that flipped nowhere and every
 * line stayed green.
 *
 * What is read, and why not the control alone. A switch's aria-checked is the
 * store echoed back, which is good, but a store that took the change and lost it
 * on the way to disk would still read right. So each line reads the control AND
 * a store the app keeps apart from React: the detector is the music settings'
 * `enabled` in localStorage (`chromaglass-music-settings`, written by
 * App's updateMusicSettings), the recorder's options are the recorder's own
 * localStorage (`chromaglass-recorder-options`, useRecorder's setOptions), and the
 * Takes are the `performances` store of the `chromaglass-music` IndexedDB
 * (lib/musicDb.ts). Listen has no store on disk: its line is the listen phase the
 * status carries (data-phase) and the words it says ("Heard: … by …"), which only
 * the music layer's manualTag can make.
 *
 * Its own page. The Takes are seeded into IndexedDB and the page reloaded, and
 * the ear's Listen turns the fake microphone on: done on the portrait page the
 * lines after this one share, either would change what they read. So this opens
 * a fresh phone context at the same address and closes it at the end.
 */

const MUSIC_KEY = 'chromaglass-music-settings';
const RECORDER_KEY = 'chromaglass-recorder-options';

// Two Takes on the wall clock (no song needed to replay them), with gestures
// spread to 30 s so a replay is still running when the Stop line reads it.
const TAKES = [
  { id: 'phonecheck-take-a', date: '2026-12-18T20:00:00.000Z', clock: 'wall', durationSec: 32, title: 'Check take A',
    gestures: [{ t: 10, tool: 'dropper', x: 0.4, y: 0.5 }, { t: 30, tool: 'dropper', x: 0.6, y: 0.5 }] },
  { id: 'phonecheck-take-b', date: '2026-12-18T19:00:00.000Z', clock: 'wall', durationSec: 32, title: 'Check take B',
    gestures: [{ t: 12, tool: 'dropper', x: 0.5, y: 0.4 }, { t: 30, tool: 'dropper', x: 0.5, y: 0.6 }] },
];

/** The Takes on disk, by id: what the app's own list was loaded from. */
const takesOnDisk = (page) => page.evaluate(() => new Promise((res) => {
  const r = indexedDB.open('chromaglass-music');
  r.onsuccess = () => {
    const db = r.result;
    if (!db.objectStoreNames.contains('performances')) { db.close(); res([]); return; }
    const q = db.transaction('performances').objectStore('performances').getAll();
    q.onsuccess = () => { db.close(); res(q.result.map(p => p.id).sort()); };
    q.onerror = () => { db.close(); res([]); };
  };
  r.onerror = () => res([]);
}));

/** Put the Takes in the store, creating it (one version up) if the app has not yet. */
const seedTakes = (page) => page.evaluate((takes) => new Promise((res, rej) => {
  const put = (db) => {
    const tx = db.transaction('performances', 'readwrite');
    for (const t of takes) tx.objectStore('performances').put(t);
    tx.oncomplete = () => { db.close(); res(true); };
    tx.onerror = () => rej(tx.error);
  };
  const r = indexedDB.open('chromaglass-music');
  r.onerror = () => rej(r.error);
  r.onsuccess = () => {
    const db = r.result;
    if (db.objectStoreNames.contains('performances')) { put(db); return; }
    const v = db.version + 1;
    db.close();
    const up = indexedDB.open('chromaglass-music', v);
    up.onupgradeneeded = () => up.result.createObjectStore('performances', { keyPath: 'id' });
    up.onerror = () => rej(up.error);
    up.onsuccess = () => put(up.result);
  };
}), TAKES);

const stored = (page, key) => page.evaluate((k) => { try { return JSON.parse(localStorage.getItem(k) || 'null'); } catch { return null; } }, key);

export async function earRecordLines(ctx, page, { check, shot }) {
  const browser = ctx.browser();
  const own = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2 });
  try {
    const p = await own.newPage();
    p.setDefaultTimeout(30_000);
    const url = page.url();
    const settle = async () => {
      for (let i = 0; i < 40 && !(await p.getByTestId('phone-stage').count()); i++) await p.waitForTimeout(250);
      await p.waitForTimeout(800);
    };
    await p.goto(url, { waitUntil: 'load' });
    await settle();
    await seedTakes(p);
    await p.reload({ waitUntil: 'load' });
    await settle();

    const tap = async (id) => { await p.getByTestId(id).first().tap(); await p.waitForTimeout(250); };
    const attr = (id, name) => p.getByTestId(id).first().getAttribute(name).catch(() => null);
    const shown = (id) => p.getByTestId(id).first().isVisible().catch(() => false);
    const text = (id) => p.getByTestId(id).first().innerText().catch(() => '');
    const until = async (fn, ms) => { for (let t = 0; t < ms; t += 250) { if (await fn()) return true; await p.waitForTimeout(250); } return !!(await fn()); };

    // ── The Sound sheet: the ear ─────────────────────────────────────
    await tap('phone-open-sound');
    const earUp = await shown('phone-sound-ear');
    check('portrait: the Sound sheet carries the ear (Song Detection, Listen, the room)', earUp);
    if (earUp) {
      // Recalibrate with no audio yet: the door says why it cannot (there is
      // no room to listen to), and the phone shows that, rather than a button
      // that does nothing.
      const before = await text('phone-room-readout');
      await tap('phone-recalibrate');
      const note = await shown('phone-recalibrate-note');
      check('portrait: Recalibrate room with no audio yet says it is waiting for audio, and why it cannot',
        /Waiting for audio/.test(before) && note && (await text('phone-recalibrate-note')).length > 0,
        `readout "${before.split('\n')[0]}", ${note ? `note "${(await text('phone-recalibrate-note')).slice(0, 60)}"` : 'no note'}`);

      // Song Detection: the switch and the music settings on disk flip together, and back.
      const wasOn = (await attr('phone-song-detection-toggle', 'aria-checked')) === 'true';
      await tap('phone-song-detection-toggle');
      const midOn = (await attr('phone-song-detection-toggle', 'aria-checked')) === 'true';
      const midDisk = (await stored(p, MUSIC_KEY))?.enabled;
      await tap('phone-song-detection-toggle');
      const endOn = (await attr('phone-song-detection-toggle', 'aria-checked')) === 'true';
      const endDisk = (await stored(p, MUSIC_KEY))?.enabled;
      check('portrait: Song Detection turns the ear\'s detector off and on, kept in the music settings',
        midOn === !wasOn && midDisk === midOn && endOn === wasOn && endDisk === endOn,
        `switch ${wasOn} → ${midOn} → ${endOn}; saved ${midDisk} → ${endDisk}`);

      // Listen: start, name the song, and stop.
      await tap('phone-listen');
      const phase1 = await attr('phone-listen-status', 'data-phase');
      const pressed1 = await attr('phone-listen', 'aria-pressed');
      const form = await shown('phone-listen-form');
      check('portrait: Listen starts listening (the status, the button pressed, the name form open)',
        phase1 === 'listening' && pressed1 === 'true' && form, `phase ${phase1}, pressed ${pressed1}, form ${form}`);
      if (form) {
        await p.getByTestId('phone-listen-title').first().fill('Glass Tide');
        const halfDisabled = await p.getByTestId('phone-listen-tag').first().isDisabled();
        await p.getByTestId('phone-listen-artist').first().fill('The Check Band');
        const fullEnabled = await p.getByTestId('phone-listen-tag').first().isEnabled();
        await tap('phone-listen-tag');
        const learned = await until(async () => (await attr('phone-listen-status', 'data-phase')) === 'learning', 3000);
        const said = await text('phone-listen-status');
        check('portrait: naming the song (title and artist; not one alone) makes the ear learn it',
          halfDisabled && fullEnabled && learned && /Heard: Glass Tide by The Check Band/.test(said),
          `tag ${halfDisabled ? 'held' : 'open'} on a title alone, ${fullEnabled ? 'open' : 'held'} with both; phase ${await attr('phone-listen-status', 'data-phase')}: "${said.slice(0, 70)}"`);
      }
      await tap('phone-listen');
      const phase2 = await attr('phone-listen-status', 'data-phase');
      // Idle after Stop says nothing unless Listen had started: a dead Listen button
      // leaves the ear idle all along, so the line asks for both.
      check('portrait: and Stop listening puts the ear back to idle', phase1 === 'listening' && phase2 === 'idle' && (await attr('phone-listen', 'aria-pressed')) === 'false', `phase ${phase1} → ${phase2}`);

      // Listen turned the (fake) microphone on, so the room has audio now: once
      // it has calibrated, Recalibrate starts it listening again, with no note.
      const calibrated = await until(async () => /Calibrated/.test(await text('phone-room-readout')), 15_000);
      if (!calibrated) {
        check('portrait: with the microphone on, Recalibrate room listens to the room again', false, `the room never calibrated: "${(await text('phone-room-readout')).split('\n')[0]}"`);
      } else {
        await tap('phone-recalibrate');
        const relisten = /Listening to the room/.test(await text('phone-room-readout'));
        const noNote = !(await shown('phone-recalibrate-note'));
        const again = await until(async () => /Calibrated/.test(await text('phone-room-readout')), 8000);
        check('portrait: with the microphone on, Recalibrate room listens to the room again, then calibrates',
          relisten && noNote && again, `listening ${relisten}, note ${!noNote}, calibrated again ${again}`);
      }
      await shot(p, 'portrait-sound-ear');
    }
    await p.getByTestId('phone-sheet-scrim').tap({ position: { x: 20, y: 20 } }).catch(() => {});
    await p.waitForTimeout(250);

    // ── The Record sheet: options and Takes ──────────────────────────
    await tap('phone-open-more');
    await tap('phone-open-record');
    const recUp = await shown('phone-record-extras');
    check('portrait: More → Record opens the recorder\'s options and Takes', recUp);
    if (!recUp) return;

    const sound0 = (await attr('phone-record-audio-toggle', 'aria-checked')) === 'true';
    await tap('phone-record-audio-toggle');
    const sound1 = (await attr('phone-record-audio-toggle', 'aria-checked')) === 'true';
    const disk1 = (await stored(p, RECORDER_KEY))?.includeAudio;
    await tap('phone-record-audio-toggle');
    const sound2 = (await attr('phone-record-audio-toggle', 'aria-checked')) === 'true';
    const disk2 = (await stored(p, RECORDER_KEY))?.includeAudio;
    check('portrait: Record\'s sound switch turns the video\'s sound off and on, kept in the recorder\'s options',
      sound1 === !sound0 && disk1 === sound1 && sound2 === sound0 && disk2 === sound2, `switch ${sound0} → ${sound1} → ${sound2}; saved ${disk1} → ${disk2}`);

    const qualities = [];
    for (const q of ['compact', 'master', 'standard']) {
      await tap(`phone-record-quality-${q}`);
      qualities.push([q, await attr(`phone-record-quality-${q}`, 'aria-checked'), (await stored(p, RECORDER_KEY))?.quality]);
    }
    check('portrait: each quality is taken and kept (compact, master, standard)',
      qualities.every(([q, a, d]) => a === 'true' && d === q), qualities.map(([q, a, d]) => `${q}: ${a}/${d}`).join(', '));

    await tap('phone-record-fps-30');
    const fps30 = [await attr('phone-record-fps-30', 'aria-selected'), (await stored(p, RECORDER_KEY))?.fps];
    await tap('phone-record-fps-60');
    const fps60 = [await attr('phone-record-fps-60', 'aria-selected'), (await stored(p, RECORDER_KEY))?.fps];
    check('portrait: the frame rate is taken and kept (30, then 60)',
      fps30[0] === 'true' && fps30[1] === 30 && fps60[0] === 'true' && fps60[1] === 60, `30: ${fps30.join('/')}, 60: ${fps60.join('/')}`);

    // A format the browser's encoder writes is taken; one it cannot is refused
    // with a note and leaves the choice where it was. At least one must be taken,
    // so a format control that refuses everything is red.
    const formats = [];
    for (const f of ['webm', 'mp4']) {
      const prev = (await stored(p, RECORDER_KEY))?.format ?? 'auto';
      await tap(`phone-record-format-${f}`);
      const sel = await attr(`phone-record-format-${f}`, 'aria-selected');
      const disk = (await stored(p, RECORDER_KEY))?.format;
      const note = await shown('phone-record-format-note');
      formats.push({ f, taken: sel === 'true' && disk === f && !note, refused: sel !== 'true' && (disk ?? 'auto') === prev && note });
    }
    await tap('phone-record-format-auto');
    const backAuto = (await stored(p, RECORDER_KEY))?.format === 'auto' && (await attr('phone-record-format-auto', 'aria-selected')) === 'true';
    check('portrait: a format is taken and kept when the encoder writes it, refused with a note when not, and auto again',
      formats.every(x => x.taken || x.refused) && formats.some(x => x.taken) && backAuto,
      `${formats.map(x => `${x.f} ${x.taken ? 'taken' : x.refused ? 'refused' : 'neither'}`).join(', ')}, auto ${backAuto}`);

    // Takes: the two kept on disk are listed; one replays, stops, and is deleted.
    const [a, b] = TAKES.map(t => t.id);
    const listed = (await shown(`phone-take-row-${a}`)) && (await shown(`phone-take-row-${b}`));
    check('portrait: the Takes kept on this device are listed', listed && !(await shown('phone-takes-empty')));
    if (!listed) return;
    await tap(`phone-take-replay-${a}`);
    const playing = (await attr(`phone-take-replay-${a}`, 'aria-pressed')) === 'true' && (await shown('phone-take-stop'));
    // Stop is tapped only when it is shown, so a Replay that never started fails this line
    // instead of hanging the harness on a button that is not there.
    if (playing) await tap('phone-take-stop');
    const stopped = (await attr(`phone-take-replay-${a}`, 'aria-pressed')) === 'false' && !(await shown('phone-take-stop'));
    check('portrait: a Take replays (its button pressed, Stop shown) and Stop ends it', playing && stopped, `replaying ${playing}, stopped ${stopped}`);

    await tap(`phone-take-delete-${a}`);
    const goneRow = await until(async () => !(await shown(`phone-take-row-${a}`)), 3000);
    const disk = await takesOnDisk(p);
    check('portrait: deleting a Take takes it off the list and off the device, the other kept',
      goneRow && (await shown(`phone-take-row-${b}`)) && disk.length === 1 && disk[0] === b, `row gone ${goneRow}; on disk ${disk.join(', ') || 'none'}`);
    await shot(p, 'portrait-record');
  } finally {
    await own.close();
  }
}
