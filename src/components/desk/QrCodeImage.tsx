import { useMemo } from 'react';
import { encodeQr, qrPath } from '../../lib/qr';

/*
  A link as a QR code (PLAN 8f): the address is sixty-odd characters with a
  key in it, typed on a phone in a dark room, and a camera reads this instead.
  Drawn from `lib/qr.ts`, one path of a unit per module, black on white with
  the standard's four-module quiet zone: a reader needs the light border and
  the dark-on-light polarity, so it is white in a dark panel on purpose, and
  sized in whole pixels per module so no module blurs across two.

  Its own module since the guest key (PLAN 14m-guest): the Phone panel draws
  the desk's own link with it and the Guests rows, on the desk and on the
  phone, draw the guests' card. `testId` tells the two apart, because a check
  that read the wrong one would report the show's key as the guests'.
*/
export function QrCodeImage({ text, maxPx = 168, testId = 'phone-link-qr' }: { text: string; maxPx?: number; testId?: string }) {
  const code = useMemo(() => encodeQr(text), [text]);
  if (!code) return null;
  const span = code.size + 8;
  const px = Math.max(2, Math.floor(maxPx / span)) * span;
  return (
    <svg
      viewBox={`0 0 ${span} ${span}`}
      width={px}
      height={px}
      shapeRendering="crispEdges"
      className="shrink-0 rounded-sm"
      role="img"
      aria-label="QR code of the address"
      data-testid={testId}
      data-qr-version={code.version}
    >
      <rect width={span} height={span} fill="#fff" />
      <path d={qrPath(code)} fill="#000" />
    </svg>
  );
}
