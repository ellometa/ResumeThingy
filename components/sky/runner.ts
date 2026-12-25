/**
 * A galloping cat in side view, facing +x, ground at y = 0. The joints were measured at 14 moments of one stride in
 * "Cheetahs on the Edge" by Gregory Wilson (1200 frames a second, CC BY 3.0, via Wikimedia Commons), with the legs shortened to a house cat's.
 * Each joint's x and y is one smooth repeating curve: its average, then a cosine and sine for each multiple of the stride.
 */
const JOINTS = [
  [-71.3, 5.5, 21.6, -4.9, -0.9], [90.5, 8.5, -0.2, -3, -0.4], // rump
  [-8.8, 0.9, 14.3, -3.7, 1.5], [86.2, 6.7, 6.5, -1.5, 2.4], // loin
  [72, -9.8, -2.2, -3, 0.7], [82.7, -2.4, 6.2, 1.1, 1.5], // chest
  [110.3, -5.8, 3.3, -2.5, -0.6], [103.5, -5.4, -0.1, 1.3, 1.5], // neck
  [132.8, -5.3, 8.4, -2.1, 1.4], [116.2, -7.3, -4.7, 0.1, -0.3], // head
  [155.5, -4.4, 7.4, -2, 0.6], [96.5, -8.1, -2.7, 0.9, 1.1], // muzzle
  [-101.9, 3.3, 16.7], [97.5, 5.9, -16.8], // tail, root to tip
  [-131.7, 0.3, 8.5], [94.2, 0.9, -11.2],
  [-161.1, -2.7, 0.5], [94.3, -4.7, -2.6],
  [-188.1, -5.6, -4.6], [99.7, -4.6, 6.1],
  [-214.2, -10.1, -11.1], [109.7, 3.8, 11.2],
  [-52.3, 29.5, 27, -7.5, -2.6, -1, 0.9, -0.7, -0.4], [60.1, 12.8, 3.2, 4.3, 0.2, 0.6, 2.2, 2.4, 1], // near hind leg: knee, hock, ball, toe
  [-90.1, 41.4, 58.1, -19.9, 7.5, -4, -1.5, -0.4, -1], [40.3, 6.3, -24.5, -3.6, -1.7, 1.4, -0.1, 0.4, 0.9],
  [-88.3, 67.3, 71.2, -21.6, 6.9, -4.6, -3.8, 1.4, -2.3], [18.4, 6.9, -14.5, -1.7, 3.8, 1, 2, -1.5, 0.1],
  [-83.1, 75.6, 79.6, -21.6, 7.3, -5.5, -2.3, 0.2, -2.6], [12.8, 6.5, -9.6, -1.7, 5.2, 1.3, 2, -1.7, -1.3],
  [-50.1, 3.3, 42.5, 1, -3, -0.6, 0.6, -1.1, 0.6], [57.1, 8, 6.2, 5.5, 2.1, 0.9, 1.4, 1, 2.5], // far hind leg
  [-81.2, -9.2, 69.2, -2.2, -11.5, 0.4, 6.1, -1.9, -2.5], [46.2, 23.3, -7.6, -2.5, 0.7, 0.9, 0.3, 2.3, 0.5],
  [-75.4, -2.1, 103.3, -0.1, -16.4, 2, 5.5, -3.4, -0.2], [27.5, 22, 4.7, -6.5, 3.4, -1.7, 0.8, 2.3, 2.1],
  [-70.2, -2.1, 114.4, 0.3, -17.3, 2, 5.3, -2.9, 0.4], [22, 18.8, 10.3, -6.7, 3.7, -1.4, 1.5, 1.6, 2.8],
  [61.8, -8.3, -38.5, -9.7, -1.3, -2.2, 1.7, -3.4, 0.9], [61, 0.8, 5.3, -3.6, -5.6, 0.6, 1.8, 0.2, 1.4], // near foreleg: elbow, wrist, ball, toe
  [77.8, -43.7, -62.8, -12.7, -9.1, -2.2, -0.3, -2.7, 0.7], [36.1, -7.5, 2.9, -0.6, 2.9, 0.1, 2.7, -0.3, -1.6],
  [75.3, -50.8, -85.3, -14.4, -11.4, -3.5, -3.3, -2.3, 0], [23.2, -8.7, 9.9, -7.7, 8.6, -1.3, -0.6, -1.8, -2.8],
  [76.3, -50.9, -97.2, -13.4, -10.3, -3.1, -6, -0.5, 0.5], [19.9, -9, 11.4, -11.5, 8.8, 0.4, -4, -0.7, -3.4],
  [61.5, -38.5, -4.2, -9.7, 7.9, -0.9, 0.8, -0.1, 3.3], [56.8, -1.2, 4.5, 0.9, 1.1, -1.5, 0.6, 1, 1.5], // far foreleg
  [70.2, -73.5, 1.2, -9.7, 16.5, 0.9, 1.9, 0.5, 0.5], [36.1, -3.5, 10.3, 2.7, -0.9, -1.5, 0.1, 1.5, 1],
  [68.4, -92.7, -4.3, -9.7, 18.7, 1.7, 3.4, 2.4, 0.1], [23.5, 1.3, 11.9, 10.7, 3.1, 0.9, -0.7, 3.2, 0.1],
  [70.1, -102.3, -10.2, -9.2, 19, 1.2, 4.5, 2.4, 1], [21.9, 2.9, 11.7, 15.5, 6.5, 0, 0.8, 4.5, 0.4],
]
type P = [number, number]
const PX = 1 / 250
// each stroke: radius at either end, and how far it melts into its neighbours
const HIND = [[28, 17, 18], [15, 8.5, 9], [8, 7, 5], [7.5, 6, 4]], FORE = [[21, 12, 16], [11, 8, 8], [8, 7.5, 5], [7.5, 6, 4]], TAIL = 8
export const FAR = 8 // the first strokes are the legs on the far side
export const STROKES = [
  ...HIND, ...FORE, ...HIND, ...FORE,
  [32, 36, 20], [36, 34, 20], [32, 21, 20], [20, 24, 12], [15, 11, 8], [10, 1.5, 4], [10, 1.5, 4],
  ...Array.from({ length: TAIL }, (_, i) => [8.5 - i * 0.45, 8.05 - i * 0.45, i ? 4 : 14]),
].map((s) => s.map((v) => v * PX))
/** How far the cat travels in one stride: the rate its planted paws pass under it in the film. */
export const STRIDE = 3.2
// when each foot is down, as parts of a stride: first point of the leg, touchdown, lift-off
const DOWN = [[11, 0.246, 0.466], [15, 0.459, 0.575], [19, 0.853, 0.981], [23, 0.759, 0.825]]

