// MIT License — see ../../MAKERS.md.
//
// Board-independent link logic for the ESP32 knob box example.
// Speaks ChromaGlass link protocol v1 using fixed buffers, no exceptions,
// and no heap allocation. A message longer than its buffer is dropped whole,
// never cut in half. Safe to compile on a computer with:
//   c++ -std=c++17 -Wall -Wextra -Werror -O1

#ifndef CHROMAGLASS_ESP32_KNOBS_LINK_H
#define CHROMAGLASS_ESP32_KNOBS_LINK_H

#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace cg_knobs {

static const size_t kRxBufSize = 4096;
static const size_t kTxBufSize = 384;
static const size_t kKeyBufSize = 48;
static const size_t kCodeBufSize = 16;
static const size_t kWordsBufSize = 160;
static const int kMaxJsonDepth = 16;
static const size_t kKnobCount = 4;
static const size_t kMaxWindow = 16;
// A turn smaller than this is taken for noise: an ESP32 reads a still knob a few
// counts of 4095 apart, and further apart while its radio is sending.
static const double kDeadband = 0.006;
// This close to an end is the end. A smoothed reading creeps toward 0 or 1 and
// need never land on it. Kept under the deadband, so a knob resting at its stop
// does not flicker between the end and just short of it.
static const double kEndSnap = 0.003;
static const double kGlideSeconds = 0.5;

struct KnobSpec {
  const char* dial;
  double minVal;
  double maxVal;
};

// Ranges match kit/dials.json. Knob 0 turns spinRpm across its whole range.
inline const KnobSpec* knobSpecs() {
  static const KnobSpec kSpecs[kKnobCount] = {
      {"spinRpm", -45.0, 45.0},
      {"oilTension", 0.0, 1.0},
      {"advection", 0.0, 2.0},
      {"exposure", 0.0, 1.0},
  };
  return kSpecs;
}

// Fixed-size line assembler for stream transports (such as stdin in host.cpp).
// Lines longer than Cap - 1 bytes are discarded completely until '\n'.
template <size_t Cap>
class LineReader {
public:
  LineReader() : len_(0), dropping_(false) { buf_[0] = '\0'; }

  bool push(char c, const char** outLine, size_t* outLen) {
    if (c == '\r') return false;
    if (c == '\n') {
      if (dropping_) {
        dropping_ = false;
        len_ = 0;
        return false;
      }
      buf_[len_] = '\0';
      if (outLine) *outLine = buf_;
      if (outLen) *outLen = len_;
      len_ = 0;
      return true;
    }
    if (dropping_) return false;
    if (len_ + 1 >= Cap) {
      dropping_ = true;
      len_ = 0;
      return false;
    }
    buf_[len_++] = c;
    return false;
  }

private:
  char buf_[Cap];
  size_t len_;
  bool dropping_;
};

inline bool isHexLower(char c) {
  return (c >= '0' && c <= '9') || (c >= 'a' && c <= 'f');
}

inline bool isValidDeviceKey(const char* s) {
  if (!s) return false;
  if (std::strncmp(s, "device-", 7) != 0) return false;
  for (size_t i = 0; i < 32; ++i) {
    if (!isHexLower(s[7 + i])) return false;
  }
  return s[39] == '\0';
}

inline void copyStr(char* dst, size_t cap, const char* src) {
  if (!dst || cap == 0) return;
  if (!src) {
    dst[0] = '\0';
    return;
  }
  size_t n = std::strlen(src);
  if (n >= cap) n = cap - 1;
  std::memcpy(dst, src, n);
  dst[n] = '\0';
}

inline double clamp01(double v) {
  if (v < 0.0) return 0.0;
  if (v > 1.0) return 1.0;
  return v;
}

// Minimal bounded JSON reader (no heap, no exceptions, handles escapes/nesting).
struct Cursor {
  const char* p;
  const char* end;

  void skipWs() {
    while (p < end && (*p == ' ' || *p == '\t' || *p == '\r' || *p == '\n')) ++p;
  }

  bool consume(char c) {
    skipWs();
    if (p < end && *p == c) {
      ++p;
      return true;
    }
    return false;
  }

  bool skipString() {
    skipWs();
    if (p >= end || *p != '"') return false;
    ++p;
    while (p < end) {
      unsigned char c = static_cast<unsigned char>(*p++);
      if (c == '"') return true;
      if (c < 0x20) return false;
      if (c == '\\') {
        if (p >= end) return false;
        char esc = *p++;
        if (esc == 'u') {
          for (int i = 0; i < 4; ++i) {
            if (p >= end) return false;
            ++p;
          }
        }
      }
    }
    return false;
  }

