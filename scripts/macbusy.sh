#!/usr/bin/env bash
# Is the owner's Mac free of other work, before a shard of the checks runs there (PLAN.md 19ah-9)?
# (Since the dev audit of 2026-12-24 the shards come from the nightly sweep, on
# the MacBook Pro, and no longer from a deploy; "a deploy's shard" below is the
# history of why each rule is here.)
#
# What was reported: on 2026-11-08 two main deploys in a row went red on the
# owner's Mac (runs 42427960522 and 42436205976), and the same shards passed on
# GitHub's Macs. `npm run startup` failed "every pipeline it asked for ahead
# was built ahead ... nothing built behind it", the first run also "no
# pipeline was built on a frame" (particles), `phone` found port 4183 taken,
# and every other shard ran into its 20-minute timeout.
#
# What was measured, from the open shard's own lines: the opening's 65 builds
# took 11.86 and 17.99 s (median build 0.554 s, the display 6.77 s), against
# 3.43 s for 56 (median 0.186 s, the display 1.74 s) on the same Mac's first
# deploy of 2026-10-29, and 7.88 s on a GitHub Mac the day before. Three times
# slower than itself. The half built behind the show then ran past the 45 s
# startup waits for it, so the looks were changed while it was still building
# (the particles built on a frame). Every shard was slow the same way:
# setup-node alone took two to five minutes, and all five shards of a run
# that normally take nine to twelve each reached twenty. And the runner's own
# port step saw why: at 02:15Z other node processes on the Mac were serving
# `signin` and `tiers` on their harness ports (5281-5283, 9199, 5294), a
# session running checks by hand while the deploy ran. The owner's Mac is now
# shared with sessions and Antigravity's builds, which run the same harnesses:
# a Chromium drawing the plate in WebGPU, and the GPU is the one thing a
# deploy's timing checks cannot share.
#
# The probe (`macrunner.mjs`) can only ask GitHub whether the runner is idle;
# it cannot see what else the Mac is doing. So the shard asks here, on the
# Mac, before anything else: another test browser (Playwright's Chrome for
# Testing or headless shell) or the ChromaGlass app itself (a running show
# draws the plate at sixty frames a second; the app never throttles, so an
# open one always counts), or the desktop app a session drives by hand
# (`npm run desktop`'s bare Electron), working: its processes together
# at CPU_FLOOR percent of a core or more, as ps reads it. Not one that is this
# runner's or the other runner's own job (19ah-6: a process with the runner's
# worker among its ancestors is a deploy shard). The floor is for a browser
# a cancelled job left behind, reparented and idle: it holds no GPU time, and
# counted it would send every deploy to GitHub until someone killed it. A
# harness's vite server alone is not counted either: it is a port, which the
# port step after this one waits for, not GPU work. It waits up to
# two minutes for them to finish, since one harness by hand takes about that;
# then it fails, naming what it saw. Until PLAN.md 19ak-70c the watchdog
# (`macwatch.mjs`) then started the deploy again on GitHub's Macs; now the
# shard's checks wait for a later run or the nightly sweep. The owner's own Chrome, Finder, editors and an idle
# Antigravity are not counted: none of them builds WebGPU pipelines.
#
# Why not wait longer, or just lengthen the timeouts: a session or a build
# queue runs check after check for an hour, so waiting rarely ends in a free
# Mac; and a longer timeout lets a starved shard finish slow, but its timing
# lines still read the other work's GPU, not the show's.
#
# A film is the exception (PLAN.md 50h-9e, found 2026-12-17). A film taken
# under `maclock.mjs` holds ~/cg-scratch/film.lock, and maclock makes every
# film after it wait while a deploy's mark is up (its selftest 10), and this
# step writes that mark before it waits. So a film this step finds is the
# last one: once it ends, nothing new starts and the Mac is the shard's. The
# first rule failed the shard on it after two minutes anyway, and on
# 2026-12-17 that sent shard after shard to GitHub's Macs, where they queued
# behind pull requests and measured a VM's GPU, while the owner's Mac sat free
# a few minutes later; the watchdog's re-run took the Mac's turn and the
# runner's own minutes went for nothing. So at the first look (not before
# each check, `--again`: a film cannot begin mid-shard under maclock) a live
# film.lock is waited on for up to FILM_WAIT seconds, 90 minutes by default
# (CG_MACBUSY_FILM_WAIT), and one longer than that, or a lock that outlives its
# film, still fails the step as before. It was 30 minutes until 2026-12-23,
# when a batch of readings in one turn of the lock ran 78 minutes: the open
# shard of run 51532881502 waited its 30 and failed without running a check,
# and the next shard began the same wait. The batch cannot be cut short, and
# nothing in line says how long it will be, so the shard outwaits it instead:
# 90 minutes is maclock's own limit on a lock unless its owner asks for more.
# Nobody waits on the shard: `Build and deploy` runs beside it. Once
# the lock goes, what the film left running gets the usual two minutes to
# end. Never a skip: the shard still runs every check, only later, on the
# real GPU. A waiting runner costs nothing, and the step's and the job's
# timeouts in checks.yml make room for the wait on the owner's Mac alone.
#
# The films' turn (PLAN.md 19ak-75). On 2026-12-23 no film began on the MacBook
# Pro from 18:55 to 21:40, with its film lock free and eleven jobs in line:
# the parts of one deploy, and then the next deploy's, ran back to back, and
# maclock's head waits through each part and the two minutes after it. So
# before a shard marks the Mac as its own it lets the films in line go, for up
# to FILM_TURN seconds (CG_MACBUSY_FILM_TURN, 15 minutes): its runner's mark
# reads "gave up", which holds nothing and has no grace, and filmturn.mjs
# watches the line until it is empty, the time is up or the next in line is a
# long soak. Then the mark goes up, no further film begins, and the film still
# running is waited for as above. It is done here and not in maclock because a
# waiting film runs the maclock it started with, from its own checkout: a rule
# there would reach none of those already in line. Every check still runs, and
# the site is not held: `Build and deploy` does not wait for the shards.
#
# A show job or a reading goes ahead (PLAN.md 50h-10, the dev audit of
# 2026-12-24: shards held the Air for 2 h 40 min ahead of queued readings on
# 2026-12-23). A job queued with `maclock run --priority show|reading` stands
# at the front of the line, and while one is next the turn above lasts up to
# PRIORITY_TURN seconds (CG_MACBUSY_PRIORITY_TURN, 45 minutes) and lets it in
# whatever its length; filmturn.mjs says why. The step's and the job's
# timeouts in checks.yml are sized for that longer turn, and filmturn's
# selftest fails if they stop fitting.
#
# And work begun after this step (PLAN.md 19ah-9a). Deploy 18:16Z of
# 2026-11-08 passed this step on every shard it began, and then sessions
# started filming the hero, `lampzero.mjs`, `renders.mjs` in Antigravity's
# clone and a driver of the app mid-shard: `startup` went red on the Mac ("no
# pipeline was built on a frame"), the tools shard's own first look refused
# the Mac, and the deploy went to GitHub's Macs to queue behind pull
# requests. A look at the start of a shard sees only what is already running.
# So two more things, each for one side:
#
#  - The shard says it is here. From the moment this step begins (before it
#    waits, so nothing new starts while the old work drains) it writes
#    ~/.chromaglass-runner/deploy-<runner>.json, and its last step writes the
#    time it ended. Every harness that launches a browser through
#    chromium.mjs, and `npm run desktop`, reads it first and waits
#    while a shard holds the Mac, and for GRACE_S after one ends, the time the
#    next queued shard takes to reach this step (macdeploy.mjs). A
#    shard whose runner worker is gone (cancelled, killed) holds nothing.
#
#  - What does not read it (a script of a session's own, the app opened by
#    hand) the shard looks for again before each of its checks and after the
#    last (`--again`, from checks.mjs): the same rule as this first
#    look, the same two-minute wait. Still there, or there at all right after
#    a check went red (that red was measured beside it), the shard stops, its
#    last step "The owner's Mac stayed free of other work" fails, as this
#    step does.
#
#   bash scripts/macbusy.sh [seconds]     (in CI, owner's Mac only: wait, then fail;
#                                          a film under maclock waits FILM_WAIT)
#   bash scripts/macbusy.sh --again [--after-red] [seconds]   (before each check)
#   bash scripts/macbusy.sh --end         (the shard's last step: marks it ended)
#   bash scripts/macbusy.sh --selftest    (the rule against made-up process lists)
set -uo pipefail
CPU_FLOOR=5
HERE="$(cd "$(dirname "$0")" && pwd)"
MARKS="${MAC_DEPLOY_MARKS:-$HOME/.chromaglass-runner}"
AGAIN="${RUNNER_TEMP:-/tmp}/macbusy-again.txt"
FILM_WAIT="${CG_MACBUSY_FILM_WAIT:-5400}"
FILM_TURN="${CG_MACBUSY_FILM_TURN:-900}"
PRIORITY_TURN="${CG_MACBUSY_PRIORITY_TURN:-2700}"
POLL="${CG_MACBUSY_POLL:-10}"

