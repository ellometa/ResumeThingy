/**
 * A galloping cat in side view, facing +x, ground at y = 0. The joints were measured at 14 moments of one stride in
 * "Cheetahs on the Edge" by Gregory Wilson (1200 frames a second, CC BY 3.0, via Wikimedia Commons), with the legs shortened to a house cat's.
 * Each joint's x and y is one smooth repeating curve: its average, then a cosine and sine for each multiple of the stride.
 */
const JOINTS = [
  [-71.3, 5.5, 21.6, -4.9, -0.9], [107.3, 8.5, -0.2, -3, -0.4], // rump
  [-8.8, 0.9, 14.3, -3.7, 1.5], [103, 6.7, 6.5, -1.5, 2.4], // loin
  [72, -9.8, -2.2, -3, 0.7], [99.5, -2.4, 6.2, 1.1, 1.5], // chest
  [110.3, -5.8, 3.3, -2.5, -0.6], [120.3, -5.4, -0.1, 1.3, 1.5], // neck
  [132.8, -5.3, 8.4, -2.1, 1.4], [133, -7.3, -4.7, 0.1, -0.3], // head
  [155.5, -4.4, 7.4, -2, 0.6], [113.3, -8.1, -2.7, 0.9, 1.1], // muzzle
  [-101.9, 3.3, 16.7], [114.3, 5.9, -16.8], // tail, root to tip
  [-131.7, 0.3, 8.5], [111, 0.9, -11.2],
  [-161.1, -2.7, 0.5], [111.1, -4.7, -2.6],
  [-188.1, -5.6, -4.6], [116.5, -4.6, 6.1],
  [-214.2, -10.1, -11.1], [126.5, 3.8, 11.2],
]
// each foot: x and y of the ball, and the way the foot points, in degrees
const FEET = [
  [[-91.4, 78.9, 80.3, -24.2, 8.2, -4.5, -4.4], [21.8, 8, -17.2, -2.2, 4.5, 0.9, 2.2], [-83.1, 55.5, 30.2, -6.6, 9.3, -4, -2.9]], // near hind
  [[-76.3, -3.9, 118.5, 0.5, -18.8, 2.2, 5.8], [32.7, 26.2, 5.5, -7.5, 3.9, -1.8, 0.8], [-71.7, 15.1, 70.1, -2.2, -3.8, 2.2, 3.2]], // far hind
  [[75.8, -58.6, -100.8, -16.5, -13.3, -3.7, -3.3], [27.5, -10.4, 11.8, -9, 10.1, -1.5, -0.6], [-102.2, -22.4, -75.4, 8.8, -2.6, 3.4, -1.8]], // near fore
  [[67.8, -108, -4.7, -10.6, 21.7, 2.3, 3.7], [28, 1.9, 14.1, 12.7, 3.5, 1.3, -0.8], [257.9, -73.6, -20.3, -9.7, 3.4, -7.7, 2.1]], // far fore
]
type P = [number, number]
const PX = 1 / 250
// each stroke: radius at either end, and how far it melts into its neighbours
const HIND = [[26, 16, 18], [16, 10.5, 12], [10.5, 8.5, 9], [8.5, 7, 6]], FORE = [[20, 13.5, 15], [13.5, 10.5, 11], [10.5, 8.5, 9], [8.5, 7, 6]], TAIL = 8
export const FAR = 8 // the first strokes are the legs on the far side
export const STROKES = [
  ...HIND, ...FORE, ...HIND, ...FORE,
  [29, 29, 20], [29, 31, 20], [30, 20, 20], [20, 24, 12], [15, 11, 8], [10, 1.5, 4], [10, 1.5, 4],
  ...Array.from({ length: TAIL }, (_, i) => [8.5 - i * 0.45, 8.05 - i * 0.45, i ? 4 : 14]),
].map((s) => s.map((v) => v * PX))
/** How far the cat travels in one stride: the rate its planted paws pass under it in the film. */
export const STRIDE = 3.8
// when each foot is down, as parts of a stride: touchdown, lift-off
const DOWN = [[0.28, 0.42], [0.475, 0.54], [0.88, 0.945], [0.745, 0.79]]

/** A smooth curve through b and c. */
const curve = (a: number, b: number, c: number, d: number, u: number) => b + 0.5 * u * (c - a + u * (2 * a - 5 * b + 4 * c - d + u * (3 * (b - c) + d - a)))
const wave = new Float64Array(9)
const at = (turn: number, curves: number[][]) => {
  for (let k = 0; k < 9; k++) { const a = Math.ceil(k / 2) * turn * Math.PI * 2; wave[k] = k % 2 ? Math.cos(a) : k ? Math.sin(a) : 1 }
  return curves.map((c) => { let v = 0; for (let k = 0; k < c.length; k++) v += c[k] * wave[k]; return v })
}
// where each foot comes down: the average over its time on the ground
const PLANT = DOWN.map(([from, to], i) => { let x = 0; for (let k = 0; k <= 8; k++) { const t = from + ((to - from) * k) / 8; x += (at(t, FEET[i])[0] * PX + STRIDE * t) / 9 } return x })
const RAMP = 0.14 // how gently a foot settles and lifts
const HIND_BONES = [46, 58, 39], FORE_BONES = [36, 54, 26] // thigh, shin, foot; upper arm, forearm, paw
const smooth = (x: number) => { x = Math.max(0, Math.min(1, x)); return x * x * x * (10 - 15 * x + 6 * x * x) }

