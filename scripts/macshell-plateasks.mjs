/*
  `npm run macshell`'s part for the frames a put-away plate asks for: none (PLAN 13-native-6c-10).

  The Design desk's Preview under the Mac app is a second Metal plate with a helper of its own. When
  the desk leaves Preview the page closes that engine (`npm run metalpage` reads the word at the
  door), and the app hides the plate by giving its layer no size. What nobody could say from a cloud
  session is what the wall library's display link does on a layer of no size. If it goes on ticking
  and each tick asks the helper for a frame, the second helper draws all night at the wall's side for
  a picture nobody sees.

  The code answers it without a Mac, because the link is not what asks. A refresh calls `tick`, and
  `tick` leaves before it asks unless `asking` is up. `asking` comes down on the page's `close` and
  goes up again only when a new open's engine says the `ready` this plate is waiting for. So however
  often the link ticks, the helper is asked for nothing from the close to the next Preview. What is
  left is the tick itself, one hop to the plate's queue and back out at the guard.

  That holds only while every place that asks stands behind the word, so this is what is read here:
  every place in the app that writes a `draw`, the guard above it, every place that raises the word
  and what it stands behind. It is a reading of text, so each rule is also put to the same text with
  the fault it is there for planted in it, and must refuse it; a fault that finds nothing to change
  refuses the whole line, since a control that ran on the real text would prove nothing.

  What this cannot see: the helper's processor use with the Preview put away. That is a look on the
  MacBook Pro (docs/plan/needs/13-native-6c-2-mbp.md).
*/
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { bare } from './macshell-plate.mjs';

const DRAW = '["draw":';
const count = (text, part) => text.split(part).length - 1;

/** The text between the brace at or after `from` and the one that closes it. Null with none. */
function braces(text, from) {
  const open = text.indexOf('{', from);
  if (from < 0 || open < 0) return null;
  for (let i = open, depth = 0; i < text.length; i++) {
    if (text[i] === '{') depth++;
    else if (text[i] === '}' && --depth === 0) return text.slice(open + 1, i);
  }
  return null;
}

/** Where `part` stands in a body at its own level, inside no inner block: a guard inside an `if` guards only the `if`. */
function atTop(body, part) {
  for (let i = body.indexOf(part); i >= 0; i = body.indexOf(part, i + 1)) {
    const before = body.slice(0, i);
    if (count(before, '{') === count(before, '}')) return i;
  }
  return -1;
}

