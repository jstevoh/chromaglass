#!/usr/bin/env bash
# The owner's Mac runs no job but main's nightly sweep, main's deploy and main's
# desktop release by hand (PLAN.md 19ah, docs/mac-runner.md).
#
# GitHub's runner calls this before every job it takes, as the job-started
# hook (ACTIONS_RUNNER_HOOK_JOB_STARTED in ~/actions-runner/.env, which
# `scripts/macrunner-setup.sh` writes), and fails the job, before any of its
# steps, when it exits non-zero.
#
# Why the runner itself has to refuse, and not only `checks.yml`: the
# workflows decide which runner a job asks for, and any branch pushed to this
# repository can carry its own workflow that asks for `owner-mac` by name. The
# approval for outside contributors covers forks only, and a personal
# repository has no runner groups to fence the runner off. So the guard is
# here, on the Mac, where no branch's workflow can edit it: a job is taken
# only when it is a push to main or a run by hand on main, of `deploy.yml`,
# or the nightly `sweep.yml` on main (its cron, or the run a merge or a hand
# starts). A `pull_request_target` or `workflow_run` run also carries main as
# its ref, with main's workflow, which is why the event is named and not only
# the ref.
#
# The sweep was added by the dev audit of 2026-12-24 (fix 2). Until then the
# Mac shards ran after every deploy, on whichever Mac was idle: 65 of 65 of
# them failed on 2026-12-23, 22 Mac hours, while holding the film lock ahead
# of the readings a show waits for. They now run once a night from
# `sweep.yml`, on the MacBook Pro alone, and no deploy asks for a Mac at all.
# `deploy.yml` is still taken, so that a Mac whose installed copy of this
# file is newer than the workflows of a commit being re-run does not turn a
# job away; it costs nothing, since it is main's own file either way.
#
# When the repository is private it takes more (2026-12-26). A private
# repository's GitHub minutes are bought, so its everyday jobs run here: the
# workflows send them by the same flag this reads (docs/mac-runner.md, "When the
# repository is private"). What the rules above guard against is a stranger's
# code, and a private repository has no strangers: only someone the owner gave
# write access can push a branch or open a pull request from one. So then a
# push, a run by hand, a schedule, a run that follows another and a pull
# request are all taken, from this repository's own workflows. Still refused
# are a pull request from a fork (its code is another repository's, and nobody
# reviewed who can write there), `pull_request_target` (a fork's pull request
# with this repository's secrets; no workflow here uses it) and every event
# not named.
#
# How it knows. GitHub hands every job the event that started it, as a file
# (GITHUB_EVENT_PATH), and the repository's own record in it says `private`. No
# branch can write that file: it comes from GitHub with the job, before any
# step. A missing file, a missing field, no `jq` to read it with, or anything
# but `true` leaves the rules above exactly as they were. The switch back to
# public therefore needs nothing done on a Mac, and neither does the switch to
# private.
#
# The one event with less to go on is a schedule, whose record GitHub does not
# promise to fill in. One that does not say is taken when it is main's own
# workflow here, since GitHub starts schedules from nowhere else; and while the
# repository is public no schedule but the sweep's asks for this Mac.
#
# The copy that runs lives outside ~/actions-runner (in ~/.chromaglass-runner),
# where the runner's own updates never reach. Anything missing is a refusal.
#
#   bash scripts/macrunner-hook.sh --selftest
set -uo pipefail
REPO=jstevoh/chromaglass

refuse() { echo "::error title=Not a job for the owner's Mac::$1 (docs/mac-runner.md)"; exit 1; }

# One field of the event GitHub sent with the job; nothing when there is no
# file, no such field, or no jq. The runner's PATH is the one it was set up
# with, so jq's usual homes are asked too (macOS has carried one in /usr/bin
# since version 15).
event() {
  local jq
  [ -r "${GITHUB_EVENT_PATH:-}" ] || return 0
  for jq in jq /usr/bin/jq /opt/homebrew/bin/jq /usr/local/bin/jq; do
    command -v "$jq" > /dev/null 2>&1 || continue
    "$jq" -r "$1 | if . == null then empty else . end" "$GITHUB_EVENT_PATH" 2> /dev/null
    return 0
  done
}

