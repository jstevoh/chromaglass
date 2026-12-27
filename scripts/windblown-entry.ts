// The page half of scripts/windblown.mjs: Windblown laid and stepped by the
// app's own FluidSimulation on the app's own solver, and nothing drawn. What it
// hands back is the dye the plate holds, because every claim about this look is
// about what the paint does, and a picture adds a lamp and a glint to that.
import { WebGPUFluid } from '../src/gpu/fluid';
import { PRESETS } from '../src/presets';
import { DEFAULT_SETTINGS } from '../src/types';
import type { VisualizerSettings } from '../src/types';
import { GRID_SIZE } from '../src/sim/constants';
import { FluidSimulation } from '../src/sim/fluidSimulation';
import { restartStreams, setShowSeed } from '../src/lib/rng';

type Arm = { set: Partial<VisualizerSettings>; steps: number; at?: number[]; bare?: boolean; calm?: number };

const api = {
  /**
   * One run of the look: laid, then `steps` steps with `set` over its settings.
   * The wind drops after `calm` steps, or never if that is not given. The dye is read at each count in `at` and at the end. `bare` pulls the
   * clumps up by the roots and leaves the same paint where it is, which is the
   * control for "it is the roots that hold them".
   */
  async run(N: number, { set, steps, at = [], bare = false, calm = steps }: Arm): Promise<{ dye: number[][]; laid: number; over: boolean }> {
    const adapter = await navigator.gpu.requestAdapter();
    if (!adapter) throw new Error('no WebGPU adapter');
    const f32 = adapter.features.has('float32-filterable');
    const device = await adapter.requestDevice({ requiredFeatures: f32 ? ['float32-filterable'] : [] });
    device.addEventListener('uncapturederror', (e) => console.log('gpu error', (e as GPUUncapturedErrorEvent).error.message.slice(0, 300)));
    const solver = new WebGPUFluid(device, N, GRID_SIZE, { float32Filterable: f32 });
    const settings: VisualizerSettings = { ...DEFAULT_SETTINGS, ...PRESETS.find(p => p.id === 'windblown')!.settings, layerCount: 1, wind: 0, windFlutter: 0, brushwork: 0, ...set };
    setShowSeed(1);
    restartStreams('look:windblown', 'plate.');
    const fluid = new FluidSimulation(GRID_SIZE, 0, 0.0001, 0.01);
    fluid.attachGpu(solver);
    fluid.seedPreset('windblown', () => 0);
    await solver.prepareThinGap();
    if (bare) (fluid as unknown as { planted: string }).planted = 'nothing-planted';
    const dye: number[][] = [], read = async () => { dye.push(Array.from(await solver.readField('dye', 'gpu'))); };
    for (let k = 1; k <= steps; k++) {
      if (k === calm + 1) settings.wind = settings.windFlutter = 0;
      fluid.step(settings, k / 60, () => 0);
      if (k === 1 || at.includes(k) || k === steps) { await solver['device'].queue.onSubmittedWorkDone(); await read(); }
    }
    /*
      The brush's own door into the solver, tried by hand on the plate as it now
      stands: two boxes, one that half buries what is there under a known paint
      and one that buries it whole. Read back cell for cell on the page, since
      it is four numbers a cell and the answer is one word.
    */
    const was = dye[dye.length - 1], w = 9, h = 5, boxes = [[20, 31, 0.5], [100, 60, 0]].map(([x, y, k]) => ({
      x, y, w, h, keep: new Float32Array(w * h).fill(k), add: Float32Array.from({ length: w * h * 4 }, (_, i) => 0.1 + 0.01 * i),
    }));
    solver.layOver(boxes);
    await read();
    const now = dye.pop()!;
    let over = true;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let c = 0; c < 4; c++) {
      const i = (x + y * N) * 4 + c, b = boxes.find(q => x >= q.x && x < q.x + w && y >= q.y && y < q.y + h);
      const j = b ? x - b.x + (y - b.y) * w : 0;
      const want = b ? was[i] * b.keep[j] + b.add[j * 4 + c] : was[i];
      if (Math.abs(now[i] - want) > 2e-3 * Math.max(1, want)) over = false;
    }
    const laid = (fluid as unknown as { painter: { laid: number } | null }).painter?.laid ?? 0;
    device.destroy();
    return { dye, laid, over };
  },
};

Object.assign(window, { windblownLab: api, labReady: true });
