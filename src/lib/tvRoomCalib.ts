/**
 * 10-second living-room microphone calibration for Phone TV Ear (`PhoneTvEar.tsx`,
 * `tvEarListen.ts`) — shared math with ChromaGlass Lamp CG-L1 so quiet apartments
 * and loud party rooms drive TV visuals with identical punch.
 *
 * Two phases:
 *   1. Quiet Floor (`0 – 3.5 s`): robust median + MAD ambient room floor so a
 *      single cough or door click never skews the noise gate.
 *   2. Speaker Balance (`3.5 – 10.0 s`): measures median bass / mid / treble energy
 *      during normal playback to compute room gain (`0.45..2.5×`) and gentle
 *      spectral tilt correction (`0.60..1.85×` per band).
 *
 * Pure and zero-dependency so Node checks and browsers share one implementation.
 */

import type { TvEarReading } from './tvEar.mjs';

export const TV_CALIB_DURATION_MS = 10_000;
export const TV_CALIB_QUIET_RATIO = 0.35;

const STORAGE_KEY = 'chromaglass:tv-ear-calib:v1';

export interface RoomCalibrationProfile {
  calibratedAt: number;
  noiseFloor: number;
  inputGain: number;
  bandEq: {
    bass: number;
    mid: number;
    treble: number;
  };
  summary: string;
}

export interface RoomCalibrationSample {
  level: number;
  bass: number;
  mid: number;
  treble: number;
}

function clamp(v: number, lo: number, hi: number): number {
  return Number.isFinite(v) ? Math.max(lo, Math.min(hi, v)) : lo;
}

function round2(v: number): number {
  return Math.round(v * 100) / 100;
}

function round3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

function median(values: readonly number[]): number {
  if (values.length === 0) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = sorted.length >> 1;
  return sorted.length % 2 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) * 0.5;
}

function mad(values: readonly number[], med = median(values)): number {
  if (values.length === 0) return 0;
  return median(values.map((v) => Math.abs(v - med)));
}

/**
 * Derive a room calibration profile from Phase 1 (quiet floor) and Phase 2
 * (normal-volume speaker playback) meter readings.
 */
export function computeRoomCalibration(
  quietSamples: readonly RoomCalibrationSample[],
  musicSamples: readonly RoomCalibrationSample[],
): RoomCalibrationProfile {
  const qLevels = quietSamples.map((s) => clamp(s.level, 0, 1));
  const qMed = median(qLevels);
  const qMad = mad(qLevels, qMed);
  const noiseFloor = round3(clamp(qMed + Math.max(0.015, qMad * 2.5), 0.02, 0.35));

  const active = musicSamples.filter((s) => clamp(s.level, 0, 1) > noiseFloor + 0.02);
  const basis = active.length >= 4 ? active : musicSamples;

  if (basis.length === 0) {
    return {
      calibratedAt: Date.now(),
      noiseFloor,
      inputGain: 1.0,
      bandEq: { bass: 1.0, mid: 1.0, treble: 1.0 },
      summary: `Floor ${Math.round(noiseFloor * 100)}% · Neutral EQ`,
    };
  }

  const mLevels = basis.map((s) => Math.max(0, clamp(s.level, 0, 1) - noiseFloor * 0.85));
  const mBass = basis.map((s) => Math.max(0, clamp(s.bass, 0, 1) - noiseFloor * 0.65));
  const mMid = basis.map((s) => Math.max(0, clamp(s.mid, 0, 1) - noiseFloor * 0.65));
  const mTreble = basis.map((s) => Math.max(0, clamp(s.treble, 0, 1) - noiseFloor * 0.65));

  const medLevel = Math.max(0.04, median(mLevels));
  const inputGain = round2(clamp(0.48 / medLevel, 0.45, 2.5));

  const bMed = Math.max(0.02, median(mBass));
  const mMed = Math.max(0.02, median(mMid));
  const tMed = Math.max(0.02, median(mTreble));
  const meanBand = (bMed + mMed + tMed) / 3;
  const tilt = (val: number) => round2(clamp(Math.pow(meanBand / val, 0.65), 0.6, 1.85));

  const bandEq = {
    bass: tilt(bMed),
    mid: tilt(mMed),
    treble: tilt(tMed),
  };

  const roomTag = inputGain >= 1.35
    ? 'Quiet room'
    : inputGain <= 0.78
      ? 'Loud room'
      : 'Balanced room';
  const summary = `${roomTag} · Floor ${Math.round(noiseFloor * 100)}% · Gain ${inputGain.toFixed(2)}× · B ${bandEq.bass.toFixed(2)} / M ${bandEq.mid.toFixed(2)} / T ${bandEq.treble.toFixed(2)}`;

  return {
    calibratedAt: Date.now(),
    noiseFloor,
    inputGain,
    bandEq,
    summary,
  };
}

