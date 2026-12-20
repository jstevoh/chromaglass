/**
 * Download progress and stall detection for `main.tsx`'s `Loading` fallback
 * (PLAN.md 14v-15).
 *
 * `Loading` previously waited on a fixed 8 s timer before dismissing the intro
 * and showing the stale-cache recovery button. On a phone over a weak signal,
 * the app's ~760 kB gzipped chunks can legitimately take longer than 8 s to
 * arrive. We sum bytes received from Resource Timing so the loading line shows
 * download progress, reset the stall timer whenever new bytes finish arriving,
 * and extend the stall window when `navigator.connection` classes the link as
 * 3g or slower, or asks to save data.
 */

export const STALL_TIMEOUT_MS = 8_000;
export const SLOW_LINK_TIMEOUT_MS = 24_000;

export interface NetworkConnectionLike {
  effectiveType?: string;
  downlink?: number;
  rtt?: number;
  saveData?: boolean;
  addEventListener?: (type: 'change', listener: () => void) => void;
  removeEventListener?: (type: 'change', listener: () => void) => void;
}

export interface ResourceSizeLike {
  transferSize?: number;
  encodedBodySize?: number;
  decodedBodySize?: number;
}

/** Pick the wire transfer size when present, falling back to cached body sizes. */
export function entryBytes(entry: ResourceSizeLike): number {
  if (typeof entry.transferSize === 'number' && entry.transferSize > 0) return entry.transferSize;
  if (typeof entry.encodedBodySize === 'number' && entry.encodedBodySize > 0) return entry.encodedBodySize;
  if (typeof entry.decodedBodySize === 'number' && entry.decodedBodySize > 0) return entry.decodedBodySize;
  return 0;
}

/** Total bytes recorded across navigation and resource entries so far. */
export function readBytesReceived(
  perf: Pick<Performance, 'getEntriesByType'> | undefined = typeof performance !== 'undefined' ? performance : undefined,
): number {
  if (!perf?.getEntriesByType) return 0;
  let total = 0;
  for (const entry of perf.getEntriesByType('navigation')) {
    total += entryBytes(entry as ResourceSizeLike);
  }
  for (const entry of perf.getEntriesByType('resource')) {
    total += entryBytes(entry as ResourceSizeLike);
  }
  return total;
}

/**
 * True when `navigator.connection` indicates a slow or data-saving link.
 *
 * Only the browser's own class of the link is read, not its raw `downlink` and
 * `rtt`. Chromium already derives `effectiveType` from those two, with its own
 * thresholds (`3g` below about 0.7 Mb/s or above about 270 ms), and the raw
 * figures it hands a page are coarse estimates that sit low before any real
 * traffic has been measured: headless Chromium reports `4g` with a downlink of
 * 1.4 Mb/s on a local server. An earlier cut of this function also called any
 * downlink under 1.5 Mb/s slow, so a 4g link waited 24 s for the way out
 * instead of 8 (`scripts/intro.mjs` check 8 never saw the button in its 20 s).
 * Nor does a 1.4 Mb/s link need the longer window: the stall timer restarts on
 * every resource that finishes, and the largest chunk lands well inside 8 s at
 * that rate. Browsers without the API (Safari, Firefox) keep the 8 s window.
 */
export function isSlowConnection(conn: NetworkConnectionLike | undefined): boolean {
  if (!conn) return false;
  if (conn.saveData) return true;
  return conn.effectiveType === 'slow-2g' || conn.effectiveType === '2g' || conn.effectiveType === '3g';
}

/** How long without byte progress before offering stale-cache recovery. */
export function staleWaitMs(conn: NetworkConnectionLike | undefined): number {
  return isSlowConnection(conn) ? SLOW_LINK_TIMEOUT_MS : STALL_TIMEOUT_MS;
}

/** Format the loading status line, kept short enough for one line on a 390 px phone. */
export function formatLoadingLine(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return 'Loading';
  if (bytes < 1024) return `Loading · ${Math.round(bytes)} B`;
  if (bytes < 1024 * 1024) return `Loading · ${Math.round(bytes / 1024)} kB`;
  return `Loading · ${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/** Read `navigator.connection` if the browser exposes Network Information API. */
export function getNetworkConnection(): NetworkConnectionLike | undefined {
  if (typeof navigator === 'undefined') return undefined;
  const nav = navigator as Navigator & {
    connection?: NetworkConnectionLike;
    mozConnection?: NetworkConnectionLike;
    webkitConnection?: NetworkConnectionLike;
  };
  return nav.connection ?? nav.mozConnection ?? nav.webkitConnection;
}
