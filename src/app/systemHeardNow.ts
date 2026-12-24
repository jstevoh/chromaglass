/**
 * Whether the Mac app's System audio has heard anything, held where the Sound
 * panel and the phone's sound sheet can both read it (PLAN.md 13-native-3a).
 *
 * Why a holder here rather than a prop, as app/soundNow.ts and app/earNow.ts:
 * the one who knows is `useSoundSource` (it starts the tap and lets it go), the
 * ones who say it are `SoundPanel` and the phone's sheet, and between them is
 * App(), which is over its size ceiling and may not grow (`npm run sizes`).
 * So the hook starts a watcher here, the watcher asks the app's bridge and
 * publishes what the rule in lib/systemHeard.ts makes of the answer, and the
 * notice (components/SystemSoundNote.tsx) reads it with `useSystemHeard`.
 *
 * The watcher asks every two seconds, not every frame: the answer is a count
 * the app keeps anyway, the question crosses the bridge (a message to the app
 * and one back), and what is being decided is "five seconds of nothing", for
 * which two seconds is fine grain. Once the tap has heard a sample the silence
 * notice can never come back in that run of the app (the loudest sample is
 * kept, not a level), so it asks five times less often from then on, and only
 * for a problem: a change of output device restarts the tap, which can fail
 * (headphones pulled, nothing left to play through) or clear an earlier one.
 * A published notice is the same object until its kind or its words change, so
 * a panel that reads it is not drawn again every two seconds for a count of
 * seconds nobody is shown.
 */
import { useSyncExternalStore } from 'react';
import { readSystemHeard, systemHeardNotice, type SystemHeardNotice } from '../lib/systemHeard';

/** How often the watcher asks the app for the tap's count, until it has heard a sample. */
export const SYSTEM_HEARD_ASK_MS = 2000;
/** And after: only a problem is left to find. */
export const SYSTEM_HEARD_SLOW_MS = 10000;

let now: SystemHeardNotice | null = null;
const listeners = new Set<() => void>();

function publish(next: SystemHeardNotice | null): void {
  const same = next === now
    || (!!next && !!now && next.kind === now.kind
      && (next.kind !== 'problem' || next.problem === (now as { problem?: string }).problem));
  if (same) return;
  now = next;
  for (const fn of listeners) fn();
}

function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/** The notice to show, or null when there is nothing to say. */
export function useSystemHeard(): SystemHeardNotice | null {
  return useSyncExternalStore(subscribe, () => now, () => null);
}

/**
 * Watch the tap from now until the returned function is called, which also
 * takes the notice down (the source was changed or let go). `ask` is the
 * bridge's `systemAudioStats`. An answer of nothing (the Electron app, which
 * has no tap to count) says nothing and ends the asking, since nothing this
 * watcher could say would ever follow. A question the app fails to answer is
 * a different thing: the check's review found that one failed call took a true
 * notice down and ended the watching until the source was chosen again, so a
 * performer whose tap was refused lost the only words that said why. A failed
 * ask now leaves the page as it is and is asked again at the slow rate.
 */
export function watchSystemHeard(ask: () => Promise<unknown>): () => void {
  const began = performance.now();
  let done = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const once = async () => {
    let answer: unknown = null;
    let failed = false;
    try { answer = await ask(); } catch { failed = true; }
    if (done) return;
    if (failed) { timer = setTimeout(once, SYSTEM_HEARD_SLOW_MS); return; }
    const count = readSystemHeard(answer);
    publish(systemHeardNotice(count, (performance.now() - began) / 1000));
    // No count at all (the Electron app, which has no tap): nothing this
    // watcher could ever say, so it stops asking.
    if (!count) return;
    timer = setTimeout(once, count.peak > 0 ? SYSTEM_HEARD_SLOW_MS : SYSTEM_HEARD_ASK_MS);
  };
  timer = setTimeout(once, SYSTEM_HEARD_ASK_MS);
  return () => {
    done = true;
    if (timer !== null) clearTimeout(timer);
    publish(null);
  };
}

/**
 * The opener for the pane the silence notice names, or null where there is
 * none (PLAN.md 13-native-3a-3). The notice's words send a person through
 * System Settings, Privacy & Security and a dozen rows to "Screen & System
 * Audio Recording"; the native app can open that pane in one press
 * (`openSystemAudioSettings`, ShowHost.swift). Read off the bridge at the
 * press, not kept, as `useSoundSource` reads `systemAudioStats`, so a native
 * app from before the member, the Electron app (whose member answers false and
 * never shows the notice) and the site all leave the words to stand alone.
 */
export function systemAudioSettingsOpener(): (() => Promise<unknown>) | null {
  if (typeof window === 'undefined') return null;
  const native = (window as unknown as {
    __CHROMAGLASS_NATIVE__?: { openSystemAudioSettings?: () => Promise<unknown> };
  }).__CHROMAGLASS_NATIVE__;
  const open = native?.openSystemAudioSettings;
  return typeof open === 'function' ? () => open.call(native) : null;
}