# The mark only on a runner, never in a session run by hand: a session that
# ran this would otherwise make every other session's harness wait for it.
onrunner() { [ "${GITHUB_ACTIONS:-}" = true ] && [ -n "${RUNNER_NAME:-}" ]; }
markfile() { printf '%s/deploy-%s.json' "$MARKS" "$(printf '%s' "$RUNNER_NAME" | tr -c 'A-Za-z0-9_-' _)"; }
# The runner worker this step runs under: the mark holds while it lives.
workerpid() {
  local p=$$ c
  for _ in $(seq 64); do
    c=$(ps -o command= -p "$p" 2>/dev/null) || return 0
    case "$c" in *Runner.Worker*) echo "$p"; return 0 ;; esac
    p=$(ps -o ppid= -p "$p" 2>/dev/null | tr -d ' ')
    { [ -z "$p" ] || [ "$p" -le 1 ]; } && return 0
  done
}
# began: now. ended: null, a time, or gave up (the deploy is leaving the Mac,
# so no grace for a next shard that will not come).
mark() {
  onrunner || return 0
  mkdir -p "$MARKS" 2>/dev/null || return 0
  local f; f=$(markfile)
  local began; began=$(sed -n 's/.*"began": *\([0-9]*\).*/\1/p' "$f" 2>/dev/null)
  [ "$1" = begin ] || [ -z "$began" ] && began=$(date +%s)
  local ended=null gave=false
  [ "$1" = end ] && ended=$(date +%s)
  [ "$1" = gaveup ] && { ended=$(date +%s); gave=true; }
  printf '{"runner": "%s", "shard": "%s", "run": "%s", "worker": %s, "began": %s, "ended": %s, "gaveUp": %s}\n' \
    "${RUNNER_NAME//\"/}" "${SHARD:-}" "${GITHUB_RUN_ID:-}" "$(workerpid | grep . || echo null)" "$began" "$ended" "$gave" > "$f.tmp" && mv "$f.tmp" "$f"
}

