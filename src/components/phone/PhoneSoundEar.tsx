import { useState } from 'react';
import { Ear } from 'lucide-react';
import { askEar, useEarNow } from '../../app/earNow';
import { LIT, SwitchPill } from '../ui';

/**
 * The Sound sheet's three ear presses (PLAN 44k-10b): Song Detection,
 * Listen (with Title, Artist and Name it), and Recalibrate room.
 *
 * Reads the ear state published by `app/earNow.ts` and triggers the same
 * `App()` callbacks the desk's Sound section (`SoundSection.tsx`) and Songs
 * panel (`SongsPanel.tsx`) call through `askEar`, keeping `PhoneStage.tsx`
 * under its size bar.
 */
export function PhoneSoundEar({ autoCalibrate }: { autoCalibrate: boolean }) {
  const ear = useEarNow();
  const [title, setTitle] = useState('');
  const [artist, setArtist] = useState('');
  const [calibrateNote, setCalibrateNote] = useState<string | null>(null);

  const listenPhase = ear.listen.phase;
  const listenBusy = listenPhase === 'listening' || listenPhase === 'learning';

  return (
    <div className="mt-4 flex flex-col gap-3 border-t border-border pt-3" data-testid="phone-sound-ear">
      <div className="flex items-center justify-between gap-3" data-testid="phone-song-detection">
        <div className="min-w-0">
          <div className="text-[13px] font-medium text-text">Song Detection</div>
          <div className="text-[12px] leading-snug text-muted">
            Follow the song playing once it is named (Name it below or on Songs), so set items, song shows and looks made for a song go up on their own.
          </div>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={ear.detector}
          aria-label="Song Detection"
          onClick={() => { askEar({ do: 'detector', on: !ear.detector }); }}
          data-testid="phone-song-detection-toggle"
          className="flex min-h-[48px] w-12 shrink-0 items-center justify-center rounded-md p-1"
        >
          <SwitchPill on={ear.detector} />
        </button>
      </div>

      <div className="rounded-lg border border-border bg-elevated/50 p-3" data-testid="phone-listen-box">
        <button
          type="button"
          aria-pressed={listenBusy}
          onClick={() => { askEar({ do: listenBusy ? 'listen-cancel' : 'listen-start' }); }}
          data-testid="phone-listen"
          className={`flex min-h-[48px] w-full items-center justify-center gap-2 rounded-lg border px-3 text-[14px] font-medium transition-colors ${
            listenBusy ? LIT : 'border-border bg-elevated text-text-2 active:bg-active'
          }`}
        >
          <Ear size={16} className={listenPhase === 'listening' ? 'animate-pulse' : ''} />
          <span>{listenBusy ? 'Stop listening' : 'Listen'}</span>
        </button>

        {listenPhase === 'listening' && (
          <div className="mt-2 flex flex-col gap-1.5" data-testid="phone-listen-form">
            <div className="grid grid-cols-2 gap-1.5">
              <input
                type="text"
                placeholder="Title"
                aria-label="Song title"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                data-testid="phone-listen-title"
                className="min-h-[48px] min-w-0 rounded-lg border border-border-strong bg-bg px-3 text-[14px] text-text outline-none focus:border-accent-border"
              />
              <input
                type="text"
                placeholder="Artist"
                aria-label="Song artist"
                value={artist}
                onChange={(e) => setArtist(e.target.value)}
                data-testid="phone-listen-artist"
                className="min-h-[48px] min-w-0 rounded-lg border border-border-strong bg-bg px-3 text-[14px] text-text outline-none focus:border-accent-border"
              />
            </div>
            <button
              type="button"
              disabled={!title.trim() || !artist.trim()}
              onClick={() => {
                const err = askEar({ do: 'listen-name', title, artist });
                if (!err) {
                  setTitle('');
                  setArtist('');
                }
              }}
              data-testid="phone-listen-tag"
              className="flex min-h-[48px] w-full items-center justify-center rounded-lg border border-border-strong bg-elevated px-3 text-[14px] font-medium text-text active:bg-active disabled:opacity-65"
            >
              Name it
            </button>
          </div>
        )}

        <p
          className="mt-2 text-[12px] leading-snug text-muted"
          role="status"
          data-testid="phone-listen-status"
          data-phase={listenPhase}
        >
          {ear.listen.line || 'Press Listen while a song plays and name it: the show adds it to Songs and designs its show once it has heard it through.'}
        </p>
      </div>

      {autoCalibrate && (
        <div className="rounded-lg border border-border bg-elevated/50 p-3" data-testid="phone-room-readout">
          <div className="flex items-center justify-between gap-2 text-[12px]">
            <span className="text-muted">
              {ear.room ? (ear.room.calibrating ? 'Listening to the room' : 'Calibrated') : 'Waiting for audio'}
            </span>
            {ear.room && (
              <span className="font-mono text-dim">
                {ear.room.floorDb} → {ear.room.peakDb} dB
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={() => {
              const err = askEar({ do: 'calibrate' });
              setCalibrateNote(err);
            }}
            data-testid="phone-recalibrate"
            className="mt-2.5 flex min-h-[48px] w-full items-center justify-center rounded-lg border border-border-strong bg-elevated px-3 text-[14px] font-medium text-text active:bg-active"
          >
            Recalibrate room
          </button>
          {calibrateNote && !ear.room && (
            <p className="mt-1.5 text-[12px] leading-snug text-dim" role="status" data-testid="phone-recalibrate-note">
              {calibrateNote}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
