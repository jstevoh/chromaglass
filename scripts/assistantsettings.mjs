#!/usr/bin/env node
/**
 * Does the assistant's settings table (mcp/assistant-settings.json, PLAN 44c-3)
 * say what the app says now?
 *
 * `get_settings` answers each setting's travel and help from that file, and
 * the file is written by the build. A commit that changes a range in
 * PIN_RANGE, a MIDI curve or a help line and is never built leaves the file
 * telling the assistant the old travel, and nothing else would notice: the
 * MCP server reads the file as it is. So this makes the table the way the
 * build does (`assistantSettingsText`, one function for both) from the app's
 * own modules and compares it with the committed bytes.
 *
 * The comparison is only worth something if it can fail, so two controls
 * change one range and one help line in a copy of the app's tables and
 * require the text to change; and the table's shape is read back (every
 * pinnable setting present, a stepped one carrying its step, the learnable
 * ones marked, help lines present) so an empty or truncated table that
 * happened to match an empty file could not pass. Fix a red first line by
 * running `npm run build` and committing mcp/assistant-settings.json.
 */
import { readFileSync } from 'fs';
import { PIN_RANGE } from '../src/lib/deskPins.ts';
import { LEARNABLE_SETTINGS, curveOf } from '../src/lib/midi.ts';
import { helpFor } from '../src/lib/controlHelp.ts';
import { assistantSettingsText, deviceDialsText } from './assistantSettingsTable.mjs';

const results = [];
const check = (name, pass, detail = '') => {
  results.push(pass);
  console.log(`${pass ? ' ok ' : 'FAIL'}  ${name}${detail ? ` — ${detail}` : ''}`);
};

const app = { PIN_RANGE, LEARNABLE_SETTINGS, curveOf, helpFor };
const made = assistantSettingsText(app);
// Run from the repository root, as npm does; the bundle lives in node_modules/.cache.
const file = readFileSync('mcp/assistant-settings.json', 'utf8');
const firstDiff = (a, b) => { let i = 0; while (i < a.length && a[i] === b[i]) i++; return i; };
check('mcp/assistant-settings.json is the table the app makes now (run `npm run build` and commit it if not)',
  made === file,
  made === file ? `${file.length} bytes` : `differs at byte ${firstDiff(made, file)}: file "${file.slice(firstDiff(made, file), firstDiff(made, file) + 40)}" vs app "${made.slice(firstDiff(made, file), firstDiff(made, file) + 40)}"`);

const table = JSON.parse(made);
const keys = [...PIN_RANGE.keys()];
const missing = keys.filter((k) => !(k in table));
const stepped = keys.find((k) => PIN_RANGE.get(k).step !== undefined);
const learnable = LEARNABLE_SETTINGS.map((s) => String(s.key)).filter((k) => k in table);
const helped = Object.values(table).filter((e) => typeof e.help === 'string' && e.help.length > 0).length;
check('every pinnable setting is in the table with its range, a stepped one with its step, the learnable ones marked, most with help',
  keys.length > 50 && missing.length === 0 && Object.keys(table).length === keys.length
    && stepped !== undefined && table[stepped].step === PIN_RANGE.get(stepped).step
    && learnable.length > 10 && learnable.every((k) => table[k].learnable === true)
    && Object.entries(table).every(([k, e]) => e.min === PIN_RANGE.get(k).min && e.max === PIN_RANGE.get(k).max)
    && helped > keys.length / 2,
  `${Object.keys(table).length} of ${keys.length} settings, missing ${missing.length}; step on ${stepped} ${stepped ? table[stepped].step : '-'}; ${learnable.length} learnable; ${helped} with help`);

// Controls: a copy of the app's tables with one range moved, and one with one help line changed.
const key = keys.includes('dimmer') ? 'dimmer' : keys[0];
const moved = new Map(PIN_RANGE);
moved.set(key, { ...PIN_RANGE.get(key), max: PIN_RANGE.get(key).max + 1 });
const reworded = (k) => (k === key ? 'a different line' : helpFor(k));
check(`control: a moved range (${key} max +1) or a reworded help line makes a different table, so the first line can fail`,
  assistantSettingsText({ ...app, PIN_RANGE: moved }) !== made && assistantSettingsText({ ...app, helpFor: reworded }) !== made,
  `${key} max ${PIN_RANGE.get(key).max} -> ${PIN_RANGE.get(key).max + 1}`);

// The gadgets' dials (PLAN 61a-2): the same table without the room's settings, held to the app the same way.
const roomKeys = JSON.parse(readFileSync('server/assistant-room-keys.json', 'utf8'));
const dialsMade = deviceDialsText(app, roomKeys);
const dialsFile = readFileSync('server/device-dials.json', 'utf8');
check('server/device-dials.json is the table the app makes now (run `npm run build` and commit it if not)',
  dialsMade === dialsFile, dialsMade === dialsFile ? `${dialsFile.length} bytes` : `differs at byte ${firstDiff(dialsMade, dialsFile)}`);
const dials = Object.keys(JSON.parse(dialsFile));
const roomIn = dials.filter((k) => roomKeys.includes(k));
const left = keys.filter((k) => !roomKeys.includes(k) && !dials.includes(k));
check("a gadget's dials are every pinnable setting but the room's", dials.length > 50 && roomIn.length === 0 && left.length === 0,
  `${dials.length} dials, ${roomIn.length} of the room's ${roomKeys.length} among them, ${left.length} missing`);
check('control: a moved range, or a dial made the room\'s, makes a different table',
  deviceDialsText({ ...app, PIN_RANGE: moved }, []) !== deviceDialsText(app, []) && deviceDialsText(app, [...roomKeys, dials[0]]) !== dialsMade,
  `${key} moved, ${dials[0]} taken out`);

const passed = results.filter(Boolean).length;
console.log(`\n${passed}/${results.length} checks passed`);
process.exit(passed === results.length ? 0 : 1);
