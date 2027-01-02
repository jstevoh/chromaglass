# chromaglass-mcp

Two MIT-licensed pieces for working with ChromaGlass:

1. **The assistant server** (`mcp/chromaglass-mcp.js`), a Model Context Protocol (MCP) server over stdio that lets a local AI assistant observe and drive a running ChromaGlass show.
2. **The builder kit** (`kit/`), everything needed to build controllers, lights, files and tools against ChromaGlass without the app itself.

Requires Node 22 or newer, with no packages to install.

## Join a real show with an assistant

Joining a real ChromaGlass show requires a ChromaGlass **Home** or **Pro** licence, with Assistant Control switched on inside the app.

Start the server over stdio from any MCP client:

```sh
npx -y chromaglass-mcp
```

Or as a Claude Code plugin from this repository (configured by `.mcp.json` and `.claude-plugin/plugin.json`).

The server connects to ChromaGlass on `127.0.0.1` (default port `3000`, override with `CHROMAGLASS_PORT`) and stores assistant taste notes in `~/.chromaglass/assistant-notes.md` (override with `CHROMAGLASS_ASSISTANT_NOTES`), never inside the package folder.

## Build with the kit

Start with [kit/MAKERS.md](kit/MAKERS.md) for the overview and [kit/paste.md](kit/paste.md) for the full link contract and dial table.

Run the stand-in show locally (no ChromaGlass licence needed):

```sh
node kit/pretend.mjs
```

Validate a look, sequence, set list, liquids or song-show file:

```sh
node kit/check.mjs path/to/file.json
```

## Tests and packaging

Run the standalone test suite (no network, no dependencies):

```sh
npm test
```

Pack the Claude Desktop extension (`.mcpb`, fetches the pinned `@anthropic-ai/mcpb` packer once):

```sh
npm run mcpb -- chromaglass-mcp.mcpb
```

## Licence

MIT — see [LICENSE](LICENSE).
