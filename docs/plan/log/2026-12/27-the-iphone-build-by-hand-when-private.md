# Before the repository is private: the iPhone build starts by hand, and our Macs were seen to work with the pool empty

Ships: 19ak-96g, 19ak-96h

**The iPhone build (19ak-96g).** It needs Xcode, so it stays on GitHub's Mac, which bills about ten
times what the Linux does, and any pull request that moves the lockfile starts it. Once private it
could have emptied the plan's minutes by itself. Its job now has an `if:`: while the repository is
public nothing changes; private, a pull request skips it and a run by hand still builds. The two
Apple TV jobs use the same Mac and got the same line. The Android builds are on Linux, cost little
and stay as they are.

What it costs us: once private, a dependency change that breaks the Xcode project no longer goes red
on its own pull request. `ios.yml` has to be run by hand before an app build that matters.
Xcode on one of our Macs would bring the check back for nothing.

`npm run homeruns` works the new line out in the same worlds as every `runs-on:`, and three new
faults are refused: the line missing, only one of GitHub's two "private" flags read, and the build
off for everyone. Put on the workflows as they were, the check gives three reds, one a job.

**Our own Macs with the pool empty (19ak-96h).** Seen on 2026-12-26: a job of another private
repository started on our Mac minutes after GitHub's machines had refused a run of the same
repository for lack of minutes. So an empty pool does not stop a pull request's checks or a publish.
Not seen: a job that uploads a file when the free storage is used up too.

No phone version: nothing on a screen changes.
