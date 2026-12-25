/** The well's depth in σ per cell for a contact angle of `stick` × 90°: 2(1 − cos θ) over its 3.5-cell area. */
export function filmStickDepth(stick: number | undefined): number {
  const theta = Math.max(0, stick ?? 0) * Math.PI / 2;
  return 2 * (1 - Math.cos(theta)) / 3.5;
}