# Reads `pid ppid %cpu command` lines (ps -axwwo pid=,ppid=,%cpu=,command=:
# `ww`, or macOS's ps cuts the command at 79 columns with no terminal, and
# the app's GPU helper and a long home folder's browser path fall past the
# cut and read as free) and
# prints one line for each piece of other work: the topmost matching process
# of its tree, with the CPU of its matching processes added up, so a
# browser's dozen helpers are one line. $1 is a pid whose own tree is never
# counted (this script: its ps and awk carry the patterns in their arguments).
others() {
  awk -v self="${1:-0}" -v floor="$CPU_FLOOR" '
  {
    pid = $1; par[pid] = $2; cpu[pid] = $3 + 0
    $1 = ""; $2 = ""; $3 = ""; c = $0; sub(/^ +/, "", c); cmd[pid] = c; order[++n] = pid
  }
  function kind(c) {
    if (c ~ /Chrome for Testing|chrome-headless-shell|ms-playwright\/chromium/) return "a test browser"
    if (c ~ /\/ChromaGlass\.app\/Contents\/(MacOS\/ChromaGlass( |$)|Frameworks\/ChromaGlass Helper)/) return "the ChromaGlass app"
    if (c ~ /desktop\/node_modules\/electron\/dist\/Electron\.app\//) return "the desktop app by hand"
    return ""
  }
  # Every walk asks `in cmd` before it reads a parent: a parent that has
  # already exited (a browser reparented, a session closed) is in no list,
  # and gawk 5.2, Measure'"'"'s awk, dies with "Op_illegal" when a function is
  # handed an array element that was never set (macOS'"'"'s awk and mawk read
  # it as ""). Reading it also would add it, so the walks never do.
  function ours(p,   q, hops) {
    q = p
    for (hops = 0; (q in cmd) && hops < 64; hops++) {
      if (q == self || cmd[q] ~ /Runner\.Worker/) return 1
      if (q == "1" || q == "0") return 0
      q = par[q]
    }
    return 0
  }
  function top(p,   hops) {
    for (hops = 0; hops < 64 && (par[p] in cmd) && par[p] != p && kind(cmd[par[p]]) != ""; hops++) p = par[p]
    return p
  }
  END {
    for (i = 1; i <= n; i++) {
      p = order[i]
      if (kind(cmd[p]) == "" || ours(p)) continue
      t = top(p); sum[t] += cpu[p]; if (!(t in seen)) { seen[t] = 1; tops[++m] = t }
    }
    for (i = 1; i <= m; i++) {
      t = tops[i]
      if (sum[t] >= floor) printf "%s %s at %.0f%% of a core: %s\n", t, kind(cmd[t]), sum[t], substr(cmd[t], 1, 120)
    }
  }'
}

selftest() {
  local pass=0 fail=0
  expect() {
    local want="$1" what="$2" list="$3" got
    got=$(printf '%s\n' "$list" | others 999 | grep -c . || true)
    if [ "$got" = "$want" ]; then pass=$((pass + 1)); echo " ok   $what: $got"; else fail=$((fail + 1)); echo " FAIL $what: $got (wanted $want)"; fi
  }
  local PW='/Users/o/Library/Caches/ms-playwright/chromium-1187/chrome-mac/Google Chrome for Testing.app/Contents'
  local base="1 0 0.0 /sbin/launchd
300 1 1.2 /System/Library/CoreServices/Finder.app/Contents/MacOS/Finder
310 1 9.0 /Applications/Google Chrome.app/Contents/MacOS/Google Chrome
311 310 30.0 /Applications/Google Chrome.app/Contents/Frameworks/Google Chrome Framework.framework/Helpers/Google Chrome Helper (GPU).app/Contents/MacOS/Google Chrome Helper (GPU) --type=gpu-process
320 1 12.0 /Applications/Antigravity.app/Contents/MacOS/Electron
400 1 0.1 /Users/o/actions-runner/bin/Runner.Listener run
401 400 0.5 /Users/o/actions-runner/bin/Runner.Worker spawnclient 103 106
402 401 0.0 /bin/bash -e /Users/o/actions-runner/_work/_temp/a.sh
999 402 0.0 bash scripts/macbusy.sh 120"
  expect 0 "only the owner's own Chrome and apps, the runner and this script" "$base"
  expect 1 "a session's harness by hand, its browser and helpers one line" "$base
500 320 0.0 /bin/zsh -c npm run phone
501 500 20.0 node scripts/phone.mjs
502 501 2.0 $PW/MacOS/Google Chrome for Testing --headless=new
503 502 25.0 $PW/Frameworks/Google Chrome for Testing Framework.framework/Helpers/Google Chrome for Testing Helper (GPU).app/Contents/MacOS/Google Chrome for Testing Helper (GPU) --type=gpu-process
504 502 40.0 $PW/Frameworks/Google Chrome for Testing Framework.framework/Helpers/Google Chrome for Testing Helper (Renderer).app/Contents/MacOS/Google Chrome for Testing Helper (Renderer) --type=renderer"
  expect 1 "a browser busy only in its helpers counts by their sum (2 + 2 + 2)" "$base
502 1 2.0 $PW/MacOS/Google Chrome for Testing
503 502 2.0 $PW/Frameworks/x/Google Chrome for Testing Helper (GPU) --type=gpu-process
504 502 2.0 $PW/Frameworks/x/Google Chrome for Testing Helper (Renderer) --type=renderer"
  expect 0 "a browser a cancelled job left behind, idle, does not" "$base
502 1 0.0 $PW/MacOS/Google Chrome for Testing
503 502 0.1 $PW/Frameworks/x/Google Chrome for Testing Helper (GPU) --type=gpu-process"
  expect 0 "a vite server alone is a port, not GPU work" "$base
510 1 3.0 node /Users/o/ag/chromaglass/node_modules/.bin/vite preview --port 5294 --strictPort"
  expect 1 "a headless shell (another harness's kind of browser)" "$base
511 1 30.0 /Users/o/Library/Caches/ms-playwright/chromium_headless_shell-1187/chrome-mac/chrome-headless-shell --headless"
  expect 1 "the desktop app a session drives by hand (npm run desktop's bare Electron)" "$base
530 501 4.0 /Users/o/chromaglass/desktop/node_modules/electron/dist/Electron.app/Contents/MacOS/Electron /Users/o/chromaglass/desktop
531 530 30.0 /Users/o/chromaglass/desktop/node_modules/electron/dist/Electron.app/Contents/Frameworks/Electron Helper (GPU).app/Contents/MacOS/Electron Helper (GPU) --type=gpu-process"
  expect 0 "Antigravity's own Electron is not it" "$base
540 1 30.0 /Applications/Antigravity.app/Contents/Frameworks/Electron Helper (GPU).app/Contents/MacOS/Electron Helper (GPU)"
  expect 1 "the ChromaGlass app playing a show, the work in its GPU helper" "$base
520 1 3.0 /Applications/ChromaGlass.app/Contents/MacOS/ChromaGlass
521 520 35.0 /Applications/ChromaGlass.app/Contents/Frameworks/ChromaGlass Helper (GPU).app/Contents/MacOS/ChromaGlass Helper (GPU) --type=gpu-process"
  expect 0 "the other runner's shard (19ah-6) is a deploy's own" "$base
600 1 0.1 /Users/o/actions-runner-2/bin/Runner.Listener run
601 600 0.5 /Users/o/actions-runner-2/bin/Runner.Worker spawnclient 103 106
602 601 0.0 /bin/bash -e /Users/o/actions-runner-2/_work/_temp/b.sh
603 602 20.0 node scripts/startup.mjs
605 603 60.0 $PW/MacOS/Google Chrome for Testing"
  expect 1 "a working browser whose parent is gone (reparented to launchd) still counts" "$base
700 1 50.0 $PW/MacOS/Google Chrome for Testing"
  expect 1 "a parent loop never hangs the walk" "$base
800 801 50.0 $PW/MacOS/Google Chrome for Testing
801 800 0.0 $PW/MacOS/Google Chrome for Testing"
  expect 0 "a run by hand never counts its own awk, whose arguments carry the patterns" "1 0 0.0 /sbin/launchd
998 1 0.0 -zsh
999 998 0.0 bash scripts/macbusy.sh --selftest
1001 999 50.0 awk -v self=999 { if (c ~ /Chrome for Testing|chrome-headless-shell/) return 1 }"
  # The way the shard reads it, ps and awk side by side, end to end: nothing
  # of its own counted. Its awk reads under the floor here, so the case above
  # (awk at 50%) is what holds the walk to this script's pid. (Measure's
  # ubuntu machine runs no test browser; on a Mac with one working by hand
  # this line is rightly not 0.)
  local real; real=$(ps -axwwo pid=,ppid=,%cpu=,command= | others $$ | grep -c . || true)
  if [ "$real" = 0 ]; then pass=$((pass + 1)); echo " ok   this machine's own list, read as the shard reads it, never counts its own awk: 0"; else fail=$((fail + 1)); echo " FAIL this machine's own list counted $real (wanted 0): $(ps -axwwo pid=,ppid=,%cpu=,command= | others $$ | head -3)"; fi
  # 50h-9e: a film under maclock is waited on at the first look, end to end
  # (this script run as the shard runs it, a made-up film.lock that this
  # selftest's shell holds; no runner mark, as off a runner). Like the line
  # above, it reads this machine's real process list, so on a Mac with a test
  # browser working by hand its first case rightly fails.
  if command -v node >/dev/null 2>&1; then
    local tmp; tmp=$(mktemp -d)
    local lock="$tmp/film.lock" holder="selftest-film (50h-9e), started just now"
    film() { printf '%s\npid: %s\nstarted: %s\ntimeout: 5400\n' "$holder" "$$" "$(date +%s)" > "$lock"; }
    shard() {
      env -u GITHUB_ACTIONS -u RUNNER_NAME -u CG_FILM_LOCK_HELD CG_FILM_LOCK="$lock" MAC_DEPLOY_MARKS="$tmp/marks" RUNNER_TEMP="$tmp" \
        CG_MACBUSY_POLL=1 CG_MACBUSY_FILM_WAIT="$1" bash "$HERE/macbusy.sh" "${@:2}" 2>&1
    }
    # 50h-4g: the same shard, started by maclock itself inside a turn of the
    # made-up lock, as a Measure part on the owner's Mac starts it. It is the
    # real `maclock run` and not a variable set by hand, so the case fails if
    # maclock ever stops telling what it starts whose turn it is. Two things a
    # review of these cases found: a real `maclock run` prunes the owner's real
    # scratch folder before and after its turn unless told not to (CG_DISK_PRUNE,
    # as maclock's own selftest does), and exit 0 alone would also be the answer
    # if maclock had written no lock where the gate reads one. So the shard
    # first looks for its own turn in the made-up lock, and says 97 if the lock
    # there is not held by the pid it was told.
    turn() {
      env -u GITHUB_ACTIONS -u RUNNER_NAME -u CG_FILM_LOCK_HELD CG_FILM_LOCK="$lock" MAC_DEPLOY_MARKS="$tmp/marks" RUNNER_TEMP="$tmp" \
        CG_MACBUSY_POLL=1 CG_MACBUSY_FILM_WAIT="$1" CG_DISK_PRUNE=0 \
        node "$HERE/maclock.mjs" run --label "selftest-own-turn (50h-4g)" --timeout 60 -- \
        bash -c 'grep -q "^pid: ${CG_FILM_LOCK_HELD:-none}\$" "$CG_FILM_LOCK" || { echo "no lock held by this turn in $CG_FILM_LOCK"; exit 97; }; exec bash "$0" "$@"' \
        "$HERE/macbusy.sh" "${@:2}" 2>&1
    }
    filmcase() {
      local what="$1" want="$2" out="$3" code="$4" has="$5"
      if [ "$code" = "$want" ] && { [ -z "$has" ] || printf '%s' "$out" | grep -qF "$has"; }; then
        pass=$((pass + 1)); echo " ok   $what: exit $code"
      else
        fail=$((fail + 1)); echo " FAIL $what: exit $code (wanted $want${has:+, with \"$has\"}): $(printf '%s' "$out" | tail -3 | tr '\n' ' ')"
      fi
    }
    local out code
    # A film that ends 3 s in, against a 1 s limit: the shard waits it out.
    film; ( sleep 3; rm -f "$lock" ) & local bg=$!
    out=$(shard 30 1); code=$?; wait "$bg" 2>/dev/null
    filmcase "a film that ends within FILM_WAIT is waited out, not failed" 0 "$out" "$code" "free of other work after"
    # The control: the same film with no film wait is the old rule, failed at 1 s.
    film; ( sleep 3; rm -f "$lock" ) & bg=$!
    out=$(shard 0 1); code=$?; wait "$bg" 2>/dev/null
    filmcase "control: the same film with FILM_WAIT 0 fails at the limit, as before" 1 "$out" "$code" "$holder"
    # A film that outlives FILM_WAIT still fails the step, naming its holder.
    film; out=$(shard 3 1); code=$?
    filmcase "a film that outlives FILM_WAIT still fails, naming its holder" 1 "$out" "$code" "$holder"
    # Before each check (--again) there is no film wait: maclock lets none begin mid-shard.
    out=$(shard 30 --again 0); code=$?
    filmcase "before a check (--again) a film is busy at once" 1 "$out" "$code" "$holder"
    # 50h-4g: a shard inside its own turn of the lock does not wait on itself,
    # at the first look or before a check; and the control, the same lock with
    # the shard told its turn belongs to another live pid, is busy as before.
    rm -f "$lock"
    out=$(turn 0 1); code=$?
    filmcase "a shard inside its own turn of the lock does not wait on itself" 0 "$out" "$code" "free of other work after"
    rm -f "$lock"
    out=$(turn 0 --again 0); code=$?
    filmcase "nor before a check (--again) inside its own turn" 0 "$out" "$code" ""
    film; out=$(CG_FILM_LOCK_HELD=$PPID; export CG_FILM_LOCK_HELD
      env -u GITHUB_ACTIONS -u RUNNER_NAME CG_FILM_LOCK="$lock" MAC_DEPLOY_MARKS="$tmp/marks" RUNNER_TEMP="$tmp" \
        CG_MACBUSY_POLL=1 CG_MACBUSY_FILM_WAIT=0 bash "$HERE/macbusy.sh" 1 2>&1); code=$?
    filmcase "control: a lock held by a pid other than the turn's own is still busy" 1 "$out" "$code" "$holder"
    rm -rf "$tmp"
  else
    fail=$((fail + 1)); echo " FAIL no node here to read film.lock with"
  fi
  echo "$pass passed, $fail failed"
  [ "$fail" = 0 ]
}

if [ "${1:-}" = --selftest ]; then selftest; exit; fi

if [ "${1:-}" = --end ]; then
  mark end
  if [ -s "$AGAIN" ]; then
    echo "::error title=The owner's Mac was busy mid-shard::other work drew with the owner's Mac's GPU while this shard's checks ran (listed below), so its timing lines read that work's GPU; a later run or the nightly sweep measures them again (PLAN.md 19ah-9a, 19ak-70c)"
    cat "$AGAIN"
    exit 1
  fi
  echo "the owner's Mac stayed free of other work through the checks"
  exit 0
fi

# Check whether a live (non-stale) film.lock holds the Mac (PLAN.md 19ak-23),
# using maclock.mjs so the stale rules live in one place.
#
# The lock this shard itself runs under is not other work (PLAN.md 50h-4g). A
# Measure part that runs on the owner's Mac (50h-4b) takes its own turn of the
# lock and runs its checks inside it, so that no film starts beside them. The
# first such run on the Air (the sweep of 2026-12-25) waited 38 minutes for
# its turn, took the lock as "measure-sound2", and then this function read that
# very lock as a film: "film.lock held (0s): measure-sound2", two minutes of
# waiting on itself, and the part went red with 0 of 0 checks run. maclock
# already has the rule for this: taking the lock sets CG_FILM_LOCK_HELD to the
# holder's pid for everything it starts, and an acquire under it is a no-op
# (its "Nesting" note). The same test is made here, on the pid and not on the
# label, so a film that only shares the name is still waited on, and so is a
# lock held by any pid but the one this shard was started under.
filmlock() {
  command -v node >/dev/null 2>&1 || return 0
  local json
  json=$(node "$HERE/maclock.mjs" status --json 2>/dev/null) || return 0
  node -e '
    const s = JSON.parse(process.argv[1]);
    const own = Number(process.env.CG_FILM_LOCK_HELD);
    const mine = Number.isInteger(own) && own > 0 && s.lock && s.lock.pid === own;
    if (s.lock && !s.lock.stale && !mine) {
      const who = s.lock.line1 || s.lock.label || "unknown";
      console.log(`film.lock held (${Math.round(s.lock.ageSec)}s): ${who}`);
    }
  ' "$json" 2>/dev/null || true
}

again=false red=false
[ "${1:-}" = --again ] && { again=true; shift; }
$again && [ "${1:-}" = --after-red ] && { red=true; shift; }
limit="${1:-120}"
if ! $again; then
  # The line is asked about before the mark comes down, so that a three-hour
  # soak at its head cannot slip in while this decides.
  if onrunner && command -v node >/dev/null 2>&1 && node "$HERE/filmturn.mjs" --ask "$FILM_TURN" "$(basename "$(markfile)")" "$PRIORITY_TURN"; then
    mark gaveup
    node "$HERE/filmturn.mjs" --hold "$FILM_TURN" "$(basename "$(markfile)")" "$PRIORITY_TURN" || true
  fi
  mark begin
fi
waited=0 film_at=-1
while :; do
  now=$(
    ps -axwwo pid=,ppid=,%cpu=,command= | others $$
    filmlock
  )
  # How long to wait (50h-9e): the limit, or while a film under maclock holds
  # the Mac at the first look FILM_WAIT, and once it has gone the limit again
  # from the last time it was seen, for what it left running to end.
  held=false
  printf '%s\n' "$now" | grep -q '^film.lock held' && ! $again && held=true
  cap=$limit
  if $held; then
    [ "$film_at" -lt 0 ] && echo "a film holds the owner's Mac (maclock): waiting up to ${FILM_WAIT}s for it to end, since no other film can start while this shard's mark is up"
    film_at=$waited
    # The mark counts from now while it waits (macdeploy.mjs lets one go after
    # LONGEST_S, 30 minutes): the checks have not begun, and a mark that ran
    # out during them would let a film start beside a timing check.
    mark begin
    [ "$FILM_WAIT" -gt "$cap" ] && cap=$FILM_WAIT
  elif [ "$film_at" -ge 0 ]; then
    cap=$((film_at + limit))
  fi
  [ -z "$now" ] && { $again && [ "$waited" -eq 0 ] || echo "the owner's Mac is free of other work after ${waited}s"; exit 0; }
  if $red; then
    echo "::error title=The owner's Mac is busy::the check before this went red while other work drew with the owner's Mac's GPU (listed below): the red was measured beside it, so the shard stops here"
    { echo "after a red check:"; echo "$now"; } >> "$AGAIN"
    echo "$now"
    exit 1
  fi
  if [ "$waited" -ge "$cap" ]; then
    echo "::error title=The owner's Mac is busy::after ${waited}s other work on the owner's Mac still draws with its GPU (listed below); a later run or the nightly sweep measures this shard again (docs/mac-runner.md)"
    echo "$now"
    if $again; then { echo "after ${waited}s:"; echo "$now"; } >> "$AGAIN"; else mark gaveup; fi
    exit 1
  fi
  [ "$waited" -eq 0 ] && { echo "waiting for other work on the owner's Mac to finish:"; echo "$now"; }
  sleep "$POLL"
  waited=$((waited + POLL))
done
