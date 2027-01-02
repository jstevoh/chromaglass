/**
 * OSCQuery 1.0 server schema & query resolver (PLAN 54x-5).
 *
 * Exposes ChromaGlass's live OSC address space over HTTP+JSON so VDMX, vvvv,
 * TouchDesigner, Chataigne, and Vezer can discover every `/chromaglass/...`
 * setting, action, gesture, and output automatically (`GET /oscquery`,
 * `GET /chromaglass/...`, `GET /?HOST_INFO`, and Bonjour `_oscjson._tcp.local`).
 *
 * Pure zero-dependency module (`server/README.md`). Never exposes secrets,
 * show keys, or licence keys.
 */

export const OSCQUERY_PATH = '/oscquery';
const OSC_ROOT = '/chromaglass';

const ACCESS = { NONE: 0, READ: 1, WRITE: 2, READWRITE: 3 };

/** Standard OSCQuery HOST_INFO payload (OSCQuery Proposal v1.0). */
export function oscQueryHostInfo({
  name = 'ChromaGlass',
  oscIp = '127.0.0.1',
  oscPort = 9000,
} = {}) {
  return {
    NAME: name,
    OSC_IP: oscIp,
    OSC_PORT: oscPort > 0 ? oscPort : 0,
    OSC_TRANSPORT: 'UDP',
    EXTENSIONS: {
      ACCESS: true,
      VALUE: true,
      RANGE: true,
      DESCRIPTION: true,
      TAGS: false,
      CRITICAL: false,
      CLIPMODE: false,
      UNIT: false,
      LISTEN: false,
      PATH_CHANGED: false,
    },
  };
}

// Server code may not import from src/, so each learnable setting's min/max
// mirrors `LEARNABLE_SETTINGS` in `src/lib/midi.ts` (held equal by
// `npm run reviewfaults`). The five entries outside `LEARNABLE_SETTINGS`
// (`turbulence`, `saturation`, `evolveSpeed`, `oilBeads`, `blackout`) keep
// their existing 0..1 bounds under PLAN 63-rev-oscdead.
const SETTING_NODES = [
  ['audioImpact', 0, 1, 'Sound Drive: how strongly the music drives the plate'],
  ['gooeyEffect', 0, 1, 'Viscosity / gooeyness of the fluid'],
  ['globalSpeed', 0, 0.3, 'Overall simulation speed'],
  ['turbulence', 0, 1, 'Flow turbulence and eddy curl'],
  ['dyeBudget', 0.1, 1.2, 'How much dye stays on the plate'],
  ['saturation', 0, 1, 'Colour saturation'],
  ['dimmer', 0, 1, 'Master wall dimmer (0 = dark, 1 = full)'],
  ['plateRock', 0, 3, 'Dish tilt/rock intensity'],
  ['beatSqueeze', 0, 1, 'Beat squeeze pulse strength'],
  ['evolveSpeed', 0, 1, 'Automatic look evolution pace'],
  ['hueJourney', 0, 30, 'Palette hue drift'],
  ['bubbles', 0, 1, 'Trapped-air bubbles'],
  ['oilBeads', 0, 1, 'Oil beads on the liquid surface'],
  ['iridescence', 0, 1, 'Thin-film soap iridescence'],
  ['edgeRelief', 0, 1, 'Meniscus edge relief'],
  ['macroZoom', 1, 2, 'Closeup zoom'],
  ['slosh', 0, 1, 'Dish slosh momentum'],
  ['blackout', 0, 1, 'Master blackout (0 = live, 1 = black)'],
];

const ACTION_NODES = [
  'seed', 'clear', 'drain', 'lucky', 'play', 'pause',
  'automate-on', 'automate-off', 'overlays-on', 'overlays-off',
  'seq-play', 'seq-pause', 'seq-next', 'seq-prev', 'seq-stop',
  'preset-next', 'preset-prev', 'blackout-toggle', 'record-toggle',
];

function node(fullPath, opts = {}) {
  return { FULL_PATH: fullPath, ...opts };
}

