import type { GpuProfiler } from '../kit';

/**
 * A stage's pass that times each kernel in it on its own (PLAN 52-13a-8).
 *
 * What was asked: on the owner's Macs a 768² step spends 57 % of its time in
 * "advect dye", 20 % in "mix" and 17 % in "carry heat" (`npm run stages`,
 * 2026-12-21), and each of those stages is ten to forty dispatches of several
 * different kernels: the faces, the substep plan, the dye's carry, each
 * liquid's, the solvent's, the heat's. The stage timer cannot say which
 * kernel inside the stage the time is, and the tools that could name it from
 * outside all failed on this app: Apple's `metalperftrace` reports "No game
 * performance session found" for a WebGPU step, the command-line "Metal GPU
 * Counters" instrument returns a row of zeros, and in a Metal System Trace
 * every shader the browser compiles is called `dawn_entry_point_<hex>`
 * (52-13a-5, 52-13a-8). So the app asks itself, the same way the stage timer
 * does and one level down.
 *
 * `timestampWrites` belongs to a pass, so a kernel is timed by giving it a
 * pass. This object stands where the stage's pass stood and has the five
 * methods a step calls on one. It opens a real pass whenever the pipeline
 * changes, labelled `stage/kernel` from the label every pipeline is built
 * with (`Kit.computeDescriptor`), and closes it at the next change. A run of
 * dispatches through one pipeline (a Jacobi sweep, the pairs of a carry)
 * shares a pass, so the count of extra boundaries is the count of times a
 * stage changes kernel, not the count of dispatches.
 *
 * The bind groups are remembered and set again on each real pass, because a
 * pass starts with none bound and the step's code relies, rightly, on a group
 * staying bound from one pipeline to the next inside what it believes is a
 * single pass. Nothing is set before the first dispatch needs it, so a stage
 * that sets a pipeline and then dispatches nothing opens no pass: an empty
 * pass on Metal keeps a stale timestamp (47p-7c-2g-2).
 *
 * The order of the work is the order the step encoded it in: WebGPU orders
 * dispatches within a pass and between passes alike. What changes is the
 * number of pass boundaries, a few hundred a step at a fine grid instead of
 * forty, so the sum under this flag reads higher than a step's real cost and
 * `npm run stages -- --kernels` prints it beside the single-pass number. Read
 * the shares. `untimed` counts the passes the profiler had no slot left for
 * in a frame: a share is only to be trusted while it stays 0.
 *
 * Off unless `?stages=kernels` asks. With it off `stage` in the core never
 * builds one of these, and `npm run encode`'s count of what a step makes is
 * unchanged.
 */
/**
 * Timestamp slots for a solver timed kernel by kernel: a pass each, per frame.
 * 2048 slots is a 4096-entry query set, the most WebGPU allows. Counted on
 * the owner's Air, 2026-12-27: Chemical Clock at 768² opens 69 passes a step
 * and Milk Marble 162, but Classic with a bubble on its plate opens well over
 * a thousand, because each of its three carries encodes up to 113 substeps
 * and with air every substep is four kernels in turn (the give, the donor's
 * start, its passes, the carry). A step that still runs out says so
 * (`untimed`).
 */
export const KERNEL_SLOTS = 2048;

export class KernelPass {
  /** Real passes this object opened that the profiler had no timestamp slot for. */
  untimed = 0;
  private enc: GPUCommandEncoder | null = null;
  private stageLabel = '';
  private pipeline: GPUComputePipeline | null = null;
  private real: GPUComputePassEncoder | null = null;
  private readonly groups: (GPUBindGroup | null)[] = [];
  private readonly offsets: (number[] | undefined)[] = [];
  /**
   * How many passes each `stage/kernel` has had this step. A carry runs the
   * same kernel again after another has had its turn, and the profiler keeps
   * one smoothed reading per label, so two passes under one name would be
   * averaged where their sum is what the kernel costs a step. Each occurrence
   * gets its own name (`#0`, `#1`, …) and the harness adds them up.
   */
  private readonly turns = new Map<string, number>();

  constructor(private readonly profiler: GpuProfiler) {}

  /** A step is starting: its first pass through a kernel is `#0` again. */
  newStep(): void {
    this.turns.clear();
  }

  /** Stand in for the pass of the stage `label`; the previous stage must have been ended. */
  begin(enc: GPUCommandEncoder, label: string): GPUComputePassEncoder {
    this.enc = enc;
    this.stageLabel = label;
    this.pipeline = null;
    this.groups.length = 0;
    this.offsets.length = 0;
    return this as unknown as GPUComputePassEncoder;
  }

  setPipeline(pipeline: GPUComputePipeline): void {
    if (pipeline === this.pipeline) return;
    this.close();
    this.pipeline = pipeline;
  }

  setBindGroup(index: number, group: GPUBindGroup | null, offsets?: Iterable<number>): void {
    this.groups[index] = group;
    this.offsets[index] = offsets ? [...offsets] : undefined;
    if (this.real) this.bind(this.real, index);
  }

  /**
   * Hand the real pass a remembered group. Without offsets the call has two
   * arguments, never a third that is undefined: on the owner's Air the Oil and
   * Water look threw "The provided value cannot be converted to a sequence"
   * from here on every step (2026-12-27), so its frames were dropped and the
   * stage rebuilt over and over. What cannot be bound says which stage,
   * kernel and group it was, since a minified stack does not.
   */
  private bind(real: GPUComputePassEncoder, index: number): void {
    const group = this.groups[index];
    const offsets = this.offsets[index];
    if (group === undefined) return;
    try {
      if (offsets && offsets.length) real.setBindGroup(index, group, offsets);
      else real.setBindGroup(index, group);
    } catch (e) {
      throw new Error(`${this.stageLabel}/${this.pipeline?.label || 'unnamed'}: group ${index} (${Object.prototype.toString.call(group)}, offsets ${JSON.stringify(offsets)}) would not bind: ${String(e)}`);
    }
  }

  dispatchWorkgroups(x: number, y?: number, z?: number): void {
    this.open().dispatchWorkgroups(x, y, z);
  }

  dispatchWorkgroupsIndirect(buffer: GPUBuffer, offset: number): void {
    this.open().dispatchWorkgroupsIndirect(buffer, offset);
  }

  end(): void {
    this.close();
    this.enc = null;
  }

  private open(): GPUComputePassEncoder {
    if (this.real) return this.real;
    const kernel = `${this.stageLabel}/${this.pipeline?.label || 'unnamed'}`;
    const turn = this.turns.get(kernel) ?? 0;
    this.turns.set(kernel, turn + 1);
    const label = `${kernel}#${turn}`;
    const timestampWrites = this.profiler.pass(label);
    if (!timestampWrites && this.profiler.enabled) this.untimed++;
    const real = (this.real = this.enc!.beginComputePass({ label, timestampWrites }));
    if (this.pipeline) real.setPipeline(this.pipeline);
    for (let i = 0; i < this.groups.length; i++) this.bind(real, i);
    return real;
  }

  private close(): void {
    this.real?.end();
    this.real = null;
  }
}
