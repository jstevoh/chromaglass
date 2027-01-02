#!/usr/bin/env bash
# Build chromaglass.art with both release channels on it (PLAN.md 13-train-5).
#
#   bash scripts/channelbuild.sh build <stable> <latest>   # into dist/
#   bash scripts/channelbuild.sh verify <stable> <latest>  # after publishing
#   bash scripts/channelbuild.sh stable                    # which commit Stable shows
#
# `build` takes `live` for Stable (the commit it shows now) and `newest` for
# Latest (main's newest commit in this clone). Both of deploy.yml's publishes
# ask for `newest`, so the order they run in cannot put Latest back
# (deploy.yml, "Latest is always"; `npm run latestorder`).
#
# What was asked (the owner, 2026-12-18): "offer the newest version as well as
# a stable version", the way model makers keep a newest and a stable model side
# by side, with the newest at chromaglass.art/latest. Until then every merge to
# main went straight to chromaglass.art, so the show rig and anyone on the site
# took whatever had merged in the last ten minutes.
#
# One Firebase site carries both: Stable's build at the root and Latest's under
# /latest/, built with Vite's `--base /latest/` so every asset, route and the
# service worker's scope sit under that folder (src/lib/basePath.ts says what
# stays at the root on purpose). One site and not two because a second address
# would have needed its own sign-in domain, its own Worker origins and a new
# site name in the Firebase project; under one origin the sign-in, the licence
# key and the saved looks are simply there in both. The cost is written down in
# PLAN.md: the two builds share localStorage, so a newer build must not change a
# stored shape that Stable still reads.
#
# Every publish carries both channels, because a Firebase release replaces the
# whole site: a merge publishes Stable's commit again beside the new Latest,
# and a promote publishes the new Stable beside main. Each commit is built from
# its own tree and lockfile in a git worktree; the same tree and `npm ci` make
# the same bundle, so Stable's files are byte for byte the ones it went out
# with, and Firebase uploads only what changed. firebase.json comes from the
# commit running this (main), since one file serves both.
#
# `stable` reads which commit chromaglass.art shows now, from its
# /version.json. The first deploy after this change finds no such file (the
# site's fallback answers with index.html instead), and only then does Stable
# start as the commit being deployed. Any other answer that is not a Stable
# version.json (a network error, a 5xx, a broken file) stops the run before
# anything is built: read as "no Stable yet", a blip would put main on Stable.
set -euo pipefail

