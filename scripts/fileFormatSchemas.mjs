/**
 * Generates the five shared-file JSON Schemas (`kit/formats/*.schema.json`) and
 * the dial-step table (`kit/formats/steps.json`) from the app's own modules
 * (PLAN 61b-2, `npm run filecheck`).
 *
 * The build calls `fileFormatSchemas(mod)` and `fileFormatSteps(mod)` inside
 * `vite.config.ts` (the same `assistantSettings()` plugin that writes
 * `kit/dials.json`), so a setting added to `DEFAULT_SETTINGS`, `PIN_RANGE` or
 * `sanitizePatch` reaches the schemas on the next build without anyone editing
 * a schema by hand. A second build produces the exact same bytes because every
 * property map is sorted and contains no timestamps or random values.
 *
 * Dial steps live in `steps.json` rather than in the schemas because JSON
 * Schema's `multipleOf` does binary floating-point arithmetic poorly (0.1 is
 * not an exact multiple of 0.01 there), and `kit/check.mjs` reads both the
 * schemas and `steps.json` so it needs no source imports and no packages.
 *
 * `mod` holds the app's own exports bundled by `vite.config.ts`:
 *   DEFAULT_SETTINGS, STOCK_TYPES, BLEND_MODES, MIX_BLENDS, LED_MODES,
 *   AUDIO_FEATURES, ON_NEW_SONG_MODES, VISCOSITY_MODES, MACRO_CAMERA_MODES,
 *   PLATE_SCALES, RENDER_STYLES, DEFAULT_LIQUID_TYPES, MUSIC_ROLES,
 *   PALETTE, PIN_RANGE, SETTING_TRAVEL, RIG_KEYS, SETUP_KEYS, isRoomKey,
 *   sanitizePatch, VALID_MOIRE_SHEETS, VALID_CUT_KINDS, VALID_SLIT_SHAPES,
 *   POUR_STYLES, AREA_BANDS, MAX_LOOK_DYES, MAX_LOOK_LIQUIDS, MAX_LOOK_AREAS,
 *   AREA_R_MIN, AREA_R_MAX, PALETTE_SIZE, AREA_TARGETS, CORD_MASTERS,
 *   HAND_VOLUME_MAX, PACE_MOMENTS, PRESET_VERSION, PRESET_FORMAT,
 *   SEQUENCE_FORMAT, SETLIST_FORMAT, SETLIST_VERSION, LIQUID_FORMAT,
 *   LIQUID_FORMAT_VERSION, BEHAVIOUR_PROPERTIES, DROP_RANGES, SHOWS_FILE_KIND,
 *   FILE_MOST, NAME_MOST, PROSE_MOST, ID_MOST, SONG_MOST, MOST
 */

const SCHEMA_DRAFT = 'https://json-schema.org/draft/2020-12/schema';

// Matches `strangerFile.ts`: single-line text rejects all C0/C1 controls, odd line
// breaks and bidi overrides; prose allows tab (0x09), LF (0x0a) and CR (0x0d).
const ONE_LINE_CHARS = '[^\\u0000-\\u001f\\u007f-\\u009f\\u2028\\u2029\\u202a-\\u202e\\u2066-\\u2069]';
const PROSE_CHARS = '[^\\u0000-\\u0008\\u000b\\u000c\\u000e-\\u001f\\u007f-\\u009f\\u2028\\u2029\\u202a-\\u202e\\u2066-\\u2069]';
const oneLinePattern = (min = 1) => `^(?!\\s)(?!.*\\s$)${ONE_LINE_CHARS}${min === 0 ? '*' : '+'}$`;
const prosePattern = () => `^${PROSE_CHARS}*$`;
const hexSettingPattern = '^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$';
const hexLowerPattern = '^#[0-9a-f]{6}$';
const SECTIONS = ['intro', 'verse', 'chorus', 'bridge', 'drop', 'outro', 'any'];
const STAGE_ROOM = new Set(['pacing', 'songFollow']);
const MADE_LIMITS = { id: 80, version: 20, by: 80, about: 400, terms: 4000, maker: 500 };

