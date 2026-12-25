/*
 * The projector drawn by Metal (PLAN 13.8a): a native window on the projector's
 * screen, a CAMetalLayer in it, and the show's frames handed to it as the
 * IOSurfaces Electron's offscreen rendering paints into.
 *
 * Why this exists. The Mac app already draws through Metal: Chromium's WebGPU
 * is Dawn, and Dawn's backend on a Mac is Metal. The spike of 2026-11-28
 * measured that running the same WGSL through Dawn outside the browser costs
 * the same per dispatch, so there is no speed in porting the solver. What the
 * browser cannot reach is the part of Metal that WebGPU has no words for:
 * MetalFX (upscaling, and later the denoiser), hardware ray tracing, and a
 * present that is timed by the projector's own display link. So the solver and
 * the plate stay WGSL, one source for the website, the phone and the app, and
 * this file is where the app's picture leaves the browser and becomes Metal's
 * to finish. Its first job is the smallest one that proves the whole road:
 * take the frame, upscale it with MetalFX's spatial scaler, present it.
 *
 * How a frame gets here. Two doors, one road after them.
 *
 * `pushSurface:` takes an IOSurface and wraps it in an MTLTexture with no copy
 * (the texture is the surface's memory). That is the door for a host that
 * already has its frame on the GPU: a native shell drawing the plate itself,
 * or a browser window that hands over shared textures.
 *
 * `pushPixels:` takes BGRA bytes, copies them into a surface from a small pool
 * of its own and goes through the same door. The native Mac app (mac/, PLAN
 * 13-native-1b) uses it, and not by choice: the system's web engine draws the
 * plate and hands no surface out of the page, so the page reads its canvas back
 * and sends the bytes to the app (mac/Sources/ChromaGlassNative/MetalProjector.swift),
 * one trip through memory on the way here. The pool is why that is one copy
 * here and not an allocation a frame. (The Electron app's binding pushes
 * surfaces only, and has no projector on this road: its projector's page must
 * be the window the show opened itself, and Electron makes such a window's
 * offscreen view from the *opener's* settings, so `useSharedTexture` asked for
 * the child is dropped; electron_api_web_contents.cc,
 * `MaybeOverrideCreateParamsForNewWindow`, read at v44.10.0, 2026-11-28.)
 *
 * Why a display link on its own thread, and not "draw when a frame arrives".
 * A frame that is presented when it arrives is presented on the browser's
 * clock, a 60 Hz timer that drifts against the projector's 60 Hz, and the
 * drift shows as a repeated or a dropped frame every few seconds. And
 * `nextDrawable` blocks when frames come faster than the screen takes them,
 * which on this thread would be the app's main thread: the show server, the
 * phone's socket and every menu. So the main thread only ever stores the
 * newest surface and returns. A CAMetalDisplayLink on a thread of its own
 * wakes once per refresh of the projector's screen, takes the newest frame if
 * there is one, scales it and presents it for that refresh. One present per
 * vsync at most, the newest frame wins, and nothing here can stall the app.
 * It also makes the cadence countable: a refresh with no new frame is a
 * `repeat`, a frame replaced before any refresh took it is a `drop`, and
 * `state()` reports both, which is what the bench reads.
 *
 * Who may reuse a surface. The GPU reads a surface some time after `present`
 * returns, so writing the next frame into it at once would tear the one still
 * being read. `busy` lists the frames still pending or still on the GPU: a
 * host that pushes its own surfaces reuses only what is not in it, and the
 * pool behind `pushPixels:` asks the same question of itself.
 *
 * A plain library: Cocoa and Metal only, no Node and no Electron in it. The
 * Electron app reaches it through a thin Node-API binding
 * (desktop/native/metal/binding.mm), and a native Mac shell can link this same
 * file and give it a layer of its own (`initWithLayer:`).
 */
#import "CGMetalWall.h"
#include "CGWallQueue.h"
#include "CGWallShrink.h"

#import <Metal/Metal.h>
#import <MetalFX/MetalFX.h>
#import <QuartzCore/QuartzCore.h>

#include <algorithm>
#include <atomic>
#include <mutex>
#include <vector>

/*
 * One triangle that covers the viewport, sampling the frame. The viewport is
 * the letterboxed rectangle, so the triangle never draws outside the picture
 * and the clear colour is the bars. `crop` is the share of the texture that
 * holds picture, for a surface whose coded size is larger than what is visible.
 */
static NSString *const WALL_SHADER = @R"METAL(
#include <metal_stdlib>
using namespace metal;
struct WallVertex { float4 position [[position]]; float2 uv; };
vertex WallVertex wall_vertex(uint vid [[vertex_id]], constant float4 &crop [[buffer(0)]]) {
  float2 p = float2((vid << 1) & 2, vid & 2);
  WallVertex o;
  o.position = float4(p * 2.0 - 1.0, 0.0, 1.0);
  o.uv = float2(p.x, 1.0 - p.y) * crop.xy;
  return o;
}
fragment float4 wall_fragment(WallVertex in [[stage_in]], texture2d<float> src [[texture(0)]], sampler s [[sampler(0)]]) {
  return float4(src.sample(s, in.uv).rgb, 1.0);
}
// The sRGB curve both ways, mirrored through zero: extended colour carries values below 0 (outside
// the primaries) and past 1 (past paper white), and the extended spaces apply the curve to |v|.
static float3 srgb_decode(float3 c) {
  float3 a = abs(c);
  return sign(c) * select(pow((a + 0.055) / 1.055, 2.4), a / 12.92, a <= 0.04045);
}
static float3 srgb_encode(float3 c) {
  float3 a = abs(c);
  return sign(c) * select(1.055 * pow(a, 1.0 / 2.4) - 0.055, a * 12.92, a <= 0.0031308);
}
fragment float4 wall_decode(WallVertex in [[stage_in]], texture2d<float> src [[texture(0)]], sampler s [[sampler(0)]]) {
  return float4(srgb_decode(src.sample(s, in.uv).rgb), 1.0);
}
fragment float4 wall_encode(WallVertex in [[stage_in]], texture2d<float> src [[texture(0)]], sampler s [[sampler(0)]]) {
  return float4(srgb_encode(src.sample(s, in.uv).rgb), 1.0);
}
// A picture smaller than it was made: each pixel is the average of the light under it (CGWallShrink.h).
struct WallShrink { packed_float2 origin, ratio, visible; };
fragment float4 wall_shrink(WallVertex in [[stage_in]], texture2d<float> src [[texture(0)]], constant WallShrink &shrink [[buffer(0)]]) {
  int2 at = int2(in.position.xy - shrink.origin);
  int2 last = int2(float2(shrink.visible)) - 1;
  float3 sum = 0.0;
  for (int y = cgWallShrinkFirst(at.y, shrink.ratio.y); y <= cgWallShrinkLast(at.y, shrink.ratio.y); y++) {
    for (int x = cgWallShrinkFirst(at.x, shrink.ratio.x); x <= cgWallShrinkLast(at.x, shrink.ratio.x); x++) {
      sum += srgb_decode(src.read(uint2(min(int2(x, y), last))).rgb) *
             (cgWallShrinkShare(x, at.x, shrink.ratio.x) * cgWallShrinkShare(y, at.y, shrink.ratio.y));
    }
  }
  return float4(srgb_encode(sum), 1.0);
}
)METAL";

