# 19ak-75: the films in line take a turn between two deploy shards

Ships: 19ak-75

Read on the MacBook Pro on 2026-12-23 at 22:28: the film lock free, 13 jobs (about 48 films) in line,
and deploy shards back to back since 18:53 but for one gap of 13 minutes. maclock lets nothing begin
while a shard's mark is up or for two minutes after it, and the next shard starts within seconds.

Now a shard's first step lets the line go before it marks the Mac: up to 15 minutes, first come first
served, ended early by an empty line or by a long soak next in it. The film still running is waited
for, up to 30 minutes (15 before). Every check still runs, and the site is not held, since `Build and
deploy` does not wait for the shards. It is on the shard's side because a waiting film runs the
maclock it started with, so a rule there would reach none of those already waiting.

Measured by `node scripts/filmturn.mjs --selftest`, a shard's first step seconds after the shard before
it with two films and a soak in line: both films run and the soak does not (0 films with no turn).

## Found
- **19ak-75** (S, shipped here): films wait behind back-to-back deploy shards for hours.
