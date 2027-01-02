/*
  The good files `npm run strangerfile` spoils (PLAN 61b-1): one of each part a
  shared file is made of, with every field it can carry filled in. A field added
  to a reader goes in here, and every hostile value the check has is tried in it
  from that day.
*/
import { DEFAULT_SETTINGS } from '../src/types.ts';
import { PRESET_FORMAT, PRESET_VERSION } from '../src/lib/userPresets.ts';

export const song = { title: 'A Song', artist: 'A Band', isrc: 'USRC17607839', durationSec: 200 };
export const cord = {
  source: 'hits', feature: 'kickHit', setting: 'areaPress', depth: 0.5, layer: 1, area: 2, mode: 'gate', gain: 2, band: [60, 200],
  threshold: 0.4, attack: 0.1, release: 0.3, size: 0.4, volume: 0.5, drops: 3, wander: 0.2, bottle: 1, masters: ['audioImpact'], role: 'press', liquid: 'oil',
};
export const look = (id, name, more = {}) => ({
  format: PRESET_FORMAT, version: PRESET_VERSION, id, name, description: 'What it is.', createdAt: '2026-01-01T00:00:00.000Z',
  settings: { ...DEFAULT_SETTINGS, spinRpm: 3, sceneMappings: [cord, { feature: 'motion', setting: 'glow', depth: 0.2 }] },
  contract: [0, 2], injectStyles: ['drop', 'pour'], liquids: ['oil'], song, fromPreset: 'classic', ...more,
});
export const made = { id: 'blue-hour', version: '1.2', by: 'A. Maker', about: 'For slow songs.', terms: 'Play it.' };
export const addons = ['dye-works.slow-swirl', 'b.c'];
export const stage = (n, more = {}) => ({
  id: `st-${n}`, name: `Stage ${n}`, seconds: 30, advance: 'section', advanceSection: { section: 'chorus', nth: 2 }, presetId: 'user-b',
  settings: { glow: 0.4, kaleidoscope: 4, pacing: 0.5 }, paletteSize: 3, paletteLead: 1, macro: true, transition: 4, pace: { endDark: true, moments: ['pour'] }, ...more,
});
export const sequence = (id, name, more = {}) => ({ id, name, description: 'How it goes.', loop: true, stages: [stage(1), stage(2)], builtIn: false, song, ...more });
export const actions = [
  { id: 'a1', when: { at: 'start' }, what: { do: 'title' } },
  { id: 'a2', when: { at: 'time', sec: 60 }, what: { do: 'look', look: { kind: 'saved', id: 'user-c', name: 'C' }, fade: 4 } },
  { id: 'a3', when: { at: 'section', section: 'chorus', nth: 2, beatsAhead: 2 }, what: { do: 'zoom', zoom: 4, over: 3 } },
  { id: 'a4', when: { at: 'kick', every: 4 }, what: { do: 'kaleidoscope', folds: 6 } },
  { id: 'a5', when: { at: 'before-end', sec: 6 }, what: { do: 'blackout', over: 4 } },
  { id: 'a6', when: { at: 'last-beat', beatsAhead: 2 }, what: { do: 'lights-up', over: 4 } },
  { id: 'a7', when: { at: 'last-beat' }, what: { do: 'set', key: 'globalSpeed', value: 0.1, over: 2 } },
  { id: 'a8', when: { at: 'start' }, what: { do: 'pour', color: '#4da3ff', amount: 0.6, x: 0.2, y: 0.3, wall: true } },
  { id: 'a9', when: { at: 'start' }, what: { do: 'logo', beats: 8 } },
];
