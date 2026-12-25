/**
 * The native app's half of src/lib/midiAutoSetup.ts: watch the Mac's ports and
 * make the two presses when an APC40 mkII is there, at launch or plugged in
 * later.
 */
import { useEffect, useRef } from 'react';
import { factoryFor, MIDI_MAP_KEY, type FactoryMapId, type MidiMap } from '../lib/midi';
import { heldBindings, MIDI_AUTO_MARK, midiAutoSetup } from '../lib/midiAutoSetup';
import type { SavedPorts } from '../lib/midiPorts';

interface MidiSwitches {
  enable: () => void;
  loadFactory: (which: FactoryMapId) => void;
  map: MidiMap;
  enabled: boolean;
  ports: SavedPorts;
  choosePorts: (next: { output: string }) => void;
}

/** useMidi's stored switch (its `ENABLED_KEY`). Read as written, since "never touched" and "off" differ here. */
const SWITCH_KEY = 'chromaglass-midi-enabled';

export function useMidiAutoSetup(midi: MidiSwitches): void {
  const now = useRef(midi);
  now.current = midi;
  useEffect(() => {
    // The native app alone. `__cgNativeMidi` is what its midi.js hangs on the
    // window; a browser and the Electron app have their own Web MIDI, where
    // asking unbidden can prompt.
    if (!(window as unknown as { __cgNativeMidi?: unknown }).__cgNativeMidi) return;
    const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
    // Switched off by hand: not even the ports are asked for.
    if (read(SWITCH_KEY) === '0') return;
    let access: MIDIAccess | null = null;
    let gone = false;
    const look = () => {
      if (gone || !access) return;
      const step = midiAutoSetup({
        factories: [...access.inputs.values()].map((p) => factoryFor(p.name)?.id ?? null),
        stored: read(SWITCH_KEY),
        bindings: heldBindings(read(MIDI_MAP_KEY), now.current.map.bindings.length),
        done: read(MIDI_AUTO_MARK) === '1',
      });
      if (!step.seen) return;
      try { localStorage.setItem(MIDI_AUTO_MARK, '1'); } catch { /* private */ }
      if (step.load) now.current.loadFactory(step.load);
      const { ports, choosePorts } = now.current;
      if (step.aim && ports.input === 'all' && ports.output === 'auto') {
        const out = [...access.outputs.values()].find((p) => factoryFor(p.name)?.id === 'apc40-mk2');
        if (out) choosePorts({ output: out.id });
      }
      if (step.enable) now.current.enable();
    };
    navigator.requestMIDIAccess({ sysex: false }).then((a) => {
      if (gone) return;
      access = a;
      // A listener, not `onstatechange`: the app's midi.js hands every asker the
      // same object, and useMidi owns that property.
      a.addEventListener('statechange', look);
      look();
    }, () => { /* no CoreMIDI: the Turn MIDI on button reports why */ });
    return () => { gone = true; access?.removeEventListener('statechange', look); };
    // Again when the switch moves: off at launch and pressed on by hand is "on by
    // hand and never set up", and should not wait for the next launch.
  }, [midi.enabled]);
}