static id<MTLLibrary> wallLibrary(id<MTLDevice> device, NSError **error) {
  return [device newLibraryWithSource:[@(cgWallShrinkMetal) stringByAppendingString:WALL_SHADER] options:nil error:error];
}

struct WallFrame {
  IOSurfaceRef surface = NULL;
  uint32_t seq = 0;
  int width = 0, height = 0;         // the surface's coded size
  int visibleWidth = 0, visibleHeight = 0;
  CFTimeInterval arrived = 0;
};

/*
 * `pushPixels:` keeps this many surfaces. One is pending, one or two are on
 * the GPU (a frame is read within a refresh or two of its present), and one is
 * free to be written: four. With all four busy the display has stalled, and
 * the frame is refused and counted (`poolFull`) rather than a fifth made, so a
 * stalled wall cannot grow without bound.
 *
 * One pending, not two: every caller of `pushPixels:` today (the page's and
 * the ray's frames in the Mac app, Electron's) paints on a clock of its own
 * and leaves `onRefresh` unset, so its wall keeps one frame waiting
 * (`cgWallKeeps`, CGWallQueue.h). A painter that both sends bytes and is
 * asked by `onRefresh` would have two waiting and need a fifth surface here.
 */
static const size_t POOL_SURFACES = 4;
struct PooledSurface {
  IOSurfaceRef surface = NULL;
  uint32_t seq = 0;                  // the last frame written into it
};

/* The wall never takes a click and never shows a pointer: it is a projector. */
@interface CGWallView : NSView
@property(nonatomic) BOOL hidesPointer;
@end

@implementation CGWallView
- (BOOL)acceptsFirstResponder { return NO; }
- (void)mouseDown:(NSEvent *)event { (void)event; }
- (void)resetCursorRects {
  if (!self.hidesPointer) return;
  NSCursor *none = [[NSCursor alloc] initWithImage:[[NSImage alloc] initWithSize:NSMakeSize(16, 16)] hotSpot:NSZeroPoint];
  [self addCursorRect:self.bounds cursor:none];
}
@end

@interface CGMetalWall () <CAMetalDisplayLinkDelegate>
@end

@implementation CGMetalWall {
  NSWindow *_window;
  CGWallView *_view;
  CAMetalLayer *_layer;
  id<MTLDevice> _device;
  id<MTLCommandQueue> _queue;
  id<MTLRenderPipelineState> _pipeline;
  id<MTLRenderPipelineState> _pipelineShrink, _pipelineShrinkHalf; // a picture smaller than it was made (13-native-1h-2b)
  // The same draw into a half-float target: an extended-range layer (useExtendedRange:, 13-native-6b-9).
  id<MTLRenderPipelineState> _pipelineHalf;
  // MetalFX on that layer (13-native-6b-21): the encoded frame made linear for the scaler, and the
  // scaler's linear output encoded again onto the layer. Both draw into half-float targets.
  id<MTLRenderPipelineState> _pipelineDecode, _pipelineEncode;
  std::atomic<bool> _extended;
  // The layer's primaries are Display P3 (useDisplayP3:, 13-native-6b-19); only an extended layer uses it.
  std::atomic<bool> _p3;
  id<MTLSamplerState> _sampler;
  NSThread *_thread;
  dispatch_semaphore_t _stopped;
  std::atomic<bool> _stop;
  std::atomic<int> _mode;
  std::atomic<double> _hz;

  // The display link's thread only.
  id<MTLFXSpatialScaler> _scaler;
  id<MTLTexture> _scaled;
  id<MTLTexture> _linear;            // the half-float scaler's input: the frame decoded to linear
  MTLPixelFormat _scalerFormat;
  int _scalerIn[2], _scalerOut[2];
  BOOL _scalerRefused;
  NSMutableDictionary<NSNumber *, id<MTLTexture>> *_textures;
  CFTimeInterval _previousTarget;    // the last refresh's presentation time, for the skipped count

  // The pushing thread only.
  std::vector<PooledSurface> _pool;

  // Shared, under the lock.
  std::mutex _lock;
  // The frames pushed and not yet taken by a refresh, oldest first: one, or two when this
  // wall's own refresh asks its painter for them. CGWallQueue.h says why, at length.
  CGWallQueue<WallFrame> _waiting;
  uint32_t _seq;
  std::vector<uint32_t> _inflight;
  uint64_t _received, _presented, _presentedFX, _gpuErrors, _dropped, _repeats, _vsyncs, _poolFull;
  /*
    Where a refresh went that showed no new frame (PLAN 13-native-1h-2n). `repeats` says the
    link called and nothing was waiting. These say the rest. `_skipped`: refreshes the link
    never called for, counted from the gap between one call's presentation time and the
    next (two refreshes apart is one skipped). `_pauses`: gaps of over a quarter second,
    which are the display asleep or the window covered and are not counted as skips.
    `_noDrawable`: a frame taken from the queue and let go because the link gave no
    drawable or the surface made no texture, which until now was counted nowhere, so a
    frame could be received, never presented and never dropped.
  */
  uint64_t _skipped, _pauses, _noDrawable;
  double _gpuMsLast, _gpuMsSum, _latencyMsSum, _latencyMsMax;
  uint64_t _gpuCount;
  // The GPU's time on frames that went through MetalFX and on the rest, apart, so one run with the
  // mode switched halfway (or two runs) prints MetalFX on against off (13-native-6b-21).
  double _gpuMsSumFX, _gpuMsSumOther;
  uint64_t _gpuCountFX, _gpuCountOther;
  int _in[2], _out[2], _drawable[2];
  int _scalerUsed;                   // 0 none yet, 1 MetalFX, 2 bilinear, 3 one to one, 4 averaged
  BOOL _snapWanted;
  NSData *_snapData;
  int _snap[2];
  BOOL _snapHalf;
}

