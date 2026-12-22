/**
 * Door for switching which live DAW bridge instance the show server follows
 * (PLAN 13.7b-hostfirst).
 *
 * Follows the same holder pattern as `earNow.ts` and `recordNow.ts`:
 * `useRemote` registers the door while connected to the show server, and both
 * the desk (`SoundSection`) and the phone (`PhoneDawBridge`) call it without
 * threading another prop through `App.tsx`, `SettingsPanel.tsx`, or
 * `PhoneStage.tsx`.
 */

let followDoor: ((instance: string) => void) | null = null;

export function setDawFollowDoor(door: ((instance: string) => void) | null): void {
  followDoor = door;
}

export function followDawInstance(instance: string): void {
  if (!instance || !followDoor) return;
  followDoor(instance);
}
