/**
 * The assistant's table of each setting's travel and help line (PLAN 44c-3),
 * as the text `mcp/assistant-settings.json` holds.
 *
 * `mcp/chromaglass-mcp.js` is plain Node with no build step and cannot read
 * the app's TypeScript, so the build writes this table beside it and
 * `get_settings` answers from it. Two places make the table and they must
 * agree byte for byte: the build (`assistantSettings()` in `vite.config.ts`,
 * which rewrites the file whenever it differs) and `npm run assistantsettings`,
 * which fails when the committed file is not what the app's modules make now.
 * That second place is why this is its own module: a setting's range or help
 * line changed in a commit that never ran a build would leave the assistant
 * reading the old travel, and the only honest test of "the file matches the
 * app" is to make the file the same way and compare. So both call this one
 * function, and neither can drift from the other.
 *
 * `mod` is the app's own exports: `PIN_RANGE` (src/lib/deskPins.ts),
 * `LEARNABLE_SETTINGS` and `curveOf` (src/lib/midi.ts) and `helpFor`
 * (src/lib/controlHelp.ts). Keys are sorted so the file only changes when a
 * setting does; optional fields (step, a curve other than linear, learnable,
 * help) are left out rather than written as defaults, to keep the file small.
 */
export function assistantSettingsText(mod) {
  const learnable = new Set(mod.LEARNABLE_SETTINGS.map((s) => String(s.key)));
  const keys = [...mod.PIN_RANGE.keys()].sort();
  const table = {};
  for (const key of keys) {
    const spec = mod.PIN_RANGE.get(key);
    const entry = { label: spec.label, min: spec.min, max: spec.max };
    if (spec.step !== undefined) entry.step = spec.step;
    const curve = mod.curveOf(key);
    if (curve !== 1) entry.curve = curve;
    entry.section = spec.section;
    if (learnable.has(key)) entry.learnable = true;
    const help = mod.helpFor(key);
    if (help) entry.help = help;
    table[key] = entry;
  }
  return `${JSON.stringify(table, null, 1)}\n`;
}

/**
 * The dials a gadget may turn (PLAN 61a-2), as the text `server/device-dials.json`
 * holds: every pinnable setting but the room's, with its travel. A gadget is
 * told where the dial it turned will stop, so the show server has to know the
 * travel, and it can read neither the app's TypeScript nor `mcp/`, which the
 * Mac app does not carry. Made and compared exactly as the table above is, so
 * a setting added to the app is a gadget's to turn without anyone listing it,
 * and one added to `roomKeys` (server/assistant-room-keys.json) is not.
 */
export function deviceDialsText(mod, roomKeys) {
  const room = new Set(roomKeys);
  const lines = [...mod.PIN_RANGE.keys()].filter((k) => !room.has(k)).sort().map((k) => {
    const { min, max, step } = mod.PIN_RANGE.get(k);
    return ` ${JSON.stringify(k)}: ${JSON.stringify(step === undefined ? { min, max } : { min, max, step })}`;
  });
  return `{\n${lines.join(',\n')}\n}\n`;
}
