# Take the client's logo out of the built-in Saved Logo shelf

Ships: 37x-12g

The Saved Logo shelf (PR 2716) shipped with two built-in logos: ChromaGlass's own mark and a client's logo, as `src/assets/school-of-rock-logo.png` with a `builtin:` row in `src/lib/logoLibrary.ts`. That put a client's artwork in a public repository and on the shelf of every visitor to Latest. The owner was asked before the merge and answered that it comes out; the PR merged on its green head a few minutes later with the file still in, so this removes it from `main`.

What changed: the PNG is deleted, `SCHOOL_OF_ROCK_LOGO_URL` and its built-in row are gone (the ChromaGlass mark is the only built-in), and the three places in `src/` that named the client (the library's header, the Logo Stencil description, a comment on `MARK_PIXELS`) say the same thing without the name. Nothing else about the shelf changes: a logo loaded with "Load a mark" is still kept in IndexedDB, which is how the client's logo stays ready on the show Mac after being loaded once.

Measured: the built site has 0 files with the logo's name (1 before); `npm run readmes` 0 exports out of step; `npm run panel` 287/287; `npm run enginewire` 166/166; `npm run showkit` 35/35.

## Found

- **37x-12g** (S, shipped here): the Saved Logo shelf carried a client's logo as a second built-in (`src/assets/school-of-rock-logo.png` and a `builtin:` row in `src/lib/logoLibrary.ts`), in a public repository and on every visitor's shelf. Removed; ChromaGlass's own mark is the only built-in.
- **37x-12h** (S, open): the file is still in the repository's history (the merge commit of PR 2716 and that PR's branch). Only the repository going private, or a request to GitHub, removes it there.
- **37x-12i** (S, open): the client is still named in `CHANGELOG.md`, `docs/handoff-2027-01-01.md`, `docs/plan/needs/37x-12e-mbp.md` and in the words of an older `enginewire` fixture (`scripts/enginewire-examples.ts:73`). Left as they are: the owner's answer was about the artwork, and the fixture is a check's input.
- **37x-12k** (S, open): write the rule into `docs/handoff.md`: client artwork never goes in the repository, it is loaded on the show Mac; and a way for a hold to stop a `Review owed: none` merge, since two comments on PR 2716 did not.

## Notes

- **37x-12**: the client's art stays in the project's private files, as before.
