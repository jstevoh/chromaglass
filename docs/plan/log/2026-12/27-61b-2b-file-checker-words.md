# The file checker's three slips
Ships: 61b-2b

Found while reviewing 61b-2's command, `kit/check.mjs`. It agreed with the app on every file asked of it,
and on 143 files the app itself writes (every built-in look twice, every built-in sequence, a set list of
them all and the liquids). What it did badly was speak.

- The place a fault is at is made of the file's own field names and was printed whole: one name of three
  million letters filled the screen. It is cut at 160 letters now, on the screen only, since a program
  reading `--json` has to match it. Longest line 100,095 letters before, 246 after.
- A look or a sequence with everything in it but its `format` line, the likeliest slip in a file made by
  hand, was told it is not a ChromaGlass file. It is told the line to add.
- A cord's `band` of three numbers was told so twice. Once now.

`npm run filecheck` has a line for each (65 lines before, 68 now); 61b-2's command as merged fails those
three and no other. The page said a `lock` anywhere refuses the file, and the command, the app's contract
and `docs/link.md` say only where a `made` block could stand, or at the top: the page says that now. These
are files outside the app, so there is no phone work.

## Found
- **61b-2b** (S, new, shipped here): the file checker printed a long field name whole, did not name a missing `format` line, and told a long `band` twice.
