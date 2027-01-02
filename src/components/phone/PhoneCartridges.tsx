import { memo } from 'react';
import { CartridgesPanel } from '../CartridgesPanel';
import { SectionLabel } from './PhoneUi';

/**
 * The phone layout's Cartridges card (PLAN 34a-10b), in the More sheet above
 * Add-ons: the same shelf the desk shows, with touch-sized switches and sliders.
 * Always shown, because the cartridge the app carries needs no file and no show
 * server to play.
 */
export const PhoneCartridges = memo(function PhoneCartridges() {
  return (
    <>
      <SectionLabel>Cartridges</SectionLabel>
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="phone-cartridges">
        <CartridgesPanel touch />
      </div>
    </>
  );
});