# The rules while the repository is private (the header says why these).
private() {
  case "${GITHUB_WORKFLOW_REF:-}" in
    "$REPO/.github/workflows/"*) ;;
    *) refuse "workflow '${GITHUB_WORKFLOW_REF:-}' is not one of $REPO's own" ;;
  esac
  case "${GITHUB_EVENT_NAME:-}" in
    push | workflow_dispatch | schedule | workflow_run) ;;
    pull_request)
      local from
      from=$(event .pull_request.head.repo.full_name)
      [ "$from" = "$REPO" ] || refuse "a pull request from '${from:-a repository it does not name}', not from a branch of $REPO" ;;
    *) refuse "event '${GITHUB_EVENT_NAME:-}' is not one this Mac takes" ;;
  esac
  local w="${GITHUB_WORKFLOW_REF%@*}"
  echo "a job of the private repository's ${w##*/} ($GITHUB_EVENT_NAME, run ${GITHUB_RUN_ID:-?}): taken"
}

check() {
  [ "${GITHUB_REPOSITORY:-}" = "$REPO" ] || refuse "repository '${GITHUB_REPOSITORY:-}' is not $REPO"
  local is
  is=$(event .repository.private)
  if [ "$is" = true ]; then private; return; fi
  if [ -z "$is" ] && [ "${GITHUB_EVENT_NAME:-}" = schedule ] && [ "${GITHUB_REF:-}" = refs/heads/main ]; then
    case "${GITHUB_WORKFLOW_REF:-}" in
      "$REPO/.github/workflows/"*@refs/heads/main)
        [ -r "${GITHUB_EVENT_PATH:-}" ] && { private; return; } ;;
    esac
  fi
  # `schedule` is admitted here and then only for sweep.yml below: a cron run
  # is always the default branch's own copy of the workflow (GitHub starts
  # schedules from nowhere else), so its ref is main and no branch can carry
  # one. With no workflow ref to say which workflow it is (a runner older than
  # 2.300), a schedule is refused: a push without one can only be the deploy,
  # a schedule could be any of main's crons.
  case "${GITHUB_EVENT_NAME:-}" in
    push | workflow_dispatch) ;;
    schedule)
      [ -n "${GITHUB_WORKFLOW_REF:-}" ] || refuse "a schedule that does not name its workflow cannot be shown to be main's sweep.yml" ;;
    *) refuse "event '${GITHUB_EVENT_NAME:-}' is not a push, a run by hand or the nightly schedule" ;;
  esac
  [ "${GITHUB_REF:-}" = refs/heads/main ] || refuse "ref '${GITHUB_REF:-}' is not main"
  # The workflow the run started from (a reusable one's caller): deploy.yml
  # on main. Checked when the runner gives it, which it does from 2.300 on.
  #
  # And one more, by hand only (the owner's choice on 2026-12-11): main's
  # desktop.yml, whose `native` job builds, signs and notarizes the native
  # app's release (PLAN 13-native-4e). It is built here and not on GitHub's
  # Mac because GitHub's newest image has only the macOS 26.5 SDK, and an app
  # linked against an older SDK is handed older behaviour by AppKit and WebKit
  # on a newer system (desktop.yml says more). The first release run that day
  # was refused here. It is still main's own file, at main, started by a hand
  # with write access: a branch's copy has another ref, and a push or a pull
  # request another event, so neither gets in.
  if [ -n "${GITHUB_WORKFLOW_REF:-}" ]; then
    case "$GITHUB_WORKFLOW_REF" in
      "$REPO/.github/workflows/deploy.yml@refs/heads/main")
        [ "$GITHUB_EVENT_NAME" != schedule ] ||
          refuse "main's deploy.yml has no schedule" ;;
      # The nightly sweep: its cron, or the run a merge's deploy or a hand
      # starts (both arrive as workflow_dispatch). Never a push: sweep.yml has
      # no push trigger, so a push naming it is not the file main carries.
      "$REPO/.github/workflows/sweep.yml@refs/heads/main")
        [ "$GITHUB_EVENT_NAME" != push ] ||
          refuse "main's sweep.yml is taken on its schedule or when run by hand, not on a push" ;;
      "$REPO/.github/workflows/desktop.yml@refs/heads/main")
        [ "$GITHUB_EVENT_NAME" = workflow_dispatch ] ||
          refuse "main's desktop.yml is taken only when run by hand, not on a '$GITHUB_EVENT_NAME'" ;;
      *) refuse "workflow '$GITHUB_WORKFLOW_REF' is not main's sweep.yml or deploy.yml, nor main's desktop.yml run by hand" ;;
    esac
  fi
  echo "a job of main's $(w="${GITHUB_WORKFLOW_REF:-deploy.yml}"; w="${w%@*}"; echo "${w##*/}") ($GITHUB_EVENT_NAME, run ${GITHUB_RUN_ID:-?}): taken"
}

