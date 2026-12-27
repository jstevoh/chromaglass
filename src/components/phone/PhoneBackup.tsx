import { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import { backUpShow, pickBackup } from '../../lib/showKit';
import { APP_VERSION } from '../../lib/appVersion';

/**
 * The More sheet's Backup (PLAN 54n-2): the desk's Set › Back up everything
 * and Restore from backup, on the phone. It calls the same two functions in
 * lib/showKit.ts as the desk, so a file made on either restores on either.
 *
 * It needs no props, which is deliberate rather than lazy: every store the
 * backup carries is already in localStorage by the time anyone can tap it
 * (each module saves on change), and a restore ends in a reload, so there is
 * no React state here to hand in or to update. That keeps App.tsx, which is
 * past the size bar, from growing for it.
 *
 * The outcome is said on the sheet in words, not in an alert: on a phone an
 * alert hides the sheet the person was looking at, and the success line is
 * the only sign the page is about to start again. The one exception is a
 * restore that went in without some of its songs (54n-2e): the page starts
 * again under a second later and takes the sheet's words with it, so that one
 * is an alert too, and the page waits until it is read. A backup short of its
 * songs (54n-2h) restarts nothing, so it stays on the sheet, in red.
 */
export function PhoneBackup() {
  const [said, setSaid] = useState<{ text: string; ok: boolean } | null>(null);
  const btn = 'flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-lg border border-border bg-elevated px-3 text-[14px] text-text-2 active:bg-active';
  return (
    <div className="mt-3" data-testid="phone-backup">
      <div className="mb-2 mt-4 text-[12px] font-medium uppercase tracking-[0.12em] text-dim">Backup</div>
      <div className="flex gap-1.5">
        <button
          type="button"
          className={btn}
          data-testid="phone-backup-export"
          onClick={() => { void backUpShow(APP_VERSION).then(setSaid, err => setSaid({ text: `The backup was not made: ${err instanceof Error ? err.message : String(err)}`, ok: false })); }}
        >
          <Download size={16} /> Back up everything
        </button>
        <button
          type="button"
          className={btn}
          data-testid="phone-backup-import"
          onClick={() => pickBackup((text, ok, again) => { setSaid({ text, ok }); if (!ok && again) window.alert(text); })}
        >
          <Upload size={16} /> Restore…
        </button>
      </div>
      <p className={`mt-1.5 whitespace-pre-line text-[12px] leading-snug ${said && !said.ok ? 'text-red-400' : 'text-dim'}`} data-testid="phone-backup-said">
        {said ? said.text : 'One file with every saved look, set, sequence, song show, MIDI map and the room. Restoring replaces this device’s show with the file’s.'}
      </p>
    </div>
  );
}
