# 50h-4c: a Linux container on the owner's Macs, for the Measure parts that draw
Need: owner
Item: 50h-4c
Waits: the 52 `browser…` and `lab…` Measure parts, which cannot move to the owner's Macs until one is installed; with them, the last of the "Linux-type checks run on the owner's Macs" condition for making the repository private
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
