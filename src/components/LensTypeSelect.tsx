import { LENS_TYPE_OPTIONS } from '../lib/lensUi';
import { lensPickPatch, lensPickValue, ownLensOptions } from '../lib/lensFile';
import { useOwnLenses } from '../hooks/useOwnLenses';
import type { VisualizerSettings } from '../types';

/**
 * The Lens Type drop-down the desk, the phone and the remote share (PLAN
 * 31f-4, 31f-5): the built-in lenses, then the owner's own from the shelf
 * under "Your lenses".
 *
 * Why one component and not three copies of the list: an own lens is two
 * settings at once (`lensOwn` carries the lens, `lensType` stays what it was
 * so clearing the own lens brings it back), and the rules for which option is
 * lit and what a pick writes live in `lensPickValue` and `lensPickPatch` in
 * lib/lensFile.ts. Three copies of the markup that each had to remember to
 * clear `lensOwn` on a built-in pick is how one of them would forget. The
 * phone and the remote run on another device with their own shelf, so an own
 * lens that the show is drawing but this device has never saved still shows,
 * marked "(from the show)", rather than reading as a built-in.
 *
 * Choosing an own lens from the shelf is not gated: a Free or Home show can
 * play a lens it was given in a preset. Making, editing and loading lens
 * files is Pro, in the Lens Designer.
 */
export function LensTypeSelect({ lensType, lensOwn, onPatch, className, optionClassName, disabled, testId, ariaLabel }: {
  lensType: number | undefined;
  lensOwn: string | undefined;
  onPatch: (patch: Partial<VisualizerSettings>) => void;
  className: string;
  optionClassName?: string;
  disabled?: boolean;
  testId: string;
  ariaLabel?: string;
}) {
  const [shelf] = useOwnLenses();
  const own = ownLensOptions(shelf, lensOwn);
  return (
    <select
      value={lensPickValue({ lensType, lensOwn })}
      disabled={disabled}
      onChange={(e) => {
        const patch = lensPickPatch(e.target.value, shelf, lensOwn);
        if (patch) onPatch(patch);
      }}
      className={className}
      aria-label={ariaLabel}
      data-testid={testId}
    >
      {LENS_TYPE_OPTIONS.map((opt) => (
        <option key={opt.id} value={String(opt.index)} className={optionClassName}>{opt.label}</option>
      ))}
      {own.length > 0 && (
        <optgroup label="Your lenses">
          {own.map((o) => (
            <option key={o.value} value={o.value} className={optionClassName}>{o.label}</option>
          ))}
        </optgroup>
      )}
    </select>
  );
}
