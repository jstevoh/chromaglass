# The public kit, packed

*Not built yet: PLAN 61d-1, `npm run kitpackcheck`. Publishing it is 61d-2, on the owner's word.*

Two things made here are for other people to have under the MIT licence: the kit for outside
builders (`kit/`) and the server that lets an assistant join a show (`mcp/chromaglass-mcp.js`).
They go out together as one public repository and one npm package, `chromaglass-mcp`. The
source stays here, so a new tool is still one pull request. `npm run kitpack -- <folder>`
(`scripts/kitpack.mjs`) makes the public repository's files from it, and never sends anything
anywhere.

## The command

- It writes the whole tree into the folder, and the same source makes the same bytes every time.
- It leaves a list of the files it wrote, `.packed.json` at the top of the folder: a sorted JSON
  list of paths, `["LICENSE", "README.md", …]`. The list goes into the public repository with
  the rest, so a fresh clone still says which files are ours to replace.
- An empty folder, a new one, or one with such a list is written to. What is on the list and no
  longer made is taken away. A `.git` in it is left alone, since the folder will be a clone of
  the public repository.
- Any other folder is refused and left as it was, to the last file: one with no list, one that
  holds a file its list does not name, and one whose list names a path outside the folder (a
  stranger can propose a change to that list). The package's name is not enough to go by: our own
  `mcp/package.json` says `chromaglass-mcp` too, and a trial that went by it emptied `mcp/`.
- It changes nothing in this repository, not even a file git ignores.

## What is in the tree

| Path | What it is |
|---|---|
| `kit/` | Every file of `kit/` here that git has, byte for byte. Not what else lies in the folder: ask `git ls-files`, so that a draft or a `.DS_Store` on someone's Mac stays there. |
| `mcp/chromaglass-mcp.js`, `mcp/editTools.js`, `mcp/assistant-settings.json` | The assistant's server. The room's keys and the length of an edit, its two imports from `server/`, are copied in beside it. The relay over the internet is not in it, not as a file and not as a command: that stays the owner's. No closed code is in any other file either, whatever it is called, and nothing is squeezed onto one line, so a person can read all of it. |
| `package.json` | `chromaglass-mcp`, MIT, the repository's address, the command `chromaglass-mcp`, `npm test`, and `npm run mcpb -- <file>`. |
| `README.md` | For someone who has never seen this repository: what the two halves are, how to start each, that joining a real show needs ChromaGlass Home or Pro, and links to `kit/MAKERS.md` and `kit/paste.md`. |
| `LICENSE`, `CHANGELOG.md` | The MIT text; a section for this version. |
| `test/` | What `npm test` runs. |
| `.claude-plugin/plugin.json`, `.claude-plugin/marketplace.json`, `.mcp.json` | The plugin, which starts `npx -y chromaglass-mcp@<this version>`. |
| `.github/workflows/` | `release.yml`, and one that runs `npm test` on every pull request. |

`mcp/tunnel.js`, `mcp/tunnel-worker.js`, `mcp/youtube-mcp.js` and `mcp/README.md` (which is about
the owner's own Mac) stay here, with everything in `src/` and `server/`.

**One version.** `version` in `mcp/package.json` here is the only place it is written. The
package, the plugin, the marketplace, the Desktop extension, what the server says of itself and
the top section of the changelog all carry it.

**It stands alone.** Nothing in the tree is read or imported from outside it. It needs no
package installed: Node 22 has a WebSocket of its own, so either `engines` asks for 22, or `ws`
is a dependency for those on 20. One thing in it needs an install, and says so: the add-on
tester, `kit/try.mjs`, runs an add-on in the app's own sandbox, which is two WebAssembly packages.
They are listed in `kit/package.json`, each at the one version the app uses, and `npm install` in
`kit/` brings them. Only the tester may ask for them, so the checker, the pretend show and
the server still start with nothing installed, and the root's package.json never lists them.

**Nothing private.** No home or machine folder, no address, no model's name, no key and none of
the owner's own servers, in any file. No page in it speaks of a plan item or of "the owner",
who a stranger has never heard of.

## The assistant's server, packed

The packed server is the one here: the same tools, in the same words, giving the same answers.
Its hello carries `"v": 1`, put into ours or put in by the pack script, the protocol's number, so that a show can one day tell an old one
from a new one. Notes go where they go now, in the user's own home folder and never beside the
program, which an update replaces.

## Its own test

`npm test` in the tree needs no network and nothing installed, and takes less than a minute.
It starts the pretend show (`kit/pretend.mjs`), the checker (`kit/check.mjs`) and the
assistant's server and asks each something, and it looks for private words, for an import from
outside, for the closed files by name, and for a version that is not the package's. A copy
with any one of those broken fails.

## The release

`release.yml` is started by hand. It runs `npm test`, makes the tag `v<version>` and the GitHub
release with the Desktop extension (`chromaglass-mcp.mcpb`) on it, and publishes to npm, kit and
server in one package, by trusted publishing, with provenance and no token kept anywhere. The
version in the tag is read from `package.json`. `npm run mcpb` may fetch Anthropic's packer for
the extension, pinned to a version; nothing else in the tree needs the network. Every action it
uses is pinned to a full commit. sendreel's (`jstevoh/sendreel`) does all of this and is the one to start from.
