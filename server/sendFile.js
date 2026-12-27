/**
 * One file off the disk, answered the way a media player asks for it: its
 * length, that it can be had in parts, and the part that was asked for.
 *
 * `assistantMusic.js` had this for the assistant's own songs (PLAN 44k-2) and
 * the show server's static files did not: `/music/*.mp3` went out with no
 * length, a Range request was answered 200 with the whole file, and the read
 * stream of a request the player dropped stayed open (thirty dropped requests,
 * twenty-nine files held, `npm run servefiles`). Chromium plays such a song.
 * WebKit, which is the native Mac app and every iPhone, asks for bytes 0-1
 * first and reads the answer as whether the file has a length at all
 * (PLAN 54r-1n-s6). One copy now, so the two cannot differ again.
 *
 * The caller decides whether the file may be read; this only sends it.
 */
import { createReadStream } from 'node:fs';
import { pipeline } from 'node:stream';

export function sendFile(req, res, path, { type, size, cache, headers = {} }) {
  let start = 0, end = size - 1, code = 200;
  // A part is GET's alone, and one that ends before it starts is no part: both are answered as if not asked (RFC 9110, 14.2).
  const m = req.method === 'GET' ? /^bytes=(\d*)-(\d*)$/.exec(String(req.headers.range ?? '')) : null;
  if (m && (m[1] || m[2]) && !(m[1] && m[2] && Number(m[2]) < Number(m[1]))) {
    if (m[1]) { start = Number(m[1]); if (m[2]) end = Math.min(Number(m[2]), size - 1); } else start = Math.max(0, size - Number(m[2]));
    if (start > end || start >= size) { res.writeHead(416, { 'Content-Range': `bytes */${size}` }); res.end(); return; }
    code = 206;
  }
  res.writeHead(code, {
    'Content-Type': type, 'Content-Length': end - start + 1, 'Accept-Ranges': 'bytes', 'Cache-Control': cache, ...headers,
    ...(code === 206 ? { 'Content-Range': `bytes ${start}-${end}/${size}` } : {}),
  });
  if (req.method === 'HEAD' || size === 0) { res.end(); return; }
  // pipeline, not pipe: an audio element drops its Range request on every
  // seek, and a piped read stream is then never closed (measured in review:
  // thirty dropped requests, thirty file descriptors held for good).
  pipeline(createReadStream(path, { start, end }), res, () => {});
}
