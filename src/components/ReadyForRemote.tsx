import { useEffect, useSyncExternalStore } from 'react';
import { useShowReady } from '../app/readyNow';
import { publishReadyReport, readReadyWanted, subscribeReadyWanted } from '../app/readyReport';

/**
 * The Ready list worked out for a phone that holds the remote (PLAN 54r-6a).
 * It draws nothing: it is here because the list's readings are hooks, and
 * hooks need a component to run in.
 *
 * Not in `useRemote`, where the rest of the snapshot is gathered, because that
 * runs in App(): the list reads the sound four times a second and counts the
 * kept files, and there each new reading would render the whole app again. In
 * a leaf of its own it renders two empty components.
 *
 * Two components and not one, because a hook cannot be skipped: the outer one
 * waits for a remote to be listening, and only then is the inner one, with its
 * timers, mounted at all.
 */
export function ReadyForRemote() {
  const wanted = useSyncExternalStore(subscribeReadyWanted, readReadyWanted, () => false);
  return wanted ? <WorkOut /> : null;
}

function WorkOut() {
  const report = useShowReady();
  useEffect(() => { publishReadyReport(report); }, [report]);
  return null;
}
