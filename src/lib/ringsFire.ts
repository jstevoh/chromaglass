/**
 * The Vortex Rings look's Fire (PLAN 56-1b): a press of the desk's Fire
 * button, the phone's, a MIDI pad taught it or the remote's, asked of the
 * frame loop, which fires the rings on its next frame
 * (engine/frame/stepRings.ts). A press is a moment, not a setting: it is
 * never saved with a look, a take or a song, and loading a look fires
 * nothing (the look fires its own after a quiet spell, or on the kick).
 */
let asked = false;

/** Fire two rings head on at the next frame. */
export function askRingsFire(): void {
  asked = true;
}

/** Whether a fire was asked since the last frame took one; taking it clears it. */
export function takeRingsFire(): boolean {
  const was = asked;
  asked = false;
  return was;
}