const sortKeys = (keys) => [...keys].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
const sortedObj = (entries) => Object.fromEntries(entries.sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0)));
const wordsSchema = (max) => ({ type: 'string', minLength: 1, maxLength: max, pattern: oneLinePattern(1) });
const proseSchema = (max) => ({ type: 'string', maxLength: max, pattern: prosePattern() });
const trimmedProseSchema = (max) => ({ type: 'string', maxLength: max, pattern: `^(|(?!\\s)(?!.*\\s$)${PROSE_CHARS}+)$` });
const idSchema = (idMost, prefix = '') => ({
  type: 'string',
  minLength: prefix.length + 1,
  maxLength: idMost,
  pattern: prefix
    ? `^${prefix}(?!.*\\s$)${ONE_LINE_CHARS}+$`
    : oneLinePattern(1),
});

function numericBounds(mod, key) {
  const { sanitizePatch, PIN_RANGE } = mod;
  const loRes = sanitizePatch({ [key]: -1e9 })[key];
  const hiRes = sanitizePatch({ [key]: 1e9 })[key];
  const pin = PIN_RANGE.get(key);
  const min = typeof loRes === 'number' && Number.isFinite(loRes) && loRes > -1e9 ? loRes : undefined;
  const max = typeof hiRes === 'number' && Number.isFinite(hiRes) && hiRes < 1e9 ? hiRes : undefined;
  let step = pin?.step;
  // Detect integer-only settings defined outside PIN_RANGE (such as stockType) by
  // probing sanitizePatch directly so future additions work without editing this file.
  if (step === undefined && min !== undefined && max !== undefined && max - min >= 1) {
    const p1 = sanitizePatch({ [key]: min + 0.3137 })[key];
    const p2 = sanitizePatch({ [key]: min + 0.7137 })[key];
    if (p1 === min && p2 === min + 1) step = 1;
  }
  return { min, max, step };
}

function lookBuildPattern(key, mod) {
  const liquidAlt = sortKeys(mod.DEFAULT_LIQUID_TYPES.map((l) => l.id)).join('|');
  const pourAlt = [...mod.POUR_STYLES].join('|');
  const bandAlt = [...mod.AREA_BANDS].join('|');
  const num01 = '(?:0(?:\\.\\d+)?|1(?:\\.0+)?)';
  const dyeMax = mod.PALETTE_SIZE - 1;
  switch (key) {
    case 'lookDyes': {
      const idx = `(?:[0-9]|1[0-9]|2[0-${dyeMax - 20}])`;
      const idxExpr = dyeMax === 23 ? idx : '(?:\\d+)';
      return `^${idxExpr}(?:,${idxExpr}){0,${mod.MAX_LOOK_DYES - 1}}$`;
    }
    case 'lookPours':
      return `^(?:${pourAlt})(?:,(?:${pourAlt})){0,${mod.POUR_STYLES.length - 1}}$`;
    case 'lookLiquids':
      return `^(?:${liquidAlt})(?:,(?:${liquidAlt})){0,${mod.MAX_LOOK_LIQUIDS - 1}}$`;
    case 'lookAreas': {
      const areaDye = `[0-${mod.MAX_LOOK_DYES}]`;
      const area = `${num01},${num01},${num01},(?:${liquidAlt}),(?:${bandAlt}),${areaDye}(?:\\+${areaDye}){0,2}`;
      return `^(?:none|${area}(?:;${area}){0,${mod.MAX_LOOK_AREAS - 1}})$`;
    }
    case 'lookOpening':
      return '^[a-z0-9][a-z0-9-]{0,47}$';
    default:
      return null;
  }
}

