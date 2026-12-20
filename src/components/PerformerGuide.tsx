import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { ClipboardList, Wrench } from 'lucide-react';
import { LIT } from './ui';
import gigCardRaw from './performer-gig-card.md?raw';
import symptomsRaw from './performer-symptoms.md?raw';

interface GigCardItem {
  title: string;
  body: string;
}

interface GigCardPage {
  number: number;
  title: string;
  items: GigCardItem[];
}

interface SymptomRow {
  symptom: string;
  cause: string;
  fix: string;
}

function parseGigCard(raw: string): { intro: string; pages: GigCardPage[] } {
  const lines = raw.split(/\r?\n/);
  let intro = '';
  const pages: GigCardPage[] = [];
  let current: GigCardPage | null = null;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('# ')) continue;
    const pageMatch = trimmed.match(/^##\s+Page\s+(\d+):\s*(.+)$/);
    if (pageMatch) {
      current = { number: Number(pageMatch[1]), title: pageMatch[2].trim(), items: [] };
      pages.push(current);
      continue;
    }
    const itemMatch = trimmed.match(/^-\s+\*\*(.+?)\*\*:\s*(.+)$/);
    if (itemMatch && current) {
      current.items.push({ title: itemMatch[1].trim(), body: itemMatch[2].trim() });
      continue;
    }
    if (!current && !intro) intro = trimmed;
  }

  return { intro, pages };
}

function parseSymptoms(raw: string): { intro: string; rows: SymptomRow[] } {
  const lines = raw.split(/\r?\n/);
  let intro = '';
  const rows: SymptomRow[] = [];

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('# ')) continue;
    const rowMatch = trimmed.match(/^-\s+\*\*(.+?)\*\*\s*\|\s*(.+?)\s*\|\s*(.+)$/);
    if (rowMatch) {
      rows.push({
        symptom: rowMatch[1].trim(),
        cause: rowMatch[2].trim(),
        fix: rowMatch[3].trim(),
      });
      continue;
    }
    if (!intro) intro = trimmed;
  }

  return { intro, rows };
}

/** Render inline backtick spans as crisp key/label chips at >= 12px. */
function InlineText({ text }: { text: string }): ReactNode {
  const parts = text.split(/(`[^`]+`)/g);
  return (
    <>
      {parts.map((part, idx) =>
        part.startsWith('`') && part.endsWith('`') ? (
          <span
            key={idx}
            className="font-mono text-[12px] text-white/90 bg-white/10 rounded px-1.5 py-0.5"
          >
            {part.slice(1, -1)}
          </span>
        ) : (
          <Fragment key={idx}>{part}</Fragment>
        ),
      )}
    </>
  );
}

/**
 * Two-page performer gig card, parsed from `performer-gig-card.md` and bundled
 * into the app so it works completely offline on stage and on a phone.
 */
export function GigCardView({ compact = false }: { compact?: boolean }) {
  const { intro, pages } = useMemo(() => parseGigCard(gigCardRaw), []);
  const [pageFilter, setPageFilter] = useState<'all' | 1 | 2>('all');
  const visiblePages = pageFilter === 'all' ? pages : pages.filter(p => p.number === pageFilter);

  return (
    <div data-testid="gig-card" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[13px] leading-relaxed text-white/75">{intro}</p>
        {!compact && (
          <div className="flex items-center gap-1.5" role="group" aria-label="Gig card pages">
            {([
              ['all', 'Both pages'],
              [1, 'Page 1'],
              [2, 'Page 2'],
            ] as const).map(([key, label]) => (
              <button
                key={String(key)}
                type="button"
                onClick={() => setPageFilter(key)}
                aria-pressed={pageFilter === key}
                data-testid={`gig-card-filter-${key}`}
                className={`min-h-[44px] sm:min-h-[34px] px-3 py-1.5 rounded-lg text-[12px] font-medium border transition-colors ${
                  pageFilter === key
                    ? LIT
                    : 'border-white/15 bg-white/5 text-white/75 hover:bg-white/10 hover:text-white'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {visiblePages.map(page => (
          <section
            key={page.number}
            data-testid={`gig-card-page-${page.number}`}
            className="rounded-xl border border-white/15 bg-white/[0.04] p-4 sm:p-5 flex flex-col gap-3"
          >
            <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <ClipboardList size={15} className="text-white/80 shrink-0" aria-hidden />
                <h4 className="text-[14px] font-semibold text-white">{page.title}</h4>
              </div>
              <span className="text-[12px] font-medium text-white/70 shrink-0">
                Page {page.number} of {pages.length}
              </span>
            </div>

            <ol className="space-y-3">
              {page.items.map((item, idx) => (
                <li key={item.title} className="flex gap-3 text-[13px] leading-relaxed">
                  <span className="text-[12px] font-mono font-semibold text-white/70 w-5 shrink-0 pt-0.5">
                    {idx + 1}.
                  </span>
                  <div className="min-w-0">
                    <div className="font-semibold text-white/95">{item.title}</div>
                    <p className="text-[12px] leading-[1.65] text-white/75 mt-0.5">
                      <InlineText text={item.body} />
                    </p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        ))}
      </div>
    </div>
  );
}

/**
 * Offline symptom-to-fix stage reference, parsed from `performer-symptoms.md`.
 */
export function SymptomToFixView() {
  const { intro, rows } = useMemo(() => parseSymptoms(symptomsRaw), []);

  return (
    <div data-testid="symptom-to-fix" className="space-y-4">
      <div className="flex items-center gap-2">
        <Wrench size={15} className="text-white/80 shrink-0" aria-hidden />
        <p className="text-[13px] leading-relaxed text-white/75">{intro}</p>
      </div>

      <div className="divide-y divide-white/10 rounded-xl border border-white/15 bg-white/[0.04] overflow-hidden">
        {rows.map(row => (
          <div
            key={row.symptom}
            data-testid="symptom-row"
            className="p-4 grid grid-cols-1 md:grid-cols-12 gap-2 md:gap-4 items-start"
          >
            <div className="md:col-span-4 text-[13px] font-semibold text-white">
              {row.symptom}
            </div>
            <div className="md:col-span-4 text-[12px] leading-relaxed text-white/70">
              <span className="font-semibold text-white/85 md:hidden">Why: </span>
              <InlineText text={row.cause} />
            </div>
            <div className="md:col-span-4 text-[12px] leading-relaxed text-white/90">
              <span className="font-semibold text-white md:hidden">Fix now: </span>
              <InlineText text={row.fix} />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
