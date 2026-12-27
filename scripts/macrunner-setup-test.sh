#!/usr/bin/env bash
# macrunner-setup.sh on a pretend Mac (PLAN.md 50h-7, 50h-8): `npm run macsetup`.
#
# The setup script only ever runs on the owner's Macs, by hand, so the two ways
# it went wrong on the Air on 2026-12-07 were found there, an hour apart, by
# the owner. This runs it here instead, against stand-ins for what it talks
# to: `gh` (GitHub's runner list, as a file), `launchctl` (its list, as a
# file), `uname`, `id`, and a runner folder whose config.sh and svc.sh write down
# what they were asked. The svc.sh stand-in's `status` is the runner's own
# (it greps launchctl's list for its name), so the control below can show the
# fixture holds the fault: with owner-mac-2 loaded, owner-mac reads "Started".
#
# Cases, each from a fresh pretend Mac:
#   prefix   owner-mac stopped, owner-mac-2 running: owner-mac gets started
#   gone     GitHub no longer lists owner-mac's id: taken away locally, registered again
#   diag     GitHub's list does not answer and _diag says deleted: the same
#   offline  GitHub's list does not answer, _diag silent: left registered
#   dry      --dry on the gone + stopped Mac: says what it would do, changes nothing
#
# And the label of its own a second Mac's runner carries, which the nightly
# sweep asks for so that its shards land on that Mac and no other (the dev
# audit of 2026-12-24, fix 2; the setup script's header says why):
#   own      owner-mac-b, registered before with the shared label only: its
#            name is added as a label through the API, the registration is
#            left alone
#   has      it carries the label already: nothing is posted
#   first    the first Mac's runner (named by the shared label): never asked
#            about, never changed (the control: the fixture can tell the two)
#   new      owner-mac-b gone from GitHub: registered again with both labels
#   own dry  --dry on the Mac missing the label: says so, posts nothing
#
# And the light runners a private repository's everyday jobs ask for
# (2026-12-26; the setup script's header says how they differ):
#   light    two beside owner-mac-b: labelled `home` and never `owner-mac`,
#            ports from the far end, their own npm cache, and a LaunchAgent that
#            gives way to films before it is started, `gh` on their jobs'
#            PATH; owner-mac-b untouched
#   again    the same command a second time: nothing changed, nothing restarted
#   lost     one whose LaunchAgent lost its place is given it and restarted
#   light dry  --dry with one of the two missing its place: changes nothing
#   old second a second runner from before holds the ports the second light
#              one would be given: refused, naming it
#   too many   a count the three port blocks cannot hold is refused at once
set -uo pipefail
src="$(cd "$(dirname "$0")" && pwd)"
fails=0
ok() { echo "ok   $*"; }
bad() { echo "FAIL $*"; fails=$((fails + 1)); }

mac() { # a fresh pretend Mac in $T: $1 = GitHub's runner list ("" = the API fails)
  T=$(mktemp -d)
  mkdir -p "$T/bin" "$T/home/actions-runner/_diag" "$T/home/Library/LaunchAgents" "$T/tree/scripts"
  cp "$src/macrunner-setup.sh" "$src/macrunner-hook.sh" "$T/tree/scripts/"
  echo 'console.log("macrunner --dry stand-in")' > "$T/tree/scripts/macrunner.mjs"
  printf '%s' "$1" > "$T/runners"
  # The labels GitHub holds for the runner, as a setup from before the label
  # of its own left them.
  printf 'self-hosted\nmacOS\nARM64\nowner-mac\n' > "$T/labels"
  [ -n "$1" ] || touch "$T/api-down"
  : > "$T/launchctl" ; : > "$T/calls"
  cat > "$T/bin/uname" <<'S'
#!/bin/sh
echo "Darwin arm64"
S
  # The script refuses root, and a CI container is root.
  cat > "$T/bin/id" <<'S'
#!/bin/sh
echo 501
S
  cat > "$T/bin/gh" <<S
#!/usr/bin/env bash
echo "gh \$*" >> "$T/calls"
case "\$*" in
  "auth status"*) exit 0 ;;
  "auth token") echo t ;;
  *"actions/runners?"*) [ ! -e "$T/api-down" ] || exit 1; cat "$T/runners" ;;
  *"-X POST"*"actions/runners/"*"/labels"*) [ ! -e "$T/api-down" ] || exit 1; for a in "\$@"; do case "\$a" in "labels[]="*) echo "\${a#labels[]=}" >> "$T/labels" ;; esac; done ;;
  *"actions/runners/"*"/labels"*) [ ! -e "$T/api-down" ] || exit 1; cat "$T/labels" ;;
  *fork-pr-contributor-approval*) echo all_external_contributors ;;
  *deployment-branch-policies*) echo main ;;
  "secret list"*) printf 'MAC_RUNNER_PROBE\t2026-12-01\n' ;;
