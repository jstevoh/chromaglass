import { useRef, useState, useSyncExternalStore } from 'react';
import { Button, Sheet } from './ui';
import { MADE_CUT, MADE_DROP, madeHasVisible, type Made } from '../lib/strangerFile';
import {
  closeMadeExport,
  draftOfMade,
  emptyMadeDraft,
  getMadeExport,
  subscribeMadeExport,
  type MadeDraft,
  type MadeExportRequest,
} from '../lib/madeExport';

export interface MadeCreditEntry {
  label?: string;
  made: Made;
}

/**
 * Plain-text attribution for a shared look, sequence, set list, liquid or song
 * show (`docs/link.md`, PLAN 61b-3). Never renders HTML or markdown: every
 * field is drawn as a JSX text node so a stranger's markup stays harmless text.
 */
export function MadeCredit({ made, label, testId, className = '' }: {
  made?: Made;
  label?: string;
  testId?: string;
  className?: string;
}) {
  if (!madeHasVisible(made)) return null;
  return (
    <div
      className={`rounded-md border border-white/10 bg-white/[0.04] px-3 py-2 text-[12px] leading-snug text-text-2 ${className}`}
      data-testid={testId ?? 'made-credit'}
    >
      {label && <p className="mb-1 truncate font-medium text-text">{label}</p>}
      {made?.by && (
        <p className="break-words text-text" data-testid="made-credit-by">
          Made by {made.by}
        </p>
      )}
      {made?.about && (
        <p className="mt-1 whitespace-pre-wrap break-words text-text-2" data-testid="made-credit-about">
          {made.about}
        </p>
      )}
      {made?.terms && (
        <div className="mt-1.5 border-t border-white/10 pt-1.5" data-testid="made-credit-terms">
          <p className="mb-0.5 text-[12px] font-medium text-muted">Terms</p>
          <p className="max-h-36 overflow-y-auto whitespace-pre-wrap break-words text-text-2">
            {made.terms}
          </p>
        </div>
      )}
    </div>
  );
}

/** List of credits for a file that carries more than one item. */
export function MadeCredits({ entries, testId = 'made-credits', className = '' }: {
  entries: MadeCreditEntry[];
  testId?: string;
  className?: string;
}) {
  const shown = entries.filter((e) => madeHasVisible(e.made));
  if (!shown.length) return null;
  return (
    <div className={`flex flex-col gap-2 ${className}`} data-testid={testId}>
      {shown.map((e, i) => (
        <MadeCredit key={`${e.label ?? 'item'}-${i}`} label={e.label} made={e.made} />
      ))}
    </div>
  );
}

const fieldCls = 'w-full rounded-md border border-border-strong bg-elevated px-3 py-2 text-[13px] pointer-coarse:min-h-11 pointer-coarse:text-[16px] text-text outline-none placeholder:text-faint focus:border-accent';

/**
 * Editable `by`, `about` and `terms` fields shown when exporting a file.
 * Pre-filled strictly from the item's own `made` block — never from the
 * account, because a name leaves this device only when its owner typed it.
 */
export function MadeForm({ value, onChange, prefix = 'made' }: {
  value: MadeDraft;
  onChange: (next: MadeDraft) => void;
  prefix?: string;
}) {
  return (
    <div className="flex flex-col gap-3" data-testid={`${prefix}-form`}>
      <label className="block">
        <span className="mb-1 block text-[12px] text-muted">Made by (optional)</span>
        <input
          type="text"
          maxLength={MADE_CUT.by}
          value={value.by}
          onChange={(e) => onChange({ ...value, by: e.target.value })}
          placeholder="Only what you type leaves this device"
          className={fieldCls}
          data-testid={`${prefix}-by`}
        />
      </label>
      {value.version !== undefined && (
        <label className="block">
          <span className="mb-1 block text-[12px] text-muted">Version (optional)</span>
          <input
            type="text"
            maxLength={MADE_DROP.version}
            value={value.version}
            onChange={(e) => onChange({ ...value, version: e.target.value })}
            placeholder="1, 1.2, beta…"
            className={fieldCls}
            data-testid={`${prefix}-version`}
          />
        </label>
      )}
      <label className="block">
        <span className="mb-1 block text-[12px] text-muted">About (optional)</span>
        <textarea
          rows={2}
          maxLength={MADE_CUT.about}
          value={value.about}
          onChange={(e) => onChange({ ...value, about: e.target.value })}
          placeholder="A short note for whoever opens this file"
          className={`${fieldCls} resize-y`}
          data-testid={`${prefix}-about`}
        />
      </label>
      <label className="block">
        <span className="mb-1 block text-[12px] text-muted">Terms (optional)</span>
        <textarea
          rows={3}
          maxLength={MADE_CUT.terms}
          value={value.terms}
          onChange={(e) => onChange({ ...value, terms: e.target.value })}
          placeholder="Your own terms, shown as plain text when opened"
          className={`${fieldCls} resize-y`}
          data-testid={`${prefix}-terms`}
        />
      </label>
    </div>
  );
}

/** Modal form that initializes its draft synchronously from `req`, so fields never flash empty or wipe existing values. */
function MadeExportSheet({ req }: { req: MadeExportRequest }) {
  const [draft, setDraft] = useState<MadeDraft>(() => (req.multi ? emptyMadeDraft() : draftOfMade(req.initial, req.version)));

  const submit = () => {
    const done = req.onExport;
    closeMadeExport();
    done(draft);
  };

  return (
    <Sheet title={req.title} onClose={closeMadeExport} width={480} height={520} testId="made-export-sheet" zIndex="z-[70]">
      <div className="flex h-full w-full flex-col gap-3 overflow-y-auto p-5">
        <p className="text-[12px] leading-relaxed text-muted">
          {req.note ?? (req.multi
            ? 'Leave blank to export without maker details. Only what you type here is added to the file.'
            : 'Leave blank to export without maker details. Your name and terms fill in next time; an id and version stay with the file so later saves can count up.')}
        </p>
        <MadeForm value={draft} onChange={setDraft} prefix="made-export" />
        <div className="mt-auto flex items-center justify-end gap-2 pt-2">
          <Button height={40} onClick={closeMadeExport} testId="made-export-cancel">Cancel</Button>
          <Button height={40} variant="primary" onClick={submit} testId="made-export-confirm">Export</Button>
        </div>
      </div>
    </Sheet>
  );
}

/** Shared modal opened on export from both the desk and the phone. */
export function MadeExportHost() {
  const req = useSyncExternalStore(subscribeMadeExport, getMadeExport, getMadeExport);
  const seq = useRef(0);
  const last = useRef<MadeExportRequest | null>(null);
  if (req !== last.current) {
    last.current = req;
    if (req) seq.current += 1;
  }
  if (!req) return null;
  return <MadeExportSheet key={seq.current} req={req} />;
}
