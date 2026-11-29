/*
 * The projector drawn by Metal (PLAN 52-13a): a native window on the projector's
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
 * How a frame gets here without touching the CPU. The projector's page runs in
 * an Electron window that renders offscreen with `useSharedTexture`. Each
 * `paint` hands the main process an IOSurfaceRef. `present` below wraps it in
 * an MTLTexture (no copy: the texture is the surface's memory) and leaves it
 * as the pending frame.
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
 * Who may reuse a surface. Chromium hands out surfaces from a small pool and
 * reuses one as soon as the main process calls `texture.release()`. The GPU
 * reads the surface some time after `present` returns, so releasing at once
 * would let the next frame be painted into memory this one is still being read
 * from. `busy()` lists the frames still pending or still on the GPU, and the
 * JavaScript side releases only what is not in it.
 *
 * Node-API in plain C (`node_api.h`), as desktop/native's other add-ons do: it
 * is ABI-stable across Node and Electron, so nothing is fetched to build it.
 */
#import <Cocoa/Cocoa.h>
#import <IOSurface/IOSurface.h>
#import <Metal/Metal.h>
#import <MetalFX/MetalFX.h>
#import <QuartzCore/QuartzCore.h>

#include <algorithm>
#include <atomic>
#include <mutex>
#include <node_api.h>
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
)METAL";

/* The scaler's choices, as `open` and `mode` take them. */
enum WallMode { WALL_METALFX = 0, WALL_BILINEAR = 1 };

