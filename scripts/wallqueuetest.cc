/*
 * The driver of `npm run wallqueue` (scripts/wallqueuetest.mjs compiles this
 * file against native/metal/CGWallQueue.h and reads what it prints). It is
 * the wall's own rule that runs here, the header `CGMetalWall.mm` includes,
 * not a copy of it in another language: the wall is Objective-C++ and only
 * builds on a Mac, but the rule for which frame waits and which is thrown
 * away is plain C++, so a Linux runner can hold it to known answers.
 *
 * The producer is made up and as simple as the real one allows. Time is in
 * thousandths of a refresh, so a refresh is every 1000 and no sum rounds.
 * Each refresh, in the order `metalDisplayLink:needsUpdate:` works:
 *
 *   1. the frames that finished before this refresh are pushed, in the
 *      order they finished (`pushSurface:`);
 *   2. the refresh asks for one frame (`onRefresh`), unless two are already
 *      asked and not back (DawnPlate's `inFlight`, two by default). The
 *      helper is one worker: a frame starts when it is asked or when the
 *      frame before it finished, whichever is later, and takes its cost;
 *   3. the wall takes the oldest waiting frame and shows it. With nothing
 *      waiting, and something shown before, the refresh is a repeat.
 *
 * A frame costs 720 (12 ms of a 16.67 ms refresh: the 4K plate's nine
 * milliseconds on the GPU and the engine's own time before it) unless the
 * case names another cost for it.
 *
 * Every run also holds three things that no case's numbers would show if
 * they broke: frames are shown in the order they were asked, none twice;
 * every frame that reached the wall was shown, thrown away or is still
 * waiting; and the queue never held more than its depth.
 */
#include "CGWallQueue.h"

#include <cstdint>
#include <cstdio>
#include <map>
#include <vector>

struct Frame {
  int surface = 0;
  uint32_t seq = 0;
};

struct Run {
  long presented = 0, repeats = 0, drops = 0, received = 0, held = 0, unasked = 0;
  int high = 0;
  bool ordered = true, conserved = true, bounded = true;
};

static const long REFRESH = 1000;
static const long COST = 720;

static Run run(int depth, long refreshes, const std::map<long, long> &costs) {
  Run r;
  CGWallQueue<Frame> queue;
  std::vector<long> finishes;  // frame k is back at finishes[k]
  size_t arrived = 0;          // frames pushed so far
  long lastShown = -1;
  long lastFinish = 0;
  for (long k = 0; k < refreshes; k++) {
    const long now = k * REFRESH;
    while (arrived < finishes.size() && finishes[arrived] < now) {
      Frame next;
      next.surface = static_cast<int>(arrived) + 1;
      next.seq = static_cast<uint32_t>(arrived) + 1;
      Frame thrown[CG_WALL_QUEUE_SLOTS];
      r.drops += queue.push(next, depth, thrown);
      r.received++;
      if (queue.size() > cgWallDepth(depth)) r.bounded = false;
      arrived++;
    }
    if (finishes.size() - arrived < 2) {
      const long frame = static_cast<long>(finishes.size());
      const auto named = costs.find(frame);
      const long cost = named == costs.end() ? COST : named->second;
      const long start = now > lastFinish ? now : lastFinish;
      lastFinish = start + cost;
      finishes.push_back(lastFinish);
    } else {
      r.unasked++;
    }
    Frame shown;
    if (queue.take(&shown)) {
      if (static_cast<long>(shown.seq) <= lastShown) r.ordered = false;
      lastShown = static_cast<long>(shown.seq);
      r.presented++;
    } else if (r.presented > 0) {
      r.repeats++;
    }
  }
  r.held = queue.size();
  r.high = queue.high();
  r.conserved = r.received == r.presented + r.drops + r.held;
  return r;
}

static void say(const char *name, const Run &r) {
  std::printf("run %s presented=%ld repeats=%ld drops=%ld held=%ld high=%d unasked=%ld ordered=%d conserved=%d bounded=%d\n",
              name, r.presented, r.repeats, r.drops, r.held, r.high, r.unasked, r.ordered, r.conserved, r.bounded);
}

/* One frame a second lands a hair late, for `seconds` seconds at 60 Hz. */
static std::map<long, long> oneLateASecond(long seconds) {
  std::map<long, long> costs;
  for (long s = 0; s < seconds; s++) costs[s * 60 + 30] = 1080;
  return costs;
}

