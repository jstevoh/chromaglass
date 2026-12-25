# A sweep that stood down no longer stands for the night

Ships: none

The rule that starts the nightly sweep from a merge counted any run that concluded
`success`, and a run that only stood down concludes `success` too. It stands down behind
another run; had that run then died or been cancelled, the stood-down one would have held
every later merge off and left the night unswept. A run now counts only while it is waiting
or running, or once its checks ran. Found on reading the first live runs; no night was lost
to it.

## Notes

- **19ak-78**: a stood-down run no longer counts as tonight's sweep.
