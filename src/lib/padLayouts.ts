/**
 * The APC40 mkII's grid, laid five ways (PLAN 30c, 51c-5).
 *
 * The owner, 2026-11-27: "can we also combine colors, liquids, and a tool
 * into rows in various ways?" A hit on the plate is three choices, a tool, a
 * liquid and a colour, and the grid has two directions. So each layout puts
 * two of the three on the grid, one down its five rows and one across its
 * eight columns, and puts the third on the row of Track Select buttons under
 * it, which picks it into the hand for every pad at once:
 *
 *   - **Tools × Colours**: a row per tool (Drip, Splatter, Pour, Spray, Press),
 *     a colour per column; Track Select picks the liquid. For playing one
 *     liquid with every hand.
 *   - **Liquids × Colours**: a row per liquid (Water, Oil, Alcohol, Syrup,
 *     Milk), a colour per column; Track Select picks the tool. For painting.
 *   - **Liquids × Tools**: a row per liquid, a tool per column (Drip to Stir);
 *     Track Select picks the colour. For playing the chemistry: the same
 *     colour as five liquids that behave five ways.
 *   - **Looks**: the grid as it was, looks from the top row down and the
 *     palette along the bottom.
 *   - **Projectors**: the top-left pad switches Decks on and off, the pad
 *     beside it shows which deck is dark, and the crossfader is lent to the
 *     A/B crossfade (PLAN 51c-5, 30c-5).
 *
 * A column is a lane on the wall as well (lib/padTarget.ts), left to right,
 * in every layout, so a hand moving along a row moves along the picture.
 * The colours across are a spectrum, red at the left to pink at the right,
 * so a row reads as a rainbow and a colour is found by where it sits.
 *
 * Only the grid and Track Select change for the first four layouts. A layout
 * that also borrows an off-grid control (Projectors lends the crossfader)
 * names it in `PAD_LAYOUT_BORROWS`: whatever the performer had bound there on
 * any bank is stashed inside the map (`MidiMap.stashed`) while the layout is
 * active, so stepping away — or reopening the app first — gives it back
 * untouched.
 */
import { apc40Mk2Map, type MidiBinding, type MidiMap, type MidiSource, type MidiTarget } from './midi.ts';
import { PAD_TOOLS, type PadTool } from './padTarget.ts';

export const PAD_LAYOUTS = ['looks', 'tools-colours', 'liquids-colours', 'liquids-tools', 'projectors'] as const;
export type PadLayout = typeof PAD_LAYOUTS[number];

export const PAD_LAYOUT_LABELS: Record<PadLayout, string> = {
  'looks': 'Looks',
  'tools-colours': 'Tools × Colours',
  'liquids-colours': 'Liquids × Colours',
  'liquids-tools': 'Liquids × Tools',
  'projectors': 'Projectors',
};

/** One line each, for the Grid layout buttons in Settings → Controller. */
export const PAD_LAYOUT_HELP: Record<PadLayout, string> = {
  'looks': 'The grid picks looks; the bottom row picks the colour.',
  'tools-colours': 'A row for each tool (Drip, Splatter, Pour, Spray, Press), a colour on each pad. Track Select picks the liquid.',
  'liquids-colours': 'A row for each liquid (Water, Oil, Alcohol, Syrup, Milk), a colour on each pad. Track Select picks the tool.',
  'liquids-tools': 'A row for each liquid, a tool on each pad (Drip to Stir). Track Select picks the colour.',
  'projectors': 'Pad 1 switches Decks on and off, Pad 2 shows which deck is dark, and the crossfader runs the A/B crossfade while this layout is up.',
};

/** The colours across the grid, left to right, as palette indices (constants.ts): Cherry Red, Orange, Yellow, Limpid Green, Icy Blue, Blue Cheer, Purple, Hot Pink. */
export const PAD_DYES = [3, 1, 0, 6, 7, 8, 10, 2] as const;
/**
 * The five liquids down the rows, top to bottom: the carrier, then the four
 * that behave most unlike it and each other in a thin dish: oil will not mix
 * and rises, alcohol mixes and rises and pushes the film away (Marangoni),
 * syrup mixes slowly and sinks, milk scatters the light.
 */
export const PAD_LIQUIDS = ['water', 'oil', 'alcohol', 'syrup', 'milk'] as const;
/** The liquids Track Select picks in Tools × Colours: the rows' five, then ink, soap and ferrofluid. */
export const HAND_LIQUIDS = [...PAD_LIQUIDS, 'ink', 'soap', 'ferrofluid'] as const;
/** The tools down Tools × Colours' rows, top to bottom. Press is the bottom row, nearest the hand. */
export const ROW_TOOLS: readonly PadTool[] = ['dropper', 'splatter', 'pour', 'spray', 'press'];

const ROWS = 5, COLS = 8;
/** APC40 mkII: the clip grid is notes 0–39 on channel 1, row 1 (the bottom) first; Track Select is note 51 on channels 1–8. */
const GRID_TOP = ROWS * COLS;
const TRACK_SELECT = 0x33;
/** APC40 mkII crossfader: CC 15 on channel 1 (0-indexed 0). */
const CROSSFADER: MidiSource = { kind: 'cc', channel: 0, number: 15 };

const sameSource = (a: MidiSource, b: MidiSource): boolean =>
  a.kind === b.kind && a.channel === b.channel && a.number === b.number;

/**
 * Off-grid sources each layout borrows while active (PLAN 30c-5). Every
 * existing binding on a borrowed source — on every bank — is stashed inside
 * `MidiMap.stashed` and restored verbatim when stepping to another layout.
 */
