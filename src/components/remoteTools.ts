import { VORTEX_ON_HOLD } from '../lib/vortexHold';

/**
 * The phone remote's pad tools, named and ordered to match the phone layout
 * (`PhoneStage.tsx`) and the desks (`desk/tools.ts`).
 *
 * `drop` stays `'drop'` on the wire (`remoteProtocol.ts`) while its label is
 * `'Drop'` and its pictogram maps to `ToolGlyph`'s `'dropper'`.
 */
export type PadTool =
  | 'drop'
  | 'spray'
  | 'splatter'
  | 'pour'
  | 'streak'
  | 'blow'
  | 'press'
  | 'finger'
  | 'magnet'
  | 'spin'
  | 'rings'
  | 'stirbar';

export interface RemoteToolDef {
  id: PadTool;
  label: string;
  hint: string;
  prompt: string;
  lays: boolean;
}

const ALL_REMOTE_TOOLS: readonly RemoteToolDef[] = [
  { id: 'drop',     label: 'Drop',   hint: 'tap · drag',  prompt: 'tap or drag to drop dye',                                  lays: true },
  { id: 'spray',    label: 'Spray',  hint: 'tap · drag',  prompt: 'tap or drag to spray mist',                                lays: true },
  { id: 'splatter', label: 'Splat',  hint: 'tap · drag',  prompt: 'tap or drag to splatter drops',                            lays: true },
  { id: 'pour',     label: 'Pour',   hint: 'drag',        prompt: 'tap or drag to pour a pool',                               lays: true },
  { id: 'streak',   label: 'Streak', hint: 'drag',        prompt: 'drag to streak dye across the plate',                      lays: true },
  { id: 'blow',     label: 'Blow',   hint: 'drag',        prompt: 'drag to blow air across the plate',                        lays: false },
  { id: 'press',    label: 'Press',  hint: 'hold',        prompt: 'hold to press the glass: the dye spreads in a ring',       lays: false },
  { id: 'finger',   label: 'Finger', hint: 'stir',        prompt: 'drag to stir through the liquid',                          lays: false },
  { id: 'magnet',   label: 'Magnet', hint: 'hold · drag', prompt: 'hold or drag to pull ferrofluid',                          lays: false },
  { id: 'spin',     label: 'Spin',   hint: 'turn',        prompt: 'drag round the middle to turn the dish; hold still to stop it', lays: false },
  { id: 'rings',    label: 'Rings',  hint: 'tap · flick', prompt: 'tap or flick to fire a ring into the liquid',              lays: false },
  { id: 'stirbar',  label: 'Stir bar', hint: 'hold',      prompt: 'hold to spin a stir bar under the glass: the dye folds round it', lays: false },
];

/** Active remote tools: Rings stays out while Vortex Rings is on hold (`lib/vortexHold.ts`). */
export const REMOTE_TOOLS: readonly RemoteToolDef[] = VORTEX_ON_HOLD
  ? ALL_REMOTE_TOOLS.filter(t => t.id !== 'rings')
  : ALL_REMOTE_TOOLS;

export function isLayingPadTool(tool: PadTool): boolean {
  return tool === 'drop' || tool === 'spray' || tool === 'splatter' || tool === 'pour' || tool === 'streak';
}

export function toolGlyphId(tool: PadTool): string {
  return tool === 'drop' ? 'dropper' : tool;
}

export function padToolPrompt(tool: PadTool): string {
  return ALL_REMOTE_TOOLS.find(t => t.id === tool)?.prompt ?? 'tap or drag to drop dye';
}
