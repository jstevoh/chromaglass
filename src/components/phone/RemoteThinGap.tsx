import type { VisualizerSettings } from '../../types';
import { Slider } from '../RemoteSlider';

/**
 * Thin-gap rheology and wind sliders for the remote control (PLAN 34a-15):
 * Thickness, Shear Thinning, Shear Thickening, Odd Viscosity, Wind, and Wind
 * Flutter while Thin Gap is on. Kept in its own component beside the other
 * phone modules so `RemoteControl.tsx` stays under its 100 KB size ceiling.
 */
export function RemoteThinGap({
  thinGapOn,
  value,
  connected,
  onDrag,
  onChange,
}: {
  thinGapOn: boolean;
  value: (key: keyof VisualizerSettings) => unknown;
  connected: boolean;
  onDrag: (field: keyof VisualizerSettings, dragging: boolean) => void;
  onChange: (field: keyof VisualizerSettings, v: number) => void;
}) {
  const props = { connected, onDrag, onChange };
  return (
    <>
      {thinGapOn && (
        <>
          <Slider label="Thickness" field="gapThickness" step={0.05} value={value('gapThickness') as number | undefined} {...props} />
          <Slider label="Shear Thinning" field="shearThinning" step={0.05} value={value('shearThinning') as number | undefined} {...props} />
          <Slider label="Shear Thickening" field="shearThickening" step={0.05} value={value('shearThickening') as number | undefined} {...props} />
          <Slider label="Odd Viscosity" field="oddViscosity" step={0.05} value={value('oddViscosity') as number | undefined} {...props} />
          <Slider label="Oil Partition" field="oilPartition" step={0.05} value={value('oilPartition') as number | undefined} {...props} />
          <Slider label="Stick-Slip" field="stickSlip" step={0.05} value={value('stickSlip') as number | undefined} {...props} />
          <Slider label="Active Nematic" field="activeNematic" step={0.05} value={value('activeNematic') as number | undefined} {...props} />
          <Slider label="Wind" field="wind" step={0.05} value={value('wind') as number | undefined} {...props} />
          <Slider label="Wind Flutter" field="windFlutter" step={0.05} value={value('windFlutter') as number | undefined} {...props} />
        </>
      )}
      <Slider label="3D Droplets" field="ssfrDroplets" step={0.05} value={value('ssfrDroplets') as number | undefined} {...props} />
      <Slider label="Photon Caustics" field="photonCaustics" step={0.05} value={value('photonCaustics') as number | undefined} {...props} />
      <Slider label="Subsurface Glow" field="subsurfaceGlow" step={0.05} value={value('subsurfaceGlow') as number | undefined} {...props} />
      <Slider label="Lagrangian Tracers" field="particleTracers" step={0.05} value={value('particleTracers') as number | undefined} {...props} />
      <Slider label="Slime Network" field="physarum" step={0.05} value={value('physarum') as number | undefined} {...props} />
      <Slider label="Crystal Growth" field="dlaGrowth" step={0.05} value={value('dlaGrowth') as number | undefined} {...props} />
    </>
  );
}
