import { memo } from 'react';
import { useDevices } from '../../lib/devices';
import { GadgetsPanel } from '../GadgetsList';
import { SectionLabel } from './PhoneUi';

/**
 * The phone layout's Gadgets card (PLAN 61a-6), inside the More sheet below
 * "Ready for the show".
 *
 * This is the phone layout of the laptop's own page (`PhoneStage.tsx`), never
 * the lent phone remote (`?remote`, `RemoteControl.tsx`), so it gets the full
 * shared `GadgetsPanel` with 44 px touch targets. Nothing renders when no show
 * server has sent a `device-list` snapshot.
 */
export const PhoneGadgets = memo(function PhoneGadgets() {
  const state = useDevices();
  if (!state) return null;
  return (
    <>
      <SectionLabel>Gadgets</SectionLabel>
      <div className="rounded-2xl border border-white/10 bg-white/5 p-4" data-testid="phone-gadgets">
        <GadgetsPanel touch />
      </div>
    </>
  );
});