function stringSettingSchema(key, mod) {
  if (key === 'viscosity') return { type: 'string', enum: [...mod.VISCOSITY_MODES] };
  if (key === 'blendMode') return { type: 'string', enum: [...mod.BLEND_MODES] };
  if (key === 'ledMode') return { type: 'string', enum: [...mod.LED_MODES] };
  if (key === 'moireSheetA' || key === 'moireSheetB') return { type: 'string', enum: [...mod.VALID_MOIRE_SHEETS] };
  if (key === 'cutKind') return { type: 'string', enum: [...mod.VALID_CUT_KINDS] };
  if (key === 'slitShape') return { type: 'string', enum: [...mod.VALID_SLIT_SHAPES] };
  if (key === 'macroCamera') return { type: 'string', enum: [...mod.MACRO_CAMERA_MODES] };
  if (key === 'plateScale') return { type: 'string', enum: [...mod.PLATE_SCALES] };
  if (key === 'onNewSong') return { type: 'string', enum: [...mod.ON_NEW_SONG_MODES] };
  if (key === 'renderStyle') return { type: 'string', enum: [...mod.RENDER_STYLES] };
  if (key.endsWith('Blend')) return { type: 'string', enum: [...mod.MIX_BLENDS] };
  if (key === 'paperA' || key === 'paperB' || key === 'ledColor' || key === 'clearFilmDyeColor') {
    return { type: 'string', pattern: hexSettingPattern };
  }
  if (key === 'inkTitleColor') {
    return { anyOf: [{ const: '' }, { type: 'string', pattern: hexSettingPattern }] };
  }
  if (key === 'mixOrder') {
    return { type: 'string', minLength: 1, maxLength: 64, pattern: '^[a-z ]+$' };
  }
  if (key === 'lensOwn') {
    return { anyOf: [{ const: '' }, { type: 'string', maxLength: 2048, pattern: '^\\{' }] };
  }
  const lb = lookBuildPattern(key, mod);
  if (lb) return { anyOf: [{ const: '' }, { type: 'string', pattern: lb }] };
  return { type: 'string', maxLength: 64 };
}

function buildSettingSchemas(mod) {
  const { DEFAULT_SETTINGS, isRoomKey } = mod;
  const allEntries = [];
  const stageEntries = [];
  const controlEntries = [];
  const numericRanges = new Map();
  const stepEntries = [];

  for (const key of sortKeys(Object.keys(DEFAULT_SETTINGS))) {
    const def = DEFAULT_SETTINGS[key];
    let schema;
    if (key === 'simResolution') {
      schema = { anyOf: [{ const: 'auto' }, { type: 'integer', minimum: 64, maximum: 2048 }] };
    } else if (key === 'audioMappings') {
      const slots = sortKeys(Object.keys(def));
      schema = {
        type: 'object',
        minProperties: 1,
        additionalProperties: false,
        properties: Object.fromEntries(slots.map((s) => [s, { type: 'string', enum: [...mod.AUDIO_FEATURES] }])),
      };
    } else if (key === 'sceneMappings') {
      schema = { type: 'array', maxItems: 32, items: { $ref: 'look.schema.json#/$defs/cord' } };
    } else if (typeof def === 'number') {
      const { min, max, step } = numericBounds(mod, key);
      schema = {
        type: 'number',
        ...(min === undefined ? {} : { minimum: min }),
        ...(max === undefined ? {} : { maximum: max }),
      };
      if (min !== undefined && max !== undefined) numericRanges.set(key, [min, max]);
      if (step !== undefined && min !== undefined && max !== undefined) {
        stepEntries.push([key, { min, max, step }]);
      }
    } else if (typeof def === 'boolean') {
      schema = { type: 'boolean' };
    } else if (typeof def === 'string') {
      schema = stringSettingSchema(key, mod);
    } else {
      continue;
    }
    allEntries.push([key, schema]);
    const room = isRoomKey(key);
    if (!room || STAGE_ROOM.has(key)) stageEntries.push([key, schema]);
    if (!room && typeof def === 'number' && key !== 'simResolution') controlEntries.push([key, schema]);
  }

  return {
    allSettings: sortedObj(allEntries),
    stageSettings: sortedObj(stageEntries),
    controlSettings: sortedObj(controlEntries),
    numericRanges,
    steps: sortedObj(stepEntries),
  };
}

function buildMadeSchema() {
  return {
    type: 'object',
    additionalProperties: false,
    properties: {
      about: proseSchema(MADE_LIMITS.about),
      by: wordsSchema(MADE_LIMITS.by),
      id: { type: 'string', minLength: 1, maxLength: MADE_LIMITS.id, pattern: '^[a-z0-9.-]+$' },
      maker: proseSchema(MADE_LIMITS.maker),
      terms: proseSchema(MADE_LIMITS.terms),
      version: proseSchema(MADE_LIMITS.version),
    },
  };
}

