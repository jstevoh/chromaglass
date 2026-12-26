import { at } from './basePath';

/**
 * The stand-by card, played on the live stream by the app itself (PLAN 54r-0c).
 *
 * What was asked: the rehearsal show of 2026-12-13 (54r-0) wants a "please
 * stand by" card before the set, between songs, and while the plate is put
 * right. The card was made as a 30-second loop (a hand-lettered card on a
 * blue drape, a character-generator crawl and an organ bed, dubbed to look
 * like an old public-access channel) and set as YouTube's "overlay for
 * breaks". But YouTube shows that overlay only through an encoder that loads
 * its URL as a browser source, which OBS does and the app's own RTMPS stream
 * (lib/liveStream.ts, desktop/live.js) cannot: the platform never draws on
 * what an encoder sends, it only shows it. So the app has to put the card on
 * the stream itself, or the show has to move to OBS (54r-0's fallback path,
 * which the owner wants kept a fallback). The owner, 2026-11-29: "Let's also
 * add this to the app so we can play it as needed."
 *
 * How it reaches the stream. The picture: while stand-by is on, the
 * encoder's frame clock draws this element's current frame onto every
 * output's stage instead of the frame task's copy of the plate
 * (`LiveEncoder.tick`), letterboxed whole, never cropped: the card is 4:3 and
 * its words run to its edges, so the cover crop the plate takes would cut
 * "PLEASE STAND BY" off a portrait encode. The plate, the frame task and the
 * solver are not touched at all, which is the point for 54r-0, whose rule is
 * no frame-loop change in the candidate: the plate goes on drawing behind
 * the card at its own pace, and the stream returns to it on the next frame
 * taken. The sound: the element's audio goes through a Web Audio graph into a
 * `MediaStreamAudioDestinationNode`, and the stream's sound source is moved
 * to that track with the encoder's own on-air switch (`setAudio`, 37x-4f-2),
 * the one a song opened after Go already uses, whose check (`npm run live`)
 * holds the sound to the stream's clock across the switch. Mixing the card
 * into the show's sound instead would have meant a second path through the
 * encoder's audio for one feature; the switch exists and is measured.
 *
 * Why the card's sound is not played into the room: once an element is a
 * `MediaElementSource` its sound goes only where the graph sends it, and the
 * graph ends at the stream. The show's own sound source may be a microphone
 * (the room); an organ through the laptop's speakers would be heard by that
 * microphone the moment stand-by ends. The desk says the card is playing, and
 * the operator watches the stream on a phone as 54r-0's rehearsals do.
 *
 * The clip ships in the site (`public/live/standby.mp4`), so the Electron
 * app's frozen copy carries it with no network: 960 x 720 (the card's 4:3
 * without the 1080p pillarbox it was made with), H.264 at about 1 Mb/s and
 * AAC at 96 kb/s, 3.8 MB for the 30 seconds, re-encoded from the 19 MB
 * master. The stream draws it up to 1080 lines; on a card made to look like
 * a third-generation VHS dub that costs nothing a viewer could see.
 *
 * On the wall too, since 54r-0c-2: a show in a room has no stream, and the
 * card is wanted there for the same minutes. Each wall plays the clip itself,
 * silent, from this module's word that stand-by is on: a web window or a
 * network display lays a `<video>` over its picture
 * (components/StandbyLayer.tsx, told by app/useCastFeed.ts), and the Mac's
 * Metal window lays a player over its layer (lib/metalProjector.ts,
 * WallCard.swift). Nothing of this file's own changes for them: the element
 * here plays whether or not anything is streaming, and is what an error is
 * read from.
 *
 * Stand-by can be turned on before Go, so a stream opens on the card; a
 * stream started then reads the card's sound from its first chunk.
 */

export const STANDBY_URL = at('/live/standby.mp4');

let video: HTMLVideoElement | null = null;
let ctx: AudioContext | null = null;
let dest: MediaStreamAudioDestinationNode | null = null;
let on = false;
/**
 * What the last press asked for (true while a start is still pending or the
 * card is up, false once turned off or after a start fails). Toggle buttons
 * invert this rather than `on` so a second press inside the clip's startup
 * gap takes the card back down instead of asking for it again (PLAN 54r-0c-2e).
 */
let wanted = false;
/** The in-flight start promise, so a repeated "on" joins it rather than seeking and calling play() again (PLAN 54r-0c-2f). */
let starting: Promise<boolean> | null = null;
let error: string | null = null;
let pressed = 0;
const listeners = new Set<() => void>();
const tell = () => { for (const l of listeners) l(); };