  bool parseString(char* out, size_t cap) {
    skipWs();
    if (p >= end || *p != '"' || cap == 0) return false;
    ++p;
    size_t n = 0;
    while (p < end) {
      unsigned char c = static_cast<unsigned char>(*p++);
      if (c == '"') {
        out[n] = '\0';
        return true;
      }
      if (c < 0x20) return false;
      char ch = static_cast<char>(c);
      if (c == '\\') {
        if (p >= end) return false;
        char esc = *p++;
        if (esc == '"' || esc == '\\' || esc == '/') ch = esc;
        else if (esc == 'b') ch = '\b';
        else if (esc == 'f') ch = '\f';
        else if (esc == 'n') ch = '\n';
        else if (esc == 'r') ch = '\r';
        else if (esc == 't') ch = '\t';
        else if (esc == 'u') {
          if (end - p < 4) return false;
          unsigned int code = 0;
          for (int i = 0; i < 4; ++i) {
            char h = *p++;
            code <<= 4;
            if (h >= '0' && h <= '9') code |= static_cast<unsigned int>(h - '0');
            else if (h >= 'a' && h <= 'f') code |= static_cast<unsigned int>(10 + h - 'a');
            else if (h >= 'A' && h <= 'F') code |= static_cast<unsigned int>(10 + h - 'A');
            else return false;
          }
          ch = (code >= 0x20 && code < 0x7f) ? static_cast<char>(code) : '?';
        } else {
          return false;
        }
      }
      if (n + 1 >= cap) return false;
      out[n++] = ch;
    }
    return false;
  }

  bool parseDisplayString(char* out, size_t cap) {
    skipWs();
    if (p >= end || *p != '"' || cap == 0) return false;
    ++p;
    size_t n = 0;
    while (p < end) {
      unsigned char c = static_cast<unsigned char>(*p++);
      if (c == '"') {
        out[n] = '\0';
        return true;
      }
      if (c < 0x20) return false;
      char ch = static_cast<char>(c);
      if (c == '\\') {
        if (p >= end) return false;
        char esc = *p++;
        if (esc == '"' || esc == '\\' || esc == '/') ch = esc;
        else if (esc == 'b' || esc == 'f' || esc == 'n' || esc == 'r' || esc == 't') ch = ' ';
        else if (esc == 'u') {
          if (end - p < 4) return false;
          unsigned int code = 0;
          for (int i = 0; i < 4; ++i) {
            char h = *p++;
            code <<= 4;
            if (h >= '0' && h <= '9') code |= static_cast<unsigned int>(h - '0');
            else if (h >= 'a' && h <= 'f') code |= static_cast<unsigned int>(10 + h - 'a');
            else if (h >= 'A' && h <= 'F') code |= static_cast<unsigned int>(10 + h - 'A');
            else return false;
          }
          ch = (code >= 0x20 && code < 0x7f) ? static_cast<char>(code) : ' ';
        } else {
          return false;
        }
      }
      if (n + 1 < cap) out[n++] = ch;
    }
    return false;
  }

  bool parseNumber(double* out) {
    skipWs();
    const char* start = p;
    if (p < end && *p == '-') ++p;
    const char* digits = p;
    while (p < end && *p >= '0' && *p <= '9') ++p;
    if (p == digits) return false;
    if (p < end && *p == '.') {
      ++p;
      const char* frac = p;
      while (p < end && *p >= '0' && *p <= '9') ++p;
      if (p == frac) return false;
    }
    if (p < end && (*p == 'e' || *p == 'E')) {
      ++p;
      if (p < end && (*p == '+' || *p == '-')) ++p;
      const char* exp = p;
      while (p < end && *p >= '0' && *p <= '9') ++p;
      if (p == exp) return false;
    }
    const size_t n = static_cast<size_t>(p - start);
    if (n == 0 || n >= 48) return false;
    char tmp[48];
    std::memcpy(tmp, start, n);
    tmp[n] = '\0';
    char* stop = nullptr;
    const double val = std::strtod(tmp, &stop);
    if (stop != tmp + n || !std::isfinite(val)) return false;
    if (out) *out = val;
    return true;
  }

  bool atNumber() {
    skipWs();
    return p < end && (*p == '-' || (*p >= '0' && *p <= '9'));
  }

