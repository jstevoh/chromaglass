# 50h-4c: a Linux container on the owner's Macs, for the Measure parts that draw
Need: owner
Item: 50h-4c
Waits: the `browser…` Measure parts (the `lab…` ones draw on Metal instead since 50h-25), which cannot move to the owner's Macs until one is installed; with them, the last of the "Linux-type checks run on the owner's Macs" condition for making the repository private
Added: 2026-12-25

The node parts (`logic`, `sound2`) run natively on macOS (50h-4b). The parts that draw are measured on
Linux's SwiftShader, and their bars were set there, so on a Mac they need the same Linux: a container
runtime (OrbStack or Colima with Docker) on each Mac, and a job that runs the part inside it with the
Playwright image CI already uses. Neither Mac has a container tool installed (checked on the Air,
2026-12-25).

What the owner decides: whether to install one, and which. Installing is a download onto the owner's
machine, which a session does only on the owner's own word. What it costs, to weigh: about 2 to 4 GB of
disk for the runtime and its image (the Air had 28 GB free on 2026-12-25), and a virtual machine that
holds 2 to 4 GB of memory while it runs. What is not known until it is tried: whether SwiftShader inside
an arm64 Linux container reads the same numbers as GitHub's x64 machines (the bars may need a second
set), and how many parts a Mac carries at once beside a reading.

**Tried on the Air, 2026-12-25, on the owner's word for that Mac** (Colima 0.10.3 with Docker's command
line tool, from Homebrew; the MacBook Pro is not covered by it). A virtual machine of 4 cores, 4 GB of
memory and 15 GB of disk came up in 74 s, the Playwright image CI uses pulled in 88 s, and `npm ci`
inside it took 11 s. Three checks that draw, run one after another in one turn of the Mac's lock:

| Check | In the container on the Air | GitHub's (mean) | Result |
|---|---|---|---|
| `bubbleraft` | 2 min 42 s | 0.7 min | 10 of 10 |
| `caustics` | 24 min 23 s | 2.2 min | 13 of 13 |
| `heathole -- --owed=oil,soap` | 28 s | 1.5 min for its whole part | 5 of 5 |

So the first unknown is answered for these three: SwiftShader in an arm64 Linux container reads inside
the bars set on GitHub's x64 machines. The second is not good news: a check that steps the solver ran 4
to 11 times slower than on GitHub's, because the virtual machine draws in software on four of the Mac's
cores. At that rate the 52 parts that draw are hours of a Mac's lock a night. What it cost: 5.5 GB of
disk while it ran (the machine is deleted since; about 4 GB of its cache is left to clear). Still open
before any part that draws can go home: a job step that runs the part with `docker run` (a workflow's
`container:` works only on Linux runners), a wider look than three checks, and whether more cores for
the machine close the gap.