- (nullable instancetype)initWithLayer:(CAMetalLayer *)layer refreshRate:(double)hz mode:(CGWallMode)mode {
  self = [super init];
  if (!self) return nil;
  _stop = false;
  _mode = (int)mode;
  _device = MTLCreateSystemDefaultDevice();
  if (!_device) return nil;
  _queue = [_device newCommandQueue];
  _textures = [NSMutableDictionary dictionary];
  _hz = hz > 0 ? hz : 60;

  NSError *error = nil;
  id<MTLLibrary> library = wallLibrary(_device, &error);
  if (!library) { NSLog(@"chromaglass metal wall: shader: %@", error); return nil; }
  MTLRenderPipelineDescriptor *pd = [MTLRenderPipelineDescriptor new];
  pd.vertexFunction = [library newFunctionWithName:@"wall_vertex"];
  pd.fragmentFunction = [library newFunctionWithName:@"wall_fragment"];
  pd.colorAttachments[0].pixelFormat = MTLPixelFormatBGRA8Unorm;
  _pipeline = [_device newRenderPipelineStateWithDescriptor:pd error:&error];
  pd.fragmentFunction = [library newFunctionWithName:@"wall_shrink"];
  _pipelineShrink = _pipeline ? [_device newRenderPipelineStateWithDescriptor:pd error:&error] : nil;
  if (!_pipelineShrink) { NSLog(@"chromaglass metal wall: pipeline: %@", error); return nil; }
  MTLSamplerDescriptor *sd = [MTLSamplerDescriptor new];
  sd.minFilter = MTLSamplerMinMagFilterLinear;
  sd.magFilter = MTLSamplerMinMagFilterLinear;
  sd.sAddressMode = MTLSamplerAddressModeClampToEdge;
  sd.tAddressMode = MTLSamplerAddressModeClampToEdge;
  _sampler = [_device newSamplerStateWithDescriptor:sd];

  _layer = layer;
  _layer.device = _device;
  _layer.pixelFormat = MTLPixelFormatBGRA8Unorm;
  _layer.framebufferOnly = YES;
  _layer.opaque = YES;
  // The page's pixels are sRGB-encoded; saying so lets a P3 projector show them as the browser would.
  CGColorSpaceRef srgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  _layer.colorspace = srgb;
  CGColorSpaceRelease(srgb);

  _stopped = dispatch_semaphore_create(0);
  __weak CGMetalWall *weak = self;
  _thread = [[NSThread alloc] initWithBlock:^{
    @autoreleasepool {
      CGMetalWall *wall = weak;
      if (!wall) return;
      CAMetalDisplayLink *link = [[CAMetalDisplayLink alloc] initWithMetalLayer:wall->_layer];
      link.delegate = wall;
      // One frame of latency asked for: the drawable is for the very next refresh.
      link.preferredFrameLatency = 1;
      [link addToRunLoop:NSRunLoop.currentRunLoop forMode:NSDefaultRunLoopMode];
      while (!wall->_stop.load()) {
        @autoreleasepool {
          [NSRunLoop.currentRunLoop runMode:NSDefaultRunLoopMode beforeDate:[NSDate dateWithTimeIntervalSinceNow:0.05]];
        }
      }
      [link invalidate];
      dispatch_semaphore_signal(wall->_stopped);
    }
  }];
  _thread.name = @"chromaglass metal wall";
  _thread.qualityOfService = NSQualityOfServiceUserInteractive;
  [_thread start];
  return self;
}

/*
  The wall with a window of its own, for a host that has none to give it (the
  Electron app: its projector window is the browser's, and hidden).

  Borderless and one level above the menu bar, so on the projector's screen it
  covers the menu bar and the Dock as the browser's own full screen does,
  without a Space of its own to animate into (a full-screen Space takes a
  second to slide and can be swiped away from). It joins every Space and stays
  put, so a swipe on the laptop does not take the wall with it. A windowed
  wall is the bench's and the check's: a titled window on the laptop's screen,
  where there is no projector to cover.
*/
+ (nullable instancetype)wallOnScreen:(NSScreen *)screen windowedRect:(NSRect)rect windowed:(BOOL)windowed mode:(CGWallMode)mode {
  NSRect frame = windowed ? rect : screen.frame;
  NSWindow *window = [[NSWindow alloc] initWithContentRect:frame
                                                 styleMask:(windowed ? (NSWindowStyleMaskTitled | NSWindowStyleMaskClosable) : NSWindowStyleMaskBorderless)
                                                   backing:NSBackingStoreBuffered
                                                     defer:NO];
  window.releasedWhenClosed = NO;
  window.opaque = YES;
  window.backgroundColor = NSColor.blackColor;
  window.hasShadow = windowed;
  window.hidesOnDeactivate = NO;
  window.title = @"ChromaGlass — projector (Metal)";
  window.level = windowed ? NSNormalWindowLevel : NSMainMenuWindowLevel + 1;
  window.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorStationary |
                              NSWindowCollectionBehaviorIgnoresCycle | NSWindowCollectionBehaviorFullScreenAuxiliary;

  CAMetalLayer *layer = [CAMetalLayer layer];
  CGFloat scale = window.backingScaleFactor > 0 ? window.backingScaleFactor : 1;
  NSSize content = [window contentRectForFrameRect:window.frame].size;
  layer.contentsScale = scale;
  layer.drawableSize = CGSizeMake(round(content.width * scale), round(content.height * scale));

  CGMetalWall *wall = [[CGMetalWall alloc] initWithLayer:layer refreshRate:(double)screen.maximumFramesPerSecond mode:mode];
  if (!wall) { [window close]; return nil; }
  CGWallView *view = [[CGWallView alloc] initWithFrame:NSMakeRect(0, 0, content.width, content.height)];
  view.hidesPointer = !windowed;
  view.layer = layer;
  view.wantsLayer = YES;
  window.contentView = view;
  [window orderFrontRegardless];
  wall->_window = window;
  wall->_view = view;
  return wall;
}

