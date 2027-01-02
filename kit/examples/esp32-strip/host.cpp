// MIT License — see ../../MAKERS.md.
//
// Host stand-in for the ESP32 LED strip. Includes the exact same link.h as the
// board sketch and speaks line-delimited messages over stdin/stdout:
//   in   open -            connected, no key kept
//   in   open device-...   connected, with the kept key
//   in   {...}             a message from the show
//   in   tick              ten milliseconds have elapsed
//   out  {...}             a message to the show
//   out  keep device-...   the key to save across a power cut
//   out  light r g b       the strip colour, 0 to 255

// The Arduino tools build every .cpp in a sketch's folder. This one is for a
// computer, so on a board it comes to nothing.
#ifndef ARDUINO

#include "link.h"

#include <cstdint>
#include <cstdio>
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

void onLight(void*, uint8_t r, uint8_t g, uint8_t b) {
  std::printf("light %u %u %u\n", static_cast<unsigned>(r),
              static_cast<unsigned>(g), static_cast<unsigned>(b));
  std::fflush(stdout);
}

void onCode(void*, const char* code) {
  std::fprintf(stderr, "pair code: %s\n", code);
}

void onDenied(void*, const char* reason, const char* words) {
  std::fprintf(stderr, "denied (%s): %s\n", reason, words);
}

}  // namespace

int main() {
  cg_strip::Callbacks cb{};
  cb.send = onSend;
  cb.saveKey = onSaveKey;
  cb.onLight = onLight;
  cb.onCode = onCode;
  cb.onDenied = onDenied;

  cg_strip::StripLink link(cb);
  cg_strip::LineReader<cg_strip::kRxBufSize> reader;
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
