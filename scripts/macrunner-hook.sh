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
# The copy that runs lives outside ~/actions-runner (in ~/.chromaglass-runner),
# where the runner's own updates never reach. Anything missing is a refusal.
#
#   bash scripts/macrunner-hook.sh --selftest
set -uo pipefail
REPO=jstevoh/chromaglass

refuse() { echo "::error title=Not a job for the owner's Mac::$1 (docs/mac-runner.md)"; exit 1; }

check() {
  [ "${GITHUB_REPOSITORY:-}" = "$REPO" ] || refuse "repository '${GITHUB_REPOSITORY:-}' is not $REPO"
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
echo "$pass passed, $fail failed"
[ "$fail" = 0 ]