/*
  The pushing thread: put the surface at the back of the queue and return. What the queue
  had no room for comes back in `thrown`, oldest first, and is counted as dropped and let
  go outside the lock. How many may wait is asked on every push, not once at init, because
  a host sets and clears `onRefresh` while the wall lives (the Mac app's plate hands the
  asking to a projector's wall and takes it back).
*/
- (uint32_t)pushSurface:(IOSurfaceRef)surface visibleWidth:(int)vw visibleHeight:(int)vh {
  CFRetain(surface);
  WallFrame next;
  next.surface = surface;
  next.width = (int)IOSurfaceGetWidth(surface);
  next.height = (int)IOSurfaceGetHeight(surface);
  next.visibleWidth = vw > 0 && vw <= next.width ? vw : next.width;
  next.visibleHeight = vh > 0 && vh <= next.height ? vh : next.height;
  next.arrived = CACurrentMediaTime();
  const int keeps = cgWallKeeps(self.onRefresh != nil);
  WallFrame thrown[CG_WALL_QUEUE_SLOTS];
  int out = 0;
  {
    std::lock_guard<std::mutex> hold(_lock);
    next.seq = ++_seq;
    out = _waiting.push(next, keeps, thrown);
    _dropped += (uint64_t)out;
    _received++;
  }
  for (int i = 0; i < out; i++) CFRelease(thrown[i].surface);
  return next.seq;
}

/*
  The same, for a frame that arrives as bytes: copy it into a surface nothing
  is reading and push that. Rows are copied one by one only when the surface's
  rows are longer than the caller's (IOSurface pads them to its own alignment).
*/
- (uint32_t)pushPixels:(const uint8_t *)bgra width:(int)w height:(int)h bytesPerRow:(int)stride {
  if (!bgra || w <= 0 || h <= 0 || stride < w * 4) return 0;
  // A new size: let the old surfaces go. A frame still on its way holds its own reference.
  if (!_pool.empty() && ((int)IOSurfaceGetWidth(_pool[0].surface) != w || (int)IOSurfaceGetHeight(_pool[0].surface) != h)) {
    for (PooledSurface &p : _pool) CFRelease(p.surface);
    _pool.clear();
  }
  PooledSurface *slot = nullptr;
  {
    std::lock_guard<std::mutex> hold(_lock);
    for (PooledSurface &p : _pool) {
      const bool waiting = _waiting.holds(p.seq);
      if (!waiting && std::find(_inflight.begin(), _inflight.end(), p.seq) == _inflight.end()) { slot = &p; break; }
    }
    if (!slot && _pool.size() >= POOL_SURFACES) { _poolFull++; return 0; }
  }
  if (!slot) {
    NSDictionary *wanted = @{
      (__bridge id)kIOSurfaceWidth: @(w), (__bridge id)kIOSurfaceHeight: @(h),
      (__bridge id)kIOSurfaceBytesPerElement: @4, (__bridge id)kIOSurfacePixelFormat: @((uint32_t)'BGRA'),
    };
    IOSurfaceRef made = IOSurfaceCreate((__bridge CFDictionaryRef)wanted);
    if (!made) return 0;
    PooledSurface fresh;
    fresh.surface = made;
    _pool.push_back(fresh);
    slot = &_pool.back();
  }
  IOSurfaceLock(slot->surface, 0, NULL);
  uint8_t *to = (uint8_t *)IOSurfaceGetBaseAddress(slot->surface);
  const size_t toStride = IOSurfaceGetBytesPerRow(slot->surface);
  if (toStride == (size_t)stride) memcpy(to, bgra, (size_t)stride * h);
  else for (int y = 0; y < h; y++) memcpy(to + toStride * y, bgra + (size_t)stride * y, (size_t)w * 4);
  IOSurfaceUnlock(slot->surface, 0, NULL);
  slot->seq = [self pushSurface:slot->surface visibleWidth:w visibleHeight:h];
  return slot->seq;
}

- (NSArray<NSNumber *> *)busy {
  std::lock_guard<std::mutex> hold(_lock);
  NSMutableArray<NSNumber *> *out = [NSMutableArray array];
  for (uint32_t seq : _inflight) [out addObject:@(seq)];
  for (int i = 0; i < _waiting.size(); i++) [out addObject:@(_waiting.at(i).seq)];
  return out;
}

