/**
 * The driver for `npm run wallshrink` (scripts/wallshrinktest.mjs): it runs the
 * Metal wall's shrinking rule, native/metal/CGWallShrink.h, along one line of
 * made pixels and prints what came out. The answers are worked by hand in the
 * .mjs, which is also where the story is told; nothing here judges.
 *
 * All sums are in `float`, as on the GPU, and only the totals are in `double`,
 * so a rounding fault the shader would have is a fault here too.
 */
#include <cmath>
#include <cstdio>
#include <vector>
#include "CGWallShrink.h"

/** One place pixel by the rule, with the shader's own clamp at the far edge. */
static float averaged(const std::vector<float> &from, int at, float ratio) {
  const int last = static_cast<int>(from.size()) - 1;
  float sum = 0;
  for (int t = cgWallShrinkFirst(at, ratio); t <= cgWallShrinkLast(at, ratio); t++) {
    sum += from[static_cast<size_t>(t > last ? last : t)] * cgWallShrinkShare(t, at, ratio);
  }
  return sum;
}

/** The control: one linear tap at the place pixel's middle, as the wall drew before. */
static float tapped(const std::vector<float> &from, int at, float ratio) {
  const int last = static_cast<int>(from.size()) - 1;
  const float middle = (static_cast<float>(at) + 0.5f) * ratio - 0.5f;
  const int left = static_cast<int>(std::floor(middle));
  const float right = middle - static_cast<float>(left);
  const auto read = [&](int t) { return from[static_cast<size_t>(t < 0 ? 0 : t > last ? last : t)]; };
  return read(left) * (1 - right) + read(left + 1) * right;
}

typedef float (*Reader)(const std::vector<float> &, int, float);

static void run(int wide, int place) {
  const float ratio = static_cast<float>(wide) / static_cast<float>(place);

  /* Each place pixel's shares, and each source pixel's over the whole line. */
  std::vector<double> given(static_cast<size_t>(wide), 0.0);
  double shareErr = 0, lightErr = 0;
  int reads = 0;
  for (int at = 0; at < place; at++) {
    double sum = 0;
    int n = 0;
    for (int t = cgWallShrinkFirst(at, ratio); t <= cgWallShrinkLast(at, ratio); t++, n++) {
      const double share = cgWallShrinkShare(t, at, ratio);
      sum += share;
      given[static_cast<size_t>(t >= wide ? wide - 1 : t)] += share;
    }
    shareErr = std::fmax(shareErr, std::fabs(sum - 1));
    reads = n > reads ? n : reads;
  }
  for (double g : given) lightErr = std::fmax(lightErr, std::fabs(g * static_cast<double>(ratio) - 1));
  std::printf("cover %dto%d shareErr=%.4f lightErr=%.4f reads=%d\n", wide, place, shareErr, lightErr, reads);

  /* One bright pixel at each place on the line in turn, and one-pixel stripes. */
  const Reader readers[] = {tapped, averaged};
  const char *const names[] = {"tap", "average"};
  for (int r = 0; r < 2; r++) {
    int lost = 0;
    double least = 1e9, most = 0;
    std::vector<float> line(static_cast<size_t>(wide), 0.0f);
    for (int bright = 0; bright < wide; bright++) {
      line[static_cast<size_t>(bright)] = 1;
      double light = 0;
      /* Only the place pixels near the bright one can see it. */
      const int near = static_cast<int>(static_cast<float>(bright) / ratio);
      for (int at = near - 3 < 0 ? 0 : near - 3; at <= near + 3 && at < place; at++) light += static_cast<double>(readers[r](line, at, ratio));
      light *= static_cast<double>(ratio);
      line[static_cast<size_t>(bright)] = 0;
      if (light < 0.001) lost++;
      least = std::fmin(least, light);
      most = std::fmax(most, light);
    }
    std::vector<float> stripes(static_cast<size_t>(wide));
    for (int t = 0; t < wide; t++) stripes[static_cast<size_t>(t)] = static_cast<float>(t % 2);
    double low = 1e9, high = 0;
    for (int at = 0; at < place; at++) {
      const double v = static_cast<double>(readers[r](stripes, at, ratio));
      low = std::fmin(low, v);
      high = std::fmax(high, v);
    }
    std::printf("%s %dto%d lost=%d least=%.3f most=%.3f swing=%.3f\n", names[r], wide, place, lost, least, most, high - low);
  }
}

int main() {
  run(3840, 1326);
  run(3840, 1920);
  run(3840, 3839);
  run(1326, 1326);
  /* The words handed to the Metal compiler are the lines compiled above. */
  std::printf("words %s\n", cgWallShrinkMetal);
  return 0;
}
