export const STICK_REST = 4;
export const STICK_WIDTH = 5;
export const STICK_REACH = STICK_REST + STICK_WIDTH;
export const FILM_STICK_WGSL = /* wgsl */ `
fn filmStickOf() -> f32 { return max(0.0, select(-A.b.w, A.b.w - 1.0, A.b.w > 0.5)); }
fn filmStickWell(h: f32) -> f32 {
  return smoothstep(${STICK_REST.toFixed(1)}, ${(STICK_REST + 1.5).toFixed(1)}, h) * smoothstep(${STICK_REACH.toFixed(1)}, ${(STICK_REACH - 1.5).toFixed(1)}, h);
}
`;
