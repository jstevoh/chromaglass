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
  # .env as a finished setup leaves it, so step 4 has nothing to change.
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

[ "$fails" = 0 ] && echo "ok macsetup: 7 of 7" || { echo "FAIL macsetup: $fails wrong"; exit 1; }
