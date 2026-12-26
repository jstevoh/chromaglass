# The Source opens on Off relaunches in a browser that keeps its microphones

Ships: 14g-1d

`npm run opensource` read 29 of 30 on GitHub: "the Microphone comes back in a relaunched app, on the
input it was on" found the Source on Off. The app looks for the input it saved by its id, and the
headless shell Playwright launches there gives every input a new id on each page load, so that input
never existed again. The app is right; it is the knocked cable's fault (25-knocked-cable-browser-build.md)
in a second check. It now asks for full Chromium, one launch line (merged only on the owner's yes).

Measured on GitHub's launch path, copied in a cloud session: 29 of 30 before, 30 of 30 after. Control,
with `PW_CHROMIUM` set to the headless shell: 29 of 30, the same line red. No line or bar changed.