function buildSongSchema(mod) {
  return {
    type: 'object',
    required: ['title', 'artist'],
    additionalProperties: false,
    properties: {
      artist: wordsSchema(mod.SONG_MOST),
      durationSec: { type: 'number', exclusiveMinimum: 0, maximum: 86400 },
      isrc: wordsSchema(40),
      title: wordsSchema(mod.SONG_MOST),
    },
  };
}

function buildCordSchema(mod) {
  const areaTargets = mod.AREA_TARGETS.map((t) => t.key);
  const allTargets = sortKeys([...new Set([...Object.keys(mod.SETTING_TRAVEL), ...areaTargets])]);
  const liquidIds = sortKeys(mod.DEFAULT_LIQUID_TYPES.map((l) => l.id));
  const masters = mod.CORD_MASTERS.map((c) => c.key);
  const cordId = idSchema(mod.ID_MOST);
  return {
    type: 'object',
    required: ['feature', 'setting', 'depth'],
    additionalProperties: false,
    properties: {
      area: { type: 'integer', minimum: 0, maximum: 7 },
      attack: { type: 'number', minimum: 0, maximum: 10 },
      band: {
        type: 'array',
        minItems: 2,
        maxItems: 2,
        prefixItems: [
          { type: 'number', minimum: 20, maximum: 20000 },
          { type: 'number', minimum: 20, maximum: 20000 },
        ],
        items: false,
      },
      bottle: { type: 'integer', minimum: -8, maximum: 8 },
      depth: { type: 'number', minimum: -100, maximum: 100 },
      drops: { type: 'integer', minimum: 1, maximum: 16 },
      feature: cordId,
      gain: { type: 'number', minimum: 0, maximum: 10 },
      layer: { anyOf: [{ const: 'all' }, { type: 'integer', minimum: 0, maximum: 7 }] },
      liquid: { type: 'string', enum: liquidIds },
      masters: { type: 'array', minItems: 1, uniqueItems: true, items: { type: 'string', enum: masters } },
      mode: { type: 'string', enum: ['follow', 'gate'] },
      release: { type: 'number', minimum: 0, maximum: 10 },
      role: { type: 'string', enum: [...mod.MUSIC_ROLES] },
      setting: { type: 'string', enum: allTargets },
      size: { type: 'number', minimum: 0.02, maximum: 1 },
      source: cordId,
      threshold: { type: 'number', minimum: 0, maximum: 1 },
      volume: { type: 'number', minimum: 0, maximum: mod.HAND_VOLUME_MAX },
      wander: { type: 'number', minimum: 0, maximum: 1 },
    },
    if: { required: ['area'] },
    then: { properties: { setting: { type: 'string', enum: areaTargets } } },
  };
}

function buildLookSchema(mod, settings) {
  const props = {
    $schema: { type: 'string' },
    contract: { type: 'array', maxItems: 8, items: { type: 'integer', minimum: 0, maximum: mod.PALETTE.length - 1 } },
    createdAt: wordsSchema(40),
    description: proseSchema(mod.PROSE_MOST),
    format: { const: mod.PRESET_FORMAT },
    fromPreset: { type: 'string', minLength: 1, maxLength: mod.ID_MOST, pattern: `^(?!user-)(?!\\s)(?!.*\\s$)${ONE_LINE_CHARS}+$` },
    id: idSchema(mod.ID_MOST, 'user-'),
    injectStyles: { type: 'array', maxItems: 6, items: idSchema(mod.ID_MOST) },
    liquids: { type: 'array', maxItems: 8, items: idSchema(mod.ID_MOST) },
    made: { $ref: '#/$defs/made' },
    name: wordsSchema(mod.NAME_MOST),
    settings: { $ref: '#/$defs/settings' },
    song: { $ref: '#/$defs/song' },
    version: { type: 'integer', minimum: 1, maximum: mod.PRESET_VERSION },
  };
  return {
    $schema: SCHEMA_DRAFT,
    title: 'ChromaGlass look file',
    description: 'A saved look (*.chromaglass-preset.json). Generated from the app tables by the build.',
    type: 'object',
    required: ['format', 'settings'],
    additionalProperties: false,
    properties: props,
    $defs: {
      // Carried looks inside sequences, set lists and song shows omit `format`.
      carriedLook: {
        type: 'object',
        required: ['settings'],
        additionalProperties: false,
        properties: props,
      },
      cord: buildCordSchema(mod),
      made: buildMadeSchema(),
      settings: {
        type: 'object',
        additionalProperties: false,
        properties: settings.allSettings,
      },
      song: buildSongSchema(mod),
    },
  };
}

