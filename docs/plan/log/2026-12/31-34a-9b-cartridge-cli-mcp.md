# 34a-9b: Cartridge local hot-reload CLI & stdio MCP server

Ships: 34a-9b

Adds two zero-dependency Node 22 developer tools in `kit/` so shader artists and AI coding agents (Claude Code, Cursor, Antigravity) can author, convert, validate, and hot-push ChromaGlass v2.2 Visual Cartridges locally with zero cloud dependency:

- **`kit/cartridge-dev.mjs`:** Watches a local `.cgcart.json`, ISF `.fs`, or raw WebGL2/Shadertoy `.glsl`/`.frag` file, validates against the Cartridge schema (`public/cartridges/schema.mjs` with standalone fallback), optionally writes normalized `.cgcart.json` (`--out`), serves a local SSE live-reload feed (`--serve`), and pushes every valid save to a Lamp CG-L1 over LAN (`POST http://<host>/api/cartridges`).
- **`kit/cartridge-mcp.mjs`:** Zero-dependency stdio JSON-RPC 2.0 MCP server exposing `list_cartridge_spec`, `validate_cartridge`, `import_isf`, and `push_to_lamp` (plus `--self-test`).

## Found
- **34a-9b** (S, open): local file-watching hot-reload CLI (`kit/cartridge-dev.mjs`) and stdio MCP server (`kit/cartridge-mcp.mjs`) for ChromaGlass Cartridge developers.

## Notes
- **34a-9b**: Works both inside the repository (importing `public/cartridges/schema.mjs` and `public/cartridges/isf.mjs` when present) and standalone if `kit/` is copied out, matching `kit/check.mjs`. Verified with `node kit/cartridge-mcp.mjs --self-test`, `node kit/cartridge-dev.mjs --once`, `npm run kit -- --only=dials,page,byline,made,lock`, `npm run sizes`, and `npm run planlog`.