struct WallFrame {
  IOSurfaceRef surface = NULL;
  uint32_t seq = 0;
  int width = 0, height = 0;         // the surface's coded size
  int visibleWidth = 0, visibleHeight = 0;
  CFTimeInterval arrived = 0;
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

API_AVAILABLE(macos(14.0))
@interface CGWall : NSObject <CAMetalDisplayLinkDelegate>
- (instancetype)initOnScreen:(NSScreen *)screen windowed:(NSRect)rect isWindowed:(BOOL)windowed mode:(WallMode)mode;
- (uint32_t)push:(IOSurfaceRef)surface visibleWidth:(int)vw visibleHeight:(int)vh;
- (std::vector<uint32_t>)busy;
- (void)setMode:(WallMode)mode;
- (NSDictionary *)stateAndReset:(BOOL)reset;
- (NSDictionary *)snapshot;
- (void)close;
@property(nonatomic, readonly) BOOL ok;
@end

@implementation CGWall {
  NSWindow *_window;
  CGWallView *_view;
  CAMetalLayer *_layer;
  id<MTLDevice> _device;
  id<MTLCommandQueue> _queue;
  id<MTLRenderPipelineState> _pipeline;
  id<MTLSamplerState> _sampler;
  NSThread *_thread;
  dispatch_semaphore_t _stopped;
  std::atomic<bool> _stop;
  std::atomic<int> _mode;
  double _hz;

  // The display link's thread only.
  id<MTLFXSpatialScaler> _scaler;
  id<MTLTexture> _scaled;
  int _scalerIn[2], _scalerOut[2];
  BOOL _scalerRefused;
  NSMutableDictionary<NSNumber *, id<MTLTexture>> *_textures;

  // Shared, under the lock.
  std::mutex _lock;
  WallFrame _pending;
  uint32_t _seq;
  std::vector<uint32_t> _inflight;
  uint64_t _received, _presented, _dropped, _repeats, _vsyncs;
  double _gpuMsLast, _gpuMsSum, _latencyMsSum, _latencyMsMax;
  uint64_t _gpuCount;
  int _in[2], _out[2], _drawable[2];
  int _scalerUsed;                   // 0 none yet, 1 MetalFX, 2 bilinear, 3 one to one
  BOOL _snapWanted;
  NSData *_snapData;
  int _snap[2];
}

- (instancetype)initOnScreen:(NSScreen *)screen windowed:(NSRect)rect isWindowed:(BOOL)windowed mode:(WallMode)mode {
  self = [super init];
  if (!self) return nil;
  _stop = false;
  _mode = mode;
  _device = MTLCreateSystemDefaultDevice();
  if (!_device) return self;
  _queue = [_device newCommandQueue];
  _textures = [NSMutableDictionary dictionary];
  _hz = screen.maximumFramesPerSecond > 0 ? screen.maximumFramesPerSecond : 60;

  NSError *error = nil;
  id<MTLLibrary> library = [_device newLibraryWithSource:WALL_SHADER options:nil error:&error];
  if (!library) { NSLog(@"chromaglass metal wall: shader: %@", error); return self; }
  MTLRenderPipelineDescriptor *pd = [MTLRenderPipelineDescriptor new];
  pd.vertexFunction = [library newFunctionWithName:@"wall_vertex"];
  pd.fragmentFunction = [library newFunctionWithName:@"wall_fragment"];
  pd.colorAttachments[0].pixelFormat = MTLPixelFormatBGRA8Unorm;
  _pipeline = [_device newRenderPipelineStateWithDescriptor:pd error:&error];
  if (!_pipeline) { NSLog(@"chromaglass metal wall: pipeline: %@", error); return self; }
  MTLSamplerDescriptor *sd = [MTLSamplerDescriptor new];
  sd.minFilter = MTLSamplerMinMagFilterLinear;
  sd.magFilter = MTLSamplerMinMagFilterLinear;
  sd.sAddressMode = MTLSamplerAddressModeClampToEdge;
  sd.tAddressMode = MTLSamplerAddressModeClampToEdge;
  _sampler = [_device newSamplerStateWithDescriptor:sd];

  /*
    The window. Borderless and one level above the menu bar, so on the
    projector's screen it covers the menu bar and the Dock as the browser's own
    full screen does, without a Space of its own to animate into (a full-screen
    Space takes a second to slide and can be swiped away from). It joins every
    Space and stays put, so a swipe on the laptop does not take the wall with
    it. A windowed wall is the bench's and the check's: a titled window on the
    laptop's screen, where there is no projector to cover.
  */
  NSRect frame = windowed ? rect : screen.frame;
  _window = [[NSWindow alloc] initWithContentRect:frame
                                        styleMask:(windowed ? (NSWindowStyleMaskTitled | NSWindowStyleMaskClosable) : NSWindowStyleMaskBorderless)
                                          backing:NSBackingStoreBuffered
                                            defer:NO];
  _window.releasedWhenClosed = NO;
  _window.opaque = YES;
  _window.backgroundColor = NSColor.blackColor;
  _window.hasShadow = windowed;
  _window.hidesOnDeactivate = NO;
  _window.title = @"ChromaGlass — projector (Metal)";
  _window.level = windowed ? NSNormalWindowLevel : NSMainMenuWindowLevel + 1;
  _window.collectionBehavior = NSWindowCollectionBehaviorCanJoinAllSpaces | NSWindowCollectionBehaviorStationary |
                               NSWindowCollectionBehaviorIgnoresCycle | NSWindowCollectionBehaviorFullScreenAuxiliary;

  _layer = [CAMetalLayer layer];
  _layer.device = _device;
  _layer.pixelFormat = MTLPixelFormatBGRA8Unorm;
  _layer.framebufferOnly = YES;
  _layer.opaque = YES;
  // The page's pixels are sRGB-encoded; saying so lets a P3 projector show them as the browser would.
  CGColorSpaceRef srgb = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  _layer.colorspace = srgb;
  CGColorSpaceRelease(srgb);
  CGFloat scale = _window.backingScaleFactor > 0 ? _window.backingScaleFactor : 1;
  NSSize content = [_window contentRectForFrameRect:_window.frame].size;
  _layer.contentsScale = scale;
  _layer.drawableSize = CGSizeMake(round(content.width * scale), round(content.height * scale));

  _view = [[CGWallView alloc] initWithFrame:NSMakeRect(0, 0, content.width, content.height)];
  _view.hidesPointer = !windowed;
  _view.layer = _layer;
  _view.wantsLayer = YES;
  _window.contentView = _view;
  [_window orderFrontRegardless];

  _stopped = dispatch_semaphore_create(0);
  __weak CGWall *weak = self;
  _thread = [[NSThread alloc] initWithBlock:^{
    @autoreleasepool {
      CGWall *wall = weak;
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
  _ok = YES;
  return self;
}

/* The main thread: keep the newest surface and return. */
- (uint32_t)push:(IOSurfaceRef)surface visibleWidth:(int)vw visibleHeight:(int)vh {
  CFRetain(surface);
  WallFrame next;
  next.surface = surface;
  next.width = (int)IOSurfaceGetWidth(surface);
  next.height = (int)IOSurfaceGetHeight(surface);
  next.visibleWidth = vw > 0 && vw <= next.width ? vw : next.width;
  next.visibleHeight = vh > 0 && vh <= next.height ? vh : next.height;
  next.arrived = CACurrentMediaTime();
  IOSurfaceRef replaced = NULL;
  {
    std::lock_guard<std::mutex> hold(_lock);
    next.seq = ++_seq;
    if (_pending.surface) { replaced = _pending.surface; _dropped++; }
    _pending = next;
    _received++;
  }
  if (replaced) CFRelease(replaced);
  return next.seq;
}

- (std::vector<uint32_t>)busy {
  std::lock_guard<std::mutex> hold(_lock);
  std::vector<uint32_t> out = _inflight;
  if (_pending.surface) out.push_back(_pending.seq);
  return out;
}

- (void)setMode:(WallMode)mode { _mode = mode; }

- (id<MTLTexture>)textureOf:(const WallFrame &)frame {
  NSNumber *key = @(IOSurfaceGetID(frame.surface));
  id<MTLTexture> texture = _textures[key];
  if (texture && (int)texture.width == frame.width && (int)texture.height == frame.height) return texture;
  // Chromium's pool is a handful of surfaces; a table past that is a resize's leftovers.
  if (_textures.count > 24) [_textures removeAllObjects];
  MTLTextureDescriptor *td = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm
                                                                                width:frame.width
                                                                               height:frame.height
                                                                            mipmapped:NO];
  td.usage = MTLTextureUsageShaderRead;
  td.storageMode = MTLStorageModeShared;
  texture = [_device newTextureWithDescriptor:td iosurface:frame.surface plane:0];
  if (texture) _textures[key] = texture;
  return texture;
}

/* MetalFX's spatial scaler for this pair of sizes, made again only when they change. */
- (BOOL)scalerFrom:(int)iw :(int)ih to:(int)ow :(int)oh {
  if (_scaler && _scalerIn[0] == iw && _scalerIn[1] == ih && _scalerOut[0] == ow && _scalerOut[1] == oh) return YES;
  _scaler = nil;
  _scaled = nil;
  if (![MTLFXSpatialScalerDescriptor supportsDevice:_device]) { _scalerRefused = YES; return NO; }
  MTLFXSpatialScalerDescriptor *d = [MTLFXSpatialScalerDescriptor new];
  d.inputWidth = iw;
  d.inputHeight = ih;
  d.outputWidth = ow;
  d.outputHeight = oh;
  d.colorTextureFormat = MTLPixelFormatBGRA8Unorm;
  d.outputTextureFormat = MTLPixelFormatBGRA8Unorm;
  // The browser's frame is display-referred and gamma-encoded, which is what "perceptual" means to MetalFX.
  d.colorProcessingMode = MTLFXSpatialScalerColorProcessingModePerceptual;
  _scaler = [d newSpatialScalerWithDevice:_device];
  if (!_scaler) { _scalerRefused = YES; return NO; }
  MTLTextureDescriptor *td = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:ow height:oh mipmapped:NO];
  td.usage = _scaler.outputTextureUsage | MTLTextureUsageShaderRead;
  td.storageMode = MTLStorageModePrivate;
  _scaled = [_device newTextureWithDescriptor:td];
  if (!_scaled) { _scaler = nil; _scalerRefused = YES; return NO; }
  _scalerIn[0] = iw; _scalerIn[1] = ih; _scalerOut[0] = ow; _scalerOut[1] = oh;
  _scalerRefused = NO;
  return YES;
}

- (void)draw:(id<MTLTexture>)source crop:(const float *)crop into:(id<MTLTexture>)target viewport:(MTLViewport)viewport on:(id<MTLCommandBuffer>)commands {
  MTLRenderPassDescriptor *pass = [MTLRenderPassDescriptor renderPassDescriptor];
  pass.colorAttachments[0].texture = target;
  pass.colorAttachments[0].loadAction = MTLLoadActionClear;
  pass.colorAttachments[0].storeAction = MTLStoreActionStore;
  pass.colorAttachments[0].clearColor = MTLClearColorMake(0, 0, 0, 1);
  id<MTLRenderCommandEncoder> encoder = [commands renderCommandEncoderWithDescriptor:pass];
  [encoder setRenderPipelineState:_pipeline];
  [encoder setViewport:viewport];
  [encoder setVertexBytes:crop length:sizeof(float) * 4 atIndex:0];
  [encoder setFragmentTexture:source atIndex:0];
  [encoder setFragmentSamplerState:_sampler atIndex:0];
  [encoder drawPrimitives:MTLPrimitiveTypeTriangle vertexStart:0 vertexCount:3];
  [encoder endEncoding];
}

/* The display link's thread: once per refresh of the wall's screen. */
- (void)metalDisplayLink:(CAMetalDisplayLink *)link needsUpdate:(CAMetalDisplayLinkUpdate *)update {
  (void)link;
  WallFrame frame;
  BOOL snap = NO;
  {
    std::lock_guard<std::mutex> hold(_lock);
    _vsyncs++;
    frame = _pending;
    _pending = WallFrame();
    if (frame.surface) {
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
  if (!larger) {
    used = 3;
  } else if (_mode.load() == WALL_METALFX && uncropped && [self scalerFrom:vw :vh to:ow :oh]) {
    _scaler.colorTexture = source;
    _scaler.outputTexture = _scaled;
    [_scaler encodeToCommandBuffer:commands];
    shown = _scaled;
    shownCrop = whole;
    used = 1;
  }
  [self draw:shown crop:shownCrop into:drawable.texture viewport:viewport on:commands];

  id<MTLTexture> still = nil;
  if (snap) {
    MTLTextureDescriptor *td = [MTLTextureDescriptor texture2DDescriptorWithPixelFormat:MTLPixelFormatBGRA8Unorm width:dw height:dh mipmapped:NO];
    td.usage = MTLTextureUsageRenderTarget | MTLTextureUsageShaderRead;
    td.storageMode = MTLStorageModeShared;
    still = [_device newTextureWithDescriptor:td];
    if (still) [self draw:shown crop:shownCrop into:still viewport:viewport on:commands];
  }

  [commands presentDrawable:drawable];
  CFTimeInterval target = update.targetPresentationTimestamp;
  IOSurfaceRef surface = frame.surface;
  uint32_t seq = frame.seq;
  CFTimeInterval arrived = frame.arrived;
  __weak CGWall *weak = self;
  [commands addCompletedHandler:^(id<MTLCommandBuffer> done) {
    CGWall *wall = weak;
    NSData *bytes = nil;
    if (still) {
      NSMutableData *data = [NSMutableData dataWithLength:(NSUInteger)dw * dh * 4];
      [still getBytes:data.mutableBytes bytesPerRow:(NSUInteger)dw * 4 fromRegion:MTLRegionMake2D(0, 0, dw, dh) mipmapLevel:0];
      bytes = data;
    }
    if (wall) {
      std::lock_guard<std::mutex> hold(wall->_lock);
      wall->_inflight.erase(std::remove(wall->_inflight.begin(), wall->_inflight.end(), seq), wall->_inflight.end());
      wall->_presented++;
      double gpu = (done.GPUEndTime - done.GPUStartTime) * 1000.0;
      if (gpu >= 0 && gpu < 1000) { wall->_gpuMsLast = gpu; wall->_gpuMsSum += gpu; wall->_gpuCount++; }
      double latency = (target - arrived) * 1000.0;
      if (latency > -1000 && latency < 1000) { wall->_latencyMsSum += latency; wall->_latencyMsMax = MAX(wall->_latencyMsMax, latency); }
      wall->_in[0] = vw; wall->_in[1] = vh;
      wall->_out[0] = ow; wall->_out[1] = oh;
      wall->_drawable[0] = dw; wall->_drawable[1] = dh;
      wall->_scalerUsed = used;
      if (bytes) { wall->_snapData = bytes; wall->_snap[0] = dw; wall->_snap[1] = dh; }
    }
    CFRelease(surface);
  }];
  [commands commit];
}

- (NSDictionary *)stateAndReset:(BOOL)reset {
  std::lock_guard<std::mutex> hold(_lock);
  static NSString *const names[] = {@"none", @"metalfx", @"bilinear", @"one-to-one"};
  NSDictionary *out = @{
    @"received": @(_received), @"presented": @(_presented), @"dropped": @(_dropped), @"repeats": @(_repeats), @"vsyncs": @(_vsyncs),
    @"gpuMsLast": @(_gpuMsLast), @"gpuMsMean": @(_gpuCount ? _gpuMsSum / _gpuCount : 0),
    @"latencyMsMean": @(_gpuCount ? _latencyMsSum / _gpuCount : 0), @"latencyMsMax": @(_latencyMsMax),
    @"inWidth": @(_in[0]), @"inHeight": @(_in[1]), @"outWidth": @(_out[0]), @"outHeight": @(_out[1]),
    @"drawableWidth": @(_drawable[0]), @"drawableHeight": @(_drawable[1]),
    @"scaler": names[_scalerUsed], @"asked": (_mode.load() == WALL_METALFX ? @"metalfx" : @"bilinear"),
    @"refused": @(_scalerRefused), @"hz": @(_hz),
  };
  if (reset) {
    _received = _presented = _dropped = _repeats = _vsyncs = 0;
    _gpuMsSum = _latencyMsSum = _latencyMsMax = 0;
    _gpuCount = 0;
  }
  return out;
}

/* The picture as the wall last drew it, for a check: asked for on one call, there on a later one. */
- (NSDictionary *)snapshot {
  std::lock_guard<std::mutex> hold(_lock);
  if (!_snapData) { _snapWanted = YES; return nil; }
  NSDictionary *out = @{@"data": _snapData, @"width": @(_snap[0]), @"height": @(_snap[1])};
  _snapData = nil;
  return out;
}

- (void)close {
  if (_thread) {
    _stop = true;
    dispatch_semaphore_wait(_stopped, dispatch_time(DISPATCH_TIME_NOW, (int64_t)(1.0 * NSEC_PER_SEC)));
    _thread = nil;
  }
  IOSurfaceRef left = NULL;
  {
    std::lock_guard<std::mutex> hold(_lock);
    left = _pending.surface;
    _pending = WallFrame();
  }
  if (left) CFRelease(left);
  [_window orderOut:nil];
  [_window close];
  _window = nil;
}
@end

// ── Node-API ────────────────────────────────────────────────────────────────

static NSMutableDictionary *walls() {
  static NSMutableDictionary *all = nil;
  if (!all) all = [NSMutableDictionary dictionary];
  return all;
}
static int nextWall = 1;

static napi_value undefined(napi_env env) { napi_value v; napi_get_undefined(env, &v); return v; }
static napi_value boolean(napi_env env, bool b) { napi_value v; napi_get_boolean(env, b, &v); return v; }
static napi_value number(napi_env env, double n) { napi_value v; napi_create_double(env, n, &v); return v; }
static napi_value string(napi_env env, NSString *s) { napi_value v; napi_create_string_utf8(env, s.UTF8String, NAPI_AUTO_LENGTH, &v); return v; }

static bool numberOf(napi_env env, napi_value object, const char *name, double *out) {
  bool has = false;
  napi_value v;
  napi_valuetype type;
  if (napi_has_named_property(env, object, name, &has) != napi_ok || !has) return false;
  if (napi_get_named_property(env, object, name, &v) != napi_ok || napi_typeof(env, v, &type) != napi_ok || type != napi_number) return false;
  return napi_get_value_double(env, v, out) == napi_ok;
}
static WallMode modeOf(napi_env env, napi_value v) {
  char text[16] = {0};
  size_t length = 0;
  napi_valuetype type;
  if (napi_typeof(env, v, &type) != napi_ok || type != napi_string) return WALL_METALFX;
  napi_get_value_string_utf8(env, v, text, sizeof(text), &length);
  return strcmp(text, "bilinear") == 0 ? WALL_BILINEAR : WALL_METALFX;
}
static napi_value objectOf(napi_env env, NSDictionary *dictionary) {
  napi_value object;
  napi_create_object(env, &object);
  for (NSString *key in dictionary) {
    id value = dictionary[key];
    napi_value v = undefined(env);
    if ([value isKindOfClass:NSString.class]) v = string(env, value);
    else if ([value isKindOfClass:NSNumber.class]) v = number(env, [value doubleValue]);
    else if ([value isKindOfClass:NSData.class]) {
      void *copy = NULL;
      napi_create_buffer_copy(env, [value length], [value bytes], &copy, &v);
    }
    napi_set_named_property(env, object, key.UTF8String, v);
  }
  return object;
}

API_AVAILABLE(macos(14.0))
static CGWall *wallOf(napi_env env, napi_value v) {
  double id = 0;
  if (napi_get_value_double(env, v, &id) != napi_ok) return nil;
  return walls()[@((int)id)];
}

/* supported() → { metal, metalfx, displayLink, device } */
static napi_value Supported(napi_env env, napi_callback_info info) {
  (void)info;
  napi_value object;
  napi_create_object(env, &object);
  id<MTLDevice> device = MTLCreateSystemDefaultDevice();
  bool link = false, fx = false;
  if (@available(macOS 14.0, *)) {
    link = true;
    fx = device && [MTLFXSpatialScalerDescriptor supportsDevice:device];
  }
  napi_set_named_property(env, object, "metal", boolean(env, device != nil));
  napi_set_named_property(env, object, "metalfx", boolean(env, fx));
  napi_set_named_property(env, object, "displayLink", boolean(env, link));
  napi_set_named_property(env, object, "device", string(env, device ? device.name : @""));
  return object;
}

/* open({ displayId, mode, windowed: { x, y, width, height } }) → the wall's id, or 0 */
static napi_value Open(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (@available(macOS 14.0, *)) {
    @autoreleasepool {
      double displayId = 0;
      WallMode mode = WALL_METALFX;
      NSRect rect = NSZeroRect;
      BOOL windowed = NO;
      NSScreen *screen = NSScreen.mainScreen;
      if (argc >= 1) {
        numberOf(env, argv[0], "displayId", &displayId);
        napi_value m;
        if (napi_get_named_property(env, argv[0], "mode", &m) == napi_ok) mode = modeOf(env, m);
        for (NSScreen *candidate in NSScreen.screens) {
          if ([candidate.deviceDescription[@"NSScreenNumber"] unsignedIntValue] == (unsigned)displayId) screen = candidate;
        }
        napi_value w;
        napi_valuetype type;
        if (napi_get_named_property(env, argv[0], "windowed", &w) == napi_ok && napi_typeof(env, w, &type) == napi_ok && type == napi_object) {
          double x = 0, y = 0, width = 0, height = 0;
          if (numberOf(env, w, "width", &width) && numberOf(env, w, "height", &height) && width >= 1 && height >= 1) {
            numberOf(env, w, "x", &x);
            numberOf(env, w, "y", &y);
            // The caller counts from the screen's top left, as Electron does; Cocoa counts from its bottom left.
            NSRect s = screen.frame;
            rect = NSMakeRect(s.origin.x + x, s.origin.y + s.size.height - y - height, width, height);
            windowed = YES;
          }
        }
      }
      if (!screen) return number(env, 0);
      CGWall *wall = [[CGWall alloc] initOnScreen:screen windowed:rect isWindowed:windowed mode:mode];
      if (!wall.ok) { [wall close]; return number(env, 0); }
      int id = nextWall++;
      walls()[@(id)] = wall;
      return number(env, id);
    }
  }
  return number(env, 0);
}

/* present(id, ioSurface, visibleWidth, visibleHeight) → the frame's number, or 0 */
static napi_value Present(napi_env env, napi_callback_info info) {
  size_t argc = 4;
  napi_value argv[4];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 2) return number(env, 0);
  if (@available(macOS 14.0, *)) {
    CGWall *wall = wallOf(env, argv[0]);
    void *data = NULL;
    size_t length = 0;
    bool isBuffer = false;
    if (!wall || napi_is_buffer(env, argv[1], &isBuffer) != napi_ok || !isBuffer) return number(env, 0);
    if (napi_get_buffer_info(env, argv[1], &data, &length) != napi_ok || !data || length < sizeof(uintptr_t)) return number(env, 0);
    // Electron's handle is the IOSurfaceRef itself, as the bytes of a pointer in this process.
    uintptr_t raw = 0;
    memcpy(&raw, data, sizeof(raw));
    IOSurfaceRef surface = (IOSurfaceRef)raw;
    if (!surface || CFGetTypeID(surface) != IOSurfaceGetTypeID()) return number(env, 0);
    if (IOSurfaceGetPixelFormat(surface) != 'BGRA') return number(env, 0);
    double vw = 0, vh = 0;
    if (argc >= 4) { napi_get_value_double(env, argv[2], &vw); napi_get_value_double(env, argv[3], &vh); }
    return number(env, [wall push:surface visibleWidth:(int)vw visibleHeight:(int)vh]);
  }
  return number(env, 0);
}

/* busy(id) → the numbers of the frames still pending or on the GPU */
static napi_value Busy(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  napi_value list;
  napi_create_array(env, &list);
  if (argc < 1) return list;
  if (@available(macOS 14.0, *)) {
    CGWall *wall = wallOf(env, argv[0]);
    if (!wall) return list;
    std::vector<uint32_t> seqs = [wall busy];
    for (uint32_t i = 0; i < seqs.size(); i++) napi_set_element(env, list, i, number(env, seqs[i]));
  }
  return list;
}

/* mode(id, 'metalfx' | 'bilinear') */
static napi_value Mode(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 2) return boolean(env, false);
  if (@available(macOS 14.0, *)) {
    CGWall *wall = wallOf(env, argv[0]);
    if (!wall) return boolean(env, false);
    [wall setMode:modeOf(env, argv[1])];
    return boolean(env, true);
  }
  return boolean(env, false);
}

/* state(id, reset?) → the counts and the times since the last reset */
static napi_value State(napi_env env, napi_callback_info info) {
  size_t argc = 2;
  napi_value argv[2];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 1) return undefined(env);
  if (@available(macOS 14.0, *)) {
    CGWall *wall = wallOf(env, argv[0]);
    if (!wall) return undefined(env);
    bool reset = false;
    if (argc >= 2) napi_get_value_bool(env, argv[1], &reset);
    return objectOf(env, [wall stateAndReset:reset]);
  }
  return undefined(env);
}

/* snapshot(id) → null until the next frame has been drawn, then { data (BGRA), width, height } */
static napi_value Snapshot(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  napi_value null;
  napi_get_null(env, &null);
  if (argc < 1) return null;
  if (@available(macOS 14.0, *)) {
    CGWall *wall = wallOf(env, argv[0]);
    NSDictionary *still = wall ? [wall snapshot] : nil;
    return still ? objectOf(env, still) : null;
  }
  return null;
}

/* close(id) */
static napi_value Close(napi_env env, napi_callback_info info) {
  size_t argc = 1;
  napi_value argv[1];
  napi_get_cb_info(env, info, &argc, argv, NULL, NULL);
  if (argc < 1) return boolean(env, false);
  if (@available(macOS 14.0, *)) {
    double id = 0;
    if (napi_get_value_double(env, argv[0], &id) != napi_ok) return boolean(env, false);
    CGWall *wall = walls()[@((int)id)];
    if (!wall) return boolean(env, false);
    [wall close];
    [walls() removeObjectForKey:@((int)id)];
    return boolean(env, true);
  }
  return boolean(env, false);
}

static napi_value Init(napi_env env, napi_value exports) {
  napi_property_descriptor props[] = {
    {"supported", NULL, Supported, NULL, NULL, NULL, napi_default, NULL},
    {"open", NULL, Open, NULL, NULL, NULL, napi_default, NULL},
    {"present", NULL, Present, NULL, NULL, NULL, napi_default, NULL},
    {"busy", NULL, Busy, NULL, NULL, NULL, napi_default, NULL},
    {"mode", NULL, Mode, NULL, NULL, NULL, napi_default, NULL},
    {"state", NULL, State, NULL, NULL, NULL, napi_default, NULL},
    {"snapshot", NULL, Snapshot, NULL, NULL, NULL, napi_default, NULL},
    {"close", NULL, Close, NULL, NULL, NULL, napi_default, NULL},
  };
  napi_define_properties(env, exports, sizeof(props) / sizeof(props[0]), props);
  return exports;
}

NAPI_MODULE(metalwall, Init)