function buildSequenceSchema(mod, settings) {
  const stageSchema = {
    type: 'object',
    additionalProperties: false,
    properties: {
      advance: { type: 'string', enum: ['time', 'section', 'hold'] },
      advanceSection: {
        type: 'object',
        required: ['section'],
        additionalProperties: false,
        properties: {
          nth: { type: 'integer', minimum: 1, maximum: 99 },
          section: { type: 'string', enum: SECTIONS },
        },
      },
      id: idSchema(mod.ID_MOST),
      macro: { type: 'boolean' },
      name: wordsSchema(mod.NAME_MOST),
      pace: {
        type: 'object',
        additionalProperties: false,
        properties: {
          endDark: { type: 'boolean' },
          moments: { type: 'array', uniqueItems: true, items: { type: 'string', enum: [...mod.PACE_MOMENTS] } },
        },
      },
      paletteLead: { type: 'number', minimum: 0, maximum: mod.PALETTE.length },
      paletteSize: { type: 'number', minimum: 0, maximum: mod.PALETTE.length },
      presetId: idSchema(mod.ID_MOST),
      seconds: { type: 'number', minimum: 1, maximum: 86400 },
      settings: { $ref: '#/$defs/stageSettings' },
      transition: { type: 'number', minimum: 0, maximum: 3600 },
    },
    if: { required: ['advance'], properties: { advance: { const: 'section' } } },
    else: { not: { required: ['advanceSection'] } },
  };
  const sequenceSchema = {
    type: 'object',
    required: ['stages'],
    additionalProperties: false,
    properties: {
      builtIn: { type: 'boolean' },
      description: proseSchema(mod.PROSE_MOST),
      id: idSchema(mod.ID_MOST, 'seq-'),
      loop: { type: 'boolean' },
      made: { $ref: 'look.schema.json#/$defs/made' },
      name: wordsSchema(mod.NAME_MOST),
      song: { $ref: 'look.schema.json#/$defs/song' },
      stages: { type: 'array', maxItems: mod.MOST.stages, items: { $ref: '#/$defs/stage' } },
    },
  };
  return {
    $schema: SCHEMA_DRAFT,
    title: 'ChromaGlass sequence file',
    description: 'A stage sequence (*.chromaglass-sequence.json). Generated from the app tables by the build.',
    type: 'object',
    required: ['format', 'sequence'],
    additionalProperties: false,
    properties: {
      $schema: { type: 'string' },
      format: { const: mod.SEQUENCE_FORMAT },
      presets: { type: 'array', maxItems: mod.MOST.looks, items: { $ref: 'look.schema.json#/$defs/carriedLook' } },
      sequence: { $ref: '#/$defs/sequence' },
      version: { type: 'integer', minimum: 1, maximum: 1 },
    },
    $defs: {
      sequence: sequenceSchema,
      stage: stageSchema,
      stageSettings: {
        type: 'object',
        additionalProperties: false,
        properties: settings.stageSettings,
      },
    },
  };
}