  bool parseBool(bool* out) {
    skipWs();
    if (end - p >= 4 && std::memcmp(p, "true", 4) == 0) {
      p += 4;
      if (out) *out = true;
      return true;
    }
    if (end - p >= 5 && std::memcmp(p, "false", 5) == 0) {
      p += 5;
      if (out) *out = false;
      return true;
    }
    return false;
  }

  bool skipValue(int depth = 0) {
    if (depth > kMaxJsonDepth) return false;
    skipWs();
    if (p >= end) return false;
    if (*p == '"') return skipString();
    if (*p == '{') {
      ++p;
      skipWs();
      if (p < end && *p == '}') { ++p; return true; }
      for (;;) {
        if (!skipString() || !consume(':') || !skipValue(depth + 1)) return false;
        skipWs();
        if (p < end && *p == ',') { ++p; continue; }
        if (p < end && *p == '}') { ++p; return true; }
        return false;
      }
    }
    if (*p == '[') {
      ++p;
      skipWs();
      if (p < end && *p == ']') { ++p; return true; }
      for (;;) {
        if (!skipValue(depth + 1)) return false;
        skipWs();
        if (p < end && *p == ',') { ++p; continue; }
        if (p < end && *p == ']') { ++p; return true; }
        return false;
      }
    }
    if (*p == '-' || (*p >= '0' && *p <= '9')) return parseNumber(nullptr);
    if (end - p >= 4 && std::memcmp(p, "true", 4) == 0) { p += 4; return true; }
    if (end - p >= 5 && std::memcmp(p, "false", 5) == 0) { p += 5; return true; }
    if (end - p >= 4 && std::memcmp(p, "null", 4) == 0) { p += 4; return true; }
    return false;
  }
};

struct Callbacks {
  void* user;
  void (*send)(void* user, const char* json);
  void (*saveKey)(void* user, const char* key);
  void (*onCode)(void* user, const char* code);
  void (*onDenied)(void* user, const char* reason, const char* words);
  void (*onWelcome)(void* user, const char* mode);
  void (*onRefused)(void* user, const char* reason, const char* words);
};

class KnobsLink {
public:
  explicit KnobsLink(const Callbacks& cb, const char* name = "ESP32 knob box")
      : cb_(cb),
        connected_(false),
        canPlay_(false),
        retryAllowed_(false),
        deniedOnSocket_(false),
        hasSentAny_(false),
        pacingBackoff_(false),
        backoffStep_(0),
        keyDeniedCount_(0),
        dialsPerSecond_(4),
        sentCount_(0),
        nextId_(1),
        nextRetryAtMs_(0),
        lastSendAtMs_(0),
        blockedUntilMs_(0) {
    key_[0] = '\0';
    name_[0] = '\0';
    copyStr(name_, sizeof(name_), name);
    for (size_t i = 0; i < kKnobCount; ++i) knobs_[i] = KnobState{};
    for (size_t i = 0; i < kMaxWindow; ++i) sentAt_[i] = 0;
  }

  void setStoredKey(const char* key) {
    if (isValidDeviceKey(key)) copyStr(key_, sizeof(key_), key);
    else key_[0] = '\0';
  }

  const char* key() const { return key_; }
  bool connected() const { return connected_; }
  bool canPlay() const { return canPlay_; }
  bool retryAllowed() const { return retryAllowed_; }

  bool shouldReconnect(uint32_t nowMs) const {
    return retryAllowed_ && static_cast<int32_t>(nowMs - nextRetryAtMs_) >= 0;
  }

  uint32_t retryDelayRemainingMs(uint32_t nowMs) const {
    if (!retryAllowed_) return 0;
    const int32_t diff = static_cast<int32_t>(nextRetryAtMs_ - nowMs);
    return diff > 0 ? static_cast<uint32_t>(diff) : 0;
  }

  // Record a knob's resting position at boot so it stays silent until moved.
  void setKnobBaseline(size_t index, double norm) {
    if (index >= kKnobCount || !std::isfinite(norm)) return;
    knobs_[index].hasBaseline = true;
    knobs_[index].baseline = settle(norm);
    knobs_[index].current = knobs_[index].baseline;
  }

