#pragma once
/**
 * How the Metal wall draws a picture smaller than it was made
 * (PLAN 13-native-1h-2b). Measured by `npm run wallshrink`.
 *
 * While a 4K projector wall is up, the plate is drawn at 3840x2160 and the
 * laptop shows the same surface about 2.9 times smaller. The laptop's layer
 * used to read one linear tap for each of its pixels, which blends two source
 * pixels where 2.9 lie under it: 1188 of every 3840 were never read, so a
 * bright thread one pixel wide showed on some of the laptop's pixels and not
 * on others, and blinked as the liquid carried it along.
 *
 * Making an image smaller is what a lens does, and a lens puts all the light
 * that leaves a patch of the subject into the matching patch of the image.
 * So pixel `at` of the smaller picture covers the source from `at * ratio` to
 * `(at + 1) * ratio`, and each source pixel gives by the part of it that lies
 * inside. The patches meet without a gap or an overlap, so every source pixel
 * is counted exactly once: no light is lost and none is made up.
 *
 * Not a mip chain: its levels are halves, 2.9 lies between two of them, and
 * mixing two halves is softer than the picture needs and costs a pass per
 * level. This is one pass that reads each source pixel about once (twice
 * where a pixel lies on an edge), so it never costs much more than looking at
 * the picture, whatever the ratio. Not an n by n grid of linear taps either:
 * it cannot weigh the pixels that lie half in.
 *
 * The lines below are both compiled here, for the check, and handed to the
 * Metal compiler as text (`cgWallShrinkMetal`), so what is measured is what
 * the GPU runs. That is why they are plain arithmetic with no name from
 * either language's library, and why these comments stand outside them. Along
 * one side only: the shader multiplies the two sides' shares.
 *
 * First and last are the source pixels that pixel `at` touches, last included.
 * The share is the part of the total that source pixel `texel` gives. `ratio`
 * is source pixels per place pixel and is never under 1. Rounding can put
 * `last` one past the source's edge with a share near nothing: the caller
 * clamps the read.
 */
#define CG_WALL_SHRINK_LINES(...)                       \
  __VA_ARGS__                                           \
  static const char *const cgWallShrinkMetal = #__VA_ARGS__ "\n";

CG_WALL_SHRINK_LINES(
static inline int cgWallShrinkFirst(int at, float ratio) {
  return int(float(at) * ratio);
}
static inline int cgWallShrinkLast(int at, float ratio) {
  float end = float(at + 1) * ratio;
  int whole = int(end);
  return float(whole) < end ? whole : whole - 1;
}
static inline float cgWallShrinkShare(int texel, int at, float ratio) {
  float from = float(at) * ratio;
  float to = float(at + 1) * ratio;
  float low = float(texel) > from ? float(texel) : from;
  float high = float(texel + 1) < to ? float(texel + 1) : to;
  return high > low ? (high - low) / ratio : 0.0f;
}
)
