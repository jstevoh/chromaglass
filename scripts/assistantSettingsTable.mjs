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

/**
 * Physical units the app does not store on `PIN_RANGE` itself, named by each
 * dial's desk label, help line, or `src/types.ts` comment (`docs/link.md`,
 * "The dials"). A new dial gets `switch` if its travel is 0..1 step 1, `steps`
 * if it has another `step`, and `level` otherwise unless listed here.
 */
const DIAL_UNITS = new Map(Object.entries({
  degrees: 'analyserAngle cellophaneAngle colorizerTurn cometAngle cutHue dropLight feedbackGlassTurn feedbackHue feedbackTurn glassSmearAngle moireAngle prismAngle rheinbergInner rheinbergOuter sideLightAngle sideLightHue soapFilmAngle soapFilmTilt tankHue tiltDirection vortexAngle vortexHueA vortexHueB',
  seconds: 'cameraShutter dryTime env1Attack env1Decay env2Attack env2Decay feedbackDelay glowRecharge macroHold',
  minutes: 'hueJourney',
  beats: 'spinBeats',
  bars: 'lfo1Bars lfo2Bars lfo3Bars lfo4Bars',
  'turns a minute': 'gelSpeed moireSpin spinRpm',
  hertz: 'faradayHz faradayHz2 faradayRock',
  millilitres: 'liquidMl',
  nanometres: 'soapFilmThin',
  millimetres: 'moireGap',
}).flatMap(([unit, keys]) => keys.split(' ').map((k) => [k, unit])));

function dialUnit(key, spec) {
  if (spec.min === 0 && spec.max === 1 && spec.step === 1) return 'switch';
  const named = DIAL_UNITS.get(key);
  if (named) return named;
  if (spec.step !== undefined) return 'steps';
  return 'level';
}

/**
 * The kit's table of dials a gadget may turn (PLAN 61a-5), shared by
 * `kitDialsText` (`kit/dials.json`) and `kitPasteText` (`kit/paste.md`) so the
 * JSON file and the pasted page can never disagree. Built from the same
 * `PIN_RANGE` and `roomKeys` (`server/assistant-room-keys.json`, which
 * `server/assistant.js`'s `ROOM_KEYS` reads) as `deviceDialsText`, plus
 * `DEFAULT_SETTINGS`, the desk label as `words`, and `unit` from
 * `docs/link.md`'s list.
 */
function kitDialEntries(mod, roomKeys) {
  const room = new Set(roomKeys);
  return [...mod.PIN_RANGE.keys()].filter((k) => !room.has(k)).sort().map((k) => {
    const spec = mod.PIN_RANGE.get(k);
    const entry = {
      words: spec.label,
      min: spec.min,
      max: spec.max,
      default: mod.DEFAULT_SETTINGS[k],
      ...(spec.step === undefined ? {} : { step: spec.step }),
      unit: dialUnit(k, spec),
    };
    return [k, entry];
  });
}

/**
 * The kit's table of dials a gadget may turn (PLAN 61a-5), as the text
 * `kit/dials.json` holds. One dial per line keeps the file compact (under the
 * 40 KB warning) and diffs readable.
 */
export function kitDialsText(mod, roomKeys) {
  const lines = kitDialEntries(mod, roomKeys).map(([k, entry]) => ` ${JSON.stringify(k)}: ${JSON.stringify(entry)}`);
  return `{\n${lines.join(',\n')}\n}\n`;
}

const PASTE_START = 'A gadget is anything on the same network';
const PASTE_END = '## Inside the laptop';