if [ "${1:-}" != --selftest ]; then check; exit 0; fi

# Every way a job can arrive, and what the guard must say. Each case runs the
# guard in a clean environment holding only the variables given.
pass=0 fail=0
expect() {
  local want="$1"; shift
  if env -i PATH="$PATH" "$@" bash "$0" > /dev/null 2>&1; then got=take; else got=refuse; fi
  if [ "$got" = "$want" ]; then pass=$((pass + 1)); echo " ok   $want: $*"; else fail=$((fail + 1)); echo " FAIL wanted $want, got $got: $*"; fi
}
W="GITHUB_WORKFLOW_REF=$REPO/.github/workflows/deploy.yml@refs/heads/main"
expect take    GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main "$W"
expect take    GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main "$W"
expect take    GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/claude/x
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/claude/x
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=push GITHUB_REF=refs/tags/main
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=pull_request GITHUB_REF=refs/pull/1/merge
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=pull_request_target GITHUB_REF=refs/heads/main "$W"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_run GITHUB_REF=refs/heads/main
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=schedule GITHUB_REF=refs/heads/main
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main GITHUB_WORKFLOW_REF=$REPO/.github/workflows/mine.yml@refs/heads/main
D="GITHUB_WORKFLOW_REF=$REPO/.github/workflows/desktop.yml"
expect take    GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main "$D@refs/heads/main"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main "$D@refs/heads/main"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/claude/x "$D@refs/heads/claude/x"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main "$D@refs/heads/claude/x"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main "GITHUB_WORKFLOW_REF=$REPO/.github/workflows/checks.yml@refs/heads/main"
# The nightly sweep (the dev audit of 2026-12-24, fix 2): main's sweep.yml on
# its cron or by hand, and nothing that only resembles it.
S="GITHUB_WORKFLOW_REF=$REPO/.github/workflows/sweep.yml"
expect take    GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=schedule GITHUB_REF=refs/heads/main "$S@refs/heads/main"
expect take    GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main "$S@refs/heads/main"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main "$S@refs/heads/main"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/claude/x "$S@refs/heads/claude/x"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=workflow_dispatch GITHUB_REF=refs/heads/main "$S@refs/heads/claude/x"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=schedule GITHUB_REF=refs/heads/claude/x "$S@refs/heads/claude/x"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=schedule GITHUB_REF=refs/heads/main "$W"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=schedule GITHUB_REF=refs/heads/main "$D@refs/heads/main"
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=schedule GITHUB_REF=refs/heads/main GITHUB_WORKFLOW_REF=$REPO/.github/workflows/mine.yml@refs/heads/main
expect refuse  GITHUB_REPOSITORY=$REPO GITHUB_EVENT_NAME=pull_request_target GITHUB_REF=refs/heads/main "$S@refs/heads/main"
expect refuse  GITHUB_REPOSITORY=someone/fork GITHUB_EVENT_NAME=schedule GITHUB_REF=refs/heads/main "$S@refs/heads/main"
expect refuse  GITHUB_REPOSITORY=someone/fork GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main "$W"
expect refuse  GITHUB_EVENT_NAME=push GITHUB_REF=refs/heads/main
expect refuse