/** The element and its sound's path to a track, made once, on the first press. */
function ensure(): { v: HTMLVideoElement; c: AudioContext } {
  if (!video || !ctx) {
    const v = document.createElement('video');
    v.src = STANDBY_URL;
    v.loop = true;
    v.playsInline = true;
    v.preload = 'auto';
    const c = new AudioContext();
    dest = c.createMediaStreamDestination();
    c.createMediaElementSource(v).connect(dest);
    video = v; ctx = c;
  }
  return { v: video, c: ctx };
}

/**
 * Stand-by on or off. On starts the card from its first frame (it opens on
 * "PLEASE STAND BY"); off pauses it. Callers that run a stream move its
 * sound with it (lib/liveShow.ts `setLiveStandby`). A clip that cannot play
 * (no decoder, a missing file) leaves stand-by off and says why in `error`.
 */
export async function setStandby(next: boolean): Promise<boolean> {
  // A repeated "on" while already up or still starting joins the existing state:
  // a phone that repeats itself over a bad link must not restart or take down the card (PLAN 54r-0c-2f).
  if (next && (starting || on)) {
    wanted = true;
    return starting ?? on;
  }
  // A press while the last one's play() is still pending wins: the one before it ends quietly.
  const mine = ++pressed;
  wanted = next;
  if (!next) {
    starting = null;
    const wasOn = on;
    on = false;
    video?.pause();
    if (wasOn) tell();
    return on;
  }
  let settled = false;
  const work = (async () => {
    try {
      const { v, c } = ensure();
      // A kept video element whose source failed once refuses every play() until load() clears it (PLAN 54r-0c-2g).
      if (v.error || v.networkState === v.NETWORK_NO_SOURCE) v.load();
      else v.currentTime = 0;
      await c.resume();
      if (mine !== pressed) { if (!wanted) v.pause(); return on; }
      await v.play();
      // Turned off (or restarted after an off) while it started: pause only when nobody wants the card up now,
      // not merely because `on` is still false while a newer "on" starts (PLAN 54r-0c-2f).
      if (mine !== pressed) { if (!wanted) v.pause(); return on; }
      on = true;
      error = null;
    } catch (e) {
      if (mine !== pressed) return on;
      wanted = false;
      on = false;
      error = `the stand-by card would not play: ${(e as Error)?.message ?? e}`;
    } finally {
      settled = true;
      if (mine === pressed) starting = null;
    }
    tell();
    return on;
  })();
  // Guard against a synchronous throw inside ensure(), which runs catch/finally before this assignment.
  if (!settled && mine === pressed) starting = work;
  return work;
}

export const standbyOn = () => on;
/** Whether the card is up or being started: what a toggle button inverts so a second press takes it back (PLAN 54r-0c-2e). */
export const standbyWanted = () => wanted;
export const standbyError = () => error;

/**
 * The card's element while stand-by is on, null otherwise (the stream takes
 * the plate). Whether it has a frame to draw at this instant is the
 * encoder's question (`readyState`), not this one's: at the loop's end the
 * element seeks back to the start and has no current frame for a moment, and
 * a stream that fell back to the plate then would flash the show through the
 * card every 30 seconds. The encoder repeats its last card frame instead.
 */
export function standbyPicture(): HTMLVideoElement | null {
  return on && video && video.videoWidth > 0 ? video : null;
}

/** Whether the element has a frame to draw now (HAVE_CURRENT_DATA or better). */
export const standbyFrameReady = (v: HTMLVideoElement) => v.readyState >= 2;

/** The card's sound as a track, while stand-by is on. */
export function standbyAudio(): MediaStream | null {
  return on ? dest?.stream ?? null : null;
}

/** The card drawn whole onto a stage of `width` x `height`, centred on black: letterboxed or pillarboxed, never cropped. */
export function drawStandby(c: OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D, v: HTMLVideoElement, width: number, height: number): void {
  const s = Math.min(width / v.videoWidth, height / v.videoHeight);
  const w = v.videoWidth * s, h = v.videoHeight * s;
  c.fillStyle = '#000';
  c.fillRect(0, 0, width, height);
  c.drawImage(v, (width - w) / 2, (height - h) / 2, w, h);
}

export interface StandbyNow { on: boolean; error: string | null }
let snap: StandbyNow = { on, error };
export function subscribeStandby(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
/**
 * Stand-by as the desk and the remote read it: the same object until something
 * changes. The desk's hook over it is `hooks/useStandby.ts`, kept out of here
 * because the engine reaches this file (through `metalProjector.ts`) and
 * bundles with nothing from React.
 */
export const readStandby = (): StandbyNow => (snap.on === on && snap.error === error ? snap : (snap = { on, error }));
