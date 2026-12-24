import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { PINNABLE } from '../src/lib/deskPins.ts';
import { SETTINGS_SECTIONS } from '../src/lib/settingsMap.ts';

// Part of `npm run panel`, in a module of its own because panel.mjs is at its size ceiling.
/*
  Squish Plate was forty controls in one section, and the desk's panel for the
  same section was a different forty: thirty of the pins said 'physics' while
  the sheet drew them under Squish Plate, so the Fluid Physics knobs were the
  glass's, the oil's and the magnet's. Five sections now (PLAN 35c), and the
  check is the one that would have caught it: a section's markup draws exactly
  the sliders the registry files under it. Asked of the five that split, of the
  lamp (which took two) and of Fluid Physics (which gave up three and kept the
  rest). And of the six of 35c-8: Light Show Look and the three sections split
  from it, Lamp & Light and Lens, and the two video effects.
*/
export const SPLIT_SECTIONS = ['squish', 'oil', 'ferro', 'reactions', 'tilt', 'spin', 'lamp', 'physics', 'room', 'film', 'audio-input',
  'look', 'texture', 'darkfield', 'special', 'signal', 'videoloop'];

/*
  The remote's two video cards (PLAN 35c-8). The phone's Looks sheet shows a short
  set of the loop's and the machines' dials and its Settings the rest; the remote
  drew the same short set and has no Settings, so nine of the twenty-seven could
  not be reached from it. Read from the cards' own tables: every slider the
  registry files under the section is there, and the remote asks for all of them.
*/
export function remoteVideoDials({ check, root }) {
  /*
    The Feedback page (a note to the makers, the rail's last row) is not a section
    but is opened by an id in the same slot. Video Feedback took that id when it
    went in, so either row lit both and drew both, one over the other. No list
    could show it: both were there. Read from the page's own constant.
  */
  const pane = readFileSync(join(root, 'src/lib/feedback.ts'), 'utf8').match(/FEEDBACK_PANE = '([^']+)'/)?.[1];
  check('no section takes the Feedback page\'s id', !!pane && !SETTINGS_SECTIONS.some(s => s.id === pane), pane ?? 'the page\'s id was not found');
  for (const [id, file] of [['videoloop', 'PhoneVideoLoop'], ['signal', 'PhoneVideoSignal']]) {
    const card = readFileSync(join(root, `src/components/phone/${file}.tsx`), 'utf8');
    const has = new Set([...card.matchAll(/key: '(\w+)'|pinSlider\('(\w+)'/g)].map(m => m[1] ?? m[2]));
    const filed = PINNABLE.filter(s => s.section === id).map(s => String(s.key));
    const asked = new RegExp(`<${file} [^>]*\\ball\\b`).test(readFileSync(join(root, 'src/components/RemoteControl.tsx'), 'utf8'));
    const missing = filed.filter(k => !has.has(k));
    check(`the remote has every ${id} dial the desk has`, filed.length > 10 && asked && missing.length === 0,
      `${filed.length - missing.length} of ${filed.length}${asked ? '' : ', and the remote does not ask for all of them'} ${missing.join(', ')}`);
  }
}
