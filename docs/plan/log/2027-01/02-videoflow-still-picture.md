# The poured still's pinned line asks with a picture both box rules agree on

Ships: none

`npm run videoflow` pins a still on a dish at rest to the loop that poured it before the turn was added, number for number. That loop pours every picture into one fixed box (120 cells by 72 on the 192 grid, 5:3) whatever the picture's shape, so any other shape lands squashed. That is the fault 37x-12e-l names. The line's own picture was 64 by 40 (8:5), and the pour that keeps a picture's shape (PR 2773) gives it two rows more than the pinned box, so the line went red for the thing the fix is for (4,468 numbers differ).

The picture is now 120 by 72: the shape at which the fixed box and the fitted one are the same cells, one pixel to a cell. The comparison and its bar do not change. Measured:

- main's pour: 27 of 27, 0 numbers differ. The pour in PR 2773: 27 of 27, 0 numbers differ.
- A box one cell off still turns the line red: 576 numbers differ in main's code, 7,668 in PR 2773's.
- The turned lines hold: 1.0 to 1.4% off (bar 10%), the control 84 to 134% (bar over 40%).

That a picture of any other shape keeps it is `npm run pouredge`'s `box` line, four shapes within a cell.

## Notes
- **37x-12e-l**: what stood in the way of the still's half (the pinned 8:5 picture in `npm run videoflow`) is moved here.
