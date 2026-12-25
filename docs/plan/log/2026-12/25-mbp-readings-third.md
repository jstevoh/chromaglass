# 50c-2g, 50c-2h, 58-1, 54r-1n-g: the third MacBook Pro run of 12-25

Ships: none

5:43 to 6:23 AM PT at main `0ea4fc01d`, screen on and unlocked (screenshot looked at), no
ChromaGlass app up before the run. Every command ran under a time limit and none reached it.
No need file is answered, so each stays with a dated line.

## Found

- **58-1a** (S, open): `closeupland` serves on port 4793 and opens `localhost`. On this Mac another
  program listens on `127.0.0.1:4793`, `vite preview` takes the IPv6 side of the same port, and
  Chrome lands on either one. In a probe the first load got the other program's answer and the
  second got the app, with the show open in under 5 s. So "the show never opened" is a port clash
  and not the app. The check should open the address by number, or refuse a port that is taken on
  either address family.
- **54r-1n-g3** (S, open): `nativesoak`'s mark "every look the soak went to was on the glass" cannot
  pass with `--look-minutes 1`. It wants a row between one look change and the next, and with one
  row a minute there is none: 0 of 21 seen, though the rows do show each look on the plate.

## Notes

- **50c-2g** `moving --worker` PASS 7/7: the take is 30.9 s of 30, sound in 31 of 31 s, and the
  planted freeze was found (12-23 read a 0.1 s take). `jitter --worker` FAIL, "the read cannot be
  trusted on this machine's takes": the clean control is clean and the miss planted at 7.5 s was
  found, the ones at 15.0 and 22.5 s were not. Hitches a minute: classic 50.5, soap-film 569.7,
  oil-and-water 409.1, chemical-clock 35.7, ferro-paint 27.7. Page missed frames: oil-and-water 372,
  chemical-clock 86, the others 0.
- **50c-2g** When `film -- --worker` is next run, give it a few looks or a take count: as written it
  is hours under the Mac lock. The full film was not queued.
- **50c-2h** `gridmove --app --worker` on chemical-clock (the Run line's default is Lava Lamp) 6/8:
  `running` reads true with the engine in the worker. The two FAILs: the move's 11 pipelines were
  not built behind the show, and "opened and finished building".
- **54r-1n-g** The 20-minute stream-off arm: 21 minutes run, at least 64.2 fps every minute, memory
  1510 to 1399 MB (-7%), longest stall 0.52 s; the one FAIL is 54r-1n-g3. WebKit Malloc 168 to
  219 MB from minute 2 to 20, 2.8 MB a look against the need's "under 1", so not met as written.
  It flattens: 0.6 MB a look over minutes 10 to 20, and 1 MB in all over minutes 14 to 20. The
  plate's ear heard nothing (peak 0), read but not judged without `--show`; the run's main is from
  before the 54r-1n-s6 silence fix (#2193). The 3 h soak was not queued.
