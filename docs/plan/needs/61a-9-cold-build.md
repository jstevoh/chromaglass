# 61a-9: cold build from kit/paste.md alone against the stand-in show
Need: check

Item: 61a-9
Run: node kit/pretend.mjs
Waits: a fresh AI session given kit/paste.md alone, with nothing else from this repository, builds the LED strip and the box of knobs and runs both against `node kit/pretend.mjs`
Added: 2026-12-26

The session that wrote `kit/paste.md` cannot act as the fresh reader, so the cold build was not
run in the 61a-9 pull request. To finish proving 61a-9:

1. Start a fresh AI session with no access to this repository and paste `kit/paste.md` alone.
2. Ask it to build a listener (LED strip) and a player (box of knobs) that pair and talk to the
   show server.
3. Run both against `node kit/pretend.mjs` and confirm both pair, receive `feed`/`beat`, respect
   paces and refusals, and drive dials cleanly on the first try.
4. Record what failed or was unclear in `docs/link.md` or the opening of `kit/paste.md`, and
   delete this file once the cold build passes.
