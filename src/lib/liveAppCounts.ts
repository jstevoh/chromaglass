/**
 * The Mac app's stream counts as the page reads them (13-native-9c-5).
 *
 * Under the Metal plate the app encodes the stream's picture (13-native-9c,
 * mac/…/SurfaceStreamer.swift) and its `state` reply carries what each
 * output's encoder did under `appVideo.outputs`. The page folds those into
 * its own counts (LiveEncoder's countsOf), so the panel, the pill and the
 * checks read one number whoever encoded the frame. This file has no imports
 * on purpose: macshell-live imports it under plain Node (as it does
 * liveCrop.ts) to read back a row the app's probe built, which the rest of
 * liveAppVideo.ts, with its canvases and cards, could not be loaded for.
 */

/**
 * The names of the app's counts for one output, in the order the app writes
 * them (13-native-9c-5). They were typed twice, once here and once in the
 * app's streamer, and nothing held the two equal: a name changed on one side
 * would read as a zero on the other, quietly, because `appVideoCounts` takes a
 * missing count as nought. The app's copy is now one list in its shared core,
 * which the probe prints (`cgshell-probe live`, line `countfields`), and
 * macshell-live fails when the two lists differ or when a row the app builds
 * from its list does not read back here as the numbers it was given.
 */
export const APP_VIDEO_COUNT_FIELDS = ['encoded', 'keys', 'bytes', 'behind', 'repeats', 'failed', 'unwritten'] as const;
export type LiveAppVideoCountField = typeof APP_VIDEO_COUNT_FIELDS[number];

/** The app's counts for one output, as its `state` reply carries them under `appVideo`. */
export type LiveAppVideoCounts = { id: string } & Record<LiveAppVideoCountField, number>;

/** The app's counts out of a transport state's `appVideo`, for one output; null when it has none. */
export function appVideoCounts(appVideo: unknown, id: string): LiveAppVideoCounts | null {
  const list = (appVideo as { outputs?: unknown } | null | undefined)?.outputs;
  if (!Array.isArray(list)) return null;
  const o = list.find((x) => (x as { id?: unknown })?.id === id) as Partial<LiveAppVideoCounts> | undefined;
  if (!o) return null;
  const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
  const counts = { id } as LiveAppVideoCounts;
  for (const f of APP_VIDEO_COUNT_FIELDS) counts[f] = n(o[f]);
  return counts;
}