/*
 * An HDR plate (PLAN 13-native-6b-9). On a display with headroom the page
 * draws its plate as rgba16float in extended sRGB: still gamma-encoded, as the
 * 8-bit plate is, but with values past 1 where a lamp or a glint is brighter
 * than paper white. Squeezed into a BGRA surface those clip to white; carried
 * in a half-float surface ('RGhA') onto a half-float layer that says it wants
 * extended range, macOS shows them in the display's headroom, as Chrome does
 * for the page's own canvas.
 *
 * The colour space is kCGColorSpaceExtendedSRGB, the non-linear one, because
 * the values arrive encoded; the linear variant would read them a second time
 * through the curve. MetalFX's perceptual mode is defined for 0..1 encoded colour
 * and its behaviour past 1 is not documented, so on this layer the frame goes
 * through its HDR mode, made linear first (scalerFrom:, 13-native-6b-21; until
 * then the extended frame was enlarged bilinearly). The snapshot is half floats
 * here, values past 1 kept (6b-21; it was 8-bit, clipped, before). The layer's
 * primaries are sRGB's unless useDisplayP3: says P3 (6b-19).
 *
 * Main thread, before the first frame; NO when the half-float pipeline could
 * not be made (the layer is left as it was).
 */
- (BOOL)useExtendedRange:(BOOL)on {
  if (on && !_pipelineHalf) {
    NSError *error = nil;
    id<MTLLibrary> library = wallLibrary(_device, &error);
    MTLRenderPipelineDescriptor *pd = [MTLRenderPipelineDescriptor new];
    pd.vertexFunction = [library newFunctionWithName:@"wall_vertex"];
    pd.fragmentFunction = [library newFunctionWithName:@"wall_fragment"];
    pd.colorAttachments[0].pixelFormat = MTLPixelFormatRGBA16Float;
    id<MTLRenderPipelineState> plain = library ? [_device newRenderPipelineStateWithDescriptor:pd error:&error] : nil;
    pd.fragmentFunction = [library newFunctionWithName:@"wall_shrink"];
    _pipelineShrinkHalf = plain ? [_device newRenderPipelineStateWithDescriptor:pd error:&error] : nil;
    _pipelineHalf = _pipelineShrinkHalf ? plain : nil;
    if (!_pipelineHalf) { NSLog(@"chromaglass metal wall: half-float pipeline: %@", error); return NO; }
    // MetalFX's way through (13-native-6b-21). Without these the layer still works, enlarged bilinearly.
    pd.fragmentFunction = [library newFunctionWithName:@"wall_decode"];
    _pipelineDecode = [_device newRenderPipelineStateWithDescriptor:pd error:&error];
    pd.fragmentFunction = [library newFunctionWithName:@"wall_encode"];
    _pipelineEncode = _pipelineDecode ? [_device newRenderPipelineStateWithDescriptor:pd error:&error] : nil;
    if (!_pipelineEncode) { NSLog(@"chromaglass metal wall: MetalFX's half-float passes: %@", error); _pipelineDecode = nil; }
  }
  _layer.pixelFormat = on ? MTLPixelFormatRGBA16Float : MTLPixelFormatBGRA8Unorm;
  _layer.wantsExtendedDynamicRangeContent = on;
  _extended = on;
  [self applyColorSpace];
  return YES;
}

- (BOOL)extendedRange { return _extended.load(); }

/*
 * Display P3 on the HDR plate (PLAN 13-native-6b-19). The page's engine, on a
 * screen that answers '(color-gamut: p3)' and has headroom, configures its canvas
 * 'display-p3' and converts its colour into P3's primaries as its last step
 * (src/gpu/stage.ts, P3_FROM_SRGB in src/lib/screenRange.ts), still through the
 * sRGB curve, which Display P3 shares. The helper's engine does the same when the
 * page's `open` names `gamut: 'p3'`. Those values only mean what they say on a
 * layer whose colour space says P3: tagged extended sRGB, a pure red of the plate
 * (P3's red, past sRGB's) would be shown as sRGB's red, duller, and every colour
 * pulled toward it. So the layer becomes kCGColorSpaceExtendedDisplayP3, the
 * non-linear one for the same reason as extended sRGB above.
 *
 * Only an extended layer takes it. The 8-bit plate is drawn in sRGB on every
 * screen, as the browser's 8-bit canvas is (chooseScreenRange asks for P3 only
 * with headroom), so on a BGRA layer the flag is kept and the space stays sRGB.
 * Main thread, before the first frame, after useExtendedRange:.
 */
- (void)useDisplayP3:(BOOL)on {
  _p3 = on;
  [self applyColorSpace];
}

- (BOOL)displayP3 { return _p3.load(); }

/* The layer's colour space, from the two flags; the name is what stateAndReset says. */
- (CFStringRef)colorSpaceName {
  if (!_extended.load()) return kCGColorSpaceSRGB;
  return _p3.load() ? kCGColorSpaceExtendedDisplayP3 : kCGColorSpaceExtendedSRGB;
}

- (void)applyColorSpace {
  CGColorSpaceRef space = CGColorSpaceCreateWithName([self colorSpaceName]);
  _layer.colorspace = space;
  CGColorSpaceRelease(space);
}

- (CGWallMode)mode { return (CGWallMode)_mode.load(); }
- (void)setMode:(CGWallMode)mode { _mode = (int)mode; }

- (double)refreshRate { return _hz.load(); }
- (void)setRefreshRate:(double)hz { if (hz > 0) _hz = hz; }

- (id<MTLTexture>)textureOf:(const WallFrame &)frame {
  NSNumber *key = @(IOSurfaceGetID(frame.surface));
  id<MTLTexture> texture = _textures[key];
  if (texture && (int)texture.width == frame.width && (int)texture.height == frame.height &&
      (texture.pixelFormat == MTLPixelFormatRGBA16Float) == (IOSurfaceGetPixelFormat(frame.surface) == 'RGhA')) return texture;
  // Chromium's pool is a handful of surfaces; a table past that is a resize's leftovers.
  if (_textures.count > 24) [_textures removeAllObjects];
  // A half-float surface ('RGhA') is the HDR plate's (useExtendedRange:); every other is BGRA.
  BOOL half = IOSurfaceGetPixelFormat(frame.surface) == 'RGhA';
  MTLTextureDescriptor *td = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:half ? MTLPixelFormatRGBA16Float : MTLPixelFormatBGRA8Unorm
                                                                                width:frame.width
                                                                               height:frame.height
                                                                            mipmapped:NO];
  td.usage = MTLTextureUsageShaderRead;
  td.storageMode = MTLStorageModeShared;
  texture = [_device newTextureWithDescriptor:td iosurface:frame.surface plane:0];
  if (texture) _textures[key] = texture;
  return texture;
}

