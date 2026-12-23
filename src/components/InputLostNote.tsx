/**
 * The loud warning shown when the audio input disconnects mid-show (PLAN.md
 * 14g, 14ad-1, 24.2). One component for the desk's Sound panel and the phone's
 * sound sheet, mirroring SystemSoundNote so both layouts say the same thing.
 */
import { useInputLost, inputLostWords } from '../app/inputLostNow';

export function InputLostNote({ className, testId }: { className: string; testId: string }) {
  const lost = useInputLost();
  if (!lost) return null;
  return (
    <p
      className={`${className} rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2 font-medium leading-snug text-warn`}
      role="alert"
      data-testid={testId}
    >
      {inputLostWords(lost)}
    </p>
  );
}
