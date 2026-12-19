# 52-13a-5: per-kernel GPU limiters for a 768² step, by metalperftrace
Need: mac
Mac: mbp
Item: 52-13a-5
Run: under maclock, `metalperftrace` around `npm run stages -- --grid 768 --seconds 10` on macOS 27 (check its flags with `metalperftrace --help` first; record to ~/cg-scratch/52-13a-5/)
Waits: a table of the four heaviest kernels with each one's limiter (ALU, memory bandwidth, occupancy, cache) and share of the step; it decides 53-59, 53-60 and 53-8
Added: 2026-12-19

`xctrace` exported no limiter counters (the block since 2026-12-06). macOS 27's
`metalperftrace` is said to give them from the command line. If every shader shows as
`dawn_entry_point`, the run still gives the step's overall limiter; set Dawn's shader labels
in a follow-up so the kernels can be told apart. If the tool is missing or gives no limiters,
delete this file and note it under 52-13a-5.