const soft = (x: number) => (x + Math.sqrt(x * x + 0.006)) / 2 // max(x, 0) with a rounded corner

/** Writes the strokes' ends for a moment in the stride. */
export function pose(turn: number, out: Float32Array) {
  const now = at(turn, JOINTS), joint = (k: number): P => [now[k * 2] * PX, now[k * 2 + 1] * PX]
  let n = 0
  const stroke = (p: P, q: P) => { out[n++] = p[0]; out[n++] = p[1]; out[n++] = q[0]; out[n++] = q[1] }
  const by = (p: P, x: number, y: number): P => [p[0] + x * PX, p[1] + y * PX], mix = (p: P, q: P, t: number): P => [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]
  // bones keep their length: the foot is placed first, then the knee or elbow bends to reach it from the body (knees point forward, elbows back)
  const leg = (top: P, i: number, [upper, lower, foot]: number[], bend: number) => {
    const [from, to] = DOWN[i], mid = (from + to) / 2, u = turn + Math.round(mid - turn), hold = smooth((u - from) / RAMP + 1) * smooth((to - u) / RAMP + 1)
    const [fx, fy, angle] = at(turn, FEET[i]), late = at(turn - 0.05, FEET[i])[2]
    // a foot that is down stays exactly where it landed
    const x0 = fx * PX, y0 = 4 * PX + soft(fy * PX - 4 * PX), ball: P = [x0 + (PLANT[i] - STRIDE * u - x0) * hold, y0 + (4 * PX - y0) * hold]
    const way = (deg: number, l: number): P => [Math.cos(deg * Math.PI / 180) * l * PX, Math.sin(deg * Math.PI / 180) * l * PX], back = way(angle, -foot), ankle: P = [ball[0] + back[0], ball[1] + back[1]]
    // toes trail a little behind the foot, and lie flat on the ground
    const tip = way(late + (360 * Math.round((late + 8) / 360) - 8 - late) * hold, 10), toe: P = [ball[0] + tip[0], ball[1] + tip[1]]
    top = [top[0] + (ankle[0] - top[0]) * 0.2, top[1]]
    // eased at both ends, so that no joint snaps when a leg straightens or folds up; the shoulder or hip gives way for the rest
    const reach = Math.hypot(ankle[0] - top[0], ankle[1] - top[1]), least = Math.abs(lower - upper) * PX + 0.02, most = (upper + lower) * PX * 0.99
    const d = least + soft(most - least - soft(most - reach)), x = (ankle[0] - top[0]) / reach, y = (ankle[1] - top[1]) / reach
    top = [ankle[0] - x * d, ankle[1] - y * d]
    const along = (d * d + (upper * upper - lower * lower) * PX * PX) / (2 * d), side = Math.sqrt(Math.max(0, upper * upper * PX * PX - along * along)) * bend
    // corners are cut, so that the leg flows in a curve instead of showing its bones
    const knee = mix([top[0] + x * along + y * side, top[1] + y * along - x * side], mix(top, ankle, 0.45), 0.42), heel = mix(ankle, mix(knee, ball, 0.6), bend > 0 ? 0.8 : 0.5) // the wrist hardly breaks the line of the leg
    stroke(top, knee); stroke(knee, heel); stroke(heel, ball); stroke(ball, toe)
  }
  const head = joint(4), hip = by(joint(0), 4, -18), shoulder = by(joint(2), 2, -14)
  leg(hip, 1, HIND_BONES, -1); leg(shoulder, 3, FORE_BONES, 1); leg(hip, 0, HIND_BONES, -1); leg(shoulder, 2, FORE_BONES, 1)
  for (let j = 0; j < 4; j++) stroke(joint(j), joint(j + 1))
  const nose = joint(5)
  stroke(by(head, 8, -6), [head[0] + (nose[0] - head[0]) * 0.82, head[1] + (nose[1] - head[1]) * 0.7]); stroke(by(head, -11, 13), by(head, -17, 39)); stroke(by(head, 9, 14), by(head, 11, 40))
  const tail = (u: number): P => { const j = Math.min(3, Math.floor(u)), q = [j - 1, j, j + 1, j + 2].map((k) => joint(6 + Math.max(0, Math.min(4, k)))); return [0, 1].map((x) => curve(q[0][x], q[1][x], q[2][x], q[3][x], u - j)) as P }
  for (let j = 0; j < TAIL; j++) stroke(tail(j / 2), tail((j + 1) / 2))
}
