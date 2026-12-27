/**
 * Texture views that are replaced before WebKit's record of them fills the GPU process.
 *
 * What was reported: two four-minute films at 2560x1440 ended with "the GPU was lost during the
 * render", 220 and 266 seconds in. Both crash reports of WebKit's GPU process stop in the same call,
 * `wgpuComputePassEncoderSetBindGroup`, growing a table of 64-bit numbers with no address room left.
 *
 * Why. WebKit writes down, on every texture view, the number of each command encoder that used it, so
 * that destroying the texture can refuse the work still waiting. A buffer and a texture take the
 * number off again when the GPU has done the work. A view did not: `TextureView::setCommandEncoder`
 * called the version of `trackEncoder` that forgets to tell the encoder, so its list was only ever
 * emptied by destroying the view (read in WebKit's source at the tag Safari 27 was cut from; its main
 * branch has it right). Eight bytes per view per encoder, in tables that double, for as long as the
 * view is kept. And we keep them: `groupCache.ts` and the solver make each bind group and view once
 * and find them again on every frame, which is right everywhere else.
 *
 * So on WebKit alone a bind group that has been set a few hundred times is made again over fresh
 * views, and the old one is let go, its lists with it. The textures are the same ones, so the picture
 * is the same to the bit. The pass code knows nothing of it: the replacement happens where the page
 * calls the GPU, because over a hundred places set a bind group and one missed would grow by itself.
 *
 * Why count each group's own uses and not frames: a group used once a minute has nothing to renew,
 * and a rung change makes hundreds of groups at one moment, which would all come due on one frame.
 * Each group's limit is a little different (`limitOf`), so the renewals are spread over the frames
 * between. Measured numbers: docs/plan/log/2026-12/27-long-film-memory.md.
 */

/** The fewest uses before a group or a view is made again, and how far the limits are spread above it. */
export const RENEW_AFTER = 256;
export const RENEW_SPREAD = 256;

type HeldGroup = { device: GPUDevice; desc: GPUBindGroupDescriptor; now: GPUBindGroup; uses: number; limit: number };
type HeldView = { texture: GPUTexture; desc: GPUTextureViewDescriptor | undefined; now: GPUTextureView; uses: number; limit: number };

/** What was made and renewed, and the most uses any one view has had: `chromaglassDebug().webgpu.views`. */
export interface ViewTally { on: boolean; groups: number; views: number; renewed: number; uses: number; most: number }

const tally: ViewTally = { on: false, groups: 0, views: 0, renewed: 0, uses: 0, most: 0 };
export const viewTally = (): ViewTally => ({ ...tally });

/**
 * Whether this browser is one whose texture views keep every encoder's number.
 *
 * Nothing the page can call tells the two apart, so this is the engine's name: Safari, every browser
 * on an iPhone and the Mac app's web view, and not Chrome, whose user agent carries WebKit's name too.
 */
export const viewsKeepEncoders = (userAgent: string): boolean => /AppleWebKit\//.test(userAgent) && !/Chrom(e|ium)\//.test(userAgent);

let made = 0;
// 97 has no factor in common with the spread, so any run of groups made together lands evenly over it.
const limitOf = (): number => after + ((made++ * 97) % spread);
let after = RENEW_AFTER, spread = RENEW_SPREAD;

type Passes = { setBindGroup: (...args: unknown[]) => undefined };

/**
 * Stand between the page and the GPU's own calls, once for the page's life. `renew: false` only
 * counts, for the measurement's control (`?views=keep`, `npm run gpugrow`). The limits are given by
 * the picture check alone, which renews on nearly every frame (`npm run viewrenew -- --lab`).
 */