function buildSetListSchema(mod, settings) {
  const allSettingKeys = sortKeys(Object.keys(mod.DEFAULT_SETTINGS));
  const itemBase = {
    controls: { $ref: '#/$defs/controls' },
    fade: { type: 'number', minimum: 0, maximum: 60 },
    id: idSchema(mod.ID_MOST),
    name: wordsSchema(mod.NAME_MOST),
    rides: { type: 'array', maxItems: mod.MOST.rides, items: { type: 'string', enum: allSettingKeys } },
    song: { $ref: 'look.schema.json#/$defs/song' },
  };
  const item = {
    type: 'object',
    additionalProperties: false,
    properties: {
      ...itemBase,
      kind: { type: 'string', enum: ['look', 'saved', 'sequence'] },
      look: idSchema(mod.ID_MOST),
      ref: idSchema(mod.ID_MOST),
      saved: idSchema(mod.ID_MOST),
      sequence: idSchema(mod.ID_MOST),
    },
    anyOf: [
      { required: ['look'] },
      { required: ['saved'] },
      { required: ['sequence'] },
      { required: ['kind', 'ref'] },
    ],
  };
  return {
    $schema: SCHEMA_DRAFT,
    title: 'ChromaGlass set list file',
    description: 'A set list (*.chromaglass-setlist.json). Generated from the app tables by the build.',
    type: 'object',
    required: ['items'],
    additionalProperties: false,
    properties: {
      $schema: { type: 'string' },
      format: { const: mod.SETLIST_FORMAT },
      items: { type: 'array', minItems: 1, maxItems: mod.MOST.items, items: { $ref: '#/$defs/item' } },
      made: { $ref: 'look.schema.json#/$defs/made' },
      name: wordsSchema(mod.NAME_MOST),
      presets: { type: 'array', maxItems: mod.MOST.looks, items: { $ref: 'look.schema.json#/$defs/carriedLook' } },
      sequences: { type: 'array', maxItems: mod.MOST.sequences, items: { $ref: 'sequence.schema.json#/$defs/sequence' } },
      show: { $ref: '#/$defs/show' },
      version: { type: 'integer', minimum: 1, maximum: mod.SETLIST_VERSION },
    },
    $defs: {
      controls: {
        type: 'object',
        additionalProperties: false,
        properties: settings.controlSettings,
      },
      item,
      show: {
        type: 'object',
        minProperties: 1,
        additionalProperties: false,
        properties: {
          logoRevealKeep: { type: 'boolean' },
        },
      },
    },
  };
}

function buildLiquidsSchema(mod) {
  const dropProps = sortedObj(Object.entries(mod.DROP_RANGES).map(([k, r]) => [k, { type: 'number', minimum: r.min, maximum: r.max }]));
  const behaviourProps = sortedObj(mod.BEHAVIOUR_PROPERTIES.map((p) => [p.key, { type: 'number', minimum: p.min, maximum: p.max }]));
  return {
    $schema: SCHEMA_DRAFT,
    title: 'ChromaGlass liquids file',
    description: 'Custom liquids (*.liquids.json). Generated from the app tables by the build.',
    type: 'object',
    required: ['liquids'],
    additionalProperties: false,
    properties: {
      $schema: { type: 'string' },
      format: { const: mod.LIQUID_FORMAT },
      liquids: { type: 'array', minItems: 1, maxItems: 64, items: { $ref: '#/$defs/liquid' } },
      version: { type: 'integer', minimum: 1, maximum: mod.LIQUID_FORMAT_VERSION },
    },
    $defs: {
      liquid: {
        type: 'object',
        required: ['name'],
        additionalProperties: false,
        properties: {
          behaviour: { type: 'object', additionalProperties: false, properties: behaviourProps },
          color: { type: 'string', pattern: hexLowerPattern },
          description: trimmedProseSchema(200),
          drop: { type: 'object', additionalProperties: false, properties: dropProps },
          id: idSchema(mod.ID_MOST, 'custom-'),
          made: { $ref: 'look.schema.json#/$defs/made' },
          name: wordsSchema(40),
        },
      },
    },
  };
}

