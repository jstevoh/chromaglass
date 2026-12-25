/*
 * Which frames wait at the wall for a refresh, and which are thrown away
 * (PLAN 13-native-1h-2n).
 *
 * What was read. On the MacBook Pro with a 3840 x 2160 projector at 60 Hz
 * the wall, fed by the plate and asking for its frames on its own refresh
 * (13-native-1h-2h), presented 57.9 frames a second of 60 for ninety
 * seconds, with 93 repeats and 93 dropped frames, no GPU error and the
 * plate's pool never full. The repeats and the drops are the same number,
 * and that is the whole clue: every fault came as a pair.
 *
 * Why a pair. The wall kept ONE frame waiting, and a newer one replaced it.
 * The plate's frame takes about twelve of a refresh's 16.7 milliseconds to
 * come back (nine on the GPU at this size, the engine's own before it), so
 * it normally lands with a few milliseconds to spare. When one frame lands
 * a hair after its refresh instead, that refresh finds nothing waiting and
 * the wall shows the last picture again: a repeat. By the next refresh two
 * frames have landed, the late one and the one asked after it, which was on
 * time; the one slot kept the newer and threw the late one away: a drop. So
 * one frame a few milliseconds late cost the wall two faults, a picture
 * held for two refreshes and then a step of two frames of motion, and about
 * one frame a second was that late.
 *
 * What changed. A wall whose own refresh asks for its frames keeps TWO
 * waiting and shows the oldest first. After the first late frame one frame
 * stays in hand; the next late frame finds it, the refresh shows it, and
 * nothing is repeated or thrown away. `npm run wallqueue` drives this file
 * through that sequence: one late frame a second for ninety seconds is 90
 * repeats and 90 drops with one slot (the reading's 93 and 93) and one
 * repeat and no drop with two.
 *
 * What it costs, said plainly: from that first late frame on, every picture
 * reaches the screen one refresh later than it did (16.7 ms at 60 Hz, 8.3
 * at 120), and stays that much later. It is a constant, so motion is as
 * even as before, and the wall's `latencyMsMean` shows it. The other fix
 * for a late frame is a faster frame, which at this size means a smaller
 * picture, and that is the one thing this was not allowed to cost.
 *
 * Why only a wall that asks. Two waiting frames help when frames arrive at
 * the wall's own rate, one asked per refresh, so the queue can never grow:
 * it holds the one in hand and at most the next. A producer that runs free
 * (Electron's plate on its own timer, a page or ray frame copied in by
 * `pushPixels:`, `--clock view`) can outrun the wall, and for it a second
 * slot would only be a refresh of delay on every frame: it would fill, stay
 * full, and drop exactly as often as one slot does. So those walls keep one
 * slot and the newest frame, as before. "This wall's refresh asks for its
 * frames" is exactly "`onRefresh` is set" (`cgWallKeeps`).
 *
 * This is plain C++ with no Apple header in it, so that the rule the wall
 * runs is the rule the check runs: `CGMetalWall.mm` includes this file, and
 * `scripts/wallqueuetest.cc` compiles it on any machine with a compiler.
 * `F` is the wall's frame; all the queue asks of it is a `seq` number. The
 * queue does no locking and owns nothing: the wall holds its lock around
 * every call and releases the surfaces of the frames handed back.
 */
#pragma once

#include <cmath>
#include <cstdint>

/* The most frames a wall keeps waiting. Three or more would only add delay:
 * with one frame asked per refresh, one in hand already covers a frame up
 * to a whole refresh late, and a frame later than that has cost a refresh
 * whatever was waiting. */
#define CG_WALL_QUEUE_SLOTS 2

/* The gap between two refreshes past which the link is said to have paused
 * (a display asleep, a screen unplugged) and not to have skipped refreshes.
 * A quarter of a second, the bound `PlateClock` uses to call a wall's link
 * silent, so the two readings of one pause agree. */
#define CG_WALL_PAUSE_SECONDS 0.25

