#!/usr/bin/env bash
# Make this Mac a runner for main's Mac checks (PLAN.md 19ah, docs/mac-runner.md),
# which since the dev audit of 2026-12-24 run once a night from sweep.yml, on
# the MacBook Pro alone, and no longer after every deploy.
#
# Run by the owner, at the Mac, in Terminal, signed in to `gh` as the
# repository's owner. Every step can be run again: each one is skipped when it
# is already done. Not as root: the runner runs the checks as this user, in a
# LaunchAgent, so Chromium gets the GPU of the logged-in session.
#
#   bash scripts/macrunner-setup.sh                 (the runner is named owner-mac)
#   bash scripts/macrunner-setup.sh --runners 2     (and owner-mac-2 beside it)
#   bash scripts/macrunner-setup.sh other-mac       (a second machine: the shared
#                                                    label, and its own name as a
#                                                    label of its own; see below)
#   bash scripts/macrunner-setup.sh owner-mac-b --light 2
#                                                   (and two light runners beside
#                                                    it, for a private repository)
#   bash scripts/macrunner-setup.sh --dry ...       (says what each step would do,
#                                                    and changes nothing)
#
# More than one runner on one Mac (PLAN.md 19ah-6): the first lives in
# ~/actions-runner, the second in ~/actions-runner-2, and so on up to three,
# each its own LaunchAgent on the one label, so a deploy's shards run that
# many at a time. What makes that safe is HARNESS_PORT_SHIFT in each one's
# .env (10000 for the first, 20000 for the second): every harness serves on
# its port plus that (scripts/ports.mjs), so two shards never meet on a port,
# and neither meets a session running a harness by hand, which has the
# unshifted ports. The second and later keep their own npm cache too, so two
# jobs never restore one into the same folder at once.
#
# A label of its own (the dev audit of 2026-12-24, fix 2). Both Macs carry the
# one label `owner-mac`, so a job that asked for it landed on whichever was
# idle: a check red on one Mac's display rate and green on the other's
# flipped from deploy to deploy, and a job could not be kept off the Mac that
# was set aside for a show. The nightly sweep therefore asks for one Mac by a
# label only that Mac carries, which is the runner's own name (`owner-mac-b`
# on the MacBook Pro; the name `scripts/maclanes.json` gives that lane as its
# `githubRunner`). A runner named anything but `owner-mac` is registered with
# both labels, and one registered before this is given the second through
# GitHub's API, in step 5. The first Mac's runner, whose name is the shared
# label already, is left as it is.
#
# Light runners (`--light`, 2026-12-26). A runner takes one job at a time, and
# once the repository is private every pull request's checks, every deploy and
# the small jobs around them come to the Macs. On the one runner that also
# takes the Mac shards and the release builds they would stand in line behind a
# job of an hour or more, so they get runners of their own, in
# ~/actions-runner-home1 and ~/actions-runner-home2, that differ from the first
# in three ways:
#
#   - They carry the label `home` (and their own name), never `owner-mac`. The
#     workflows send a job that needs a Mac's graphics or its signing keys to
#     `owner-mac` and everything else to `home`, so nothing that draws ever
#     starts on a light runner, outside the Mac's lock.
#   - Everything they start runs at a lower priority: `Nice` 10 and
#     `LowPriorityIO` in the LaunchAgent, which every process of a job inherits.
#     A film, a reading or a show on the same Mac is given the processor and
#     the disk first. It is written into the runner's own property list between
#     `svc.sh install`, which makes that file, and its start, which reads it.
#     `ProcessType` stays as the runner sets it: `Background` would hold every
#     job to the slow cores.
#   - Their ports are taken from the far end (30000, then 20000), so adding a
#     light runner never moves the ports of a runner that is already there.
#
# While the repository is public nothing asks for `home`, so a light runner
# installed early sits idle.
#
# No token is printed or written to a file by this script. The runner's
# registration token goes from GitHub's API to config.sh in a variable; the
# probe's token is typed at a hidden prompt and goes straight to `gh secret
# set`. The runner keeps its own credentials in ~/actions-runner, as every
# self-hosted runner does.
set -euo pipefail
REPO=jstevoh/chromaglass
NAME=owner-mac
RUNNERS=1
LIGHT=0
DRY=0
while [ $# -gt 0 ]; do
  case "$1" in
    --runners) RUNNERS="${2:-}"; shift; [ $# -eq 0 ] || shift ;;
    --light) LIGHT="${2:-}"; shift; [ $# -eq 0 ] || shift ;;
    --dry) DRY=1; shift ;;
    -*) echo "unknown option $1"; exit 1 ;;
    *) NAME="$1"; shift ;;
  esac