/** Build the full OSCQuery root tree for ChromaGlass's OSC 1.0 address space. */
export function oscQueryTree({ liveValues = {} } = {}) {
  const settingContents = {};
  for (const [key, min, max, desc] of SETTING_NODES) {
    const val = typeof liveValues[key] === 'number' && Number.isFinite(liveValues[key]) ? liveValues[key] : 0;
    settingContents[key] = node(`/chromaglass/setting/${key}`, {
      TYPE: 'f',
      ACCESS: ACCESS.WRITE,
      RANGE: [{ MIN: min, MAX: max }],
      VALUE: [val],
      DESCRIPTION: desc,
    });
  }

  const actionContents = {};
  for (const act of ACTION_NODES) {
    actionContents[act] = node(`/chromaglass/action/${act}`, {
      TYPE: 'N',
      ACCESS: ACCESS.WRITE,
      DESCRIPTION: `Trigger ChromaGlass action: ${act}`,
    });
  }

  const xyAmount = (path, desc) => node(path, {
    TYPE: 'fff',
    ACCESS: ACCESS.WRITE,
    RANGE: [{ MIN: 0, MAX: 1 }, { MIN: 0, MAX: 1 }, { MIN: 0, MAX: 1 }],
    DESCRIPTION: desc,
  });

  const outContents = {
    colour: node('/chromaglass/out/colour', { TYPE: 'fff', ACCESS: ACCESS.READ, RANGE: [{ MIN: 0, MAX: 1 }, { MIN: 0, MAX: 1 }, { MIN: 0, MAX: 1 }], DESCRIPTION: 'Dominant plate RGB (0..1)' }),
    sound: node('/chromaglass/out/sound', { TYPE: 'ffff', ACCESS: ACCESS.READ, DESCRIPTION: 'Audio level, bass, kick, snare' }),
    bpm: node('/chromaglass/out/bpm', { TYPE: 'f', ACCESS: ACCESS.READ, RANGE: [{ MIN: 0, MAX: 300 }], DESCRIPTION: 'Current show tempo in BPM' }),
    beat: node('/chromaglass/out/beat', { TYPE: 'i', ACCESS: ACCESS.READ, RANGE: [{ MIN: 0, MAX: 1 }], DESCRIPTION: 'Beat pulse (1 on beat, 0 off)' }),
  };

  return node('/', {
    DESCRIPTION: 'ChromaGlass liquid light show OSC namespace',
    CONTENTS: {
      chromaglass: node('/chromaglass', {
        DESCRIPTION: 'ChromaGlass root container',
        CONTENTS: {
          setting: node('/chromaglass/setting', { DESCRIPTION: 'Continuous show settings', CONTENTS: settingContents }),
          action: node('/chromaglass/action', { DESCRIPTION: 'One-shot show actions', CONTENTS: actionContents }),
          preset: node('/chromaglass/preset', { TYPE: 's', ACCESS: ACCESS.WRITE, DESCRIPTION: 'Cue a look preset by id' }),
          blow: xyAmount('/chromaglass/blow', 'Blow air across the plate at (x, y, amount)'),
          drop: xyAmount('/chromaglass/drop', 'Drop dye onto the plate at (x, y, amount)'),
          press: xyAmount('/chromaglass/press', 'Press the top glass at (x, y, amount)'),
          wall: node('/chromaglass/wall', {
            DESCRIPTION: 'Gestures in wall/projector coordinates',
            CONTENTS: {
              blow: xyAmount('/chromaglass/wall/blow', 'Blow air in wall coordinates (x, y, amount)'),
              drop: xyAmount('/chromaglass/wall/drop', 'Drop dye in wall coordinates (x, y, amount)'),
              press: xyAmount('/chromaglass/wall/press', 'Press glass in wall coordinates (x, y, amount)'),
            },
          }),
          tilt: node('/chromaglass/tilt', {
            TYPE: 'ff',
            ACCESS: ACCESS.WRITE,
            RANGE: [{ MIN: -1, MAX: 1 }, { MIN: -1, MAX: 1 }],
            DESCRIPTION: 'Rock the plate (x, y in -1..1)',
          }),
          dye: node('/chromaglass/dye', { TYPE: 's', ACCESS: ACCESS.WRITE, DESCRIPTION: 'Select dropper hex colour (#rrggbb)' }),
          out: node('/chromaglass/out', { DESCRIPTION: 'Live show telemetry outputs (OSC out)', CONTENTS: outContents }),
        },
      }),
    },
  });
}

const ATTRIBUTE_KEYS = new Set(['VALUE', 'TYPE', 'ACCESS', 'RANGE', 'DESCRIPTION', 'FULL_PATH']);

/**
 * Resolve an OSCQuery HTTP request (`pathname` + `searchParams`) against the
 * ChromaGlass tree. Returns `{ status, body }` or `null` if the path is not an
 * OSCQuery request.
 */
