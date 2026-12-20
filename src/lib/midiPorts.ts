/**
 * The MIDI ports a performer chose, kept so they are still chosen in another app
 * (PLAN 13-native-3d, Gate A row 31).
 *
 * What was wrong. The choice was saved as the port's id alone. An id is the host's
 * own: Chromium makes a hash for each port, and the native Mac app's Web MIDI
 * (mac's midi.js over CoreMIDI) gives CoreMIDI's unique id. So the store a
 * performer carries from the Electron app to the native one, or a show kit taken
 * to another Mac, named a port that host had never heard of. The input was then
 * wired to nothing (`input.id === want` matched no port, so the controller was
 * deaf) and the lights went to no output, and nothing said why: the picker showed
 * a value that was not in its list.
 *
 * What is kept now. The port's name rides beside its id (`inputName`,
 * `outputName`). A name is the device's own ("APC40 mkII") and is the same in
 * both hosts, which is why the show kit's list already called these "port names".
 * `settlePorts` is the one rule, run whenever the list of ports is read:
 *
 *   - the saved id is among the ports: it stays, and the name is written down
 *     from the port (so an app that saved only ids learns the names the first
 *     time it runs with the controller plugged in, before any hand-over);
 *   - the saved id is not among them, and exactly one port carries the saved
 *     name: that port's id is taken, once. After it the id matches and the first
 *     rule holds, so nothing is looked up by name again;
 *   - no port carries the name (the controller is unplugged) or two do (two of
 *     the same controller, which a name cannot tell apart): nothing changes. A
 *     guess here would light the wrong controller in the middle of a set, and
 *     the choice is found when the controller comes back.
 *
 * The id still wins over the name when both are there: a performer with two
 * identical controllers who chose the second keeps the second in the app that
 * knows its id.
 *
 * Pure, so `npm run midiports` holds it to known answers in node and then to the
 * app itself with a made Web MIDI under two sets of ids.
 */

/** A choice that is not a port: every input, the output that matches, no output. */
const NOT_A_PORT = new Set(['all', 'auto', 'off']);

export interface SavedPorts {
  /** `'all'`, or the input's id in this host. */
  input: string;
  /** `'auto'`, `'off'`, or the output's id in this host. */
  output: string;
  /** The chosen input's name, the same in every host. Absent for `'all'`. */
  inputName?: string;
  /** The chosen output's name. Absent for `'auto'` and `'off'`. */
  outputName?: string;
}

export interface PortListing { id: string; name: string }

export const DEFAULT_PORTS: SavedPorts = { input: 'all', output: 'auto' };

/**
 * The stored string read as a choice. Anything that is not the shape written
 * here (an older store, a kit from a newer build, a hand-edited value) falls
 * back field by field, never throws: MIDI must still start.
 */
export function readSavedPorts(text: string | null | undefined): SavedPorts {
  let raw: unknown = null;
  try { raw = text ? JSON.parse(text) : null; } catch { raw = null; }
  const o = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const str = (v: unknown) => (typeof v === 'string' && v.length > 0 ? v : undefined);
  const out: SavedPorts = { input: str(o.input) ?? DEFAULT_PORTS.input, output: str(o.output) ?? DEFAULT_PORTS.output };
  const inName = str(o.inputName), outName = str(o.outputName);
  if (inName && !NOT_A_PORT.has(out.input)) out.inputName = inName;
  if (outName && !NOT_A_PORT.has(out.output)) out.outputName = outName;
  return out;
}

/** One side of the rule above: the id and name to keep, given this host's ports. */
function settleSide(id: string, name: string | undefined, ports: readonly PortListing[]): { id: string; name: string | undefined } {
  if (NOT_A_PORT.has(id)) return { id, name: undefined };
  const here = ports.find(p => p.id === id);
  // A port with no name is listed under its id (useMidi's `p.name ?? p.id`); an id is
  // not worth keeping as a name, since no other host will list a port under it.
  if (here) return { id, name: here.name && here.name !== here.id ? here.name : name };
  if (!name) return { id, name };
  const same = ports.filter(p => p.name === name);
  return same.length === 1 ? { id: same[0].id, name } : { id, name };
}

/**
 * The saved choice settled against the ports this host lists. Returns the object
 * it was given when nothing changes, so a caller can tell by identity whether
 * there is anything to save.
 */
export function settlePorts(saved: SavedPorts, inputs: readonly PortListing[], outputs: readonly PortListing[]): SavedPorts {
  const i = settleSide(saved.input, saved.inputName, inputs);
  const o = settleSide(saved.output, saved.outputName, outputs);
  if (i.id === saved.input && i.name === saved.inputName && o.id === saved.output && o.name === saved.outputName) return saved;
  const next: SavedPorts = { input: i.id, output: o.id };
  if (i.name) next.inputName = i.name;
  if (o.name) next.outputName = o.name;
  return next;
}

/**
 * A choice made by hand (the picker, the owner's assistant) laid over the saved
 * one. The side that was chosen drops its old name: the new id is the performer's
 * word, and an old name left beside an id this host does not list would take the
 * choice back to the old port at the next settle.
 */
export function withChosenPorts(saved: SavedPorts, chosen: Partial<Pick<SavedPorts, 'input' | 'output'>>): SavedPorts {
  const next: SavedPorts = { ...saved };
  if (chosen.input !== undefined && chosen.input !== saved.input) { next.input = chosen.input; delete next.inputName; }
  if (chosen.output !== undefined && chosen.output !== saved.output) { next.output = chosen.output; delete next.outputName; }
  return next;
}
