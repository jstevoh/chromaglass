/**
 * The line that says the Mac app's System audio has heard nothing, or could not
 * start (PLAN.md 13-native-3a). One component for the desk's Sound panel and the
 * phone's sound sheet, so the two cannot come to say different things: each
 * gives only its own type size.
 *
 * It takes no props for what to say. The watcher that knows runs only while
 * System audio is the chosen source in the native app (app/systemHeardNow.ts,
 * started by useSoundSource), and takes its notice down when the source is let
 * go, so wherever this is drawn it is empty on the site, in the Electron app,
 * on an iPhone and for every other source. Why it is needed at all, and why the
 * words say "has heard nothing so far" rather than "macOS refused": the long
 * comment in lib/systemHeard.ts.
 */
import { useSystemHeard } from '../app/systemHeardNow';
import { systemHeardWords } from '../lib/systemHeard';

export function SystemSoundNote({ className, testId }: { className: string; testId: string }) {
  const notice = useSystemHeard();
  if (!notice) return null;
  return (
    <p className={`${className} leading-snug text-warn`} role="status" data-testid={testId} data-kind={notice.kind}>
      {systemHeardWords(notice)}
    </p>
  );
}