done
case "$RUNNERS" in 1 | 2 | 3) ;; *) echo "--runners is 1, 2 or 3 (scripts/ports.mjs has three blocks for runners)"; exit 1 ;; esac
case "$LIGHT" in 0 | 1 | 2) ;; *) echo "--light is 0, 1 or 2"; exit 1 ;; esac
[ $((RUNNERS + LIGHT)) -le 3 ] || { echo "--runners and --light come to more than 3 (scripts/ports.mjs has three blocks for runners)"; exit 1; }
LABEL=owner-mac
here="$(cd "$(dirname "$0")/.." && pwd)"

[ "$(id -u)" != 0 ] || { echo "run this as your own user, not root"; exit 1; }
[ "$(uname -sm)" = "Darwin arm64" ] || { echo "this is for an Apple Silicon Mac"; exit 1; }
# The ports each runner here would have, against the runners already on this Mac
# that this run does not name. The three blocks are all there are, and an older
# second runner has the block a second light one would be given, so the two
# would serve their pages on the same ports and fail each other's checks. Asked
# before anything is changed. $1 is the folder, $2 its block.
clash() {
  local env
  for env in "$HOME"/actions-runner*/.env; do
    [ -f "$env" ] && [ "$env" != "$1/.env" ] && grep -qx "HARNESS_PORT_SHIFT=$2" "$env" || continue
    echo "$(dirname "$env") already has the ports $(basename "$1") would be given ($2)."
    echo "Three runners is the most for one Mac. Remove that one first (docs/mac-runner.md), or ask for one fewer."
    exit 1
  done
}

i=1
while [ "$i" -le "$RUNNERS" ]; do
  if [ "$i" = 1 ]; then clash "$HOME/actions-runner" 10000; else clash "$HOME/actions-runner-$i" "$((i * 10000))"; fi
  i=$((i + 1))
done
i=1
while [ "$i" -le "$LIGHT" ]; do clash "$HOME/actions-runner-home$i" "$(((4 - i) * 10000))"; i=$((i + 1)); done

gh auth status > /dev/null 2>&1 || { echo "sign in first: gh auth login"; exit 1; }

echo "1. Pull requests from outside contributors wait for your approval before any workflow runs"
# The repository is public and its runner is this Mac: a fork's pull request
# brings its own workflow, which could ask for this runner by name. Approval
# for every outside contributor, not only first-timers, is GitHub's own
# advice for a public repository with a self-hosted runner.
[ "$DRY" = 1 ] || gh api -X PUT "repos/$REPO/actions/permissions/fork-pr-contributor-approval" -f approval_policy=all_external_contributors
echo "   approval_policy: $(gh api "repos/$REPO/actions/permissions/fork-pr-contributor-approval" --jq .approval_policy)"

HOOKDIR="$HOME/.chromaglass-runner"
[ "$DRY" = 1 ] || mkdir -p "$HOOKDIR"
[ "$DRY" = 0 ] || echo "   (a dry run: from here on nothing is changed, each step says what it would do)"

# The runners GitHub has for the repository, read once: step 3 asks it
# whether a runner this Mac thinks is registered still is (PLAN.md 50h-8).
# Empty when the API did not answer, and step 3 then reads the runner's own log.
gh_runners=$(gh api "repos/$REPO/actions/runners?per_page=100" --jq '.runners[] | "\(.id) \(.name) \(.status)"' 2> /dev/null) || gh_runners=""

