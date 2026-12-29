import { memo } from 'react';
import { CartridgesPanel } from '../CartridgesPanel';
import { SectionLabel } from './PhoneUi';

/**
 * The phone layout's Visual Cartridges & CG-L1 Hardware Controls card.
 * Shares `CartridgesPanel` directly with the desktop desk (`touch` sizing, never forked).
 */
export const PhoneCartridges = memo(function PhoneCartridges() {
  return (
    <>
      <SectionLabel>Cartridges &amp; Lamp Controls</SectionLabel>
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="phone-cartridges">
        <CartridgesPanel touch />
      </div>
    </>
  );
});