  // Report a knob reading in 0..1. Idle knobs send nothing; moving knobs are
  // packed together and paced within the show's dialsPerSecond window.
  void setKnob(size_t index, double norm, uint32_t nowMs) {
    if (index >= kKnobCount || !std::isfinite(norm)) return;
    const double clamped = settle(norm);
    KnobState& k = knobs_[index];
    k.current = clamped;

    if (k.hasSent) {
      const bool endpointSnap = (clamped == 0.0 || clamped == 1.0) && k.lastSent != clamped;
      k.dirty = endpointSnap || std::fabs(clamped - k.lastSent) >= kDeadband;
    } else if (k.hasBaseline) {
      const bool endpointSnap = (clamped == 0.0 || clamped == 1.0) && k.baseline != clamped;
      k.dirty = endpointSnap || std::fabs(clamped - k.baseline) >= kDeadband;
    } else {
      k.dirty = true;
    }
    if (k.refused) k.dirty = true;
    flushIfReady(nowMs);
  }

  void onOpen(const char* keyOrNull, uint32_t nowMs) {
    (void)nowMs;
    if (keyOrNull && keyOrNull[0] != '\0') copyStr(key_, sizeof(key_), keyOrNull);
    else key_[0] = '\0';
    connected_ = false;
    canPlay_ = false;
    deniedOnSocket_ = false;
    retryAllowed_ = false;

    char tx[kTxBufSize];
    int n = 0;
    if (key_[0] != '\0') {
      n = std::snprintf(
          tx, sizeof(tx),
          "{\"type\":\"hello\",\"role\":\"device\",\"v\":1,\"name\":\"%s\",\"wants\":\"play\",\"key\":\"%s\"}",
          name_, key_);
    } else {
      n = std::snprintf(
          tx, sizeof(tx),
          "{\"type\":\"hello\",\"role\":\"device\",\"v\":1,\"name\":\"%s\",\"wants\":\"play\",\"pair\":true}",
          name_);
    }
    if (n > 0 && static_cast<size_t>(n) < sizeof(tx) && cb_.send) {
      cb_.send(cb_.user, tx);
    }
  }

  void onClosed(uint32_t nowMs) {
    connected_ = false;
    canPlay_ = false;
    if (deniedOnSocket_) {
      deniedOnSocket_ = false;
      return;
    }
    retryAllowed_ = true;
    nextRetryAtMs_ = nowMs + nextBackoffMs();
  }

  void onTick(uint32_t nowMs) {
    flushIfReady(nowMs);
  }

