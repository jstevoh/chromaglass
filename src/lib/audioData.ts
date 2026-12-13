/**
 * The ear's reading as the plate reads it (PLAN 50d-5d): the shape the audio
 * hook (`hooks/useAudioAnalyzer.ts`) hands out every frame and the engine keeps
 * in `audioDataRef` and `hearingRef`. It moved here from the hook, word for word,
 * because the engine may not import from `hooks/` (it must run in a worker and in
 * the Mac helper, where there is no React), and a box whose type lived there
 * could not join the engine's state. The hook re-exports it, so every reader that
 * imported it from the hook reads the same type.
 */
import type { RoomCalibration } from './audioCalibration';
import type { AudioReading } from './audioFeatures';

export interface AudioData {
  /**
   * The bytes of the reading, in the ear's own buffers: the live ear hands out
   * the same two arrays every reading rather than a copy of each (two 512-byte
   * arrays a frame, nothing in the app reads them), so what is read from them
   * is the latest reading's, and a producer that must keep one copies it (the
   * song render's `SongTrack` does).
   */
  frequencyData: Uint8Array;
  timeDomainData: Uint8Array;
  volume: number;
  bass: number;
  mid: number;
  treble: number;
  energy: number;
  spectralCentroid: number;
  timbre: number;
  complexity: number;
  /**
   * How loud this passage of the music is against its loud passages, as an
   * amplitude, 0 to 1 (lib/soundLevels.ts, `Passage`): what the music's hands
   * on the plate are scaled by, so a breakdown is quieter on the plate too.
   * Absent from a producer that cannot hear it, and read as 1 there.
   */
  passage?: number;
  /** Room calibration state — null when auto-calibration is off. */
  calibration: RoomCalibration | null;
  /**
   * The animation frame this reading was taken on (its `requestAnimationFrame`
   * timestamp), when a frame took it; absent when the wall's ask or the tick
   * did, and on readings not from this ear. So `npm run renders` can ask
   * whether the plate drew each frame on that frame's own reading.
   */
  frameTs?: number;
  /**
   * The named sources, bands and their onsets for this frame
   * (`src/lib/audioFeatures.ts`). Raw, not trimmed by sensitivity or smoothed
   * like the fields above: each is already 0..1 against its own range, and a
   * binding that wants smoothing or a trim applies its own. An onset's `hit`
   * is true for the one analyser frame it landed on, and React may coalesce
   * that frame with the next; a consumer that must not miss a hit watches
   * `at` change instead. Optional because other producers of AudioData (the
   * cast display rebuilds one from the wire) have no spectrum to read it from.
   */
  features?: AudioReading | null;
}