# One line of the runner's .env, which it reads when it starts and gives to
# every job; marks the runner for a restart when it changed.
setenv() {
  if ! grep -qx "$1=$2" .env 2> /dev/null; then
    [ "$DRY" = 0 ] || { echo "   would set $1=$2 in $DIR/.env (and restart the runner)"; restart=1; return; }
    touch .env
    grep -v "^$1=" .env > .env.new || true
    echo "$1=$2" >> .env.new
    mv .env.new .env
    restart=1
    echo "   $1=$2 set in $DIR/.env"
  else
    echo "   $1 already $2"
  fi
}

# The end of step 5: a runner not named by the shared label carries its own
# name as a second label, so a workflow can ask for this Mac and no other (the
# header says why). A runner registered by this script from now on has it from
# step 3; one registered before is given it here, through GitHub's API, which
# needs no restart: labels are GitHub's record of the runner, and it is GitHub
# that matches a job's `runs-on` against them.
#
# The list is read again and not taken from the one read at the top, because a
# runner step 3 registered a moment ago is not in that one. Nothing here can
# stop the setup: when GitHub does not answer, or does not list the runner yet,
# it says so and the script is run again later. Until the label is there the
# nightly probe (scripts/macrunner.mjs) finds no runner carrying it and stands
# the Mac shards down with a warning, which is the safe side.
ownlabel() {
  local name="$1"
  [ "$name" != "$LABEL" ] || return 0
  local id has
  id=$(gh api "repos/$REPO/actions/runners?per_page=100" --jq '.runners[] | "\(.id) \(.name) \(.status)"' 2> /dev/null |
    awk -v n="$name" '$2 == n { print $1; exit }') || id=""
  if [ -z "$id" ]; then
    echo "   its own label $name: GitHub's list does not name this runner (yet, or it did not answer); run this script again to check"
    return 0
  fi
  has=$(gh api "repos/$REPO/actions/runners/$id/labels" --jq '.labels[].name' 2> /dev/null) || has=""
  if grep -qx "$name" <<< "$has"; then
    echo "   carries its own label $name, which the nightly sweep asks for"
  elif [ "$DRY" = 1 ]; then
    echo "   would add its own label $name, which the nightly sweep asks for (it carries: $(echo $has))"
  elif gh api -X POST "repos/$REPO/actions/runners/$id/labels" -f "labels[]=$name" > /dev/null 2>&1; then
    echo "   added its own label $name, which the nightly sweep asks for"
  else
    echo "   could not add its own label $name (by hand: gh api -X POST repos/$REPO/actions/runners/$id/labels -f 'labels[]=$name')"
  fi
}

# A light runner's place in the line for the processor and the disk (the
# header says why), in the LaunchAgent `svc.sh install` made. launchd reads the
# file only when the service is loaded, so a change marks the runner for a
# restart. $1 is the property list.
yield_to_films() {
  local plist="$1"
  if [ "$(plutil -extract Nice raw -o - "$plist" 2> /dev/null)" = 10 ] &&
    [ "$(plutil -extract LowPriorityIO raw -o - "$plist" 2> /dev/null)" = true ]; then
    echo "   gives way to films and readings already (Nice 10, low-priority disk)"
  elif [ "$DRY" = 1 ]; then
    echo "   would have it give way to films and readings (Nice 10, low-priority disk)"
  else
    plutil -replace Nice -integer 10 "$plist"
    plutil -replace LowPriorityIO -bool true "$plist"
    restart=1
    echo "   gives way to films and readings (Nice 10, low-priority disk)"
  fi
}

