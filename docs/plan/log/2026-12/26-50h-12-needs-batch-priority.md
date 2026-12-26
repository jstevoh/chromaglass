# 50h-12: the needs batch exports reading priority

Ships: none

`scripts/needs.mjs` (`npm run needs -- batch`) now exports `CG_FILM_PRIORITY=reading` in the
generated bash script (and adds a header comment showing how to wrap the whole batch under
`maclock run --label needs-<mac> --priority reading` for steps that do not take the lock
themselves). Every harness calling `acquireFilmLock()` and every `maclock.mjs run` command inside
the batch now queues ahead of plain films and nightly Mac shards, even when the batch runs
without an outer `maclock` wrapper or in a shell where `CG_FILM_PRIORITY` is unset or set to
`film`.

Measured with a temporary isolated queue (`CG_FILM_LOCK` and `MAC_DEPLOY_MARKS` under `scratch/`),
with a plain `film` waiter queued behind a live holder before the generated batch started:

- Before: `cli: hasExport=false queue=plain-film:film,need-cli:film ran=plain-film,need-cli exits=0,0,0 logOk=true`
  and `harness: hasExport=false queue=plain-film:film,need-harness:film ran=plain-film,need-harness exits=0,0,0 logOk=true`
- After: `cli: hasExport=true queue=need-cli:reading,plain-film:film ran=need-cli,plain-film exits=0,0,0 logOk=true`
  and `harness: hasExport=true queue=need-harness:reading,plain-film:film ran=need-harness,plain-film exits=0,0,0 logOk=true`

## Notes
- **50h-12**: the repository half (`npm run needs -- batch` in `scripts/needs.mjs`) now sets
  `export CG_FILM_PRIORITY=reading` unconditionally and prints a header comment for wrapping the
  batch with `maclock run --priority reading`. Still open outside the repository: updating the
  reading briefs and the show cards (shared project files such as `workflow/feeder/`) to start
  their jobs with `--priority reading` or `--priority show`.