export function renewViews(renew = true, limits = { after: RENEW_AFTER, spread: RENEW_SPREAD }): void {
  if (tally.on) return;
  tally.on = true;
  ({ after, spread } = limits);
  const groups = new WeakMap<GPUBindGroup, HeldGroup>();
  const views = new WeakMap<GPUTextureView, HeldView>();

  const createView = GPUTexture.prototype.createView;
  const freshView = (texture: GPUTexture, desc: GPUTextureViewDescriptor | undefined): GPUTextureView => {
    const view = createView.call(texture, desc);
    views.set(view, { texture, desc, now: view, uses: 0, limit: limitOf() });
    tally.views++;
    return view;
  };
  GPUTexture.prototype.createView = function (this: GPUTexture, desc?: GPUTextureViewDescriptor) { return freshView(this, desc); };

  const createBindGroup = GPUDevice.prototype.createBindGroup;
  GPUDevice.prototype.createBindGroup = function (this: GPUDevice, desc: GPUBindGroupDescriptor) {
    const group = createBindGroup.call(this, desc);
    // A group of buffers alone keeps no list worth emptying.
    for (const e of desc.entries) if (views.has(e.resource as GPUTextureView)) {
      groups.set(group, { device: this, desc, now: group, uses: 0, limit: limitOf() });
      tally.groups++;
      break;
    }
    return group;
  };

  const used = (h: HeldGroup | HeldView): boolean => {
    h.uses++;
    tally.uses++;
    if (h.uses > tally.most) tally.most = h.uses;
    if (!renew || h.uses < h.limit) return false;
    h.uses = 0;
    tally.renewed++;
    return true;
  };

  /*
    The group's views are made for it alone, though the first ones were shared with other groups:
    a shared view is used by all of them, so its list would be several times as long as any one
    group's count says. The shared one stops growing when the last of its groups has been renewed.
  */
  const groupNow = (group: GPUBindGroup | null): GPUBindGroup | null => {
    const h = group && groups.get(group);
    if (!h) return group;
    if (used(h)) {
      const entries: GPUBindGroupEntry[] = [];
      for (const e of h.desc.entries) {
        const v = views.get(e.resource as GPUTextureView);
        entries.push(v ? { binding: e.binding, resource: createView.call(v.texture, v.desc) } : e);
      }
      h.now = createBindGroup.call(h.device, { label: h.desc.label, layout: h.desc.layout, entries });
    }
    return h.now;
  };

  for (const proto of [GPUComputePassEncoder.prototype, GPURenderPassEncoder.prototype] as unknown as Passes[]) {
    const set = proto.setBindGroup;
    // By how many were given: the two forms that carry offsets take an array, or an array and two numbers.
    proto.setBindGroup = function (index, group, offsets, start, length) {
      const g = groupNow(group as GPUBindGroup | null);
      if (offsets === undefined) return set.call(this, index, g);
      return start === undefined ? set.call(this, index, g, offsets) : set.call(this, index, g, offsets, start, length);
    };
  }

  /*
    A pass that draws into a texture uses its view too. The caller's description is lent the view of
    the moment for the length of the call and handed back as it was, so nothing is allocated and a
    description kept from frame to frame still names the view it was made with.
  */
  const begin = GPUCommandEncoder.prototype.beginRenderPass;
  const lent: (GPUTextureView | null)[] = [];
  GPUCommandEncoder.prototype.beginRenderPass = function (this: GPUCommandEncoder, desc: GPURenderPassDescriptor) {
    const targets = desc.colorAttachments as (GPURenderPassColorAttachment | null)[];
    lent.length = 0;
    for (const t of targets) {
      const h = t && views.get(t.view as GPUTextureView);
      if (h && used(h)) h.now = createView.call(h.texture, h.desc);
      lent.push(h && h.now !== t.view ? t.view as GPUTextureView : null);
      if (h && t) t.view = h.now;
    }
    try { return begin.call(this, desc); } finally {
      for (let i = 0; i < targets.length; i++) if (lent[i]) targets[i]!.view = lent[i]!;
    }
  };
}

/** Called before the device is asked for. `?views=keep` counts and renews nothing, `?views=renew` renews in any browser. */
export function startViewRenewal(): void {
  let asked: string | null = null;
  try { asked = new URLSearchParams(globalThis.location.search).get('views'); } catch { /* a worker's or the helper's address says nothing */ }
  if (asked === 'keep' || asked === 'renew') renewViews(asked === 'renew');
  else if (viewsKeepEncoders(navigator.userAgent ?? '')) renewViews();
}