# The event file, as GitHub writes it. First: with one that says the repository
# is public, every answer above is the same (a sample of each kind), so the
# day it is read is not the day a public repository's branch gets in.
T=$(mktemp -d); trap 'rm -rf "$T"' EXIT
ev() { printf '%s' "$2" > "$T/$1.json"; }
pr() { printf '{"repository":{"private":%s},"pull_request":{"head":{"repo":{"full_name":"%s"}}}}' "$1" "$2"; }
ev public '{"repository":{"private":false}}'
ev private '{"repository":{"private":true}}'
ev silent '{"schedule":"17 7 * * *"}'
ev word '{"repository":{"private":"yes"}}'
ev broken '{"repository":{"private":true'
ev prpublic "$(pr false $REPO)"; ev prown "$(pr true $REPO)"; ev prfork "$(pr true someone/fork)"
ev prgone '{"repository":{"private":true},"pull_request":{"head":{"repo":null}}}'
R="GITHUB_REPOSITORY=$REPO" M="GITHUB_REF=refs/heads/main" B="GITHUB_REF=refs/heads/claude/x" P="GITHUB_REF=refs/pull/1/merge"
C="GITHUB_WORKFLOW_REF=$REPO/.github/workflows/checks.yml"
file() { echo "GITHUB_EVENT_PATH=$T/$1.json"; }
expect take    $R GITHUB_EVENT_NAME=push $M "$W" "$(file public)"
expect take    $R GITHUB_EVENT_NAME=schedule $M "$S@refs/heads/main" "$(file public)"
expect refuse  $R GITHUB_EVENT_NAME=push $B "$C@refs/heads/claude/x" "$(file public)"
expect refuse  $R GITHUB_EVENT_NAME=pull_request $P "$C@refs/pull/1/merge" "$(file prpublic)"
expect refuse  $R GITHUB_EVENT_NAME=workflow_run $M "$C@refs/heads/main" "$(file public)"
expect refuse  $R GITHUB_EVENT_NAME=schedule $M "$C@refs/heads/main" "$(file public)"
# Private: our own work, from any branch.
expect take    $R GITHUB_EVENT_NAME=pull_request $P "$C@refs/pull/1/merge" "$(file prown)"
expect take    $R GITHUB_EVENT_NAME=push $B "$C@refs/heads/claude/x" "$(file private)"
expect take    $R GITHUB_EVENT_NAME=workflow_dispatch $B "$C@refs/heads/claude/x" "$(file private)"
expect take    $R GITHUB_EVENT_NAME=workflow_run $M "$C@refs/heads/main" "$(file private)"
expect take    $R GITHUB_EVENT_NAME=schedule $M "$C@refs/heads/main" "$(file private)"
expect take    $R GITHUB_EVENT_NAME=push $M "$W" "$(file private)"
# Private, and still not ours.
expect refuse  $R GITHUB_EVENT_NAME=pull_request $P "$C@refs/pull/1/merge" "$(file prfork)"
expect refuse  $R GITHUB_EVENT_NAME=pull_request $P "$C@refs/pull/1/merge" "$(file prgone)"
expect refuse  $R GITHUB_EVENT_NAME=pull_request $P "$C@refs/pull/1/merge" "$(file private)"
expect refuse  $R GITHUB_EVENT_NAME=pull_request_target $M "$C@refs/heads/main" "$(file prown)"
expect refuse  $R GITHUB_EVENT_NAME=issue_comment $M "$C@refs/heads/main" "$(file private)"
expect refuse  $R GITHUB_EVENT_NAME=push $M GITHUB_WORKFLOW_REF=someone/fork/.github/workflows/checks.yml@refs/heads/main "$(file private)"
expect refuse  $R GITHUB_EVENT_NAME=push $M "$(file private)"
expect refuse  GITHUB_REPOSITORY=someone/fork GITHUB_EVENT_NAME=push $M "$C@refs/heads/main" "$(file private)"
# A file that does not say so is not a private repository.
expect refuse  $R GITHUB_EVENT_NAME=push $B "$C@refs/heads/claude/x" "$(file word)"
expect refuse  $R GITHUB_EVENT_NAME=push $B "$C@refs/heads/claude/x" "$(file broken)"
expect refuse  $R GITHUB_EVENT_NAME=push $B "$C@refs/heads/claude/x" "$(file missing)"
expect refuse  $R GITHUB_EVENT_NAME=push $B "$C@refs/heads/claude/x" "$(file silent)"
# A schedule that does not say: main's own workflow, and only that.
expect take    $R GITHUB_EVENT_NAME=schedule $M "$C@refs/heads/main" "$(file silent)"
expect refuse  $R GITHUB_EVENT_NAME=schedule $B "$C@refs/heads/claude/x" "$(file silent)"
expect refuse  $R GITHUB_EVENT_NAME=schedule $M "$C@refs/heads/main" "$(file missing)"
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
