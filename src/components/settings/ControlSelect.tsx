import React, { useState } from 'react';
import { flushSync } from 'react-dom';
import { AREA_TARGETS } from '../../lib/areaCords';
import { TARGET_GROUPS } from './patchLists';

/*
  A patch row's Control list: what the patch moves.

  The whole list is some 300 options in their groups (every control the
  rail has, plus the five things a hand does), and every row of the patch
  bay carried all of it, all the time, whether or not anyone opened it. A
  Go to another look gives the bay another list of patches, so rows come
  and go, and each new row built its 300 options again. Measured in Chromium
  on the six looks the native soak steps through, one Go built 350 to 1,900
  options this way.

  In the native app this is the first suspect for the leak the release was
  held on. The app's page runs in WebKit, and a soak stepping looks once a
  minute grew WebKit's own allocator by about 11 MB a look and never gave it
  back, while the same run with no look changes stayed flat, and Chromium
  stayed flat with looks. The heap showed millions of small untyped
  allocations, the size of an option's strings and node data. Whether this
  is all of it is the MacBook Pro's reading to give (docs/plan/needs/).

  So a list nobody has opened holds one option, the one it shows, and the
  rest are built the moment a hand or the keyboard reaches it: on pointer
  down (before the browser opens its menu, hence `flushSync`, so the menu
  opens with every option in it) and on focus (Tab, then the arrows). Once
  built it stays built: a list someone has aimed once is likely aimed again,
  and three hundred options in one row is not the cost; three hundred in
  every row at every Go was. The value the row shows, its label and its
  `aria-label` are the same open or closed, so a screen reader names the
  same control either way.
*/

type Props = {
  value: string;
  /** Aimed at an area: the list is the four hand acts by their "here" names. */
  inArea: boolean;
  onPick: (value: string) => void;
  testId: string;
};

const labelOf = (value: string, inArea: boolean): string => {
  const hand = AREA_TARGETS.find(t => t.key === value);
  if (hand) return inArea ? hand.label : hand.plate;
  for (const g of TARGET_GROUPS) {
    const t = g.targets.find(x => String(x.key) === value);
    if (t) return t.label;
  }
  return value;
};

export function ControlSelect({ value, inArea, onPick, testId }: Props) {
  const [built, setBuilt] = useState(false);
  const build = () => { if (!built) flushSync(() => setBuilt(true)); };
  return (
    <select
      value={value}
      aria-label="Control"
      onPointerDown={build}
      onFocus={build}
      onChange={(e) => onPick(e.target.value)}
      className="min-h-6 flex-1 min-w-0 bg-black/40 border border-white/10 rounded px-1 py-1 text-[12px] outline-none"
      data-testid={testId}
      data-built={built ? 'all' : 'one'}
      data-area={inArea ? 'yes' : undefined}
    >
      {!built ? <option value={value}>{labelOf(value, inArea)}</option>
      : inArea ? AREA_TARGETS.map(t => (
        <option key={t.key} value={t.key} title={t.hint}>{t.label}</option>
      )) : <>
        {/* A hand on the whole plate (PLAN 38v-1): the music's own hands are these. */}
        <optgroup label="Hands on the plate">
          {AREA_TARGETS.map(t => (
            <option key={t.key} value={t.key} title={t.hint}>{t.plate}</option>
          ))}
        </optgroup>
        {TARGET_GROUPS.map(g => (
          <optgroup key={g.id} label={g.name}>
            {g.targets.map(t => (
              <option key={String(t.key)} value={String(t.key)}>{t.label}</option>
            ))}
          </optgroup>
        ))}
      </>}
    </select>
  );
}
