export interface TvEarReading {
  level: number;
  bass: number;
  mid: number;
  treble: number;
  hit: number;
}

export class Ear {
  constructor(sampleRate: number, hop?: number);
  push(x: Float32Array): void;
  measure(): TvEarReading;
}
