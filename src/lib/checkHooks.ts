/**
 * The app's hooks for the checks: every `window.chromaglass*` and `window.__cg*`
 * name the app's own code sets for a check or reads from one, in one place
 * (PLAN 19ai-4). Names a harness keeps for itself on the page (`__cgFrame`,
 * `__cgShot`, `__cgSockets`, … set and read by the script's own init code,
 * never by `src/`) are the script's and are not declared here.
 *
 * These are the checks' interface to the running app. A harness in
 * `scripts/` drives a real page in a browser, and the only door it has into
 * the show is `window`: it sets a setting, cues a look, fires a pad, reads
 * the plate's report, all by a name hung there. Sixty-odd scripts use them.
 * They were declared nowhere: each was set with its own cast
 * (`(window as unknown as { chromaglassTempo?: unknown }).chromaglassTempo =`)
 * in whichever file had the state, so writing a check started with grepping
 * `App.tsx` and `LiquidVisualizer.tsx` for the name, and nothing said which
 * names existed or what they took.
 *
 * So this file says. It declares each on `Window`, with the shape the code
 * that sets it gives it, the file that sets it, and whether it is there only
 * with `?debug` on the page's address (most are: a visitor's show carries
 * none of the plate's back doors). It is types only and changes nothing at
 * run time. It landed with the setters still casting as they did, so the
 * move that added it touched no setter; App's setters of the names declared
 * here, which moved into its hooks under `src/app/` (PLAN 19ai-8), then dropped their casts and assign
 * `window.<name>` directly (19ai-4a), so the compiler holds each of them to the
 * shape written here. Doing so found two that were looser here than the code
 * that sets them (`chromaglassTool`, `chromaglassBench`). A new hook is a line
 * here in the same PR as its setter, and the plate's setters, which still
 * cast, drop theirs when they are next edited.
 *
 * Not here: the windows' own bridges, which the app's code (not a check)
 * reads across `window.opener` (`__chromaglassMirror`, `__chromaglassFrame`,
 * `__chromaglassWallBack`: the show and its cast window, `useCastSession`,
 * `CastDisplay`), and the Mac and iPhone bridges (`desktop/preload.cjs`,
 * `lib/appLink.ts`). Those are declared where they are used.
 *
 * Return types are `unknown` where the hook hands back a report the check
 * reads by field (`chromaglassDebug()` builds several hundred), since the
 * scripts are plain JavaScript and the report's shape is the code that
 * builds it, not a copy kept here.
 */
import type { VisualizerSettings } from '../types';
import type { OutputConfig } from './outputConfig';
import type { BenchOptions } from './bench';

