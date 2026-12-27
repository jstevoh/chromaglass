// MIT License — see ../../MAKERS.md.
//
// Host stand-in for the ESP32 knob box. Includes the exact same link.h as the
// board sketch and speaks line-delimited messages over stdin/stdout:
//   in   open -            connected, no key kept
//   in   open device-...   connected, with the kept key
//   in   {...}             a message from the show
//   in   knob 0 0.5        knob 0 is at half its travel
//   in   tick              ten milliseconds have elapsed
//   out  {...}             a message to the show
//   out  keep device-...   the key to save across a power cut

// The Arduino tools build every .cpp in a sketch's folder. This one is for a
// computer, so on a board it comes to nothing.
#ifndef ARDUINO

#include "link.h"

#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace {

void onSend(void*, const char* json) {
  std::printf("%s\n", json);
  std::fflush(stdout);
}

void onSaveKey(void*, const char* key) {
  if (key && key[0] != '\0') {
    std::printf("keep %s\n", key);
    std::fflush(stdout);
  }
}

void onCode(void*, const char* code) {
  std::fprintf(stderr, "pair code: %s\n", code);
}

void onDenied(void*, const char* reason, const char* words) {
  std::fprintf(stderr, "denied (%s): %s\n", reason, words);
}

void onRefused(void*, const char* reason, const char* words) {
  std::fprintf(stderr, "refused (%s): %s\n", reason, words);
}

}  // namespace

int main() {
  cg_knobs::Callbacks cb{};
  cb.send = onSend;
  cb.saveKey = onSaveKey;
  cb.onCode = onCode;
  cb.onDenied = onDenied;
  cb.onRefused = onRefused;

  cg_knobs::KnobsLink link(cb);
  cg_knobs::LineReader<cg_knobs::kRxBufSize> reader;
  uint32_t nowMs = 0;

  int ch = 0;
  while ((ch = std::getchar()) != EOF) {
    const char* line = nullptr;
    size_t len = 0;
    if (!reader.push(static_cast<char>(ch), &line, &len)) continue;

    if (std::strncmp(line, "open ", 5) == 0) {
      const char* arg = line + 5;
      if (std::strcmp(arg, "-") == 0) link.onOpen(nullptr, nowMs);
      else link.onOpen(arg, nowMs);
    } else if (std::strncmp(line, "knob ", 5) == 0) {
      char* endIdx = nullptr;
      const long idx = std::strtol(line + 5, &endIdx, 10);
      if (endIdx != line + 5 && idx >= 0 && static_cast<size_t>(idx) < cg_knobs::kKnobCount) {
        char* endVal = nullptr;
        const double val = std::strtod(endIdx, &endVal);
        if (endVal != endIdx && std::isfinite(val)) {
          link.setKnob(static_cast<size_t>(idx), val, nowMs);
        }
      }
    } else if (std::strcmp(line, "tick") == 0) {
      nowMs += 10;
      link.onTick(nowMs);
    } else if (len > 0 && line[0] == '{') {
      link.onMessage(line, len, nowMs);
    }
  }
  return 0;
}

#endif  // ARDUINO
