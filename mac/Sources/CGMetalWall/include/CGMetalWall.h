/*
 * The wall drawn by Metal (PLAN 13.8a): frames in as IOSurfaces, a
 * CAMetalLayer out, scaled by MetalFX and presented on the layer's own display
 * link. CGMetalWall.mm says why it is built the way it is.
 *
 * A plain library: Cocoa and Metal, nothing of Node or Electron, and nothing
 * in this header that Swift cannot import. Two hosts are meant to use it. The
 * Electron app has no layer to give, so it asks for a wall with its own
 * window (`wallOnScreen:`), through desktop/native/metal/binding.mm. A native
 * Mac shell owns its windows and gives a layer (`initWithLayer:`).
 *
 * Threads. `pushSurface:` is cheap and may be called from any one thread at a
 * time (it stores the newest surface and returns); the drawing happens on the
 * wall's own display-link thread. Everything else is the caller's main thread.
 */
#import <Cocoa/Cocoa.h>
#import <IOSurface/IOSurface.h>
#import <QuartzCore/QuartzCore.h>

NS_ASSUME_NONNULL_BEGIN

/** How a frame smaller than the layer is enlarged. MetalFX falls back to bilinear where the Mac refuses it. */
typedef NS_ENUM(NSInteger, CGWallMode) {
  CGWallModeMetalFX = 0,
  CGWallModeBilinear = 1,
};

/** What this Mac can do: `metal`, `metalfx`, `displayLink` (numbers, 0 or 1) and `device` (its name). Safe on any macOS. */
FOUNDATION_EXPORT NSDictionary<NSString *, id> *CGMetalWallSupported(void);

API_AVAILABLE(macos(14.0))
@interface CGMetalWall : NSObject

/** A wall on a layer the caller owns and has put on a screen. The wall sets the layer's device, format and colour space. */
- (nullable instancetype)initWithLayer:(CAMetalLayer *)layer refreshRate:(double)hz mode:(CGWallMode)mode;

/** A wall with a window of its own: borderless over all of `screen`, or titled at `rect` (Cocoa's coordinates) when `windowed`. */
+ (nullable instancetype)wallOnScreen:(NSScreen *)screen windowedRect:(NSRect)rect windowed:(BOOL)windowed mode:(CGWallMode)mode;

/**
 * The newest frame, a BGRA surface. Answers the frame's number. The surface
 * must not be written again while `busy` lists that number.
 */
- (uint32_t)pushSurface:(IOSurfaceRef)surface visibleWidth:(int)width visibleHeight:(int)height;

/** The numbers of the frames still pending or being read by the GPU. */
- (NSArray<NSNumber *> *)busy;

@property(nonatomic) CGWallMode mode;

/** Counts and times since the last reset: received, presented (and how many of those went through MetalFX), gpuErrors, dropped, repeats, vsyncs, gpuMsMean, latencyMsMean, the sizes, the scaler last used. */
- (NSDictionary<NSString *, id> *)stateAndReset:(BOOL)reset;

/**
 * The picture as last drawn, for a check: nil on the asking call, `{ data (BGRA), width, height }` once a later frame
 * has been drawn. It is the scaled frame drawn a second time, the same way, into a texture that can be read; the
 * drawable itself stays write-only (`framebufferOnly`), which is what lets the system put it straight on the screen.
 */
- (nullable NSDictionary<NSString *, id> *)snapshot;

/** Stops the display link and closes the wall's own window if it has one. */
- (void)close;

@end

NS_ASSUME_NONNULL_END
