# 54r-0f: restart the show Mac before a show, and run nothing else on it meanwhile
Need: owner
Item: 54r-0f
Run: ls /Library/Logs/DiagnosticReports | grep -c WindowServer
Waits: the MacBook Pro restarted on the day of the 2026-12-30 rehearsal, before the projector goes up; no film, lab or check job on it while the show plays; and the count above still 2 afterwards (the two reports of 2026-12-25).
Added: 2026-12-25

On 2026-12-25 macOS's window server on the MacBook Pro was killed by its watchdog, which logged the
desktop out for 3 h 38 min (docs/plan/log/2026-12/25-54r-0f-desktop-logged-out.md). The cause is not
proven and the app was not running. What was true that morning and a restart undoes: the window server
was 9 days old and 949 MB large (275 MB five hours after its restart), and films, a lab and transcodes
were running side by side. A count above 2 means it happened again: read the new report before anything
else, and take up 54r-0f-3. If the desktop does log out in a show, the way back is the login password
and the app started again, so whoever runs the show needs the password to hand.