esac
exit 0
S
  cat > "$T/bin/launchctl" <<S
#!/bin/sh
[ "\$1" = list ] && { echo "PID	Status	Label"; cat "$T/launchctl"; }
S
  # macOS's plutil, its two uses here, on a property list of `key value` lines.
  cat > "$T/bin/plutil" <<S
#!/usr/bin/env bash
echo "plutil \$1 \$2 \${4##*/}" >> "$T/calls"
case "\$1" in
  -extract) awk -v k="\$2" '\$1 == k { print \$2; f = 1 } END { exit !f }' "\${@: -1}" ;;
  -replace) f="\$5"; grep -v "^\$2 " "\$f" > "\$f.n"; echo "\$2 \$4" >> "\$f.n"; mv "\$f.n" "\$f" ;;
esac
S
  local r="$T/home/actions-runner"
  cat > "$r/config.sh" <<S
#!/usr/bin/env bash
echo "config.sh \$*" >> "$T/calls"
if [ "\$1" = remove ]; then rm -f .runner; else printf '\xef\xbb\xbf{"agentId": 42, "agentName": "owner-mac"}' > .runner; fi
S
  # The runner's own svc.sh, its parts that matter here: the name, and a status
  # that greps launchctl's list for it.
  cat > "$r/svc.sh" <<S
#!/bin/bash
SVC_NAME="actions.runner.jstevoh-chromaglass.owner-mac"
PLIST_PATH="\$HOME/Library/LaunchAgents/\${SVC_NAME}.plist"
echo "svc.sh \$1" >> "$T/calls"
case "\$1" in
  install) [ ! -f "\$PLIST_PATH" ] || { echo "exists"; exit 1; }; touch "\$PLIST_PATH" ;;
  start) printf '501\t0\t%s\n' "\$SVC_NAME" >> "$T/launchctl" ;;
  stop) grep -v "	\${SVC_NAME}\$" "$T/launchctl" > "$T/l2"; mv "$T/l2" "$T/launchctl" ;;
  status) [ -f "\$PLIST_PATH" ] || { echo "not installed"; exit 0; }
          out=\$(launchctl list | grep "\${SVC_NAME}"); [ -n "\$out" ] && echo "Started:" || echo "Stopped" ;;
esac
S
  chmod +x "$T/bin/"* "$r/config.sh" "$r/svc.sh"
  printf '\xef\xbb\xbf{"agentId": 7, "agentName": "owner-mac"}' > "$r/.runner"
  touch "$T/home/Library/LaunchAgents/actions.runner.jstevoh-chromaglass.owner-mac.plist"
  printf '9\t0\tactions.runner.jstevoh-chromaglass.owner-mac-2\n' > "$T/launchctl"
  # .env and .path as a finished setup leaves them, so step 4 has nothing to change.
  echo "/usr/bin:/bin:$T/bin" > "$r/.path"
  printf 'ACTIONS_RUNNER_HOOK_JOB_STARTED=%s\nHARNESS_PORT_SHIFT=10000\n' "$T/home/.chromaglass-runner/job-started.sh" > "$r/.env"
}
run() { HOME="$T/home" PATH="$T/bin:$PATH" bash "$T/tree/scripts/macrunner-setup.sh" "$@" > "$T/out" 2>&1; }
running() { awk -v l="actions.runner.jstevoh-chromaglass.owner-mac" '$3 == l && $1 ~ /^[0-9]+$/ { f = 1 } END { exit !f }' "$T/launchctl"; }
listed='7 owner-mac offline
9 owner-mac-2 offline'

# prefix
mac "$listed"
(cd "$T/home/actions-runner" && HOME="$T/home" PATH="$T/bin:$PATH" ./svc.sh status) | grep -q Started &&
  ok "control: svc.sh status reads owner-mac as Started while only owner-mac-2 runs" ||
  bad "control: the pretend svc.sh does not show the prefix fault, so the case below proves nothing"
: > "$T/calls"
run && running && ok "prefix: owner-mac started beside a running owner-mac-2" || { bad "prefix: owner-mac not running"; tail -5 "$T/out"; }
grep -q '^config.sh' "$T/calls" && bad "prefix: registered again although GitHub has it" || ok "prefix: registration left alone"

# gone
mac '9 owner-mac-2 offline'
run && grep -q '^config.sh remove --local' "$T/calls" && grep -q '^config.sh --unattended.*--name owner-mac ' "$T/calls" && running &&
  ok "gone: removed locally, registered again, running" || { bad "gone"; tail -5 "$T/out"; cat "$T/calls"; }