/*
 * MetalFX's spatial scaler for this pair of sizes and this format, made again
 * only when one changes.
 *
 * BGRA: the browser's frame is display-referred and gamma-encoded, which is
 * what "perceptual" means to MetalFX, and it goes in as it is.
 *
 * Half float, the extended layer (13-native-6b-21): the frame is gamma-encoded
 * too, but with values past 1, and perceptual mode is defined for 0..1 encoded
 * colour; what it does past 1 is not documented. MetalFX's HDR mode is: linear
 * colour, any value at or above 0. So the frame is decoded to linear first
 * (`wall_decode`, into `_linear`, the input's size), scaled in HDR mode, and
 * encoded again by the draw onto the layer (`wall_encode`), whose space stays
 * the non-linear extended one. Two passes more than BGRA at the input's and the
 * output's size: what `gpuMsMeanMetalFX` against `gpuMsMeanOther` measures.
 * Values below 0 (colour outside the primaries) come out of HDR mode clamped,
 * which on a plate drawn in the layer's own primaries is none of them.
 */
- (BOOL)scalerFrom:(int)iw :(int)ih to:(int)ow :(int)oh format:(MTLPixelFormat)format {
  if (_scaler && _scalerFormat == format && _scalerIn[0] == iw && _scalerIn[1] == ih && _scalerOut[0] == ow && _scalerOut[1] == oh) return YES;
  _scaler = nil;
  _scaled = nil;
  _linear = nil;
  BOOL half = format == MTLPixelFormatRGBA16Float;
  if (![MTLFXSpatialScalerDescriptor supportsDevice:_device] || (half && !_pipelineEncode)) { _scalerRefused = YES; return NO; }
  MTLFXSpatialScalerDescriptor *d = [MTLFXSpatialScalerDescriptor new];
  d.inputWidth = iw;
  d.inputHeight = ih;
  d.outputWidth = ow;
  d.outputHeight = oh;
  d.colorTextureFormat = format;
  d.outputTextureFormat = format;
  d.colorProcessingMode = half ? MTLFXSpatialScalerColorProcessingModeHDR : MTLFXSpatialScalerColorProcessingModePerceptual;
  _scaler = [d newSpatialScalerWithDevice:_device];
  if (!_scaler) { _scalerRefused = YES; return NO; }
  MTLTextureDescriptor *td = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:ow height:oh mipmapped:NO];
  td.usage = _scaler.outputTextureUsage | MTLTextureUsageShaderRead;
  td.storageMode = MTLStorageModePrivate;
  _scaled = [_device newTextureWithDescriptor:td];
  if (half && _scaled) {
    MTLTextureDescriptor *ld = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:iw height:ih mipmapped:NO];
    ld.usage = _scaler.colorTextureUsage | MTLTextureUsageRenderTarget | MTLTextureUsageShaderRead;
    ld.storageMode = MTLStorageModePrivate;
    _linear = [_device newTextureWithDescriptor:ld];
  }
  if (!_scaled || (half && !_linear)) { _scaler = nil; _scaled = nil; _linear = nil; _scalerRefused = YES; return NO; }
  _scalerFormat = format;
  _scalerIn[0] = iw; _scalerIn[1] = ih; _scalerOut[0] = ow; _scalerOut[1] = oh;
  _scalerRefused = NO;
  return YES;
}

