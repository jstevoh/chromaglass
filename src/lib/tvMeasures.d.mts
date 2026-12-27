import type { TvEarReading } from './tvEar.mjs';

export const VERSION: number;
export const BYTES: number;
export const PER_SECOND: number;

export class Sender {
  hear(m: TvEarReading): void;
  packet(): Uint8Array;
}

export class Receiver {
  open(p: Uint8Array): TvEarReading | null;
}