SITE=${CHANNEL_SITE:-https://chromaglass.art}
root=$(git rev-parse --show-toplevel)
cd "$root"

sha_of() {
  git rev-parse --verify --quiet "$1^{commit}" || { echo "::error::$1 is not a commit here" >&2; exit 1; }
}

stable_now() {
  local body headers code type
  body=$(mktemp)
  # -w after a failed transfer still prints 000, which falls to the error below.
  read -r code type < <(curl -sS -o "$body" -w '%{http_code} %{content_type}\n' \
    "$SITE/version.json?cg=$$-$RANDOM" || echo "000 none")
  if [ "$code" = 200 ] && [[ "$type" == application/json* ]] \
     && jq -e '.channel == "stable" and (.sha | test("^[0-9a-f]{40}$"))' "$body" > /dev/null 2>&1; then
    jq -r .sha "$body"
  elif [ "$code" = 200 ] && [[ "$type" == text/html* ]] \
       && ! git cat-file -e "HEAD^:scripts/channelbuild.sh" 2> /dev/null; then
    # The root answering its index.html means no channel deploy has run yet.
    # That is true once, for the merge that brings this script in (its parent
    # has none), and that merge may make itself Stable. Any later commit that
    # finds no version.json has met a root someone published by hand: it
    # stops below rather than quietly putting main on Stable, and a promote
    # run (which never reads this file) sets Stable again.
    echo "::warning title=First channel deploy::$SITE has no version.json yet, so Stable starts as this commit." >&2
    git rev-parse HEAD
  else
    echo "::error title=Stable unknown::$SITE/version.json answered $code ($type); not guessing which commit Stable is. Run deploy.yml with promote=<sha> to set it." >&2
    rm -f "$body"
    exit 1
  fi
  rm -f "$body"
}

# The commit Latest should be. `newest` is main as this clone fetched it, and
# the clone has to stand on it: the packages, firebase.json and these scripts
# are the checkout's, so a checkout of an older commit would publish the newest
# app with yesterday's hosting rules. A sha is somebody putting Latest back by
# hand, and like a promote it must be a commit main holds.
latest_of() {
  local sha main
  main=$(sha_of refs/remotes/origin/main) || exit 1
  if [ "$1" = newest ]; then
    [ "$(git rev-parse HEAD)" = "$main" ] || {
      echo "::error title=Not main's newest::the checkout is $(git rev-parse --short HEAD) and main is ${main:0:7}; check out main to publish it." >&2
      exit 1
    }
    echo "$main"
    return
  fi
  [[ $1 =~ ^[0-9a-f]{7,40}$ ]] || {
    echo "::error title=Not a commit::Latest takes \`newest\` or a commit sha of main (7 to 40 hex characters)." >&2
    exit 1
  }
  sha=$(sha_of "$1") || exit 1
  git merge-base --is-ancestor "$sha" "$main" || {
    echo "::error title=Not on main::$sha is not on main." >&2
    exit 1
  }
  echo "$sha"
}

# A channel's build: the commit's own tree (this checkout when it is HEAD,
# a worktree otherwise), its own dependencies, the given base.
build_one() {
  local sha=$1 base=$2 out=$3 dir
  if [ "$sha" = "$(git rev-parse HEAD)" ]; then
    dir=$root
  else
    dir="${RUNNER_TEMP:-/tmp}/cg-channel-$sha"
    [ -d "$dir" ] || git worktree add --detach --force "$dir" "$sha" > /dev/null
  fi
  [ -d "$dir/node_modules" ] || (cd "$dir" && npm ci --no-audit --no-fund)
  echo "Building $sha at $base"
  (cd "$dir" && VITE_BUILD_SHA=$sha npx vite build --base "$base" --outDir "$out" --emptyOutDir --logLevel warn)
}

case "${1:-}" in
  stable)
    stable_now
    ;;
  build)
    [ $# = 3 ] || { echo "usage: channelbuild.sh build <stable|live> <latest|newest>" >&2; exit 2; }
    if [ "$2" = live ]; then stable=$(stable_now); else stable=$(sha_of "$2"); fi
    latest=$(latest_of "$3")
    # A promote of a commit from before this file existed would put an old
    # service worker at the root, one that deletes every cache but its own
    # and answers for /latest/ too: refused (deploy.yml's promote checks it
    # first; this is the same rule for anyone running the script).
    for s in "$stable" "$latest"; do
      git cat-file -e "$s:scripts/channelbuild.sh" 2> /dev/null || {
        echo "::error title=Too old for channels::$s predates the two channels (PLAN.md 13-train-5) and cannot go on the site." >&2
        exit 1
      }
    done
    tmp="${RUNNER_TEMP:-/tmp}/cg-channels-$$"
    rm -rf "$tmp"
    build_one "$stable" / "$tmp/stable"
    build_one "$latest" /latest/ "$tmp/latest"
    rm -rf dist
    mv "$tmp/stable" dist
    mv "$tmp/latest" dist/latest
    rm -rf "$tmp"
    printf '{"sha":"%s","channel":"stable"}\n' "$stable" > dist/version.json
    printf '{"sha":"%s","channel":"latest"}\n' "$latest" > dist/latest/version.json
    echo "dist/ holds Stable $stable at / and Latest $latest at /latest/"
    if [ -n "${GITHUB_OUTPUT:-}" ]; then
      echo "stable=$stable" >> "$GITHUB_OUTPUT"
      echo "latest=$latest" >> "$GITHUB_OUTPUT"
    fi
    ;;
  verify)
    # Green only when both addresses name the commits just published. Hosting
    # clears its cache on a release, so the first read usually answers; the
    # retries cover the seconds a release takes to reach every edge.
    [ $# = 3 ] || { echo "usage: channelbuild.sh verify <stable> <latest>" >&2; exit 2; }
    for pair in "/:$2" "/latest/:$3"; do
      path=${pair%%:*} want=${pair#*:} got=''
      for i in $(seq 1 10); do
        got=$(curl -fsS "$SITE${path}version.json?cg=$$-$i" | jq -r .sha 2> /dev/null || true)
        [ "$got" = "$want" ] && break
        echo "try $i: $SITE$path shows '$got', waiting for $want"
        sleep 6
      done
      if [ "$got" != "$want" ]; then
        echo "::error title=Not live::$SITE${path}version.json does not name $want a minute after publishing." >&2
        exit 1
      fi
      echo "$SITE$path shows $got"
    done
    ;;
  *)
    sed -n '2,11p' "$0" >&2
    exit 2
    ;;
esac
