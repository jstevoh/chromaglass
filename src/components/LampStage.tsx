import { useEffect, useRef, useState } from 'react';
import { LiquidVisualizer, type LiquidVisualizerHandle } from './LiquidVisualizer';
import { DEFAULT_SETTINGS, type VisualizerSettings } from '../types';
import type { AudioData } from '../hooks/useAudioAnalyzer';
import { PRESETS, findPreset } from '../presets';
import { lookParts } from '../lib/lookBuild';
import { useWakeLock } from '../hooks/useWakeLock';

const EMPTY = new Uint8Array(0);

/**
 * Legacy Lamp CG-L1 look IDs mapped to flagship WebGPU presets so older saved
 * state still opens a rich liquid plate immediately. Any real ChromaGlass
 * preset ID (`splodascope`, `acid-trip`, `poster-1969`, etc.) resolves as-is.
 */
const LEGACY_LOOK_MAP: Record<string, string> = {
  'glow-ink': 'splodascope',
  'vortex-rings': 'acid-trip',
  'amber-lamp': 'poster-1969',
  'midnight-oil': 'velvet-underground',
  'aurora-veil': 'aurora-borealis',
  'prism-drift': 'fractal-dream',
  'coral-tide': 'neon-coral-reef',
  'solar-bloom': 'solar-flare',
};

interface LampStatePayload {
  type: 'cg-lamp-state';
  lookId?: string;
  lamp?: number;
  night?: number;
  gain?: number;
  speed?: number;
  hold?: boolean;
}

interface LampMeterPayload {
  type: 'cg-lamp-meter';
  meter?: {
    level?: number;
    rms?: number;
    bass?: number;
    mid?: number;
    treble?: number;
    hit?: number;
    energy?: number;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return Math.max(lo, Math.min(hi, v));
}

function resolveLampPreset(lookId?: string | null) {
  const mapped = lookId ? (LEGACY_LOOK_MAP[lookId] ?? lookId) : 'splodascope';
  return findPreset(mapped) ?? findPreset('splodascope') ?? PRESETS[0];
}

function buildLampSettings(
  presetSettings: Partial<VisualizerSettings>,
  state: { gain: number; speed: number; lamp: number },
): VisualizerSettings {
  const merged: VisualizerSettings = { ...DEFAULT_SETTINGS, ...presetSettings };
  const baseImpact = typeof presetSettings.audioImpact === 'number'
    ? presetSettings.audioImpact
    : DEFAULT_SETTINGS.audioImpact;
  const baseSpeed = typeof presetSettings.globalSpeed === 'number'
    ? presetSettings.globalSpeed
    : DEFAULT_SETTINGS.globalSpeed;
  const baseRot = typeof presetSettings.rotationSpeed === 'number'
    ? presetSettings.rotationSpeed
    : DEFAULT_SETTINGS.rotationSpeed;
  return {
    ...merged,
    audioImpact: clamp(baseImpact * state.gain, 0.05, 2.5),
    globalSpeed: clamp(baseSpeed * state.speed, 0.002, 0.25),
    rotationSpeed: clamp(baseRot * state.speed, -2.0, 2.0),
    dimmer: clamp(state.lamp / 100, 0.15, 1.0),
  };
}

/**
 * Headless fullscreen WebGPU stage for the ChromaGlass Lamp (CG-L1) prototype
 * and appliance (`?lamp=1`).
 *
 * Mounts only `LiquidVisualizer` with zero desktop chrome or sign-in screens,
 * opens directly on `splodascope` (or `?look=<id>`), and accepts live knob,
 * preset, hold, and 20–60 Hz audio meter updates from the Lamp host window via
 * same-origin `postMessage`.
 */
export default function LampStage() {
  useWakeLock(true);
  const visualizerRef = useRef<LiquidVisualizerHandle>(null);

  const initialPreset = resolveLampPreset(
    new URLSearchParams(window.location.search).get('look'),
  );
  const [activeId, setActiveId] = useState<string>(initialPreset.id);
  const [knobs, setKnobs] = useState({ gain: 1.0, speed: 1.0, lamp: 85, hold: false });
  const [audio, setAudio] = useState<AudioData | null>(null);
  const lastPresetRef = useRef<string>('');
  const knobsRef = useRef(knobs);
  knobsRef.current = knobs;

  const activePreset = resolveLampPreset(activeId);
  const settings = buildLampSettings(activePreset.settings, knobs);

  // Lay the initial plate and re-seed whenever the Lamp switches presets.
  useEffect(() => {
    if (lastPresetRef.current === activePreset.id) return;
    lastPresetRef.current = activePreset.id;
    visualizerRef.current?.applyPreset(
      activePreset.id,
      undefined,
      lookParts(settings),
    );
  }, [activePreset.id, settings]);

  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== window.location.origin) return;
      const data = e.data as LampStatePayload | LampMeterPayload | null;
      if (!data || typeof data !== 'object') return;

      if (data.type === 'cg-lamp-state') {
        if (typeof data.lookId === 'string' && data.lookId) {
          const nextPreset = resolveLampPreset(data.lookId);
          setActiveId(nextPreset.id);
        }
        setKnobs((prev) => ({
          gain: typeof data.gain === 'number' ? clamp(data.gain, 0.2, 3.0) : prev.gain,
          speed: typeof data.speed === 'number' ? clamp(data.speed, 0.25, 2.0) : prev.speed,
          lamp: typeof data.lamp === 'number' ? clamp(data.lamp, 40, 100) : prev.lamp,
          hold: typeof data.hold === 'boolean' ? data.hold : prev.hold,
        }));
      } else if (data.type === 'cg-lamp-meter' && data.meter) {
        const m = data.meter;
        const g = knobsRef.current.gain;
        const bass = clamp((m.bass ?? 0) * g, 0, 1);
        const mid = clamp((m.mid ?? 0) * g, 0, 1);
        const treble = clamp((m.treble ?? 0) * g, 0, 1);
        const vol = clamp((m.level ?? m.rms ?? (bass * 0.45 + mid * 0.35 + treble * 0.2)) * g, 0, 1);
        const energy = clamp((m.energy ?? Math.max(vol, m.hit ?? 0)) * g, 0, 1);
        const total = bass + mid + treble + 1e-4;
        const centroid = clamp((mid * 0.5 + treble) / total, 0, 1);
        setAudio({
          frequencyData: EMPTY,
          timeDomainData: EMPTY,
          volume: vol,
          bass,
          mid,
          treble,
          energy,
          spectralCentroid: centroid,
          timbre: clamp(treble / total, 0, 1),
          complexity: clamp(Math.abs(mid - bass) + treble * 0.5, 0, 1),
          passage: clamp(0.35 + vol * 0.65, 0, 1),
          calibration: null,
          frameTs: performance.now(),
        });
      }
    };

    window.addEventListener('message', onMessage);
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage(
          {
            type: 'cg-lamp-ready',
            activeId: initialPreset.id,
            presets: PRESETS
              .filter((p) => p.id !== 'lava-lamp')
              .map((p) => ({ id: p.id, name: p.name, description: p.description })),
          },
          window.location.origin,
        );
      }
    } catch { /* standalone tab */ }

    return () => window.removeEventListener('message', onMessage);
  }, [initialPreset.id]);

  return (
    <div
      className="relative w-full h-screen bg-black overflow-hidden text-white overlays-hidden"
      data-testid="lamp-stage"
    >
      <LiquidVisualizer
        ref={visualizerRef}
        audioData={audio}
        settings={settings}
        isActive={!knobs.hold}
      />
    </div>
  );
}