/**
 * Shape a raw `Ear.measure()` reading with a saved room calibration profile.
 * Returns the original reading untouched when no profile is active.
 */
export function applyRoomCalibration(
  reading: TvEarReading,
  profile: RoomCalibrationProfile | null | undefined,
): TvEarReading {
  if (!profile) return reading;

  const floor = clamp(profile.noiseFloor, 0, 0.45);
  const gain = clamp(profile.inputGain, 0.35, 3.0);
  const eqB = clamp(profile.bandEq?.bass ?? 1, 0.5, 2.0);
  const eqM = clamp(profile.bandEq?.mid ?? 1, 0.5, 2.0);
  const eqT = clamp(profile.bandEq?.treble ?? 1, 0.5, 2.0);

  const rawLevel = clamp(reading.level, 0, 1);
  const gateDenom = Math.max(0.15, 1 - floor);
  const gatedLevel = rawLevel <= floor ? 0 : (rawLevel - floor) / gateDenom;
  const level = clamp(gatedLevel * gain, 0, 1);

  if (level <= 0.001) {
    return { level: 0, bass: 0, mid: 0, treble: 0, hit: 0 };
  }

  const bandGate = floor * 0.72;
  const shape = (v: number, mult: number) => {
    const raw = clamp(v, 0, 1);
    const g = raw <= bandGate ? 0 : (raw - bandGate) / Math.max(0.15, 1 - bandGate);
    return clamp(g * gain * mult, 0, 1);
  };

  return {
    level,
    bass: shape(reading.bass, eqB),
    mid: shape(reading.mid, eqM),
    treble: shape(reading.treble, eqT),
    hit: clamp(clamp(reading.hit, 0, 1) * Math.sqrt(gain * eqB), 0, 1),
  };
}

export function loadRoomCalibration(): RoomCalibrationProfile | null {
  try {
    if (typeof localStorage === 'undefined') return null;
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<RoomCalibrationProfile>;
    if (
      typeof parsed.noiseFloor !== 'number'
      || typeof parsed.inputGain !== 'number'
      || !parsed.bandEq
      || typeof parsed.bandEq.bass !== 'number'
    ) {
      return null;
    }
    return {
      calibratedAt: Number(parsed.calibratedAt) || 0,
      noiseFloor: clamp(parsed.noiseFloor, 0, 0.45),
      inputGain: clamp(parsed.inputGain, 0.35, 3.0),
      bandEq: {
        bass: clamp(parsed.bandEq.bass, 0.5, 2.0),
        mid: clamp(parsed.bandEq.mid, 0.5, 2.0),
        treble: clamp(parsed.bandEq.treble, 0.5, 2.0),
      },
      summary: typeof parsed.summary === 'string' && parsed.summary ? parsed.summary : 'Calibrated',
    };
  } catch {
    return null;
  }
}

export function saveRoomCalibration(profile: RoomCalibrationProfile): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(profile));
    }
  } catch {
    /* storage blocked or full */
  }
}

export function clearRoomCalibration(): void {
  try {
    if (typeof localStorage !== 'undefined') {
      localStorage.removeItem(STORAGE_KEY);
    }
  } catch {
    /* storage blocked */
  }
}