/** What is wrong with a copy of the app's Swift, comments and spaces out: an empty list when a closed plate asks for nothing. */
export function askFaults(all) {
  const wrong = [];
  const say = (ok, what) => { if (!ok) wrong.push(what); };
  const step = braces(all, all.indexOf('funcstepAsk()'));
  const tick = braces(all, all.indexOf('functick(target:'));
  const begin = braces(all, all.indexOf('funcbegin()'));
  if (!step || !tick || !begin) return ['stepAsk, tick or begin is not there to read'];

  // Every ask in the app is one of the two functions', each below its guard.
  const asks = count(step, DRAW) + count(tick, DRAW);
  say(count(step, DRAW) > 0 && count(tick, DRAW) > 0 && count(all, DRAW) === asks, `${count(all, DRAW) - asks} asks outside the two functions, ${count(step, DRAW)} and ${count(tick, DRAW)} in them`);
  // The key written any other way (second in its line, put in afterwards, or as text) is an ask those counts miss.
  const keys = count(all, '"draw"') + count(all, '\\"draw\\"');
  say(keys === asks, `the word "draw" is written ${keys} times for ${asks} asks`);
  const stepGuard = step.match(/^guard([^{}]*)else\{return\}/);
  say(!!stepGuard && stepGuard[1].split(',').includes('asking'), 'a stepped ask is not behind the word');
  const tickGuard = 'guardasking,!resizingelse{return}';
  const at = atTop(tick, tickGuard);
  say(at >= 0 && at < tick.indexOf(DRAW) && !(tick.indexOf('stepAsk()') >= 0 && tick.indexOf('stepAsk()') < at), 'a refresh\'s ask is not behind the word');

  // The word is only ever set to a plain true or false, so counting the trues counts the raises.
  const sets = all.match(/asking=(?!=)(?!true|false)|asking\.toggle|&(?:self\.)?asking(?![A-Za-z])/g) ?? [];
  say(sets.length === 0, `the word is set ${sets.length} times to something that is not a plain true or false`);
  // The word is raised in two places: the first `ready` (begin) and a later one. Begin has one other
  // caller, the untyped `ready` of a helper that draws a scene of its own with no page (`--dawn-plate`
  // without `--from-page`), which no page closes. With the spaces out a call runs into the line above it
  // (`ready=rbegin()`), so every `begin()` counts but the layer transactions' own and the function itself.
  say(count(all, 'asking=true') === 2 && count(begin, 'asking=true') === 1, `the word is raised in ${count(all, 'asking=true')} places (2), ${count(begin, 'asking=true')} in begin (1)`);
  const calls = (all.match(/(?<!CATransaction\.|func)begin\(\)/g) ?? []).length;
  const noPage = 'elseifletr=m["ready"]as?[String:Any]{ready=rbegin()}';
  const again = 'if!begun{begin()}else{frames.async{[weakself]inself?.asking=true';
  say(calls === 2 && count(all, noPage) === 1 && count(all, again) === 1, `begin is called from ${calls} places (2: a page\'s ready and a helper with no page), beside the word raised again in ${count(all, again)} (1)`);
  // Both behind the `ready` that answers the open being waited for: one that answers a closed open leaves above.
  const wanted = all.search(/iftype=="ready"\{letwanted=named\.answered\(\)guardwanted,[^{}]*else\{return\}\}/);
  const first = all.indexOf('iftype=="ready",!engineReady{');
  const branch = braces(all, first);
  say(wanted >= 0 && wanted < first && !!branch && branch.includes(again), 'the word is not raised only behind the ready of the open waited for');

  // It starts down, and an open and a close both take it down.
  say(all.includes('varasking=false'), 'the word does not start down');
  const lower = 'frames.async{[weakself]inself?.asking=false}';
  const caseOf = (name, next) => { const i = all.indexOf(`case"${name}":${next}`); return i < 0 ? '' : all.slice(i, i + 1 + all.slice(i + 1).search(/case"|default:/)); };
  // Nothing leaves between the page's line and the switch but the line that could not be read at all.
  const page = braces(all, all.indexOf('funcfromPage(_line:String)'));
  const above = page?.slice(0, Math.max(0, page.indexOf('switchtype{'))) ?? '';
  say(above.length > 0 && count(above, 'return') === 1 && /^guard[^{}]*else\{dropped\+=1;return\}/.test(above), 'a line of the page can leave before its word is read');
  say(atTop(caseOf('close', 'closes+=1'), lower) >= 0, 'a close leaves the word up');
  say(atTop(caseOf('open', 'ifopened{'), lower) >= 0, 'an open leaves the word up');
  return wrong;
}

export function asksCore({ check, root }) {
  const dir = join(root, 'mac/Sources/ChromaGlassNative');
  const all = readdirSync(dir).filter((f) => f.endsWith('.swift')).sort().map((f) => bare(readFileSync(join(dir, f), 'utf8'))).join('\n');
  const found = askFaults(all);

  // Each fault that would have a put-away plate draw, planted in the same text.
  const planted = [
    ['a refresh asks without the word', 'guardasking,!resizingelse{return}', 'guard!resizingelse{return}'],
    ['the refresh\'s guard holds only a side branch', 'guardasking,!resizingelse{return}', 'ifstamped{guardasking,!resizingelse{return}}'],
    ['a stepped film asks without the word', 'guardoptions.filmStep>0,asking,', 'guardoptions.filmStep>0,'],
    ['a close leaves the word up', /(case"close":closes\+=1.*?)frames\.async\{\[weakself\]inself\?\.asking=false\}/s, '$1'],
    ['a close takes the word down for the wall\'s plate only', /(case"close":closes\+=1.*?)(frames\.async\{\[weakself\]inself\?\.asking=false\})/s, '$1if!options.draft{$2}'],
    ['a late ready of a closed open raises the word', /guardwanted,[^{}]*else\{return\}/, ''],
    ['putting a hidden plate back raises the word', 'heldOpen=nil', 'heldOpen=nilframes.async{[weakself]inself?.asking=true}'],
    ['a second caller begins the plate again', 'heldOpen=nil', 'heldOpen=nilbegin()'],
    ['a second caller begins it by name', 'heldOpen=nil', 'heldOpen=nilself?.begin()'],
    ['the word is raised by a sum', 'heldOpen=nil', 'heldOpen=nilasking=!(options.draft)'],
    ['the word is turned over', 'heldOpen=nil', 'heldOpen=nilasking.toggle()'],
    ['a draw stands second in its line', 'guardasking,!resizing', 'send(["sent":0,"draw":0])guardasking,!resizing'],
    ['a draw is sent as text', 'guardasking,!resizing', 'sendLine("{\\"draw\\":0}")guardasking,!resizing'],
    ['the Preview\'s close leaves before it is read', 'switchtype{case"open":', 'iftype=="close",options.draft{sendLine(line);return}switchtype{case"open":'],
    ['a third place asks for a frame', 'funcstepAsk()', 'funcnudge(){send(["draw":0])}funcstepAsk()'],
  ].map(([name, from, to]) => {
    const bad = all.replace(from, to);
    return { name, planted: bad !== all, refused: askFaults(bad).length > 0 };
  });
  const missed = planted.filter((p) => !p.planted || !p.refused);
  check('a plate the page has closed, as the Preview is when it is put away, asks its helper for no frame however often its display link ticks: every ask stands behind one word, down from the close to the ready of the next open',
    found.length === 0 && missed.length === 0,
    `${found.length ? found.join('; ') : `${count(all, DRAW)} asks in 2 functions, both behind the word; raised in 2 places, both behind the ready waited for`}; `
      + `${planted.length - missed.length} of ${planted.length} planted faults refused${missed.length ? `, not: ${missed.map((p) => `${p.name}${p.planted ? '' : ' (nothing to plant it in)'}`).join('; ')}` : ''}`);
}