declare global {
  interface Window {
    // ── The plate (components/LiquidVisualizer.tsx, `?debug`) ──
    //
    // Which grid each hook/field reads (PLAN 38w-26):
    // - CPU mirror / logical grid (GRID_SIZE, 192²): `gridSize`, `cpuN`, `pointer().grid`,
    //   `fluids[i].size`, `fluids[i].readDensity` / `readVx` / `readVy`, `plateStats()`,
    //   `fluids[i].gpu.L`, and `fluids[i].gpu.readField(which)` / `readField(which, 'logical')`.
    // - GPU solver physical grid (N², e.g. 512² or 768² on Metal): `gpuN`, `fluids[i].gpu.N`,
    //   `status.grid`, `governor.rung.grid`, `chromaglassGovernor().rung.grid`,
    //   `fluids[i].gpu.readField(which, 'gpu')`, `readAir()`, `readPhase()`, `readSqueeze()`,
    //   `readSurfaceHeight()`, and `readChemistry()` / `readFilm()` (at each texture's own `pp.size[0]`).
    // - GPU swirl grid (M² = round(N/2)²): `fluids[i].gpu.readSwirl()`.
    // - Plate coordinates (0..1): `plateAt`, `wallToPlate`, `magnets()`.

    /** The plate's whole report: the solver, the GPU, the governor, the hands, the music's ride. Grid: `cpuN`/`gridSize`/`fluids[i].size`/`readDensity`/`readField(w)` are the 192² CPU mirror; `gpuN`/`fluids[i].gpu.N`/`status.grid`/`governor.rung.grid`/`readField(w, 'gpu')`/`readAir()`/`readPhase()`/`readSqueeze()`/`readSurfaceHeight()` are the GPU solver grid (`N²`). Its own fields are also its calls (`plateAt`, `throwFrames`, `simulateOutOfMemory`, …). Which key is which part is `engine/reportParts.ts` (PLAN 50c-2b). With `?engine=worker` the report is the worker's, asked for across the seam: a call that only reads (`plateStats()`, `tool()`) answers the last answer for its arguments and asks again, so the first call is null and a check polls; an act (`throwFrames(n)`, `markTest()`) is sent each time and returns nothing; a live object (`governor`, `fluids`, `settings`) is a copy, its methods gone; `plateAt`, `wallToPlate`, `aimProbe`, `pinch` and `crash` (the one crash log, the worker's lines carried into it) are the page's own; a harness that reads the engine whole goes to the worker's global through `scripts/engineside.mjs`. */
    chromaglassDebug?: () => unknown;
    /** The ride's counters themselves, read every frame by `npm run renders` (the report is too much to build per frame). No grid (frame/step counters). */
    __cgRiding?: unknown;
    /** Other people's add-ons, on and off, until the panel is there to press (app/addonsNow.ts, PLAN 61c-1). `?debug` only. */
    __cgAddons?: { on: (a: import('../app/addonsNow').AddonAsk) => void; off: (id: string) => void; allOff: () => void; now: () => import('../app/addonsNow').AddonNow[] };
    /** The Mac touch screen's finger counts (engine/nativeFingers.ts, `npm run nativefingers`). No solver grid (touch screen pixel & chord counts). */
    __cgNativeFingers?: () => import('../engine/nativeFingers').FingerStats;
    /** Turn the plates to given angles in radians, to reproduce a report's plate exactly. No grid (dish angles in radians). */
    chromaglassRotation?: (angles: number[]) => void;
    /** The video pour and the film's video, for `npm run myvideo`. No solver grid (video element/frame state). */
    __cgVideo?: () => unknown;
    /** NDI® Out's page side in the Mac app (lib/ndiOut.ts): the road the last frame posted took (null before the first), the mean time a frame from tap to post and the first's, the mean time of it spent in the frame task, frames offered, posted and skipped; `prefer` picks the road ('gpu', the engine's read since PLAN 13.3-9, or the canvas's 'frame' or 'pixels'), for `npm run desktop` to measure each. Grid: wall/canvas pixel dimensions (no solver grid). */
    __cgNdi?: (prefer?: 'gpu' | 'frame' | 'pixels') => { path: 'gpu' | 'frame' | 'pixels' | null; readMs: number; firstMs: number; tapMs: number; offered: number; posted: number; skipped: number };
    /** The projector drawn by Metal, this side's counts (lib/metalProjector.ts, PLAN 13-native-1b). Grid: wall/canvas pixel dimensions (no solver grid). */
    __cgMetalProjector?: () => import('./metalProjector').MetalTapStats;
    /** The film sense (hooks/useFilmSense.ts): whether it runs, the video it reads, and its reading, for `npm run myvideo`. No grid (audio/film energy scalar). */
    __cgFilmSense?: () => { enabled: boolean; src: string | null; ready: boolean; energy: number };

    // ── The show and the desks (App's hooks in `src/app/`, most in `useCheckHooks.ts`; `?debug`) ──

    /** The tempo the show is following now, or null. No grid. */
    chromaglassTempo?: () => unknown;
    /** Patch the Wall's output (projector) config. No solver grid (output pixel/wall geometry). */
    chromaglassOutput?: (patch: Partial<OutputConfig>) => void;
    /** Cue a look as the desk would (it fades in on the next Go). No grid. */
    chromaglassApplyPreset?: (id: string) => void;
    /** Go to a look now, over `seconds` if given. No grid. */
    chromaglassGo?: (id: string, seconds?: number) => void;
    /** Fire a controller's "this was hit" signal by its key, as the MIDI handler does. No grid. */
    chromaglassTouch?: (key: string, value?: number) => void;
    /** Run any one-shot action by name (the list a pad, a phone or OSC reaches). No grid. */
    chromaglassAction?: (name: string) => void;
    /** Set settings on the running plate, and read them back. No solver grid (exposes `simResolution` setting, not the governed `gpuN`). */
    chromaglassSettings?: (patch?: Partial<VisualizerSettings>) => VisualizerSettings;
    /** The quality governor's state, or null before the plate is up. Grid: `rung.grid` reports the GPU solver grid `N`. */
    chromaglassGovernor?: () => unknown;
    /** Turn ambient mode on or off; returns whether it is on. No grid. */
    chromaglassAmbient?: (on?: boolean) => boolean;
    /** The patch sanitiser a saved look goes through (`lib/sanitizePatch`). No grid. */
    chromaglassSanitizePatch?: (patch: unknown) => unknown;
    /** Pick the hand's tool: one of the tools `activeTool` names in App. No grid. */
    chromaglassTool?: (tool: 'dropper' | 'blow' | 'spray' | 'splatter' | 'pour' | 'streak' | 'press' | 'finger' | 'magnet' | 'spin' | 'rings' | 'stirbar') => void;
    /** Pick the layer a tool lays on, 0 or 1. No grid. */
    chromaglassLayer?: (layer: number) => void;
    /** Pick the bottle a tool pours from. No grid. */
    chromaglassLiquid?: (id: string) => void;
    /** Recolour a bottle. No grid. */
    chromaglassLiquidColour?: (id: string, hex: string) => void;
    /** The bottles on the shelf, by id. No grid. */
    chromaglassBottles?: () => string[];
    /** Set a tool's Amount. No grid. */
    chromaglassToolAmount?: (tool: string, v: number) => void;
    /** Play a track from the shelf (the first when no `src` is given); returns the track. No grid. */
    chromaglassMusic?: (src?: string) => unknown;
    /** Where the song is on its road to the ear: the element, its audio graph, the ear (`app/soundDoor.ts`). No grid. */
    chromaglassSound?: () => {
      element: { t: number; d: number | 'endless' | null; paused: boolean; ended: boolean; muted: boolean; volume: number; error: number | null; ready: number } | null;
      road: { state: string; t: number; track: string | null; peak: number | null } | null;
      ear: { stream: string | null; same: boolean | null; context: { state: string; t: number } | null };
    };
    /** The song shows the show knows. No grid. */
    chromaglassSongs?: () => unknown;
    /** Start a song's show; returns its status. No grid. */
    chromaglassSongStart?: (id: string, opts?: { skip?: string[]; duration?: number }) => unknown;
    /** The song show for a title and artist, if there is one. No grid. */
    chromaglassSongFor?: (title: string, artist: string) => unknown;
    /** Stop the song's show. No grid. */
    chromaglassSongStop?: () => void;
    /** Pour rows of text onto the plate. Grid: GPU solver grid (`N²`, via `pourInk`; falls back to CPU/logical `192²` without GPU `pourInk`). */
    chromaglassPourText?: (rows: { text: string; weight?: number }[], opts?: { colour?: string }) => unknown;
    /** Start the bench (`npm run bench`). Grid: steps the active GPU solver grid `N²`. */
    chromaglassBench?: (opts?: BenchOptions) => void;
    /** The wall's plate handle (the page's engine, or the worker's page side with `?engine=worker`), for checks that call its acts directly: `npm run engineworker` pours a picture, a video and the mark through it. No grid (the handle's own acts say theirs). */
    chromaglassWall?: () => import('../engine/handle').LiquidVisualizerHandle | null;
    /** The Preview copy's engine (`?debug`, only while the copy is up): the clears it has been handed, from the count it opened at, which `npm run draftwall` holds equal to the desk's (PLAN 50d-5b-3). Null until the first answer where the copy's engine is off the page (the Mac app's helper, 13-native-6c-2): a check polls. No grid. */
    chromaglassDraftDebug?: () => { clears: number } | null;
    /** The cast session as the show sees it. No grid. */
    chromaglassCastState?: () => unknown;
    /** What a render could leave running in the live show: fades and glides on the film's clock. No grid. */
    chromaglassRenderPending?: () => { lookFade: boolean; dimmerFade: boolean; glides: number };
    /** Render the loaded song (or the bytes given) to hashed frames, for `npm run render-app` and `npm run loopseam`; `toDisk` writes through the save picker instead of memory, for `npm run tvloops`. Grid: output pixels (`width × height`; steps the GPU solver grid `N²` and mirrors readbacks at logical `192²`). */
    chromaglassRender?: (o: { song?: ArrayBuffer; width: number; height: number; fps: number; seed: number; maxFrames?: number; loop?: { seconds: number; crossfade?: boolean; startSec?: number }; toDisk?: boolean; hashFrames?: boolean; raw?: boolean }) => Promise<unknown>;
    /** The last `chromaglassRender`'s file as bytes, kept so a film too long for one base64 string (`raw: true`, `npm run sitefilms`) is read back in slices. No grid (encoded video bytes). */
    chromaglassRenderBytes?: Uint8Array | null;
    /** The pads held now on the phone's channel, the one the phone's grid and the remote's `pad-hold` play (`app/usePadHits.ts`): each hold's note, tool and squeeze, so `npm run remotemix` can see a remote's press and lift land on the display's side with no GPU (PLAN 30c-1). No grid. */
    chromaglassPadHolds?: () => { note: number; tool: string; squeeze: number }[];
    /** The MIDI input and the gamepad as the desk sees them. No grid. */
    chromaglassInputs?: () => unknown;

    // ── Set by a check, read by the app (no solver grid) ──

    /** An array a check puts here to have every level a take writes pushed onto it (`src/app/useRowFades.ts`, `traceFade`); nothing is kept when it is absent. No grid. */
    __cgFadeLog?: unknown[];
    /** The licence key's public key, swapped for a test pair by the licence checks (`lib/licenseKey.ts`). No grid. */
    __cgTestLicensePublicKey?: JsonWebKey;
    /** Where the Android app's Open in Chrome hands the show's address instead of Chrome, so a check can read it (`lib/appLink.ts`, `openInChrome`; `npm run controller`). No grid. */
    __cgOpenExternal?: (url: string) => void;
    /** Stands in for the phone apps' camera: the text a scanned code says, or null for a cancel (`lib/appLink.ts`, `scanLaptopCode`; `npm run controller`, part scan). No grid. */
    __cgScan?: () => Promise<string | null>;
    /** Stands in for the native `TvNear` plugin on the TV-ear page (`lib/tvNear.ts`, `components/phone/PhoneTvEar.tsx`). Also shows the entry outside the phone app. No grid. */
    __tvNear?: import('./tvNear').TvNearPlugin;

    // ── Elsewhere (the file and its gate on each line; no solver grid unless noted) ──

    /** The cast window's own report (components/CastDisplay.tsx, `?debug`). Grid: cast canvas pixel dimensions (no solver grid). */
    chromaglassCast?: () => unknown;
    /** Arm a fault in the named panel guard, or disarm with null (components/PanelGuard.tsx, `?debug`). No grid. */
    chromaglassPanelFault?: (name: string | null) => void;
    /** The panel guards now mounted (components/PanelGuard.tsx, `?debug`). No grid. */
    chromaglassPanels?: () => string[];
    /** The hex-to-colour cache's size, a lookup, and a membership test (constants.ts, PLAN 14n; always). No grid. */
    chromaglassHexCacheSize?: () => number;
    chromaglassHexToRgb?: (hex: string) => { r: number; g: number; b: number };
    chromaglassHexCacheHas?: (hex: string) => boolean;
    /** Fail a named pipeline's build, and clear those failures (gpu/kit.ts, S17; always). No grid. */
    chromaglassFailPipeline?: (name: string) => void;
    chromaglassResetFailures?: () => void;
    /** The show's seed, as `?seed=` would set it from a fresh load (lib/rng.ts; always). No grid. */
    __cgSeed?: number;
    /** The opening's record: what it waited on and why it left (lib/intro.ts; always). No grid. */
    __cgIntro?: unknown;
    /** Ask for the app's modules once the landing page has loaded (the page's preload script, vite.config.ts; main.tsx calls it). No grid. */
    __cgPreloadApp?: () => void;
  }
}

export {};