int main() {
  // The producer's runs. The answers are worked by hand in wallqueuetest.mjs.
  say("steady-1", run(1, 60, {}));
  say("steady-2", run(2, 60, {}));
  say("late-1", run(1, 60, {{30, 1080}}));
  say("late-2", run(2, 60, {{30, 1080}}));
  say("twice-1", run(1, 60, {{30, 1080}, {45, 1080}}));
  say("twice-2", run(2, 60, {{30, 1080}, {45, 1080}}));
  say("reading-1", run(1, 5400, oneLateASecond(90)));
  say("reading-2", run(2, 5400, oneLateASecond(90)));
  say("long-1", run(1, 60, {{30, 1080}, {45, 2300}}));
  say("long-2", run(2, 60, {{30, 1080}, {45, 2300}}));

  // The queue by itself: a burst onto a full queue, the depth changing under it, the edges of the depth.
  {
    CGWallQueue<Frame> q;
    Frame thrown[CG_WALL_QUEUE_SLOTS];
    Frame a, b, c, d, out;
    a.surface = 1; a.seq = 11;
    b.surface = 2; b.seq = 12;
    c.surface = 3; c.seq = 13;
    d.surface = 4; d.seq = 14;
    const int t1 = q.push(a, 2, thrown);
    const int t2 = q.push(b, 2, thrown);
    const int t3 = q.push(c, 2, thrown);
    std::printf("burst thrown=%d,%d,%d first=%u size=%d holds=%d%d%d at=%u,%u high=%d\n", t1, t2, t3, thrown[0].seq, q.size(),
                q.holds(11), q.holds(12), q.holds(13), q.at(0).seq, q.at(1).seq, q.high());
    // A wall whose producer stops being clocked keeps one: both waiting frames go, oldest first.
    const int t4 = q.push(d, 1, thrown);
    std::printf("narrow thrown=%d order=%u,%u size=%d at=%u\n", t4, thrown[0].seq, thrown[1].seq, q.size(), q.at(0).seq);
    const bool took = q.take(&out);
    const bool again = q.take(&out);
    std::printf("take took=%d seq=%u again=%d size=%d\n", took, out.seq, again, q.size());
    // A depth outside one to two is held to it, so a caller's slip cannot write past the slots.
    q.push(a, 0, thrown);
    const int t5 = q.push(b, 0, thrown);
    const int n0 = q.size();
    q.push(c, 9, thrown);
    const int t6 = q.push(d, 9, thrown);
    std::printf("edges zero=%d,%d nine=%d,%d first=%u at=%u,%u\n", t5, n0, t6, q.size(), thrown[0].seq, q.at(0).seq, q.at(1).seq);
    // Closing the wall: what is left comes out, oldest first, and the queue is empty.
    const int left = q.drain(thrown);
    std::printf("drain left=%d order=%u,%u size=%d holds=%d\n", left, thrown[0].seq, thrown[1].seq, q.size(), q.holds(14));
    q.resetHigh();
    const int emptied = q.high();
    // Reset with a frame still waiting, the mark starts from that frame, not
    // from nothing: the wall's numbers are reset while it runs, and a mark
    // set to zero would report "nothing waited" over a frame that did.
    q.push(a, 2, thrown);
    q.push(b, 2, thrown);
    q.take(&out);
    const int before = q.high();
    q.resetHigh();
    std::printf("high reset=%d before=%d held=%d\n", emptied, before, q.high());
    q.drain(thrown);
  }

  // Which producers get which depth.
  std::printf("keeps clocked=%d free=%d\n", cgWallKeeps(true), cgWallKeeps(false));

  // Refreshes the link did not call between two targets.
  const double hz = 60.0, p = 1.0 / 60.0;
  std::printf("skipped first=%d one=%d two=%d three=%d early=%d late=%d half=%d back=%d fast=%d pause=%d nohz=%d\n",
              cgWallSkipped(0, 100.0, hz), cgWallSkipped(100.0, 100.0 + p, hz), cgWallSkipped(100.0, 100.0 + 2 * p, hz),
              cgWallSkipped(100.0, 100.0 + 3 * p, hz), cgWallSkipped(100.0, 100.0 + 1.4 * p, hz), cgWallSkipped(100.0, 100.0 + 1.6 * p, hz),
              cgWallSkipped(100.0, 100.0 + 0.5 * p, hz), cgWallSkipped(100.0, 99.0, hz), cgWallSkipped(100.0, 100.0 + p, 120.0),
              cgWallSkipped(100.0, 160.0, hz), cgWallSkipped(100.0, 100.0 + 2 * p, 0));
  std::printf("paused short=%d edge=%d under=%d over=%d long=%d first=%d\n", cgWallPaused(100.0, 100.0 + 2 * p), cgWallPaused(100.0, 100.2),
              cgWallPaused(100.0, 100.24), cgWallPaused(100.0, 100.26), cgWallPaused(100.0, 160.0), cgWallPaused(0, 160.0));
  return 0;
}
