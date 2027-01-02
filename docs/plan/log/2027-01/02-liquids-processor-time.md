# The liquids step is timed by the processor, so other programs no longer slow it

Ships: none

`npm run liquids` holds one step of the liquids' chemistry to 4.0 ms at 192², on the mean of 240 steps. It read that mean off the clock on the wall, which also counts the turns the machine gives to other programs: 4.10 ms once in CI against 2.02 to 2.85 alone.

It now reads `process.cpuUsage()`, the process's own time on the processor. The 240 steps, the mean and the 4.0 ms limit do not change. Measured on four cores, in ms at 192²:

| | by the clock (mean) | by the processor (mean) |
| --- | --- | --- |
| eight busy loops beside it, three runs | 3.28, 4.12, 5.08 | 2.00, 2.05, 2.08 |
| the same machine, quiet | about 2 | 2.01 to 2.04 |
| a second cloud machine, whose speed changes, quiet | 4.34, 4.43 | 2.86, 2.96, 3.76, 4.22, 4.57, 4.57, 5.80 |

The first repair (PR 2666) kept the clock and took the middle step of the 240. That is as steady, but it cannot see a slowdown in fewer than half the steps: with 3 ms of real work added to every third step the middle step read 2.07 and passed, where the mean read 6.04. The owner chose the processor's time (2027-01-02).

## Notes

- **19ak-20c** stays open for its other half, the last row above. Processor time takes out other programs' turns, not a shared machine whose own speed changes: there the step can fail its 4.0 ms limit with this change and without it. The swing is the machine's. Two fixed loops that use none of this code, timed beside the step over 70 readings, followed it at correlations of 0.91 and 0.92, while the step moved from 2.95 to 5.68 ms and the smaller loop from 14 to 28 µs. Nothing was taken by another guest by the kernel's count, and none of the step's code was recompiled while it was timed. Holding the step to a multiple of such a loop is the likely repair (it stayed within 0.175 to 0.238 ms of step for each µs of the loop, a spread of 1.36 against the step's own 1.93). It changes what the check is held to, so it is the owner's choice, and its limit needs reading on several machines first.