/** A smooth curve through b and c. */
const curve = (a: number, b: number, c: number, d: number, u: number) => b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
const wave = new Float64Array(9)
const joints = (turn: number) => {
  for (let k = 0; k < 9; k++) { const a = Math.ceil(k / 2) * turn * Math.PI * 2; wave[k] = k % 2 ? Math.cos(a) : k ? Math.sin(a) : 1 }
  return JOINTS.map((c) => { let v = 0; for (let k = 0; k < c.length; k++) v += c[k] * wave[k]; return v * PX })
}
// where the ball and toe of each foot come down, taking the middle of its time on the ground
const PLANT = DOWN.map(([leg, from, to]) => { const mid = (from + to) / 2, p = joints(mid); return [2, 3].map((j) => p[(leg + j) * 2] + STRIDE * mid) })
const CLEAR = 9 * PX // paws in the air are carried this much higher, so that they never skim the ground
const smooth = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (10 - 15 * x + 6 * x * x) }

/** Writes the strokes' ends for a moment in the stride. */
export function pose(turn: number, out: Float32Array) {
  const now = joints(turn), at = (k: number): P => [now[k * 2], now[k * 2 + 1]]
  // a foot that is down stays exactly where it landed, and the leg above gives to suit
  DOWN.forEach(([leg, from, to], i) => {
    const mid = (from + to) / 2, u = turn + Math.round(mid - turn), hold = smooth((u - from) / 0.14 + 1) * smooth((to - u) / 0.14 + 1)
    const [ball, toe] = PLANT[i].map((x, j) => (x - STRIDE * u - now[(leg + 2 + j) * 2]) * hold), drop = (4 * PX - now[(leg + 2) * 2 + 1]) * hold + CLEAR * (1 - hold)
    now[leg * 2] += ball * 0.2; now[leg * 2 + 2] += ball * 0.65; now[leg * 2 + 3] += drop * 0.5; now[leg * 2 + 4] += ball; now[leg * 2 + 5] += drop; now[leg * 2 + 6] += toe; now[leg * 2 + 7] += (2 * PX - now[leg * 2 + 7]) * hold + CLEAR * (1 - hold)
  })
  let n = 0
  const stroke = (p: P, q: P) => { out[n++] = p[0]; out[n++] = p[1]; out[n++] = q[0]; out[n++] = q[1] }
  const leg = (top: P, k: number) => { stroke(top, at(k)); for (let j = 0; j < 3; j++) stroke(at(k + j), at(k + j + 1)) }
  const by = (p: P, x: number, y: number): P => [p[0] + x * PX, p[1] + y * PX], head = at(4), hip = by(at(0), 2, -8), shoulder = by(at(2), 2, -10)
  leg(hip, 15); leg(shoulder, 23); leg(hip, 11); leg(shoulder, 19)
  for (let j = 0; j < 4; j++) stroke(at(j), at(j + 1))
  const nose = at(5)
  stroke(by(head, 8, -6), [head[0] + (nose[0] - head[0]) * 0.82, head[1] + (nose[1] - head[1]) * 0.7]); stroke(by(head, -11, 13), by(head, -17, 39)); stroke(by(head, 9, 14), by(head, 11, 40))
  const tail = (u: number): P => { const j = Math.min(3, Math.floor(u)), q = [j - 1, j, j + 1, j + 2].map((k) => at(6 + Math.max(0, Math.min(4, k)))); return [0, 1].map((x) => curve(q[0][x], q[1][x], q[2][x], q[3][x], u - j)) as P }
  for (let j = 0; j < TAIL; j++) stroke(tail(j / 2), tail((j + 1) / 2))
}