  void onMessage(const char* msg, size_t len, uint32_t nowMs) {
    // Drop messages longer than our fixed buffer instead of parsing a cut copy.
    if (!msg || len == 0 || len >= kRxBufSize) return;

    Cursor c{msg, msg + len};
    if (!c.consume('{')) return;

    char type[32] = {0};
    char code[kCodeBufSize] = {0};
    char newKey[kKeyBufSize] = {0};
    char mode[24] = {0};
    char reason[32] = {0};
    char words[kWordsBufSize] = {0};
    double retryMsVal = 0.0;
    double dpsVal = 0.0;
    double idVal = 0.0;
    bool hasRetryMs = false;
    bool hasDps = false;
    bool ok = true;
    bool hasOk = false;

    c.skipWs();
    if (c.p < c.end && *c.p == '}') return;

    char field[32];
    for (;;) {
      // A name longer than this buffer is one this gadget does not know. It is cut
      // short, never refused: refusing it would lose the whole message, and the
      // link says to ignore a field you do not know, not the message it came in.
      if (!c.parseDisplayString(field, sizeof(field))) return;
      if (!c.consume(':')) return;

      if (std::strcmp(field, "type") == 0) {
        if (!c.parseString(type, sizeof(type))) return;
      } else if (std::strcmp(field, "code") == 0) {
        if (!c.parseString(code, sizeof(code))) return;
      } else if (std::strcmp(field, "key") == 0) {
        if (!c.parseString(newKey, sizeof(newKey))) return;
      } else if (std::strcmp(field, "mode") == 0) {
        if (!c.parseDisplayString(mode, sizeof(mode))) return;
      } else if (std::strcmp(field, "reason") == 0) {
        if (!c.parseDisplayString(reason, sizeof(reason))) return;
      } else if (std::strcmp(field, "words") == 0) {
        if (!c.parseDisplayString(words, sizeof(words))) return;
      } else if (std::strcmp(field, "retryMs") == 0) {
        if (!c.parseNumber(&retryMsVal)) return;
        hasRetryMs = true;
      } else if (std::strcmp(field, "dialsPerSecond") == 0) {
        if (!c.parseNumber(&dpsVal)) return;
        hasDps = true;
      } else if (std::strcmp(field, "id") == 0 && c.atNumber()) {
        if (!c.parseNumber(&idVal)) return;
      } else if (std::strcmp(field, "ok") == 0) {
        if (!c.parseBool(&ok)) return;
        hasOk = true;
      } else {
        if (!c.skipValue(1)) return;
      }

      c.skipWs();
      if (c.p < c.end && *c.p == ',') { ++c.p; continue; }
      if (c.p < c.end && *c.p == '}') { ++c.p; break; }
      return;
    }
    c.skipWs();
    if (c.p != c.end) return;

    if (std::strcmp(type, "device-code") == 0) {
      if (code[0] != '\0' && cb_.onCode) cb_.onCode(cb_.user, code);
    } else if (std::strcmp(type, "device-key") == 0) {
      if (isValidDeviceKey(newKey)) {
        copyStr(key_, sizeof(key_), newKey);
        if (cb_.saveKey) cb_.saveKey(cb_.user, key_);
      }
    } else if (std::strcmp(type, "welcome") == 0) {
      connected_ = true;
      retryAllowed_ = false;
      backoffStep_ = 0;
      keyDeniedCount_ = 0;
      canPlay_ = (std::strcmp(mode, "play") == 0);
      if (hasDps && dpsVal >= 1.0) {
        uint32_t dps = static_cast<uint32_t>(dpsVal);
        if (dps > kMaxWindow) dps = static_cast<uint32_t>(kMaxWindow);
        dialsPerSecond_ = static_cast<uint8_t>(dps);
      }
      if (cb_.onWelcome) cb_.onWelcome(cb_.user, mode[0] ? mode : "listen");
      flushIfReady(nowMs);
    } else if (std::strcmp(type, "mode") == 0) {
      canPlay_ = (std::strcmp(mode, "play") == 0);
      if (cb_.onWelcome && mode[0] != '\0') cb_.onWelcome(cb_.user, mode);
      flushIfReady(nowMs);
    } else if (std::strcmp(type, "answer") == 0) {
      if (hasOk && !ok) {
        if (std::strcmp(reason, "pace") == 0) {
          pacingBackoff_ = true;
          blockedUntilMs_ = nowMs + 1100u;
          // The show never took that turn. A knob that has since come to rest
          // would not be sent again by itself, so the dial would stay where it
          // was: send it again, unless a later message already has.
          for (size_t i = 0; i < kKnobCount; ++i) {
            if (knobs_[i].hasSent && static_cast<double>(knobs_[i].sentId) == idVal) {
              knobs_[i].refused = true;
              knobs_[i].dirty = true;
            }
          }
        }
        if (cb_.onRefused) cb_.onRefused(cb_.user, reason, words);
      }
    } else if (std::strcmp(type, "denied") == 0) {
      handleDenied(reason, words, hasRetryMs ? retryMsVal : 0.0, nowMs);
    }
    // Unknown message types (including feed/beat on a knob box) are ignored.
  }

private:
  struct KnobState {
    bool hasBaseline = false;
    bool hasSent = false;
    bool dirty = false;
    bool refused = false;
    uint32_t sentId = 0;
    double baseline = 0.0;
    double lastSent = 0.0;
    double current = 0.0;
  };

  static double settle(double norm) {
    const double v = clamp01(norm);
    if (v <= kEndSnap) return 0.0;
    if (v >= 1.0 - kEndSnap) return 1.0;
    return v;
  }

  bool hasDirty() const {
    for (size_t i = 0; i < kKnobCount; ++i) {
      if (knobs_[i].dirty) return true;
    }
    return false;
  }

  void pruneWindow(uint32_t nowMs) {
    size_t keep = 0;
    for (size_t i = 0; i < sentCount_; ++i) {
      if (static_cast<int32_t>(nowMs - sentAt_[i]) < 1100) {
        sentAt_[keep++] = sentAt_[i];
      }
    }
    sentCount_ = keep;
  }