function buildSongShowSchema(mod, settings) {
  const controlKeys = sortKeys(Object.keys(settings.controlSettings));
  // Group `set` action keys by identical `[min, max]` range so the schema stays compact.
  const byRange = new Map();
  for (const k of controlKeys) {
    const r = settings.numericRanges.get(k);
    if (!r) continue;
    const tag = `${r[0]}:${r[1]}`;
    if (!byRange.has(tag)) byRange.set(tag, { range: r, keys: [] });
    byRange.get(tag).keys.push(k);
  }
  const setRangeRules = [...byRange.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, { range, keys }]) => ({
    if: { required: ['key'], properties: { key: { type: 'string', enum: keys } } },
    then: { properties: { value: { type: 'number', minimum: range[0], maximum: range[1] } } },
  }));

  const songLook = {
    type: 'object',
    required: ['kind', 'id'],
    additionalProperties: false,
    properties: {
      id: idSchema(mod.ID_MOST),
      kind: { type: 'string', enum: ['preset', 'saved'] },
      name: wordsSchema(mod.NAME_MOST),
    },
  };
  const when = {
    type: 'object',
    required: ['at'],
    oneOf: [
      { additionalProperties: false, properties: { at: { const: 'start' } } },
      { additionalProperties: false, properties: { at: { const: 'time' }, sec: { type: 'number', minimum: 0, maximum: 3600 } } },
      {
        required: ['section'],
        additionalProperties: false,
        properties: {
          at: { const: 'section' },
          beatsAhead: { type: 'integer', minimum: 1, maximum: 64 },
          nth: { type: 'number', minimum: 1, maximum: 99 },
          section: { type: 'string', enum: SECTIONS },
        },
      },
      { additionalProperties: false, properties: { at: { const: 'kick' }, every: { type: 'integer', minimum: 1, maximum: 64 } } },
      { additionalProperties: false, properties: { at: { const: 'before-end' }, sec: { type: 'number', minimum: 0, maximum: 600 } } },
      { additionalProperties: false, properties: { at: { const: 'last-beat' }, beatsAhead: { type: 'integer', minimum: 1, maximum: 64 } } },
    ],
  };
  const simpleWhat = ['drain', 'clear', 'seed', 'burst', 'dyes', 'title', 'signoff'].map((d) => ({
    additionalProperties: false,
    properties: { do: { const: d } },
  }));
  const what = {
    type: 'object',
    required: ['do'],
    oneOf: [
      {
        required: ['look'],
        additionalProperties: false,
        properties: { do: { const: 'look' }, fade: { type: 'number', minimum: 0, maximum: 60 }, look: { $ref: '#/$defs/songLook' } },
      },
      ...simpleWhat,
      {
        additionalProperties: false,
        properties: { do: { const: 'zoom' }, over: { type: 'number', minimum: 0, maximum: 30 }, zoom: { type: 'number', minimum: 1, maximum: 16 } },
      },
      {
        additionalProperties: false,
        properties: { do: { const: 'kaleidoscope' }, folds: { type: 'integer', minimum: 0, maximum: 12 } },
      },
      {
        additionalProperties: false,
        properties: { do: { const: 'blackout' }, over: { type: 'number', minimum: 0, maximum: 30 } },
      },
      {
        additionalProperties: false,
        properties: { do: { const: 'lights-up' }, over: { type: 'number', minimum: 0, maximum: 30 } },
      },
      {
        additionalProperties: false,
        properties: { do: { const: 'logo' }, beats: { type: 'integer', minimum: 1, maximum: 32 } },
      },
      {
        required: ['key', 'value'],
        additionalProperties: false,
        properties: {
          do: { const: 'set' },
          key: { type: 'string', enum: controlKeys },
          over: { type: 'number', minimum: 0, maximum: 60 },
          value: { type: 'number' },
        },
        allOf: setRangeRules,
      },
      {
        required: ['color'],
        additionalProperties: false,
        properties: {
          amount: { type: 'number', minimum: 0.05, maximum: 1 },
          color: { type: 'string', pattern: hexLowerPattern },
          do: { const: 'pour' },
          wall: { const: true },
          x: { type: 'number', minimum: 0, maximum: 1 },
          y: { type: 'number', minimum: 0, maximum: 1 },
        },
        allOf: [
          { if: { required: ['x'] }, then: { required: ['y'] } },
          { if: { required: ['y'] }, then: { required: ['x'] } },
          { if: { required: ['wall'] }, then: { required: ['x', 'y'] } },
        ],
      },
    ],
  };
  return {
    $schema: SCHEMA_DRAFT,
    title: 'ChromaGlass song shows file',
    description: 'Song shows (*.json). Generated from the app tables by the build.',
    type: 'object',
    required: ['kind'],
    additionalProperties: false,
    properties: {
      $schema: { type: 'string' },
      kind: { const: mod.SHOWS_FILE_KIND },
      looks: { type: 'array', maxItems: mod.MOST.looks, items: { $ref: 'look.schema.json#/$defs/carriedLook' } },
      shows: { type: 'array', maxItems: mod.MOST.shows, items: { $ref: '#/$defs/show' } },
      version: { type: 'integer', minimum: 1, maximum: 1 },
    },
    $defs: {
      action: {
        type: 'object',
        required: ['when', 'what'],
        additionalProperties: false,
        properties: {
          id: idSchema(mod.ID_MOST),
          what: { $ref: '#/$defs/what' },
          when: { $ref: '#/$defs/when' },
        },
      },
      show: {
        type: 'object',
        required: ['song', 'look'],
        additionalProperties: false,
        properties: {
          actions: { type: 'array', maxItems: mod.MOST.actions, items: { $ref: '#/$defs/action' } },
          id: idSchema(mod.ID_MOST),
          look: { $ref: '#/$defs/songLook' },
          made: { $ref: 'look.schema.json#/$defs/made' },
          notes: proseSchema(mod.PROSE_MOST),
          song: { $ref: 'look.schema.json#/$defs/song' },
        },
      },
      songLook,
      what,
      when,
    },
  };
}

