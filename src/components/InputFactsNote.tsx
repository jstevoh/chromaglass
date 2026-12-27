/**
 * The input's sample rate, channel count, clipping (PLAN.md 14g-1c) and steady
 * 50/60 Hz hum (PLAN.md 14g-1f). One component for the desk's Sound panel and
 * the phone's sound sheet, so both layouts say the same thing. The caller shows
 * it only while the source is the audio input: a played file or the drone has a
 * stream too, but no input.
 */
import { useInputFacts, inputFactsWords, INPUT_CLIPPING_WORDS, inputHumWords } from '../hooks/useInputFacts';

export function InputFactsNote({ className, testId }: { className: string; testId: string }) {
  const facts = useInputFacts();
  if (!facts) return null;
  return (
    <div className={`${className} leading-snug`}>
      <p className="text-muted" data-testid={testId}>{inputFactsWords(facts)}</p>
      {facts.clipping && (
        <p
          className="mt-1.5 rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2 font-medium text-warn"
          role="alert"
          data-testid={`${testId}-clipping`}
        >
          {INPUT_CLIPPING_WORDS}
        </p>
      )}
      {facts.humHz != null && (
        <p
          className="mt-1.5 rounded-lg border border-warn/40 bg-warn/10 px-2.5 py-2 font-medium text-warn"
          role="alert"
          data-testid={`${testId}-hum`}
        >
          {inputHumWords(facts.humHz)}
        </p>
      )}
    </div>
  );
}