- (void)draw:(id<MTLTexture>)source crop:(const float *)crop into:(id<MTLTexture>)target viewport:(MTLViewport)viewport shrink:(const float *)shrink with:(id<MTLRenderPipelineState>)pipeline on:(id<MTLCommandBuffer>)commands {
  MTLRenderPassDescriptor *pass = [MTLRenderPassDescriptor renderPassDescriptor];
  pass.colorAttachments[0].texture = target;
  pass.colorAttachments[0].loadAction = MTLLoadActionClear;
  pass.colorAttachments[0].storeAction = MTLStoreActionStore;
  pass.colorAttachments[0].clearColor = MTLClearColorMake(0, 0, 0, 1);
  id<MTLRenderCommandEncoder> encoder = [commands renderCommandEncoderWithDescriptor:pass];
  [encoder setRenderPipelineState:pipeline];
  [encoder setViewport:viewport];
  [encoder setVertexBytes:crop length:sizeof(float) * 4 atIndex:0];
  [encoder setFragmentBytes:shrink length:6 * sizeof(float) atIndex:0];
  [encoder setFragmentTexture:source atIndex:0];
  [encoder setFragmentSamplerState:_sampler atIndex:0];
  [encoder drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
  [encoder endEncoding];
}

/* The display link's thread: once per refresh of the wall's screen. */
- (void)metalDisplayLink:(CAMetalDisplayLink *)link needsUpdate:(CAMetalDisplayLinkUpdate *)update {
  (void)link;
  /*
    The host's frame clock (13-native-7). The host asks its painter for a frame here, on the
    refresh itself, rather than on a CADisplayLink of its own on the main thread, which is
    late by however long the main thread is busy (a web view's layout, a menu) and so asks on
    a beat that is not the screen's. `targetPresentationTimestamp` is the refresh's own time,
    the same for every caller and evenly spaced, which is what an engine that reads its frame
    rate from the gaps between its frames' times needs (src/lib/drawGate.ts says why the time
    at the callback is not). Called before the oldest waiting frame is taken: what the host
    asks for now is for a later refresh, and this one shows what was already pushed.
  */
  void (^refresh)(CFTimeInterval, CFTimeInterval) = self.onRefresh;
  if (refresh) refresh(update.targetPresentationTimestamp, CACurrentMediaTime());
  /*
    The refreshes between the last call and this one that the link did not call for
    (13-native-1h-2n). `_previousTarget` is this thread's alone. The rate is the one the
    host last told (`refreshRate`, 13-native-1h-9): `CAMetalDisplayLinkUpdate` carries no
    duration, so the wall cannot read it here. A host that never says its screen changed
    leaves a slower screen reading every refresh as a skip; `vsyncs` beside it shows that.
  */
  const CFTimeInterval refreshAt = update.targetPresentationTimestamp;
  const int skipped = cgWallSkipped(_previousTarget, refreshAt, _hz);
  const bool paused = cgWallPaused(_previousTarget, refreshAt);
  _previousTarget = refreshAt;
  WallFrame frame;
  BOOL snap = NO;
  {
    std::lock_guard<std::mutex> hold(_lock);
    _vsyncs++;
    _skipped += (uint64_t)skipped;
    if (paused) _pauses++;
    if (_waiting.take(&frame)) {
      _inflight.push_back(frame.seq);
      snap = _snapWanted;
      _snapWanted = NO;
    } else if (_presented > 0) {
      _repeats++;
    }
  }
  // No new frame: present nothing, and the layer keeps showing the last one.
  if (!frame.surface) return;

  id<CAMetalDrawable> drawable = update.drawable;
  id<MTLTexture> source = [self textureOf:frame];
  if (!drawable || !source) {
    std::lock_guard<std::mutex> hold(_lock);
    _inflight.erase(std::remove(_inflight.begin(), _inflight.end(), frame.seq), _inflight.end());
    _noDrawable++;
    CFRelease(frame.surface);
    return;
  }
  int dw = (int)drawable.texture.width, dh = (int)drawable.texture.height;
  int vw = frame.visibleWidth, vh = frame.visibleHeight;
  // Letterbox: the largest rectangle of the frame's shape that fits the screen.
  double fit = MIN((double)dw / vw, (double)dh / vh);
  int ow = MAX(1, MIN(dw, (int)llround(vw * fit))), oh = MAX(1, MIN(dh, (int)llround(vh * fit)));
  MTLViewport viewport = {(double)((dw - ow) / 2), (double)((dh - oh) / 2), (double)ow, (double)oh, 0, 1};

  id<MTLCommandBuffer> commands = [_queue commandBuffer];
  float crop[4] = {(float)vw / frame.width, (float)vh / frame.height, 0, 0};
  float whole[4] = {1, 1, 0, 0};
  id<MTLTexture> shown = source;
  const float *shownCrop = crop;
  int used = 2;
  BOOL larger = ow > vw || oh > vh;
  BOOL uncropped = vw == frame.width && vh == frame.height;
  // The frame and the layer in the same format: BGRA on BGRA, or half float on the extended layer (6b-21).
  MTLPixelFormat format = drawable.texture.pixelFormat;
  BOOL half = format == MTLPixelFormatRGBA16Float;
  id<MTLRenderPipelineState> last = half ? _pipelineHalf : _pipeline;
  // For `wall_shrink` alone: the box's corner, source pixels per screen pixel, and the picture's size.
  const float shrink[6] = {(float)viewport.originX, (float)viewport.originY, (float)vw / ow, (float)vh / oh, (float)vw, (float)vh};
  if (!larger) {
    const BOOL smaller = ow < vw || oh < vh;
    used = smaller ? 4 : 3;
    if (smaller) last = half ? _pipelineShrinkHalf : _pipelineShrink;
  } else if (_mode.load() == CGWallModeMetalFX && uncropped && source.pixelFormat == format &&
             (half || format == MTLPixelFormatBGRA8Unorm) && [self scalerFrom:vw :vh to:ow :oh format:format]) {
    if (half) {
      MTLViewport all = {0, 0, (double)vw, (double)vh, 0, 1};
      [self draw:source crop:whole into:_linear viewport:all shrink:shrink with:_pipelineDecode on:commands];
      last = _pipelineEncode;
    }
    _scaler.colorTexture = half ? _linear : source;
    _scaler.outputTexture = _scaled;
    [_scaler encodeToCommandBuffer:commands];
    shown = _scaled;
    shownCrop = whole;
    used = 1;
  }
  [self draw:shown crop:shownCrop into:drawable.texture viewport:viewport shrink:shrink with:last on:commands];

  // The snapshot is the layer's own format: BGRA, or on the extended layer half floats with the
  // values past 1 kept, which is what a check of the HDR plate's light needs (6b-21).
  id<MTLTexture> still = nil;
  if (snap) {
    MTLTextureDescriptor *td = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:format width:dw height:dh mipmapped:NO];
    td.usage = MTLTextureUsageRenderTarget | MTLTextureUsageShaderRead;
    td.storageMode = MTLStorageModeShared;
    still = [_device newTextureWithDescriptor:td];
    if (still) [self draw:shown crop:shownCrop into:still viewport:viewport shrink:shrink with:last on:commands];
  }
  NSUInteger pixelBytes = half ? 8 : 4;

  [commands presentDrawable:drawable];
  CFTimeInterval target = update.targetPresentationTimestamp;
  IOSurfaceRef surface = frame.surface;
  uint32_t seq = frame.seq;
  CFTimeInterval arrived = frame.arrived;
  __weak CGMetalWall *weak = self;
  [commands addCompletedHandler:^(id<MTLCommandBuffer> done) {
    CGMetalWall *wall = weak;
    NSData *bytes = nil;
    if (still) {
      NSMutableData *data = [NSMutableData dataWithLength:(NSUInteger)dw * dh * pixelBytes];
      [still getBytes:data.mutableBytes bytesPerRow:(NSUInteger)dw * pixelBytes fromRegion:MTLRegionMake2D(0, 0, dw, dh) mipmapLevel:0];
      bytes = data;
    }
    if (wall) {
      std::lock_guard<std::mutex> hold(wall->_lock);
      wall->_inflight.erase(std::remove(wall->_inflight.begin(), wall->_inflight.end(), seq), wall->_inflight.end());
      // A command buffer the GPU refused is not a present, and one that went through MetalFX is counted as such:
      // "the scaler was MetalFX" has to be true of every frame of a stretch, not of the last one.
      if (done.status == MTLCommandBufferStatusError) wall->_gpuErrors++;
      else { wall->_presented++; if (used == 1) wall->_presentedFX++; }
      double gpu = (done.GPUEndTime - done.GPUStartTime) * 1000.0;
      if (gpu >= 0 && gpu < 1000) {
        wall->_gpuMsLast = gpu; wall->_gpuMsSum += gpu; wall->_gpuCount++;
        if (used == 1) { wall->_gpuMsSumFX += gpu; wall->_gpuCountFX++; }
        else { wall->_gpuMsSumOther += gpu; wall->_gpuCountOther++; }
      }
      double latency = (target - arrived) * 1000.0;
      if (latency > -1000 && latency < 1000) { wall->_latencyMsSum += latency; wall->_latencyMsMax = MAX(wall->_latencyMsMax, latency); }
      wall->_in[0] = vw; wall->_in[1] = vh;
      wall->_out[0] = ow; wall->_out[1] = oh;
      wall->_drawable[0] = dw; wall->_drawable[1] = dh;
      wall->_scalerUsed = used;
      if (bytes) { wall->_snapData = bytes; wall->_snap[0] = dw; wall->_snap[1] = dh; wall->_snapHalf = half; }
    }
    CFRelease(surface);
  }];
  [commands commit];
}

