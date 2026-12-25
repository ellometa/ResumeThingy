/** A galloping cat in side view, facing +x, feet at y = 0, about 1.6 long. */
type P = [number, number]
export const JOINTS = 27
// from, to, radius at each end, share of the dust, 1 = the legs on the far side
export const BONES: [number, number, number, number, number, number][] = [
  [0, 1, 0.130, 0.118, 9, 0], [1, 2, 0.118, 0.142, 9, 0], [2, 3, 0.115, 0.080, 5, 0], [3, 4, 0.092, 0.040, 5, 0], [3, 3, 0.096, 0.096, 4, 0],
  [5, 6, 0.030, 0.003, 1.6, 0], [7, 8, 0.030, 0.003, 1.6, 0],
  [0, 9, 0.034, 0.030, 1.6, 0], [9, 10, 0.030, 0.027, 1.6, 0], [10, 11, 0.027, 0.023, 1.6, 0], [11, 12, 0.023, 0.012, 1.4, 0],
  [0, 13, 0.095, 0.052, 3.4, 0], [13, 14, 0.050, 0.028, 2.2, 0], [14, 15, 0.027, 0.024, 1.6, 0],
  [2, 16, 0.080, 0.044, 2.8, 0], [16, 17, 0.042, 0.025, 2, 0], [17, 18, 0.026, 0.026, 1.1, 0],
  [0, 19, 0.085, 0.048, 2.2, 1], [19, 20, 0.046, 0.026, 1.6, 1], [20, 21, 0.025, 0.022, 1.2, 1],
  [2, 22, 0.070, 0.040, 1.8, 1], [22, 23, 0.038, 0.023, 1.5, 1], [23, 24, 0.024, 0.024, 0.8, 1],
  [25, 26, 0.012, 0.012, 0.3, 0], // the eye
]
/** The lines a star chart would draw. */
export const CHART = [[12, 11], [11, 10], [10, 9], [9, 0], [0, 1], [1, 2], [2, 3], [3, 6], [6, 8], [8, 4], [4, 3], [0, 13], [13, 14], [14, 15], [2, 16], [16, 17], [17, 18], [0, 19], [19, 20], [20, 21], [2, 22], [22, 23], [23, 24]]

const TAU = Math.PI * 2
/** Two bones to a target; `side` says which way the joint folds. */
function knee(a: P, b: P, l1: number, l2: number, side: number): [P, P] {
  let dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy) || 1e-6
  const reach = Math.min(d, (l1 + l2) * 0.985); dx *= reach / d; dy *= reach / d; d = reach
  const along = (l1 * l1 - l2 * l2 + d * d) / (2 * d), off = Math.sqrt(Math.max(0, l1 * l1 - along * along)) * side
  return [[a[0] + (dx * along - dy * off) / d, a[1] + (dy * along + dx * off) / d], [a[0] + dx, a[1] + dy]]
}
/** Foot path: planted and sliding back for `down` of the stride, then lifted through to the front. */
function step(p: number, front: number, back: number, down: number, lift: number): [number, number, number] {
  p -= Math.floor(p)
  if (p < down) return [front + (back - front) * (p / down), 0, 0]
  const s = (p - down) / (1 - down), e = s * s * (3 - 2 * s)
  return [back + (front - back) * e, lift * Math.sin(Math.PI * s) ** 0.8, Math.sin(Math.PI * s)]
}
export function pose(phase: number, out: Float32Array, t: number) {
  const ext = Math.cos(TAU * (phase - 0.4)), bob = 0.045 * Math.cos(2 * TAU * (phase - 0.4)), half = 0.36 + 0.055 * ext
  const pitch = 0.05 * Math.sin(TAU * (phase - 0.1))
  const hip: P = [-half, 0.60 + bob - pitch], sh: P = [half, 0.57 + bob + pitch], mid: P = [0, 0.615 + bob - 0.075 * ext]
  const put = (i: number, p: P) => { out[i * 2] = p[0]; out[i * 2 + 1] = p[1] }
  put(0, hip); put(1, mid); put(2, sh)
  const nod = 0.02 * Math.sin(TAU * (phase + 0.1)), head: P = [sh[0] + 0.275 + 0.02 * ext, sh[1] + 0.135 - pitch * 0.6 + nod]
  put(3, head); put(4, [head[0] + 0.105, head[1] - 0.035])
  put(5, [head[0] - 0.045, head[1] + 0.065]); put(6, [head[0] - 0.085, head[1] + 0.165]); put(7, [head[0] + 0.030, head[1] + 0.075]); put(8, [head[0] + 0.025, head[1] + 0.175])
  put(25, [head[0] + 0.052, head[1] + 0.022]); put(26, [head[0] + 0.056, head[1] + 0.022])
  let at: P = [hip[0] - 0.09, hip[1] + 0.045], a = Math.PI - 0.25 + 0.12 * ext
  for (let i = 0; i < 4; i++) { put(9 + i, at); a += 0.16 * Math.sin(TAU * phase - i * 1.0) - 0.14 * Math.sin(i * 1.3 + 0.4) + 0.05 * Math.sin(t * 0.9 + i); at = [at[0] + Math.cos(a) * 0.185, at[1] + Math.sin(a) * 0.185] }
  ;[[0, 13], [0.10, 19]].forEach(([lag, j]) => {
    const [x, y, up] = step(phase - lag, 0.50, -0.34, 0.30, 0.20), paw: P = [hip[0] + x, y + 0.02]
    const lean = 0.35 + 0.9 * up - x * 0.5, heel: P = [paw[0] - Math.sin(lean) * 0.19, paw[1] + Math.cos(lean) * 0.19]
    const [k, h] = knee([hip[0] + 0.02, hip[1] - 0.05], heel, 0.27, 0.27, 1); put(j, k); put(j + 1, h); put(j + 2, [h[0] + paw[0] - heel[0], h[1] + paw[1] - heel[1]])
  })
  ;[[0.46, 16], [0.56, 22]].forEach(([lag, j]) => {
    const [x, y, up] = step(phase - lag, 0.44, -0.32, 0.28, 0.22), paw: P = [sh[0] + x, y + 0.02]
    const curl = 1.5 * up * (x < 0.15 ? 1 : 0.35), wrist: P = [paw[0] + Math.sin(curl - 0.35) * 0.08, paw[1] + Math.cos(curl - 0.35) * 0.08]
    const [k, w] = knee([sh[0] + 0.03, sh[1] - 0.06], wrist, 0.24, 0.25, -1); put(j, k); put(j + 1, w); put(j + 2, [w[0] + paw[0] - wrist[0], w[1] + paw[1] - wrist[1]])
  })
}
