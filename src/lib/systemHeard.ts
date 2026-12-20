/**
 * Whether the Mac app's tap on the system's sound has heard anything, and what
 * the page should say when it has not (PLAN.md 13-native-3a, Gate A row 11).
 *
 * What was owed. macOS guards the system's sound behind its own permission
 * (System Settings, Privacy & Security, Screen & System Audio Recording, the
 * list headed "System Audio Recording Only"), and it never tells an app which
 * way the answer went: a tap that was refused is made, started and run like any
 * other, and delivers silence. The Electron app never met this, because its
 * System audio is Chromium's loopback, whose picker asks macOS and shows the
 * refusal itself. In the native app a performer who had said no (or had never
 * been asked: a build signed differently from the one they allowed) chose
 * System audio, played a song, and watched a plate that did not move, with
 * nothing on the page to say why. The ear's own "quiet" cannot say it either:
 * it means "no signal now", which is also every gap between songs.
 *
 * What the app can know is the tap's own count (`SystemSound.stats` in
 * `mac/Sources/ChromaGlassNative/SystemSound.swift`, asked through the bridge's
 * `systemAudioStats`): how many frames it has been handed and the loudest
 * sample among them, both kept for the app's whole run. Two readings of it
 * are worth words:
 *
 * - **A problem.** The tap could not be made or started, and said why (an old
 *   macOS with no tap, no output device, a format it does not read). The page
 *   repeats the reason: until now `sound.start()` answering false was dropped.
 * - **Silence.** The tap has run for `SILENT_AFTER_SEC` and its loudest sample
 *   is exactly zero. Exactly, not "below a floor": a tap that was allowed
 *   carries the output's real samples, and the quietest real sound (a
 *   notification, a video's room tone, dither) is not zero, while a refused
 *   tap's silence is digital zero. So one sample above zero, ever, proves the
 *   door is open, and the notice never comes back in that run however long
 *   the room then stays quiet.
 *
 * What it cannot know, and so does not claim: zeros for five seconds are also
 * what an allowed tap hears when nothing is playing on the Mac. The words
 * therefore say what was measured (nothing heard so far) and what to do if
 * something is playing, rather than "macOS refused". The seconds are the
 * larger of the tap's own frames over its rate and the time the page has been
 * asking: the frames are the better evidence (they are kept across a second
 * choosing of the source, so the notice is there at once), and the asking time
 * covers a tap whose callbacks never come at all, which is also hearing nothing.
 *
 * Pure, so `npm run systemheard` holds it to known answers in node before it
 * holds the page to them.
 */

/** The tap's count, as the bridge's `systemAudioStats` answers it. */
export interface SystemHeardCount {
  /** The tap was started and has not been stopped. */
  running: boolean;
  /** Why the tap could not be made or started; empty when it could. */
  problem: string;
  /** Frames the tap has been handed in this run of the app. */
  frames: number;
  /** The loudest sample among them, 0..1; exactly 0 when every one was zero. */
  peak: number;
  /** The tap's sample rate, 0 before it has a format. */
  sampleRate: number;
}

/** What the page says: the tap gave a reason, or it has heard nothing so far. */
export type SystemHeardNotice =
  | { kind: 'problem'; problem: string }
  | { kind: 'silent'; seconds: number };

/**
 * How long the tap hears nothing before the page speaks. Long enough that
 * choosing System audio a moment before pressing play on a song says nothing;
 * short enough that a performer who is checking the sound before a set is told
 * while still at the Sound panel.
 */
export const SILENT_AFTER_SEC = 5;

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : 0;
}

/**
 * The bridge's answer read into a count. Null when there is no count to read:
 * the Electron app's member answers null (it has no tap), and an answer of the
 * wrong shape is treated the same, since saying nothing is always safe here.
 */
export function readSystemHeard(answer: unknown): SystemHeardCount | null {
  if (!answer || typeof answer !== 'object') return null;
  const a = answer as Record<string, unknown>;
  if (typeof a.running !== 'boolean') return null;
  return {
    running: a.running,
    problem: typeof a.problem === 'string' ? a.problem.trim() : '',
    frames: num(a.frames),
    peak: num(a.peak),
    sampleRate: num(a.sampleRate),
  };
}

/**
 * What to say for a count, given how long the page has been asking (seconds).
 * Null is "nothing to say": no count, a tap that is not running and gave no
 * reason (the source was let go), a tap that has heard something, or one that
 * has not yet been silent for long enough.
 */
export function systemHeardNotice(count: SystemHeardCount | null, askedSec: number): SystemHeardNotice | null {
  if (!count) return null;
  if (count.problem) return { kind: 'problem', problem: count.problem };
  if (!count.running) return null;
  if (count.peak > 0) return null;
  const tapSec = count.sampleRate > 0 ? count.frames / count.sampleRate : 0;
  const seconds = Math.max(tapSec, num(askedSec));
  return seconds >= SILENT_AFTER_SEC ? { kind: 'silent', seconds } : null;
}

/**
 * The notice in words, one place for the desk and the phone. The steps name
 * the pane and the list as macOS 15 and 26 print them; choosing the source
 * again restarts the tap, and a tap that was refused when the app started may
 * need the app reopened before macOS lets it through.
 */
export function systemHeardWords(notice: SystemHeardNotice): string {
  if (notice.kind === 'problem') return `System audio is not listening: ${notice.problem}.`;
  return 'System audio has heard nothing so far. If something is playing on this Mac, macOS has not let ChromaGlass listen: '
    + 'open System Settings, Privacy & Security, Screen & System Audio Recording, and allow ChromaGlass under '
    + '"System Audio Recording Only". Then choose System audio again, or quit and reopen ChromaGlass.';
}
