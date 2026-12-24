# 13-native-9b: a Record take on the Metal plate has the Mac's sound, and the stream's sound opens
Need: mac
Mac: mbp
Item: 13-native-9b
Run: the native app from this commit (debug `swift build` in mac/, under maclock), the wall on the Metal plate (View → Plate Drawn by Metal on), Sound source → the Mac's sound, play a song; press Record on the desk for 15 s, then again; press Save a still. `ffprobe -show_streams <take>` and `npm run watch -- <take>`. Then Sound in the video off and one more 10 s take. Stream sound: `node scripts/macshell-live.mjs` liveInTheApp, 10 s.
Waits: the desk shows the take's line (file, about 15 s, size, HDR (HLG), with this Mac's sound); the take has a video stream (hevc Main10, HLG) and an aac audio stream at 48 kHz whose peak is above -30 dBFS and moves with the song; the still's PNG is in the show's folder; the silent take has no audio stream; the stream's listener reads an AAC track that ffprobe opens
Added: 2026-12-23

The cloud holds the page's half and the app's switch as text (`npm run enginewire`, 9b lines);
the Swift builds only on a Mac, and only a Mac's system tap has sound to write.
