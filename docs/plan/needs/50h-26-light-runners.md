# 50h-26: put the light runners and the newest hook on the Macs
Need: mac
Mac: mbp
Item: 50h-26
Run: bash scripts/macrunner-setup.sh owner-mac-b --light 2
Waits: the switch to a private repository; without it every pull request's checks wait for a runner that is not there
Added: 2026-12-26

**Only with the owner's yes to more runners on that Mac.** The two parts are separate:

1. The newest hook, on each Mac that has a runner, from an up-to-date `main`:
   `bash scripts/macrunner-setup.sh owner-mac-b` on the MacBook Pro, `bash scripts/macrunner-setup.sh` on
   the Air. `--dry` first says what it would change. No new runner.
2. The light runners, with the owner's yes: the line above. Two on the MacBook Pro.
3. `npm run ghapi` and `npm run macguard` there: both green (`ghapi` had three red lines on macOS before 19ak-98).
4. 50h-27: `gh workflow run deploy.yml --ref main -f machine=owner-mac-b`, then read its `Build and deploy`
   job and `https://chromaglass.art/latest/version.json`. With the light runners in, once more with `home`.
