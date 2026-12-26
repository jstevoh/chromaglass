#!/usr/bin/env bash
# Run a workflow's step that draws, in the Mac's lock when the machine is ours.
#
#   bash scripts/homelock.sh <label> <minutes> <command...>
#
# The gallery, the pixels, the controls, a film and the showreel each open
# Chromium on a Mac's graphics chip and time or photograph what it draws. On
# GitHub's machines each has a Mac to itself. Once the repository is private
# they run on the owner's (docs/mac-runner.md, "When the repository is
# private"), where a film, a reading for a show or a night's sweep may be
# drawing already, and two at once spoil both: on 2026-12-23 work that ran
# beside a timed reading cost it 600 to 1160 missed refreshes a minute.
#
# So on our own machine the command takes its turn in the lock that films and
# readings use (scripts/maclock.mjs), at the lowest priority, `film`: a show's
# job or a reading goes first however long this has waited (HOMELOCK_PRIORITY
# says otherwise, for a release's own check). It waits up to 90
# minutes, then gives up with exit 75 and says so, having measured nothing. The
# minutes are how long it may hold the Mac once it has it.
#
# The lock is named outright because maclock stands down inside GitHub Actions
# unless it is, and is taken out again for the command itself, whose own
# harness would otherwise wait for the lock this holds. On GitHub's machine the
# command runs as it is, with nothing around it.
set -uo pipefail
[ $# -ge 3 ] || { echo "usage: homelock.sh <label> <minutes> <command...>"; exit 2; }
label="$1" minutes="$2"; shift 2
[ "${RUNNER_ENVIRONMENT:-}" = self-hosted ] || exec "$@"
here="$(cd "$(dirname "$0")" && pwd)"
code=0
CG_FILM_LOCK="${CG_FILM_LOCK:-$HOME/cg-scratch/film.lock}" \
  node "$here/maclock.mjs" run --label "$label" --priority "${HOMELOCK_PRIORITY:-film}" \
  --max-wait 5400 --max-wait-exit 75 --timeout $((minutes * 60)) -- \
  env -u CG_FILM_LOCK "$@" || code=$?
if [ "$code" = 75 ]; then
  echo "::error title=The owner's Mac stayed busy::$label waited 90 minutes for its turn in the Mac's lock and did not run. Nothing was measured; run it again."
fi
exit "$code"