# Steps 2 to 5, for each runner on this Mac: $1 is its number among its kind,
# $2 `light` for one of the light ones.
runner() {
  local i="$1" kind="${2:-}"
  DIR="$HOME/actions-runner"
  local name="$NAME" shared="$LABEL" shift="$((i * 10000))"
  [ "$i" = 1 ] || { DIR="$HOME/actions-runner-$i"; name="$NAME-$i"; }
  if [ "$kind" = light ]; then
    DIR="$HOME/actions-runner-home$i" name="$NAME-home$i" shared=home shift="$(((4 - i) * 10000))"
    echo "== light runner $i of $LIGHT: $name"
  else
    echo "== runner $i of $RUNNERS: $name"
  fi
  echo "2. The runner, in $DIR"
  if [ "$DRY" = 1 ] && [ ! -x "$DIR/config.sh" ]; then
    echo "   not unpacked: would download the latest runner, check its checksum and register it as $name"
    return
  fi
  mkdir -p "$DIR"
  cd "$DIR"
  if [ ! -x ./config.sh ]; then
    rel=$(gh api repos/actions/runner/releases/latest)
    tag=$(jq -r .tag_name <<< "$rel")
    sha=$(jq -r .body <<< "$rel" | sed -n 's/.*BEGIN SHA osx-arm64 -->\([0-9a-f]\{64\}\)<.*/\1/p')
    [ -n "$sha" ] || { echo "   the release notes of $tag carry no osx-arm64 checksum; stopping rather than run an unchecked download"; exit 1; }
    curl -fsSL -o runner.tgz "https://github.com/actions/runner/releases/download/$tag/actions-runner-osx-arm64-${tag#v}.tar.gz"
    echo "$sha  runner.tgz" | shasum -a 256 -c -
    tar xzf runner.tgz
    rm runner.tgz
    echo "   $tag unpacked, checksum matched"
  else
    echo "   already unpacked"
  fi

  # The shared label, and for any runner not named by it, its own name too
  # (the header says why).
  local labels="$shared"
  [ "$name" = "$LABEL" ] || labels="$shared,$name"
  echo "3. Registered with the repository as $name, label $labels"
  # A registration GitHub no longer has (PLAN.md 50h-8). GitHub deletes a
  # self-hosted runner that has been offline long enough: the Air's owner-mac,
  # offline from 2026-11-30, was gone by 2026-12-07. The runner then starts,
  # logs "The runner registration has been deleted from the server" in _diag
  # and stops, and this script used to skip step 3 because .runner was still
  # there, so running it again changed nothing. It took `./svc.sh stop` and
  # `./config.sh remove --local` by hand. So the id in .runner is looked up in
  # GitHub's list, and when GitHub answered and has no runner with that id,
  # the local registration is taken away (--local: GitHub has nothing left to
  # remove) and made again. When the API did not answer, the newest _diag log
  # decides instead, because a runner that is merely offline is still listed
  # and must not be registered twice.
  local reregistered=0
  if [ -f .runner ]; then
    local id
    id=$(LC_ALL=C tr -d '\357\273\277' < .runner | jq -r '.agentId // empty' 2> /dev/null || true)
    local gone=""
    if [ -n "$gh_runners" ]; then
      if [ -n "$id" ] && awk -v id="$id" '$1 == id { found = 1 } END { exit !found }' <<< "$gh_runners"; then
        echo "   GitHub has it: $(awk -v id="$id" '$1 == id { print $2 ", " $3 }' <<< "$gh_runners")"
      else
        gone="GitHub lists no runner with this one's id (${id:-unreadable})"
      fi
    else
      # Its logs are named by the time they began (Runner_20261207-…-utc.log),
      # so the glob's last, in name order, is the newest.
      local log="" f
      for f in _diag/Runner_*.log; do [ -e "$f" ] && log="$f"; done
      if [ -n "$log" ] && grep -q 'registration has been deleted from the server' "$log"; then
        gone="GitHub's list did not answer, and $log says the registration was deleted from the server"
      else
        echo "   GitHub's list did not answer; the runner's own log names no deleted registration"
      fi
    fi
    if [ -n "$gone" ]; then
      echo "   $gone"
      if [ "$DRY" = 1 ]; then
        echo "   would stop it, take the old registration away (config.sh remove --local) and register it again"
      else
        ./svc.sh stop > /dev/null 2>&1 || true
        ./config.sh remove --local
        reregistered=1
      fi
    fi
  fi
  if [ "$DRY" = 1 ]; then
    [ -f .runner ] || echo "   not registered: would register it as $name"
  elif [ ! -f .runner ]; then
    tok=$(gh api -X POST "repos/$REPO/actions/runners/registration-token" --jq .token)
    ./config.sh --unattended --url "https://github.com/$REPO" --token "$tok" --name "$name" --labels "$labels" --work _work --replace
    unset tok
  else
    echo "   already registered"
  fi

  echo "4. The runner refuses every job but main's nightly sweep, deploy and desktop release (and, while the repository is private, its own pull requests and branches), and has ports of its own"
  # Any branch pushed here can bring a workflow that asks for this runner by
  # name, and the approval in step 1 covers forks only. So the runner itself
  # checks each job before it starts (scripts/macrunner-hook.sh): main's
  # sweep.yml on its schedule or by hand, a push to main or a run by hand on
  # main of deploy.yml, main's desktop.yml by hand, or the job fails before
  # its first step. The copy that runs lives in ~/.chromaglass-runner, outside the runner's
  # folder, where no job's checkout and no runner update writes; it is copied
  # from this checkout, so run this script from main.
  if [ "$DIR" = "$HOME/actions-runner" ] && [ "$DRY" = 1 ]; then
    cmp -s "$here/scripts/macrunner-hook.sh" "$HOOKDIR/job-started.sh" && echo "   the hook is this checkout's" ||
      echo "   would copy this checkout's hook to $HOOKDIR/job-started.sh (the copy there differs or is missing)"
  fi
  [ "$DIR" != "$HOME/actions-runner" ] || [ "$DRY" = 1 ] || {
    install -m 755 "$here/scripts/macrunner-hook.sh" "$HOOKDIR/job-started.sh"
    bash "$HOOKDIR/job-started.sh" --selftest | tail -1
  }
  restart=$reregistered
  setenv ACTIONS_RUNNER_HOOK_JOB_STARTED "$HOOKDIR/job-started.sh"
  # Its own block of harness ports, and from the second on its own npm cache
  # (the header says why). The first keeps ~/.npm, which it has always used.
  setenv HARNESS_PORT_SHIFT "$shift"
  [ "$DIR" = "$HOME/actions-runner" ] || setenv npm_config_cache "$DIR/.npm"

  # Where a job finds `gh`, which the bookkeeping workflows call and GitHub's own
  # machines have on their PATH. The runner gives every job the PATH in .path,
  # the one of the shell it was registered from, so a runner registered from a
  # shell without Homebrew's would fail those jobs with "gh: command not found".
  local tools
  tools=$(dirname "$(command -v gh)")
  case ":$(cat .path 2> /dev/null):" in
    *":$tools:"*) echo "   its jobs find gh in $tools" ;;
    *) if [ "$DRY" = 1 ]; then echo "   would add $tools to its jobs' PATH ($DIR/.path)"; else
        local had
        had=$(cat .path 2> /dev/null) || had=""
        echo "${had:-/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin}:$tools" > .path
        echo "   $tools added to its jobs' PATH ($DIR/.path)"
      fi
      restart=1 ;;
  esac

  echo "5. Started now and at every login (a LaunchAgent, as you)"
  # The runner reads .env when it starts, so a running one is restarted when
  # step 4 changed it.
  #
  # Which LaunchAgent is this runner's, exactly (PLAN.md 50h-7). This step
  # used to ask `./svc.sh status | grep Started`, but svc.sh finds its service
  # with `launchctl list | grep <its name>`, and the name of owner-mac's
  # service is the start of owner-mac-2's: on the Air on 2026-12-07, with
  # owner-mac-2 loaded and owner-mac not, owner-mac read "Started", step 5
  # skipped `svc.sh start`, and the runner had to be started by hand. So the
  # label is read from svc.sh itself (its SVC_NAME line), and launchctl's list
  # is matched on that whole label in its third column, whose first column is
  # the process id, or "-" for a service loaded but not running.
  local label
  label=$(sed -n 's/^SVC_NAME="\(.*\)"$/\1/p' svc.sh 2> /dev/null | head -1)
  [ -n "$label" ] || label="actions.runner.${REPO/\//-}.$name"
  local pid plist="$HOME/Library/LaunchAgents/$label.plist"
  if [ "$kind" = light ]; then
    [ -f "$plist" ] || [ "$DRY" = 1 ] || ./svc.sh install > /dev/null
    yield_to_films "$plist"
  fi
  pid=$(launchctl list | awk -v l="$label" '$3 == l { print $1 }')
  if [ "$DRY" = 1 ]; then
    case "$pid" in
      "") echo "   $label is not loaded: would start it" ;;
      -) echo "   $label is loaded but not running: would stop and start it" ;;
      *) echo "   $label is running (process $pid)$([ "$restart" = 0 ] || echo ': would restart it')" ;;
    esac
    ownlabel "$name"
    return
  fi
  case "$pid" in
    "")
      [ -f "$plist" ] || ./svc.sh install > /dev/null
      ./svc.sh start > /dev/null
      ;;
    -) ./svc.sh stop > /dev/null 2>&1 || true; ./svc.sh start > /dev/null ;;
    *) [ "$restart" = 0 ] || { ./svc.sh stop > /dev/null; ./svc.sh start > /dev/null; } ;;
  esac
  sleep 2
  pid=$(launchctl list | awk -v l="$label" '$3 == l { print $1 }')
  case "$pid" in
    "" | -) echo "   $label did not start: see $DIR/_diag, the newest Runner_*.log"; return 1 ;;
    *) echo "   $label running (process $pid)" ;;
  esac
  ownlabel "$name"
}