const PASTE_OPENING = `# Build a gadget for ChromaGlass

*Generated by the build from \`docs/link.md\` and the app's dial table, beside \`kit/dials.json\`. Do not edit this file by hand: change those sources and run \`npm run build\`.*

Give this whole page to an AI assistant when you want to build a gadget that listens to ChromaGlass or plays it over the local network (an LED strip, a box of knobs, a browser light). Building against the stand-in show is free and needs no licence; connecting to the real show needs a Home or Pro licence. If you share or sell what you make, read [MAKERS.md](MAKERS.md).

## What to tell the AI

Paste this page, then describe the gadget in a few plain lines: what hardware or language it runs on, whether it only listens (\`"wants": "listen"\`) or also plays (\`"wants": "play"\`), which \`feed\` or \`beat\` values it reads or which dials and gestures from the list at the bottom it sends, and how it should store the \`device-\` key it receives on first pairing.

- Example (listener): *"Using the ChromaGlass link page above, write a sketch that pairs with \`ws://192.168.1.20:3000/remote-ws\` (my laptop's address) as \`"Desk LED strip"\` (\`"wants": "listen"\`), keeps the \`device-\` key after pairing, shows \`colour\` times \`master\` from \`feed\`, and flashes briefly on \`beat\`, at most three times a second. On \`denied\`, do what the page's table says for that \`reason\`: some mean wait, some mean stop."*
- Example (player): *"Using the ChromaGlass link page above, write a program that pairs with \`"wants": "play"\`, sends \`spinRpm\` and \`oilTension\` together in one \`dial\` message with a \`glide\` when either knob moves, at most four messages a second, reads \`answer\`, and pauses a dial when refused for \`hand\`."*

## Try it against the stand-in show

The stand-in show, \`pretend.mjs\`, came in the same folder as this page: open a terminal in that folder and run \`node pretend.mjs\` (the page below calls it \`kit/pretend.mjs\`, from the folder above). It needs Node and nothing else: no packages, no licence, no live plate. Add \`--host 0.0.0.0\` so a board on your network can reach it (and let Node through the laptop's firewall if it asks), \`--port 3000\` to pick a port, \`--seed 7\` for a repeatable made-up song, or \`--mode listen\` to test being let in to listen only. Open \`http://127.0.0.1:3000/\` in a browser to watch the live song and see every dial the stand-in has been sent, by key and value. No hardware board has been tested against this page yet; prove your code against the stand-in show first, then test on your board and against a licensed show.

---`;

/**
 * The single page an outside builder pastes into an AI (PLAN 61a-9), as the
 * text `kit/paste.md` holds. Carries a plain opening, the public half of
 * `docs/link.md` word for word and in one piece, and every dial from
 * `kitDialEntries` with its key, desk label, range, default, unit, and step.
 * Fails loudly when either contract boundary mark is missing or out of order
 * so the build never writes half a page.
 */
export function kitPasteText(mod, roomKeys, linkDoc) {
  const from = linkDoc.indexOf(PASTE_START);
  if (from < 0) throw new Error(`kitPasteText: missing start mark "${PASTE_START}" in docs/link.md`);
  const to = linkDoc.indexOf(PASTE_END);
  if (to < 0) throw new Error(`kitPasteText: missing end mark "${PASTE_END}" in docs/link.md`);
  if (to <= from) throw new Error(`kitPasteText: end mark "${PASTE_END}" comes before start mark "${PASTE_START}" in docs/link.md`);
  const contract = linkDoc.slice(from, to).trim();
  const rows = kitDialEntries(mod, roomKeys).map(([k, entry]) => {
    const unit = entry.step === undefined ? entry.unit : `${entry.unit} (step ${entry.step})`;
    return `|\`${k}\`|${entry.words}|${entry.min} to ${entry.max}|${entry.default}|${unit}|`;
  });
  return [
    PASTE_OPENING,
    '',
    contract,
    '',
    '---',
    '',
    '## All dials',
    '',
    'Every dial a gadget may turn (the same list as `kit/dials.json`), sorted by key. Send the backticked key in `dial` and `read` messages.',
    '',
    '|Key|Name|Range|Default|Unit|',
    '|---|---|---|---|---|',
    ...rows,
    '',
  ].join('\n');
}