- (NSDictionary *)stateAndReset:(BOOL)reset {
  std::lock_guard<std::mutex> hold(_lock);
  static NSString *const names[] = {@"none", @"metalfx", @"bilinear", @"one-to-one", @"averaged"};
  NSDictionary *out = @{
    @"received": @(_received), @"presented": @(_presented), @"presentedMetalFX": @(_presentedFX), @"gpuErrors": @(_gpuErrors),
    @"dropped": @(_dropped), @"repeats": @(_repeats), @"vsyncs": @(_vsyncs),
    @"skipped": @(_skipped), @"pauses": @(_pauses), @"noDrawable": @(_noDrawable),
    @"queueHigh": @(_waiting.high()), @"queueKeeps": @(cgWallKeeps(self.onRefresh != nil)),
    @"gpuMsLast": @(_gpuMsLast), @"gpuMsMean": @(_gpuCount ? _gpuMsSum / _gpuCount : 0),
    @"latencyMsMean": @(_gpuCount ? _latencyMsSum / _gpuCount : 0), @"latencyMsMax": @(_latencyMsMax),
    @"inWidth": @(_in[0]), @"inHeight": @(_in[1]), @"outWidth": @(_out[0]), @"outHeight": @(_out[1]),
    @"drawableWidth": @(_drawable[0]), @"drawableHeight": @(_drawable[1]),
    @"scaler": names[_scalerUsed], @"asked": (_mode.load() == CGWallModeMetalFX ? @"metalfx" : @"bilinear"),
    @"refused": @(_scalerRefused), @"hz": @(_hz.load()), @"poolFull": @(_poolFull),
    @"gpuMsMeanMetalFX": @(_gpuCountFX ? _gpuMsSumFX / _gpuCountFX : 0), @"gpuMsMeanOther": @(_gpuCountOther ? _gpuMsSumOther / _gpuCountOther : 0),
    @"framesMetalFX": @(_gpuCountFX), @"framesOther": @(_gpuCountOther),
    @"format": (_extended.load() ? @"rgba16float" : @"bgra8"), @"colorSpace": (__bridge NSString *)[self colorSpaceName],
  };
  if (reset) {
    _received = _presented = _presentedFX = _gpuErrors = _dropped = _repeats = _vsyncs = _poolFull = 0;
    _skipped = _pauses = _noDrawable = 0;
    _waiting.resetHigh();
    _gpuMsSum = _latencyMsSum = _latencyMsMax = 0;
    _gpuCount = 0;
    _gpuMsSumFX = _gpuMsSumOther = 0;
    _gpuCountFX = _gpuCountOther = 0;
  }
  return out;
}

/* The picture as the wall last drew it, for a check: asked for on one call, there on a later one. */
- (NSDictionary *)snapshot {
  std::lock_guard<std::mutex> hold(_lock);
  if (!_snapData) { _snapWanted = YES; return nil; }
  NSDictionary *out = @{@"data": _snapData, @"width": @(_snap[0]), @"height": @(_snap[1]),
                        @"format": (_snapHalf ? @"rgba16float" : @"bgra8"), @"colorSpace": (__bridge NSString *)[self colorSpaceName]};
  _snapData = nil;
  return out;
}

- (void)close {
  // No more refreshes for the host: the link stops below, and a host closing its wall is done asking.
  self.onRefresh = nil;
  if (_thread) {
    _stop = true;
    dispatch_semaphore_wait(_stopped, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1.0 * NSEC_PER_SEC)));
    _thread = nil;
  }
  WallFrame left[CG_WALL_QUEUE_SLOTS];
  int waiting = 0;
  {
    std::lock_guard<std::mutex> hold(_lock);
    waiting = _waiting.drain(left);
  }
  for (int i = 0; i < waiting; i++) CFRelease(left[i].surface);
  for (PooledSurface &p : _pool) CFRelease(p.surface);
  _pool.clear();
  [_window orderOut:nil];
  [_window close];
  _window = nil;
}
@end

NSDictionary<NSString *, id> *CGMetalWallSupported(void) {
  id<MTLDevice> device = MTLCreateSystemDefaultDevice();
  BOOL link = NO, fx = NO;
  if (@available(macOS 14.0, *)) {
    link = YES;
    fx = device && [MTLFXSpatialScalerDescriptor supportsDevice:device];
  }
  return @{@"metal": @(device != nil), @"metalfx": @(fx), @"displayLink": @(link), @"device": device ? device.name : @""};
}

