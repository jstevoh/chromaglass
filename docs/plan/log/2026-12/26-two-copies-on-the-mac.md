# Three more checks two runners on one Mac turned red in each other
Ships: 50h-30

With 50h-28 on main, a pull request's checks were run twice at once on the MacBook Pro: 177 of 179 green in
each copy, in about 6 minutes. `ports`, `macguard` and `checks` were green, four at once too. `touchtime` and
`nativesoakprobe` were red in both copies and green alone.

- **`touchtime`.** The show server's Art-Net input listened on 6454 and nowhere else, so two servers on one
  Mac shared the desk's packets. `ARTNET_IN_PORT` now names another port (6454 without it), and `touchtime`,
  `tiers` and `rig` each take their own. The same serves two show servers on one computer.
- **`nativesoakprobe`.** Its live part starts an app under a made-up name and a `vmmap` aimed at that name, and
  `ps` shows both to the other copy, whose app had the same name. The name carries the process's number now,
  and the test plays the other copy itself, from the start.
- **`ndiout`.** Not red on the Mac. A scan of what every pull request check opens, names or writes found it:
  each run compiled its stand-in library over the last one's, in one folder. Each has its own folder now.

| copies red, four at once on Linux | before | after |
|---|---|---|
| `touchtime` | 12 of 12 | 0 of 12 |
| `ndiout` | 4 of 12 | 0 of 12 |
| `nativesoakprobe`, lines red beside another copy's `vmmap` | 7 | 0 |

## Found

- **50h-30** (S, bug): three more checks met another copy of themselves on one Mac. Shipped here.
