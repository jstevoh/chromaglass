# Red check for the pack script
Ships: none

The kit and the assistant's server are to go out as one public repository, made from this one by a script. Once it is
out nobody can call it back, so what it may hold and whether it works with nothing of ours beside it are written down
first, in docs/kit-repo.md, and `npm run kitpackcheck` (scripts/kitpackcheck.mjs) asks for it: 45 lines in about 50 s.
It packs from a copy of this repository into a folder far from it, and asks everything of that. The packed server and
ours are given the same 200 calls, every tool in every way it can be asked, and have to answer alike and say the same 199
things to the show. The tree's own `npm test` is run on 15 copies with one thing broken in each. No app code changes, and the check
waits as owed.

Turned green once by a throwaway build (a pack script of 35 lines, seven files for it to copy in, a few lines of `mcp/`), which was
taken back. That build was then broken 93 ways, and each is caught by a line that names it. Seven honest builds that do a thing
another way (a line wrapped, a `run: |` block, provenance in package.json) pass.

A second reader found ten faults in the first draft, all mended: `mailto:` addresses and model ids with a number went
through as clean; the guard went out as `assistant.txt`; 11 of 58 tools were called, so a pour with x and y swapped passed; and
the trial pack script, told to pack into our own `mcp/`, emptied it, because `mcp/package.json` has the public package's name. The
contract now asks for a list of what was packed, and nothing that is not on it is ever taken away.

## Found
- **61d-3** Words in the public half that only make sense here. `kit/paste.md` says it is made from `docs/link.md` and to run
  `npm run build`, which a stranger has neither of, and the assistant's server speaks of "the owner's home folder" and "the owner's taste" to
  people who have never heard of the owner. The packed files are ours byte for byte and word for word, so it is put right here. Small,
  before 61d-2.

## Notes
- **61d-1**: check written; the builder takes `tree`, `words` and `alone` out of `--owed`, then `runs`, then `ship`, in one pull request or
  several. The two imports from `server/` become a small JSON file and a number beside the server; the relay's branch
  goes, with the comment at the top that calls the server private. Every replacement in the pack script stops when what it looks for is not
  there, or a later edit of the server slips through unpacked. `mcp/package.json` needs a `version`, and the server reads its own from it. sendreel's
  `release.yml`, `test.yml` and `scripts/mcpb.mjs` are the ones to start from. The check runs the script from its own copy of the
  repository, so nothing here is at risk while it is being written. `ship` fetches the extension's packer, so it needs the network once.
  Claude reads the first packed tree.
- The gap already filed, that `npm run quick` leaves out the checks marked `always`, cost this pull request one red run: the check named a
  command of the packed repository, and only `npm run panel` reads for that.
