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
  // ── Gadgets: laptop page only, plain text, heartbeat kept (PLAN 61a-6) ──
  const remoteSrc = readFileSync(join(root, 'src/components/RemoteControl.tsx'), 'utf8');
  const gSrc = readFileSync(join(root, 'src/components/GadgetsList.tsx'), 'utf8');
  const pgSrc = readFileSync(join(root, 'src/components/phone/PhoneGadgets.tsx'), 'utf8');
  const urSrc = readFileSync(join(root, 'src/app/useRemote.ts'), 'utf8');
  const hasRemoteGadgets = /GadgetsList|PhoneGadgets|lib\/devices|devices-on|device-allow|device-refuse|device-mode|device-forget|device-list|gadget-ask-code/.test(remoteSrc);
  check('the lent phone remote has no gadget controls, pairing codes or device messages', !hasRemoteGadgets);
  check('the gadgets list renders names and made fields as text only (no HTML sink or link)',
    !/dangerouslySetInnerHTML|innerHTML|<a\b/.test(gSrc) && /brings back the ones already let in/i.test(gSrc));
  check('useRemote keeps gadgets.connected on device-list and the gadgets cards draw no Knob or Slider',
    /case 'device-list':[\s\S]{0,120}gadgets\.connected\(/.test(urSrc) && !/<(Knob|Slider)\b/.test(gSrc + pgSrc));
}

// The patch bay's markup (PLAN 35c), moved here from panel.mjs as it stood.
export function patchBayDrawn({ check, root, sectionSource, MASTERS, PATCH_TARGETS }) {
  const bay = sectionSource('patches');
  check('and the bay is drawn there, not in The Room',
    bay.includes('data-testid="scene-map-add"') && !sectionSource('room').includes('scene-map-add')
    && bay.includes('settingKey="shapeImpact"') && !MASTERS.filter(k => k !== 'shapeImpact').some(k => bay.includes(`settingKey="${k}"`)));
  check('no source can ride a master',
    !PATCH_TARGETS.some(t => MASTERS.includes(String(t.key))),
    PATCH_TARGETS.filter(t => MASTERS.includes(String(t.key))).map(t => t.label).join(', '));
  // A patch row's Control list is its own component (ControlSelect.tsx), so a
  // row nobody reached holds one option, not three hundred: each look change
  // adds rows for its fade, and the Mac app's web view kept every option built
  // (the native leak, 2026-12-23). The groups are read where they are drawn.
  const aimList = bay.includes('<ControlSelect')
    ? readFileSync(join(root, 'src/components/settings/ControlSelect.tsx'), 'utf8') : bay;
  check('and what a patch can aim at is grouped by section', /<optgroup key=\{g\.id\} label=\{g\.name\}>/.test(aimList));
}