for i in $(seq 1 "$RUNNERS"); do runner "$i"; done
i=1
while [ "$i" -le "$LIGHT" ]; do runner "$i" light; i=$((i + 1)); done
cd "$here"

echo "6. The nightly sweep's probe can see the runner"
if [ "$DRY" = 1 ]; then
  gh secret list --env mac-runner --repo "$REPO" | grep -q '^MAC_RUNNER_PROBE' &&
    echo "   MAC_RUNNER_PROBE is set" || echo "   MAC_RUNNER_PROBE is not set: would ask for a token"
  echo "7. What tonight's sweep would do now"
  GH_TOKEN=$(gh auth token) node "$here/scripts/macrunner.mjs" --dry
  exit 0
fi
# The environment only main can use, so a branch's workflow cannot read it.
gh api -X PUT "repos/$REPO/environments/mac-runner" --input - > /dev/null <<< '{"deployment_branch_policy":{"protected_branches":false,"custom_branch_policies":true}}'
gh api "repos/$REPO/environments/mac-runner/deployment-branch-policies" --jq '.branch_policies[].name' | grep -qx main ||
  gh api -X POST "repos/$REPO/environments/mac-runner/deployment-branch-policies" -f name=main -f type=branch > /dev/null
if gh secret list --env mac-runner --repo "$REPO" | grep -q '^MAC_RUNNER_PROBE'; then
  echo "   MAC_RUNNER_PROBE is set already (to replace it: gh secret set MAC_RUNNER_PROBE --env mac-runner --repo $REPO)"
else
  echo "   Make a fine-grained token: https://github.com/settings/personal-access-tokens/new"
  echo "     name: chromaglass mac probe · expiration: a year · Repository access: Only select repositories → chromaglass"
  echo "     Permissions → Repository → Administration: Read-only (nothing else) → Generate token, then copy it"
  open "https://github.com/settings/personal-access-tokens/new" 2> /dev/null || true
  read -rsp "   Paste it here (not shown): " probe
  echo
  printf %s "$probe" | gh secret set MAC_RUNNER_PROBE --env mac-runner --repo "$REPO"
  unset probe
fi

echo "7. What tonight's sweep would do now"
GH_TOKEN=$(gh auth token) node "$here/scripts/macrunner.mjs" --dry