export function oscQueryRespond(url, { name = 'ChromaGlass', oscIp = '127.0.0.1', oscPort = 9000, liveValues = {} } = {}) {
  const rawPath = url.pathname || '/';
  const hasHostInfo = url.searchParams.has('HOST_INFO');
  const isRootHostInfo = (rawPath === '/' || rawPath === OSCQUERY_PATH) && hasHostInfo;
  if (isRootHostInfo) {
    return { status: 200, body: oscQueryHostInfo({ name, oscIp, oscPort }) };
  }
  let subPath;
  if (rawPath === OSCQUERY_PATH || rawPath.startsWith(`${OSCQUERY_PATH}/`)) {
    subPath = rawPath.slice(OSCQUERY_PATH.length) || '/';
  } else if (rawPath === OSC_ROOT || rawPath.startsWith(`${OSC_ROOT}/`)) {
    // OSCQuery clients ask for a node at its own OSC address as well as under
    // `/oscquery`; match `/chromaglass` and `/chromaglass/...` exactly so
    // look-alike paths and web assets (e.g. `/chromaglass-icon.png`) stay null.
    subPath = rawPath;
  } else {
    return null;
  }
  const root = oscQueryTree({ liveValues });
  const parts = subPath.split('/').filter(Boolean);
  let cur = root;
  for (const part of parts) {
    if (!cur?.CONTENTS || !Object.prototype.hasOwnProperty.call(cur.CONTENTS, part)) {
      return { status: 404, body: { error: `Unknown OSCQuery path: ${subPath}` } };
    }
    cur = cur.CONTENTS[part];
  }

  // Attribute query (e.g. `?VALUE`, `?RANGE`, `?TYPE`, `?ACCESS`, `?DESCRIPTION`).
  for (const key of url.searchParams.keys()) {
    const up = key.toUpperCase();
    if (ATTRIBUTE_KEYS.has(up)) {
      if (cur[up] === undefined) return { status: 204, body: null };
      return { status: 200, body: { [up]: cur[up] } };
    }
  }
  return { status: 200, body: cur };
}

/**
 * Who the description is answered for (PLAN 63-rev-oscdoor). A review of the week
 * found it was given to every caller, with a header that let any web page read
 * it: the machine's name, its address on the network and the whole address
 * space, whether or not OSC In was on, and through the tunnel as well, where
 * `/remote-info.json` beside it withholds the same name. The programs this is
 * for (VDMX, vvvv, TouchDesigner, Chataigne, a lighting desk's own software)
 * are not web pages: they ask from this machine or from the show's network,
 * by the address Bonjour gave them, and send no `Origin`. So the rule is the
 * OSC door's own, and a program that could not send the show an OSC message
 * is not told how to either.
 *
 * `door` is what the OSC In socket is doing for a Pro licence (`off`, `local`
 * or `network`; the server passes `off` for any other tier, since the socket
 * drops their packets). `loopback` and `near` say where the caller is (this
 * machine; a private address, by the same test the socket puts to a packet).
 * `forwarded` is set when the tunnel or a proxy carried the request, which
 * arrives from loopback and is nobody local. `host` must be a name this
 * machine goes by on its own network (`localhost`, an address, `<name>.local`
 * or one of `names`), which is what tells a page that pointed its own name at
 * this machine from a program that found it. `origin`, which only a web page
 * sends, must be this server's own. Pure, so `npm run oscdoor` can put every
 * caller to it without a network.
 */
export function oscQueryAnswers({ door, loopback = false, near = false, forwarded = false, host = '', origin, names = [] } = {}) {
  if (door !== 'local' && door !== 'network') return false;
  if (forwarded) return false;
  if (!loopback && !(door === 'network' && near)) return false;
  const bare = (h) => String(h ?? '').trim().toLowerCase().replace(/:\d+$/, '').replace(/^\[|\]$/g, '').replace(/\.$/, '');
  const at = bare(host);
  const own = at === '' || at === 'localhost' || /^\d+\.\d+\.\d+\.\d+$/.test(at) || at.includes(':') || at.endsWith('.local')
    || names.some((n) => n && (bare(n) === at || bare(n).split('.')[0] === at));
  if (!own) return false;
  if (origin !== undefined && String(origin).toLowerCase().replace(/^https?:\/\//, '') !== String(host ?? '').trim().toLowerCase()) return false;
  return true;
}
