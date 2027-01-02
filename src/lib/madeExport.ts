/**
 * One request slot for the shared export-attribution dialog (`MadeExportSheet`),
 * so any surface (desk, phone, Settings -> Liquids, Sequences, Songs, Set menu)
 * can let a maker type optional `by`, `about` and `terms` before downloading a
 * file without prop-drilling through `App.tsx` or `PhoneStage.tsx`.
 *
 * Pure module with no React import besides `src/lib`'s usual hook pattern so
 * `hooks/useUserPresets.ts` and `app/useSetActions.ts` can both call it.
 */
import { madeFromInput, patchMade, withMade, type Made } from './strangerFile.ts';

export interface MadeDraft {
  by: string;
  about: string;
  terms: string;
  version?: string;
}

export interface MadeExportRequest {
  title: string;
  /** Optional guidance (for instance when exporting multiple items at once). */
  note?: string;
  /** Pre-filled from the item's own `made` block (or `chromaglass-maker` for your own unattributed item) — never from the account. */
  initial?: Made;
  /** Several things in one file (or a built-in item): starts empty with no Version box, and remembers nothing. */
  multi?: boolean;
  /** Initial value for the Version box (`made-export-version`); omitted when `multi` or unset. */
  version?: string;
  onExport: (draft: MadeDraft) => void;
}

let current: MadeExportRequest | null = null;
const listeners = new Set<() => void>();
const notify = () => { for (const fn of listeners) fn(); };

export const emptyMadeDraft = (): MadeDraft => ({ by: '', about: '', terms: '' });
export const draftOfMade = (made?: Made, version?: string): MadeDraft => ({
  by: made?.by ?? '',
  about: made?.about ?? '',
  terms: made?.terms ?? '',
  ...(version !== undefined ? { version } : {}),
});

export function askMadeExport(req: MadeExportRequest): void {
  current = req;
  notify();
}

export function closeMadeExport(): void {
  if (!current) return;
  current = null;
  notify();
}

export function getMadeExport(): MadeExportRequest | null {
  return current;
}

export function subscribeMadeExport(fn: () => void): () => void {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

/**
 * Apply an export dialog's draft to one or more items: a single item updates
 * its editable `by`/`about`/`terms` (keeping `id`, `version`, `maker`, and
 * omitting `made` when nothing remains), while in a collection only the items
 * with no `made` block take it, so nobody's work goes out under another name.
 */
export function applyMadeToMany<T extends { made?: Made }>(items: T[], draft?: MadeDraft): T[] {
  if (!draft) return items;
  if (items.length === 1) return [withMade(items[0], madeFromInput(draft, items[0].made))];
  return items.map((item) => patchMade(item, draft));
}
