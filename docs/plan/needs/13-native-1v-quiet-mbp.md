# 13-native-1v: Show mode's Do Not Disturb, once its shortcut is on the MacBook Pro
Need: mac
Mac: mbp
Item: 13-native-1v
Run: npm run macshell -- --showmode --over-focus
Waits: the current "ChromaGlass Show Mode" shortcut in place of the older copies on that Mac, and a turn on it
Added: 2026-12-24

macOS lets no app set a Focus, so the shortcut does it, and it can only be tried once a person has
added it. The run asks it which Focus is on before, during and after. `--over-focus` lets it end a
Focus of the owner's, who said yes to that on 12-24; it notes whether that one came back. Green when
both "was off and Show mode turned it on" lines and both "is off again" lines pass. Before the rehearsal on 12-30.
