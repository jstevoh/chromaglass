/**
 * MIDI Polyphonic Expression (MPE) tracker (PLAN 54x-5).
 *
 * Seaboard, Push 3, LinnStrument, and Osmose allocate each held finger to its
 * own MIDI member channel (ch 2–15 in Lower Zone, or ch 15 down in Upper Zone)
 * so per-note Pitch Bend (`0xe0`), Channel Pressure (`0xd0`), and Timbre /
 * Slide (`CC 74`) bend, press, and glide each liquid voice independently.
 *
 * Pure zero-dependency TypeScript so Node checks and `useMidi` share one state
 * machine. Recognizes standard MPE Configuration Message (MCM: RPN 00 06 via
 * CC 101=0, CC 100=6, CC 6=<memberCount>) on channel 0 (Lower Zone) or channel
 * 15 (Upper Zone), and also auto-detects MPE member channels when pitch bend or
 * CC 74 arrives alongside held voices.
 */

export const MPE_SLIDE_CC = 74;
export const MPE_DEFAULT_BEND_SEMITONES = 48;

export interface MpeChannelState {
  active: boolean;
  pitch: number;
  /** Pitch bend in semitones (`-bendRange .. +bendRange`). */
  bendSemitones: number;
  /** Per-channel aftertouch pressure (`0..1`). */
  pressure: number;
  /** Per-channel Y-axis timbre / slide (`0..1`, neutral `0.5`). */
  slide: number;
}

export interface MpeZone {
  masterChannel: 0 | 15;
  memberCount: number;
  bendRange: number;
}

export class MpeTracker {
  lowerZone: MpeZone = { masterChannel: 0, memberCount: 0, bendRange: MPE_DEFAULT_BEND_SEMITONES };
  upperZone: MpeZone = { masterChannel: 15, memberCount: 0, bendRange: MPE_DEFAULT_BEND_SEMITONES };
  private readonly rpnMsb = new Int16Array(16).fill(-1);
  private readonly rpnLsb = new Int16Array(16).fill(-1);
  private readonly channels: MpeChannelState[] = Array.from({ length: 16 }, () => ({
    active: false, pitch: 60, bendSemitones: 0, pressure: 0, slide: 0.5,
  }));

  /** True if `channel` (0..15) is a member of an active MPE Lower or Upper Zone. */
  isMemberChannel(channel: number): boolean {
    const ch = channel & 15;
    if (this.lowerZone.memberCount > 0 && ch >= 1 && ch <= this.lowerZone.memberCount) return true;
    if (this.upperZone.memberCount > 0 && ch <= 14 && ch >= 15 - this.upperZone.memberCount) return true;
    return false;
  }

  /** Master channel owning `channel` if it is a member of an active zone, else null. */
  masterFor(channel: number): 0 | 15 | null {
    const ch = channel & 15;
    if (this.lowerZone.memberCount > 0 && ch >= 1 && ch <= this.lowerZone.memberCount) return 0;
    if (this.upperZone.memberCount > 0 && ch <= 14 && ch >= 15 - this.upperZone.memberCount) return 15;
    return null;
  }

  bendRangeFor(channel: number): number {
    const ch = channel & 15;
    if (this.upperZone.memberCount > 0 && ch <= 14 && ch >= 15 - this.upperZone.memberCount) {
      return this.upperZone.bendRange;
    }
    return this.lowerZone.bendRange;
  }

  noteOn(channel: number, pitch: number): void {
    const c = this.channels[channel & 15];
    c.active = true;
    c.pitch = pitch & 0x7f;
  }

  noteOff(channel: number, pitch: number): void {
    const c = this.channels[channel & 15];
    if (c.pitch === (pitch & 0x7f)) {
      c.active = false;
      c.pressure = 0;
    }
  }

  /** Apply 14-bit MIDI pitch bend (`0..16383`, centre `8192`) and return bend in semitones. */
  pitchBend(channel: number, raw14: number): number {
    const ch = channel & 15;
    const norm = Math.max(-1, Math.min(1, (raw14 - 8192) / 8192));
    const semi = norm * this.bendRangeFor(ch);
    this.channels[ch].bendSemitones = semi;
    return semi;
  }

  /** Apply 7-bit channel pressure (`0..127`) and return normalized `0..1`. */
  pressure(channel: number, val7: number): number {
    const ch = channel & 15;
    const p = Math.max(0, Math.min(1, val7 / 127));
    this.channels[ch].pressure = p;
    return p;
  }

  /**
   * Observe a CC message: handles MPE Configuration Message (RPN 00 06) and
   * RPN 00 00 (pitch bend sensitivity), plus CC 74 Slide.
   * Returns `'slide'` if CC 74 updated a channel, `'zone'` if MPE zone config changed, else `null`.
   */
  cc(channel: number, number: number, value: number): 'slide' | 'zone' | null {
    const ch = channel & 15;
    if (number === 101) { this.rpnMsb[ch] = value; return null; }
    if (number === 100) { this.rpnLsb[ch] = value; return null; }
    if (number === 6 && this.rpnMsb[ch] === 0 && this.rpnLsb[ch] === 6) {
      const count = Math.max(0, Math.min(15, value));
      if (ch === 0) {
        this.lowerZone.memberCount = count;
        if (count === 15) this.upperZone.memberCount = 0;
        else if (this.lowerZone.memberCount + this.upperZone.memberCount > 14) {
          this.upperZone.memberCount = Math.max(0, 14 - count);
        }
        return 'zone';
      }
      if (ch === 15) {
        this.upperZone.memberCount = count;
        if (count === 15) this.lowerZone.memberCount = 0;
        else if (this.lowerZone.memberCount + this.upperZone.memberCount > 14) {
          this.lowerZone.memberCount = Math.max(0, 14 - count);
        }
        return 'zone';
      }
    }
    if (number === 6 && this.rpnMsb[ch] === 0 && this.rpnLsb[ch] === 0) {
      const semi = Math.max(1, Math.min(96, value));
      if (ch === 15 || this.masterFor(ch) === 15) this.upperZone.bendRange = semi;
      else this.lowerZone.bendRange = semi;
      return 'zone';
    }
    if (number === MPE_SLIDE_CC) {
      this.channels[ch].slide = Math.max(0, Math.min(1, value / 127));
      return 'slide';
    }
    return null;
  }

  readChannel(channel: number): Readonly<MpeChannelState> {
    return this.channels[channel & 15];
  }

  reset(): void {
    this.lowerZone.memberCount = 0;
    this.upperZone.memberCount = 0;
    this.lowerZone.bendRange = MPE_DEFAULT_BEND_SEMITONES;
    this.upperZone.bendRange = MPE_DEFAULT_BEND_SEMITONES;
    this.rpnMsb.fill(-1);
    this.rpnLsb.fill(-1);
    for (const c of this.channels) {
      c.active = false; c.pitch = 60; c.bendSemitones = 0; c.pressure = 0; c.slide = 0.5;
    }
  }
}

export function createMpeTracker(): MpeTracker {
  return new MpeTracker();
}
