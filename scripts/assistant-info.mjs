/**
 * What a setting is, read through the assistant's own link (PLAN 44c-3): the
 * `info` of `get_settings`, in `npm run assistant`. Its own file because
 * `scripts/assistant.mjs` is over the 100 KB `npm run sizes` stops growing.
 *
 * `npm run assistantsettings` holds the table on disk to the app's own
 * settings, but a table nobody sends is no use to an assistant: before 44c-3
 * it was handed a bare 0.5 with no way to know whether that was half of the
 * travel or a tenth. So this asks the real MCP server over its real link and
 * judges the answer it gives, never the file it should have read.
 *
 * Three keys, for the three shapes a row has: the dimmer (a plain 0 to 1, and
 * one of the room's), one with a step and one with a curve. Their ends are
 * written out here, because comparing the answer to the file alone would pass
 * on any file; the file is compared too, for the words beside them. The
 * controls are the answers a wrong server would give, judged by the same rule.
 */
import { readFileSync } from 'node:fs';

const TABLE = JSON.parse(readFileSync(new URL('../mcp/assistant-settings.json', import.meta.url), 'utf8'));
const NOT_ONE = 'noSuchSetting';
/** Each asked key's own ends (and step, and curve), as the desk's slider has them. */
const ENDS = {
  dimmer: { label: 'Dimmer', min: 0, max: 1 },
  backFade: { label: 'Back Plate Fade Time', min: 0, max: 8, step: 0.5 },
  automateRate: { label: 'Evolve Speed', min: 0, max: 3, curve: 2 },
};

/** What is wrong with an answer's `info`, or null: every asked key described, whole and right, and nothing that was not asked for. */
export function infoWrong(answer) {
  const info = answer?.info;
  if (!info || typeof info !== 'object') return 'no info in the answer';
  const got = Object.keys(info).sort().join(), asked = Object.keys(ENDS).sort().join();
  if (got !== asked) return `described ${got || 'nothing'}, asked for ${asked}`;
  for (const [key, ends] of Object.entries(ENDS)) {
    for (const [k, v] of Object.entries(ends)) if (info[key][k] !== v) return `${key}'s ${k} reads ${info[key][k]}, not ${v}`;
    if (!info[key].help || info[key].help.length < 10) return `${key} has no help`;
    if (JSON.stringify(info[key]) !== JSON.stringify(TABLE[key])) return `${key} is not the table's row`;
  }
  return null;
}

export async function infoLines({ mcp, check }) {
  const r = await mcp.call('get_settings', { keys: [...Object.keys(ENDS), NOT_ONE] });
  let answer = null;
  try { answer = JSON.parse(r.text.slice(r.text.indexOf('\n{') + 1)); } catch { /* judged below as no info */ }
  const wrong = infoWrong(answer);
  check('-', 'get_settings describes each setting asked for (its name, its ends, its step or curve, its help) and nothing else (44c-3)', r.ok && wrong === null, wrong ?? `dimmer ${JSON.stringify(answer.info.dimmer)}`.slice(0, 200));

  // The reason is held as well as the refusal: ENDS is the one part of this the server's own file cannot vouch for, so the ends must be what refused the wrong ends.
  const but = (change) => { const a = JSON.parse(JSON.stringify(answer)); change(a); return infoWrong(a); };
  const refused = answer?.info?.dimmer && answer.info.backFade ? [
    ['the answer before 44c-3, look and room alone', but((a) => { delete a.info; }), /^no info/],
    ['a key left out', but((a) => { delete a.info.dimmer; }), /^described automateRate,backFade, asked/],
    ['the whole table for three keys', but((a) => { a.info = TABLE; }), /^described .{200}/],
    ['the ends swapped for another travel', but((a) => { a.info.dimmer.max = 100; }), /^dimmer's max reads 100, not 1$/],
    ['the help dropped', but((a) => { delete a.info.backFade.help; }), /^backFade has no help$/],
  ] : [['no answer to break', null, /./]];
  const passed = refused.filter(([, why, words]) => !words.test(why ?? '')).map(([what, why]) => `${what} (${why ?? 'passed'})`);
  check('-', 'control: the same rule refuses an answer with no info, a key left out, the whole table, other ends, or no help, each for that reason (44c-3)', passed.length === 0, passed.length ? passed.join('; ') : refused.map(([, why]) => why).join(' | ').slice(0, 200));

  // With no keys the answer is every setting on the plate, and each of those the table knows is described.
  const whole = await mcp.call('get_settings', {});
  let all = null;
  try { all = JSON.parse(whole.text.slice(whole.text.indexOf('\n{') + 1)); } catch { /* judged below */ }
  const known = Object.keys({ ...all?.look, ...all?.room }).filter((k) => Object.hasOwn(TABLE, k)).sort();
  const told = Object.keys(all?.info ?? {}).sort();
  check('-', 'get_settings with no keys describes every setting it answers with (44c-3)', known.length > 3 && told.join() === known.join(), `${told.length} described of ${known.length} known`);
}
