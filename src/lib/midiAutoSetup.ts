/**
 * What the native Mac app does by itself when an APC40 mkII is plugged in.
 *
 * The owner asked whether MIDI comes on when the controller is connected. It
 * did not: MIDI is off until Turn MIDI on is pressed, and the APC40's layout is
 * a second press, Set up the APC40 mkII. In a browser that is right, since
 * asking for Web MIDI puts a permission prompt in front of somebody who may own
 * no controller. The native app has no such prompt (its Web MIDI is its own,
 * mac/.../Resources/midi.js over CoreMIDI), and a controller plugged into the
 * show machine is there to be played, so both presses are made for them.
 *
 * Two answers are never overridden. MIDI switched off by hand stays off. A
 * mapping that holds anything stays as it is, so learned controls are never
 * replaced by the factory layout. And the layout is put on once: a map cleared
 * afterwards stays cleared when the controller comes back, which is what the
 * mark is for.
 *
 * The APC40 alone: it is the controller that was asked about, and the one the
 * show is played on. Every other known controller still offers its button.
 */
import type { FactoryMapId } from './midi.ts';

/** Where the app writes down that it has seen the controller and settled its map. */
export const MIDI_AUTO_MARK = 'chromaglass-midi-auto-setup';

export interface MidiAutoSetup {
  /** Press Turn MIDI on. */
  enable: boolean;
  /** The factory layout to load, or none. */
  load: FactoryMapId | null;
  /** The controller was seen and MIDI is wanted: write the mark down. */
  seen: boolean;
  /**
   * The first time only: send the pad lights to the APC40 by name. With both
   * ports on their defaults, useMidi's Auto output is whichever the Mac lists
   * first (an IAC bus, a synth, another controller), which was tolerable while
   * a person pressed the button and could see the pads stay dark, and is not
   * when nobody pressed anything. Once only, so Auto chosen afterwards stays.
   */
  aim: boolean;
}

/**
 * How many controls the mapping holds, counting a stored one that cannot be
 * read as holding something. `loadMidiMap` answers null for that and the app
 * starts empty, so by the map in use alone the factory layout would be saved
 * over a mapping that is still on disk.
 */
export function heldBindings(stored: string | null, inUse: number): number {
  if (inUse > 0 || stored === null) return inUse;
  try {
    const list = (JSON.parse(stored) as { bindings?: unknown }).bindings;
    return Array.isArray(list) ? list.length : 1;
  } catch {
    return 1;
  }
}

export function midiAutoSetup(now: {
  /** The factory layout each connected input matches (`factoryFor`). */
  factories: (FactoryMapId | null)[];
  /** The stored MIDI switch: '1' on, '0' switched off by hand, null never touched. */
  stored: string | null;
  /** How many controls the map in use holds. */
  bindings: number;
  /** The mark: an APC40 has been here before. */
  done: boolean;
}): MidiAutoSetup {
  if (now.stored === '0' || !now.factories.includes('apc40-mk2')) return { enable: false, load: null, seen: false, aim: false };
  return { enable: now.stored !== '1', load: !now.done && now.bindings === 0 ? 'apc40-mk2' : null, seen: true, aim: !now.done };
}
