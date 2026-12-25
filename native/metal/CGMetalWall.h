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
 * Threads. `pushSurface:` and `pushPixels:` may be called from any one thread
 * at a time (they store the newest frame and return; `pushPixels:` copies it
 * first); the drawing happens on the wall's own display-link thread.
 * `onRefresh` is called on that thread. Everything else is the caller's main
 * thread.
 */
#import <Cocoa/Cocoa.h>
#import <IOSurface/IOSurface.h>
#import <QuartzCore/QuartzCore.h>

NS_ASSUME_NONNULL_BEGIN

/**
 * How a frame smaller than the layer is enlarged. MetalFX falls back to bilinear where the Mac refuses it.
 * A frame larger than the layer is averaged down whichever is set (CGWallShrink.h, 13-native-1h-2b).
 */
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
 * The newest frame, a BGRA surface (or 'RGhA', half-float, on an extended-range wall). Answers the frame's number. The surface
 * must not be written again while `busy` lists that number.
 *
 * How many frames wait for a refresh (13-native-1h-2n, the rule is `CGWallQueue.h`): one, the newest, for a host that
 * pushes on a clock of its own, so a frame not yet taken is replaced and counted in `dropped`. Two, shown in the order they
 * came, while `onRefresh` is set, because then this wall's refresh is what asked for each frame: a frame that lands a hair
 * after its refresh waits for the next one and the frame behind it waits in turn, where one slot threw it away (a repeat and
 * a drop for one late frame). The price is one refresh more delay from the first late frame on. A host that holds its
 * surfaces in a pool needs room for the two that wait and the one being read by the GPU.
 */
- (uint32_t)pushSurface:(IOSurfaceRef)surface visibleWidth:(int)width visibleHeight:(int)height;

/**
 * The newest frame as bytes: `height` rows of `width` BGRA pixels, `stride`
 * bytes apart. Copied before this returns into a surface of the wall's own, so
 * the caller's memory is free at once. Answers the frame's number, or 0 when
 * the frame was refused (bad sizes, or the display has stopped taking frames).
 */
- (uint32_t)pushPixels:(const uint8_t *)bgra width:(int)width height:(int)height bytesPerRow:(int)stride;

/** The numbers of the frames still waiting (up to two while `onRefresh` is set) or being read by the GPU. */
- (NSArray<NSNumber *> *)busy;

@property(nonatomic) CGWallMode mode;

/**
 * Refreshes a second of the screen the wall is on now, from the open's `refreshRate:` until told again
 * (13-native-1h-9). The wall only counts with it (`skipped` below): the display link follows the screen by itself.
 * Nothing in the link's callback says the rate, so a host whose window moves to another screen, or whose screen
 * changes mode, sets it here, from any thread. A rate of zero or less is not taken.
 */
@property(atomic) double refreshRate;

/**
 * Called once a refresh of the wall's screen, on the wall's display-link thread, before the
 * wall takes its newest frame (13-native-7): `target` is when that refresh's picture will
 * light the screen and `now` when the link woke, both on CACurrentMediaTime's clock. A host
 * that makes its frames on this clock asks for one here, on the display's own beat, at 120 Hz
 * on an XDR screen and 60 on a projector, whatever its main thread is doing. Keep it short:
 * the wall presents after it returns. Set it before the first frame; nil (the default) for
 * none. While it is set the wall keeps two frames waiting, not one (see `pushSurface:`): the
 * wall reads the property at each push, so a host that sets or clears it mid-show changes
 * the depth from the next frame on, and a frame over the new depth is dropped oldest first.
 */
@property(atomic, copy, nullable) void (^onRefresh)(CFTimeInterval target, CFTimeInterval now);

/**
 * An extended-range layer for an HDR plate (13-native-6b-9): the layer becomes
 * half-float, extended sRGB, wanting EDR, and half-float surfaces ('RGhA')
 * pushed to it keep their values past 1. Main thread, before the first frame.
 * NO when the half-float pipeline could not be made. `pushPixels:` stays BGRA.
 * MetalFX works here too (13-native-6b-21): the frame is decoded to linear
 * half floats, scaled in MetalFX's HDR mode, and encoded back onto the layer.
 */
- (BOOL)useExtendedRange:(BOOL)on;
@property(nonatomic, readonly) BOOL extendedRange;

/**
 * Display P3 primaries for the extended-range layer (13-native-6b-19): the layer's
 * colour space becomes extended Display P3, to match a plate the engine drew in P3
 * (the open message's `target.gamut: 'p3'`). Only the extended layer changes; the
 * 8-bit layer stays sRGB. Main thread, either side of `useExtendedRange:`.
 */
- (void)useDisplayP3:(BOOL)on;
@property(nonatomic, readonly) BOOL displayP3;

/** Counts and times since the last reset: received, presented (and how many of those went through MetalFX), gpuErrors, dropped, repeats, vsyncs, poolFull (frames `pushPixels:` refused with every surface busy), gpuMsMean, latencyMsMean, the sizes, the scaler last used (metalfx, bilinear, 1:1, or averaged for a frame drawn smaller); gpuMsMeanMetalFX and gpuMsMeanOther with framesMetalFX and framesOther (the GPU time split by path, for the MetalFX on/off reading), and the layer's format and colorSpace. For the question of where a missing refresh went (13-native-1h-2n): skipped (refreshes the display link never called back for, read from the gap between two callbacks' target times at `refreshRate`), pauses (gaps of a quarter second or more, a sleep or a covered window, not counted as skipped), noDrawable (callbacks the layer had no drawable for), queueHigh (the most frames that waited at once) and queueKeeps (how many may wait now: 2 while `onRefresh` is set, else 1). */
- (NSDictionary<NSString *, id> *)stateAndReset:(BOOL)reset;

/**
 * The picture as last drawn, for a check: nil on the asking call, `{ data, width, height, format, colorSpace }` once a
 * later frame has been drawn; data is BGRA bytes ('bgra8') or, on the extended layer, RGBA half floats ('rgba16float'),
 * in the layer's colour space. It is the scaled frame drawn a second time, the same way, into a texture that can be read; the
 * drawable itself stays write-only (`framebufferOnly`), which is what lets the system put it straight on the screen.
 */
- (nullable NSDictionary<NSString *, id> *)snapshot;

/** Stops the display link and closes the wall's own window if it has one. */
- (void)close;

@end

NS_ASSUME_NONNULL_END