# diag
mac ""
echo "[2026-12-07 22:01:00Z ERR  Runner] The runner registration has been deleted from the server, please re-configure." > "$T/home/actions-runner/_diag/Runner_20261207-220100-utc.log"
run && grep -q '^config.sh remove --local' "$T/calls" && running &&
  ok "diag: API down, _diag says deleted: registered again" || { bad "diag"; tail -5 "$T/out"; }

# offline
mac ""
echo "[2026-12-07 22:01:00Z INFO Runner] Listening for Jobs" > "$T/home/actions-runner/_diag/Runner_20261207-220100-utc.log"
run && ! grep -q '^config.sh' "$T/calls" && running &&
  ok "offline: API down, _diag silent: left registered, started" || { bad "offline"; tail -5 "$T/out"; }

# dry
mac '9 owner-mac-2 offline'
before=$(cat "$T/launchctl" "$T/home/actions-runner/.runner" "$T/home/actions-runner/.env" | cksum)
run --dry
after=$(cat "$T/launchctl" "$T/home/actions-runner/.runner" "$T/home/actions-runner/.env" | cksum)
if [ "$before" = "$after" ] && ! grep -qE '^(config.sh|svc.sh (start|stop|install))|gh api -X (PUT|POST)|gh secret set' "$T/calls" &&
  grep -q 'would stop it, take the old registration away' "$T/out" && grep -q 'is not loaded: would start it' "$T/out"; then
  ok "dry: says it would re-register and start, changes nothing"
else
  bad "dry"; cat "$T/out"; cat "$T/calls"
fi

# own
mac '7 owner-mac-b online'
run owner-mac-b && grep -q "^gh api -X POST repos/jstevoh/chromaglass/actions/runners/7/labels -f labels\[\]=owner-mac-b" "$T/calls" &&
  grep -qx owner-mac-b "$T/labels" && ! grep -q '^config.sh' "$T/calls" && grep -q 'added its own label owner-mac-b' "$T/out" &&
  ok "own: owner-mac-b is given its name as a label, its registration left alone" || { bad "own"; tail -5 "$T/out"; cat "$T/calls"; }

# has
mac '7 owner-mac-b online'
echo owner-mac-b >> "$T/labels"
run owner-mac-b && ! grep -q 'gh api -X POST.*labels' "$T/calls" && grep -q 'carries its own label owner-mac-b' "$T/out" &&
  ok "has: a runner that carries its label is not given it twice" || { bad "has"; tail -5 "$T/out"; cat "$T/calls"; }

# first
mac "$listed"
run && ! grep -q '/labels' "$T/calls" && ! grep -q 'own label' "$T/out" &&
  ok "first: the runner named by the shared label is never asked about one of its own" || { bad "first"; tail -5 "$T/out"; cat "$T/calls"; }

# new
mac '9 owner-mac-2 offline'
run owner-mac-b && grep -q '^config.sh --unattended.*--name owner-mac-b --labels owner-mac,owner-mac-b ' "$T/calls" &&
  ok "new: a runner registered now carries both labels from the start" || { bad "new"; tail -5 "$T/out"; cat "$T/calls"; }

# own dry
mac '7 owner-mac-b online'
before=$(cat "$T/labels" | cksum)
run --dry owner-mac-b
after=$(cat "$T/labels" | cksum)
[ "$before" = "$after" ] && ! grep -qE 'gh api -X (PUT|POST)' "$T/calls" && grep -q 'would add its own label owner-mac-b' "$T/out" &&
  ok "own dry: says it would add the label, posts nothing" || { bad "own dry"; cat "$T/out"; cat "$T/calls"; }

