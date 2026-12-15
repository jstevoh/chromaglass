/**
 * The half float a velocity is stored as, worked out in the shader, so that
 * a kernel that stores the cell's velocity and a kernel that asks what was
 * stored get the same number on every adapter (PLAN 46e-7e-5).
 *
 * The thin gap keeps its faces as the flow's state (hsGradient's `flow`,
 * PLAN 18a-8) and stores each cell's velocity, the mean of its two faces,
 * as a half float. What a later kernel reads as the change to a cell (the
 * forces' ask in FACE_STAR, the ride laid onto a face in THIN_FACE, the
 * air edge's) is the cell's velocity less that mean "as stored", and it
 * was worked out with quantizeToF16. A store and quantizeToF16 are not the
 * same conversion. Measured on the lab (SwiftShader's WebGPU, a field of
 * known half floats through a load, a store, a linear sample, an f32 sum
 * and quantizeToF16): every load, sample and store keeps a velocity under
 * the least normal half float (6.1e-5, 2^-14) as its nearest subnormal,
 * and quantizeToF16 alone flushes it to zero, as WGSL allows. So a cell
 * whose velocity was subnormal and that nothing pushed asked its whole
 * velocity again every step: the face was laid its own speed once a step,
 * twice as often a second at 120 as at sixty, and a slow flow ran ahead at
 * the faster rate (`npm run pushrate` line 1, a hand of 0.01 whose flow is
 * about 1e-4: 1.31 as fast a second at 120). It hid until 38w-19a (#1458),
 * because the viscosity's store flushed subnormals then too. And on the
 * Mac's Metal a store rounds toward zero (pressure.ts's jacobi note), where
 * quantizeToF16 is the nearest: the two can differ by a step of the half
 * float at any size there.
 *
 * So the store is given a number that is already a half float, its nearest
 * (subnormals kept, as every store on the lab keeps them; ties to even, as
 * `round` does), which any conversion keeps exactly, and the kernels that
 * ask what was stored work it out the same way. quantizeToF16 is corrected
 * by a step when it truncated (the jacobi store's rule); under 2^-14 the
 * subnormals are whole multiples of 2^-24; past 6e4 the number is kept, as
 * the half's own overflow is safeVel's business.
 *
 * `name` keeps two copies apart when one kernel takes two snippets that each
 * need it.
 */
export const halfStored = (name: string): string => /* wgsl */ `
fn ${name}(v: f32) -> f32 {
  var r = quantizeToF16(v);
  let ulp = exp2(floor(log2(max(abs(r), 6.103515625e-5))) - 10.0);
  let e = v - r;
  r += select(0.0, sign(e) * ulp, abs(e) > 0.5 * ulp);
  let sub = round(v * 16777216.0) * (1.0 / 16777216.0);
  return select(select(r, sub, abs(v) < 6.103515625e-5), v, abs(v) > 6e4);
}`;