  void flushIfReady(uint32_t nowMs) {
    if (!connected_ || !canPlay_ || !hasDirty() || !cb_.send) return;
    if (pacingBackoff_) {
      if (static_cast<int32_t>(nowMs - blockedUntilMs_) < 0) return;
      pacingBackoff_ = false;
    }

    const uint32_t dps = dialsPerSecond_ > 0 ? dialsPerSecond_ : 1u;
    // Leave margin past 1000 / dps so timer jitter never hits the show's sliding window.
    const uint32_t minGapMs = (1000u + dps - 1u) / dps + 50u;
    if (hasSentAny_ && static_cast<int32_t>(nowMs - lastSendAtMs_) < static_cast<int32_t>(minGapMs)) {
      return;
    }
    pruneWindow(nowMs);
    if (sentCount_ >= dps) return;

    const KnobSpec* specs = knobSpecs();
    char tx[kTxBufSize];
    size_t used = 0;
    int n = std::snprintf(tx, sizeof(tx), "{\"type\":\"dial\",\"id\":%lu,\"dials\":{",
                          static_cast<unsigned long>(nextId_));
    if (n <= 0 || static_cast<size_t>(n) >= sizeof(tx)) return;
    used = static_cast<size_t>(n);

    bool first = true;
    for (size_t i = 0; i < kKnobCount; ++i) {
      if (!knobs_[i].dirty) continue;
      double mapped = specs[i].minVal + knobs_[i].current * (specs[i].maxVal - specs[i].minVal);
      if (std::fabs(mapped) < 1e-6) mapped = 0.0;
      n = std::snprintf(tx + used, sizeof(tx) - used, "%s\"%s\":%.3f",
                        first ? "" : ",", specs[i].dial, mapped);
      if (n <= 0 || static_cast<size_t>(n) >= sizeof(tx) - used) return;
      used += static_cast<size_t>(n);
      first = false;
    }

    n = std::snprintf(tx + used, sizeof(tx) - used, "},\"glide\":%.1f}", kGlideSeconds);
    if (n <= 0 || static_cast<size_t>(n) >= sizeof(tx) - used) return;

    for (size_t i = 0; i < kKnobCount; ++i) {
      if (!knobs_[i].dirty) continue;
      knobs_[i].lastSent = knobs_[i].current;
      knobs_[i].hasSent = true;
      knobs_[i].dirty = false;
      knobs_[i].refused = false;
      knobs_[i].sentId = nextId_;
    }

    ++nextId_;
    hasSentAny_ = true;
    lastSendAtMs_ = nowMs;
    if (sentCount_ < kMaxWindow) sentAt_[sentCount_++] = nowMs;
    cb_.send(cb_.user, tx);
  }

  uint32_t nextBackoffMs() {
    static const uint32_t kSchedule[3] = {5000u, 10000u, 30000u};
    const uint32_t ms = kSchedule[backoffStep_ < 3 ? backoffStep_ : 2];
    if (backoffStep_ < 2) ++backoffStep_;
    return ms;
  }

  void handleDenied(const char* reason, const char* words, double retryMsVal, uint32_t nowMs) {
    connected_ = false;
    canPlay_ = false;
    deniedOnSocket_ = true;
    if (cb_.onDenied) cb_.onDenied(cb_.user, reason, words);

    if (std::strcmp(reason, "key") == 0) {
      key_[0] = '\0';
      if (cb_.saveKey) cb_.saveKey(cb_.user, "");
      ++keyDeniedCount_;
      retryAllowed_ = true;
      nextRetryAtMs_ = nowMs + (keyDeniedCount_ == 1 ? 250u : nextBackoffMs());
      return;
    }

    if (std::strcmp(reason, "off") == 0 ||
        std::strcmp(reason, "locked") == 0 ||
        std::strcmp(reason, "busy") == 0) {
      uint32_t wait = nextBackoffMs();
      if (retryMsVal > 0.0 && retryMsVal < 3600000.0) {
        const uint32_t asked = static_cast<uint32_t>(retryMsVal);
        if (asked > wait) wait = asked;
      }
      retryAllowed_ = true;
      nextRetryAtMs_ = nowMs + wait;
      return;
    }

    retryAllowed_ = false;
  }

  Callbacks cb_;
  char key_[kKeyBufSize];
  char name_[48];
  KnobState knobs_[kKnobCount];
  uint32_t sentAt_[kMaxWindow];
  bool connected_;
  bool canPlay_;
  bool retryAllowed_;
  bool deniedOnSocket_;
  bool hasSentAny_;
  bool pacingBackoff_;
  uint8_t backoffStep_;
  uint8_t keyDeniedCount_;
  uint8_t dialsPerSecond_;
  size_t sentCount_;
  uint32_t nextId_;
  uint32_t nextRetryAtMs_;
  uint32_t lastSendAtMs_;
  uint32_t blockedUntilMs_;
};

}  // namespace cg_knobs

#endif  // CHROMAGLASS_ESP32_KNOBS_LINK_H