function formatSchema(obj) {
  const oneLineMap = (m, indent) => {
    const entries = Object.entries(m);
    if (!entries.length) return '{}';
    const pad = ' '.repeat(indent);
    const inner = ' '.repeat(indent + 1);
    return `{\n${entries.map(([k, v]) => `${inner}${JSON.stringify(k)}:${JSON.stringify(v)}`).join(',\n')}\n${pad}}`;
  };
  const parts = [];
  for (const [k, v] of Object.entries(obj)) {
    if (k === '$defs' && v && typeof v === 'object') {
      const defParts = Object.entries(v).map(([dk, dv]) => {
        if ((dk === 'settings' || dk === 'stageSettings' || dk === 'controls') && dv.properties) {
          return `  ${JSON.stringify(dk)}: {\n   "type": "object",\n   "additionalProperties": false,\n   "properties": ${oneLineMap(dv.properties, 3)}\n  }`;
        }
        if (dk === 'cord' && dv.properties) {
          const rest = Object.entries(dv).filter(([rk]) => rk !== 'properties').map(([rk, rv]) => `   ${JSON.stringify(rk)}: ${JSON.stringify(rv)}`);
          return `  ${JSON.stringify(dk)}: {\n${rest.join(',\n')},\n   "properties": ${oneLineMap(dv.properties, 3)}\n  }`;
        }
        return `  ${JSON.stringify(dk)}: ${JSON.stringify(dv)}`;
      });
      parts.push(` "$defs": {\n${defParts.join(',\n')}\n }`);
    } else if (k === 'properties' && v && typeof v === 'object') {
      parts.push(` "properties": ${oneLineMap(v, 1)}`);
    } else {
      parts.push(` ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
    }
  }
  return `{\n${parts.join(',\n')}\n}\n`;
}

/**
 * Returns a list of `[relativePath, fileText]` pairs for the five schemas under
 * `kit/formats/` plus `kit/formats/steps.json` (dial step rules for `kit/check.mjs`).
 */
export function fileFormatOutputs(mod) {
  const settings = buildSettingSchemas(mod);
  const schemas = {
    'look.schema.json': buildLookSchema(mod, settings),
    'sequence.schema.json': buildSequenceSchema(mod, settings),
    'setlist.schema.json': buildSetListSchema(mod, settings),
    'liquids.schema.json': buildLiquidsSchema(mod),
    'songshow.schema.json': buildSongShowSchema(mod, settings),
  };
  const stepLines = Object.entries(settings.steps).map(([k, v]) => ` ${JSON.stringify(k)}: ${JSON.stringify(v)}`);
  const stepsText = `{\n${stepLines.join(',\n')}\n}\n`;
  return [
    ...Object.entries(schemas).map(([name, obj]) => [name, formatSchema(obj)]),
    ['steps.json', stepsText],
  ];
}
