import { useCallback, useEffect, useRef, useState } from 'react';
import { hearMacTake, macEngineDoor } from '../components/plateMac';
import { recordLine, STILL_LINE, fileName } from '../engine/macTake';

/*
 * Record and still under the Metal plate (PLAN 13-native-9b).
 *
 * What was reported: with View → Plate Drawn by Metal on (the default since
 * 13-native-6b), the wall is drawn by the app's Dawn helper into an IOSurface
 * under a transparent page, and the page's own canvas holds nothing. The
 * Record button still handed that empty canvas to MediaRecorder, so a take
 * made on the Metal plate was a black film of the right length, and there was
 * no way at all to save a still of the wall. The app had both halves ready
 * since 13-native-9a (DawnPlate.swift `record` and `still`: VideoToolbox
 * HEVC HLG from the helper's own surfaces, and the helper's grab as a PNG);
 * nothing on the page asked for them.
 *
 * So while the wall plays on the app's door (`macEngineDoor()` is not null:
 * exactly the condition under which the page's canvas is empty), Record posts
 * the app's `record` line instead of starting the page's recorder, and the
 * still button posts `still`. The app writes both to the show's folder (the
 * one chosen in Settings, else Downloads) and answers on the same door; the
 * answers are taken out of the engine's stream in `plateMac.ts` and reach
 * this hook through `hearMacTake`. Once the app takes the plate back (its
 * helper ended), the door reads as shut, the page draws its own canvas
 * again, and Record goes back to the page's recorder with no other change.
 *
 * The state is the app's word, not a guess: `recording` turns on only when
 * the app says a take began, and off when it says one ended, so a press the
 * app refused (no surface yet, a folder it cannot write) never shows a clock
 * running over nothing. The clock itself is the page's, one tick a second
 * from the answer, as the page's recorder counts its own.
 */

export interface MacTakeFile {
  filename: string;
  seconds: number;
  sizeBytes: number;
  /** HEVC Main10 HLG (the wall's half-float surfaces), else H.264 SDR. */
  hdr: boolean;
  /** The take has a sound track. */
  sound: boolean;
}

export interface MacStill { filename: string; width: number; height: number }

export interface MacTake {
  /** The wall plays on the app's door now, so Record and still go to the app. */
  door: boolean;
  recording: boolean;
  seconds: number;
  last: MacTakeFile | null;
  lastStill: MacStill | null;
  /** The app's last refusal, in its words, until the next press. */
  error: string | null;
  /** Start or end the app's take; `sound` is the Record panel's "Sound in the video". */
  toggle(sound: boolean): void;
  /** Ask the app for a still of the wall. False when there is no door to ask. */
  still(): boolean;
}

export function useMacTake(): MacTake {
  /*
   * The door can open after the first render (the app adds it before the
   * page's scripts run, but the plate mounts later) and shuts for good on a
   * take-back, so it is read at each press and on a slow poll for the panel's
   * sake, not held from the first render. A second's poll costs one property
   * read; the event for the take-back alone would miss a door that opens.
   */
  const [door, setDoor] = useState(() => !!macEngineDoor());
  useEffect(() => {
    const id = setInterval(() => setDoor(!!macEngineDoor()), 1000);
    return () => clearInterval(id);
  }, []);
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [last, setLast] = useState<MacTakeFile | null>(null);
  const [lastStill, setLastStill] = useState<MacStill | null>(null);
  const [error, setError] = useState<string | null>(null);
  const startedAt = useRef(0);
  const soundAsked = useRef(true);

  useEffect(() => hearMacTake((m) => {
    if (m.type === 'recording') {
      startedAt.current = performance.now();
      setSeconds(0);
      setRecording(true);
      setError(null);
    } else if (m.type === 'recorded') {
      setRecording(false);
      if (m.error && !m.path) { setError(m.error); return; }
      // A take that never got a frame is cancelled by the app (SurfaceRecorder `finish`):
      // its path names no file, so it is a refusal, not a take to list.
      if (m.appended === 0 || m.status === 'cancelled') { setError(m.error ?? 'the take got no frames'); return; }
      setLast({
        filename: fileName(m.path),
        seconds: Math.round(m.takeSeconds ?? (performance.now() - startedAt.current) / 1000),
        sizeBytes: m.bytes ?? 0,
        hdr: !!m.hdr,
        // The app reports whether the file has a sound track; an app from
        // before that field is taken at the press's word.
        sound: m.audio?.track ?? soundAsked.current,
      });
      if (m.error) setError(m.error);
    } else if (m.type === 'still') {
      if (m.error || !m.path) { setError(m.error ?? 'no still was written'); return; }
      setLastStill({ filename: fileName(m.path), width: m.width ?? 0, height: m.height ?? 0 });
      setError(null);
    }
  }), []);

  useEffect(() => {
    if (!recording) return;
    const id = setInterval(() => setSeconds(Math.floor((performance.now() - startedAt.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, [recording]);

  const toggle = useCallback((sound: boolean) => {
    const d = macEngineDoor();
    if (!d) return;
    soundAsked.current = sound;
    setError(null);
    d.post(recordLine(!recording, sound));
  }, [recording]);

  const still = useCallback(() => {
    const d = macEngineDoor();
    if (!d) return false;
    setError(null);
    d.post(STILL_LINE);
    return true;
  }, []);

  return { door, recording, seconds, last, lastStill, error, toggle, still };
}
