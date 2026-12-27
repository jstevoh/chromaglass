# 50h-26: put the newest runner hook on the Air
Need: mac
Mac: air
Item: 50h-26
Run: bash scripts/macrunner-setup.sh
Waits: the Air's runner taking this repository's pull requests once it is private
Added: 2026-12-26

The MacBook Pro has the hook and its two light runners, and has published the site (50h-27). On the Air,
from an up-to-date `main`: `--dry` first says what it would change, then the line above. No new runner there.