const PAD_LAYOUT_BORROWS: Record<PadLayout, readonly MidiSource[]> = {
  'looks': [],
  'tools-colours': [],
  'liquids-colours': [],
  'liquids-tools': [],
  'projectors': [CROSSFADER],
};

const note = (number: number, channel = 0): MidiSource => ({ kind: 'note', channel, number });
const bind = (source: MidiSource, target: MidiTarget): MidiBinding =>
  ({ id: `note:${source.channel}:${source.number}->${target.kind}`, source, target, mode: 'absolute' });
/** The pad `row` down from the top, `col` across from the left. */
const pad = (row: number, col: number) => note((ROWS - 1 - row) * COLS + col);

/** Whether a binding is on the part of the board a layout lays: the grid and Track Select. */
export const isGridBinding = (b: MidiBinding): boolean =>
  b.source.kind === 'note' && ((b.source.channel === 0 && b.source.number < GRID_TOP) || b.source.number === TRACK_SELECT);

/** The grid's, Track Select's, and any borrowed off-grid bindings for a layout. */
export function padLayoutBindings(layout: PadLayout, presetIds: string[]): MidiBinding[] {
  const b: MidiBinding[] = [];
  switch (layout) {
    case 'looks':
      return apc40Mk2Map(presetIds).bindings.filter(isGridBinding);
    case 'tools-colours':
      ROW_TOOLS.forEach((tool, row) => {
        for (let col = 0; col < COLS; col++) {
          b.push(bind(pad(row, col), tool === 'press' ? { kind: 'pad', tool, lane: col } : { kind: 'pad', tool, dye: PAD_DYES[col], lane: col }));
        }
      });
      HAND_LIQUIDS.forEach((liquid, ch) => b.push(bind(note(TRACK_SELECT, ch), { kind: 'hand', liquid })));
      return b;
    case 'liquids-colours':
      PAD_LIQUIDS.forEach((liquid, row) => {
        for (let col = 0; col < COLS; col++) b.push(bind(pad(row, col), { kind: 'pad', liquid, dye: PAD_DYES[col], lane: col }));
      });
      PAD_TOOLS.forEach((tool, ch) => b.push(bind(note(TRACK_SELECT, ch), { kind: 'hand', tool })));
      return b;
    case 'liquids-tools':
      PAD_LIQUIDS.forEach((liquid, row) => {
        PAD_TOOLS.forEach((tool, col) => b.push(bind(pad(row, col), { kind: 'pad', liquid, tool, lane: col })));
      });
      PAD_DYES.forEach((paletteIndex, ch) => b.push(bind(note(TRACK_SELECT, ch), { kind: 'dye', paletteIndex })));
      return b;
    case 'projectors':
      // Distinct id on the lent crossfader so soft takeover never mistakes it for Tilt or a learned job on CC 15.
      return [
        bind(pad(0, 0), { kind: 'setting', key: 'projDeck', min: 0, max: 1 }),
        {
          id: `layout:projectors:cc:${CROSSFADER.channel}:${CROSSFADER.number}->setting`,
          source: CROSSFADER,
          target: { kind: 'setting', key: 'projCross', min: 0, max: 1 },
          mode: 'absolute',
        },
      ];
  }
}

/**
 * The map with its grid laid out as `layout`: any off-grid bindings the
 * current layout borrowed are returned from `map.stashed` first (so laying
 * Projectors twice never stashes the lent binding), then any bindings on the
 * new layout's borrowed sources are stashed inside the returned map.
 */
export function withPadLayout(map: MidiMap, layout: PadLayout, presetIds: string[]): MidiMap {
  const current = padLayoutOf(map);
  const stashed = map.stashed ?? [];
  const returning = current ? PAD_LAYOUT_BORROWS[current] : [];
  const isReturned = (b: MidiBinding) =>
    returning.some(s => sameSource(b.source, s)) || stashed.some(s => sameSource(b.source, s.source));
  const restored: MidiBinding[] = [
    ...map.bindings.filter(b => !isGridBinding(b) && !isReturned(b)),
    ...stashed,
  ];
  const borrows = PAD_LAYOUT_BORROWS[layout];
  const isBorrowing = (b: MidiBinding) => borrows.some(s => sameSource(b.source, s));
  const nextStashed = borrows.length > 0 ? restored.filter(isBorrowing) : [];
  const kept = borrows.length > 0 ? restored.filter(b => !isBorrowing(b)) : restored;
  const next: MidiMap = { ...map, bindings: [...kept, ...padLayoutBindings(layout, presetIds)] };
  if (nextStashed.length > 0) next.stashed = nextStashed;
  else delete next.stashed;
  return next;
}

/** Which layout the grid is in, read off its top-left pad, or null for a grid laid by hand. */
export function padLayoutOf(map: MidiMap): PadLayout | null {
  const corner = map.bindings.find(b => b.source.kind === 'note' && b.source.channel === 0 && b.source.number === (ROWS - 1) * COLS && b.bank === undefined);
  const t = corner?.target;
  if (!t) return null;
  if (t.kind === 'preset') return 'looks';
  if (t.kind === 'setting' && t.key === 'projDeck') return 'projectors';
  if (t.kind !== 'pad') return null;
  if (t.tool && t.dye !== undefined) return 'tools-colours';
  if (t.liquid && t.dye !== undefined) return 'liquids-colours';
  if (t.liquid && t.tool) return 'liquids-tools';
  return null;
}

/** The layout `step` along from this one (round the five), or the first pad layout from a grid laid by hand. */
export function steppedLayout(current: PadLayout | null, step: 1 | -1): PadLayout {
  if (current === null) return 'tools-colours';
  const i = PAD_LAYOUTS.indexOf(current);
  return PAD_LAYOUTS[(i + step + PAD_LAYOUTS.length) % PAD_LAYOUTS.length];
}