/* A depth held to what the slots can carry. */
static inline int cgWallDepth(int depth) {
  return depth < 1 ? 1 : (depth > CG_WALL_QUEUE_SLOTS ? CG_WALL_QUEUE_SLOTS : depth);
}

/* How many frames a wall keeps waiting: two when its own refresh asks for
 * its frames, one (the newest) for a producer that runs free. */
static inline int cgWallKeeps(bool clocked) {
  return clocked ? CG_WALL_QUEUE_SLOTS : 1;
}

/* Whether the link paused between two refreshes' targets (in seconds; 0 or
 * less for "no refresh before this one"). */
static inline bool cgWallPaused(double previousTarget, double target) {
  return previousTarget > 0 && target - previousTarget > CG_WALL_PAUSE_SECONDS;
}

/* How many refreshes the link did not call between two it did, from the
 * times each said its picture would reach the screen. Nothing else can say
 * whether the wall was offered every refresh: `vsyncs` counts the calls
 * that came, and a second holding 59 of them reads the same whether one
 * refresh was skipped or the counting window was a hair short. The first
 * refresh, a target that went backwards and a pause are none skipped: a
 * minute of sleep is one pause (`cgWallPaused`), not 3,600 refreshes
 * missed. `hz` is the rate the host last told the wall (`refreshRate`); a
 * screen running slower than that reads every refresh as a skip, which
 * `vsyncs` beside it shows. */
static inline int cgWallSkipped(double previousTarget, double target, double hz) {
  if (previousTarget <= 0 || hz <= 0) return 0;
  const double gap = target - previousTarget;
  if (gap <= 0 || gap > CG_WALL_PAUSE_SECONDS) return 0;
  const long long refreshes = std::llround(gap * hz);
  return refreshes > 1 ? static_cast<int>(refreshes - 1) : 0;
}

template <typename F>
struct CGWallQueue {
  /* Put `next` at the back. While the queue already holds `depth` frames
   * (one or two) the oldest is taken out first and handed back in `thrown`,
   * oldest first: the caller counts each as dropped and lets its surface
   * go. More than one comes back only when the depth fell under a full
   * queue (a wall that stopped asking for its frames). Returns how many. */
  int push(const F &next, int depth, F thrown[CG_WALL_QUEUE_SLOTS]) {
    const int keep = cgWallDepth(depth);
    int out = 0;
    while (_count >= keep) thrown[out++] = shift();
    _slots[_count++] = next;
    if (_count > _high) _high = _count;
    return out;
  }

  /* The oldest waiting frame, for this refresh. False when none waits. */
  bool take(F *out) {
    if (_count == 0) return false;
    *out = shift();
    return true;
  }

  int size() const { return _count; }

  /* The frame `i` places from the front (0 is the next one shown). */
  const F &at(int i) const { return _slots[i]; }

  /* Whether the frame numbered `seq` is waiting: its surface must not be
   * written again until it has been shown or thrown away. */
  bool holds(uint32_t seq) const {
    for (int i = 0; i < _count; i++)
      if (_slots[i].seq == seq) return true;
    return false;
  }

  /* Everything left, oldest first, for a wall that is closing. */
  int drain(F out[CG_WALL_QUEUE_SLOTS]) {
    int n = 0;
    while (_count > 0) out[n++] = shift();
    return n;
  }

  /* The most frames that waited at once since `resetHigh`: 1 on a wall
   * whose frames all land in time, 2 once one has been late and a frame is
   * in hand. Read with the counts, it says the second slot was used. */
  int high() const { return _high; }
  void resetHigh() { _high = _count; }

 private:
  F shift() {
    F first = _slots[0];
    for (int i = 1; i < _count; i++) _slots[i - 1] = _slots[i];
    _count--;
    _slots[_count] = F();
    return first;
  }

  F _slots[CG_WALL_QUEUE_SLOTS] = {};
  int _count = 0;
  int _high = 0;
};