# A light runner's folder as the download leaves it: the runner's own two
# scripts, unregistered. The pretend svc.sh writes what the LaunchAgent said at
# the moment it was started, which is the only moment launchd reads it.
light() {
  local r="$T/home/actions-runner-home$1" n="owner-mac-b-home$1"
  mkdir -p "$r"
  sed "s/\"agentId\": 42, \"agentName\": \"owner-mac\"/\"agentId\": 5$1, \"agentName\": \"$n\"/" "$T/home/actions-runner/config.sh" > "$r/config.sh"
  sed -e "s/chromaglass\.owner-mac\"/chromaglass.$n\"/" -e "s/^  start) /  start) echo \"$n started with \$(tr '\\n' ' ' < \"\$PLIST_PATH\")\" >> \"${T//\//\\/}\/calls\"; /" \
    "$T/home/actions-runner/svc.sh" > "$r/svc.sh"
  chmod +x "$r/config.sh" "$r/svc.sh"
}
mac '7 owner-mac-b online'
echo owner-mac-b >> "$T/labels"
printf '8\t0\tactions.runner.jstevoh-chromaglass.owner-mac\n' >> "$T/launchctl"
light 1; light 2
env1="$T/home/actions-runner-home1/.env" env2="$T/home/actions-runner-home2/.env"
run owner-mac-b --light 2
if grep -q -- '--name owner-mac-b-home1 --labels home,owner-mac-b-home1 ' "$T/calls" && grep -q -- '--name owner-mac-b-home2 --labels home,owner-mac-b-home2 ' "$T/calls" &&
  ! grep -E -- '--labels .*(^|[ ,])owner-mac([ ,]|$)' "$T/calls" &&
  grep -qx HARNESS_PORT_SHIFT=30000 "$env1" && grep -qx HARNESS_PORT_SHIFT=20000 "$env2" && grep -qx HARNESS_PORT_SHIFT=10000 "$T/home/actions-runner/.env" &&
  grep -qx "npm_config_cache=$T/home/actions-runner-home1/.npm" "$env1" && grep -q '^ACTIONS_RUNNER_HOOK_JOB_STARTED=' "$env2" &&
  grep -qx "/usr/local/bin:/usr/bin:/bin:/usr/sbin:/sbin:$T/bin" "$T/home/actions-runner-home2/.path" && [ "$(cat "$T/home/actions-runner/.path")" = "/usr/bin:/bin:$T/bin" ] &&
  grep -q 'owner-mac-b-home1 started with Nice 10 LowPriorityIO true' "$T/calls" && grep -q 'owner-mac-b-home2 started with Nice 10 LowPriorityIO true' "$T/calls" &&
  [ "$(grep -c '^svc.sh stop' "$T/calls")" = 0 ]; then
  ok "light: two runners labelled home, ports 30000 and 20000, started giving way to films; owner-mac-b not touched"
else
  bad "light"; tail -20 "$T/out"; cat "$T/calls"
fi

printf '7 owner-mac-b online\n51 owner-mac-b-home1 online\n52 owner-mac-b-home2 online' > "$T/runners"
: > "$T/calls"
run owner-mac-b --light 2 && ! grep -qE '^(config.sh|svc.sh|plutil -replace)' "$T/calls" && [ "$(grep -c 'gives way to films and readings already' "$T/out")" = 2 ] &&
  ok "again: a second run changes and restarts nothing" || { bad "again"; tail -20 "$T/out"; cat "$T/calls"; }

lost="$T/home/Library/LaunchAgents/actions.runner.jstevoh-chromaglass.owner-mac-b-home2.plist"
echo 'Nice 0' > "$lost"
: > "$T/calls"
run --dry owner-mac-b --light 2
[ "$(cat "$lost")" = 'Nice 0' ] && ! grep -qE '^(config.sh|svc.sh|plutil -replace)' "$T/calls" && [ "$(grep -c 'would have it give way' "$T/out")" = 1 ] &&
  ok "light dry: says which one would be given its place, changes nothing" || { bad "light dry"; tail -20 "$T/out"; cat "$T/calls"; }
: > "$T/calls"
run owner-mac-b --light 2 && grep -q 'owner-mac-b-home2 started with Nice 10 LowPriorityIO true' "$T/calls" && ! grep -q 'home1 started' "$T/calls" &&
  ok "lost: the one that lost its place is given it and restarted, the other left alone" || { bad "lost"; tail -20 "$T/out"; cat "$T/calls"; }

: > "$T/calls"
mac '7 owner-mac-b online'
mkdir -p "$T/home/actions-runner-2"; echo HARNESS_PORT_SHIFT=20000 > "$T/home/actions-runner-2/.env"
if run owner-mac-b --light 2 || [ -s "$T/calls" ] || ! grep -q 'actions-runner-2 already has the ports actions-runner-home2 would be given (20000)' "$T/out"; then
  bad "old second: a light runner given the ports of a runner already there"; tail -5 "$T/out"
else ok "old second: two light ones beside an older second runner refused, naming it, before anything is asked"; fi

mac '7 owner-mac-b online'
if run owner-mac-b --runners 2 --light 2 || run --light 3 || [ -s "$T/calls" ]; then bad "too many: not refused before anything was asked"; else ok "too many: 2 and 2, or 3 light, refused before anything is asked"; fi

[ "$fails" = 0 ] && echo "ok macsetup: 18 of 18" || { echo "FAIL macsetup: $fails wrong"; exit 1; }
