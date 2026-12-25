/** Real constellations: right ascension (hours) and declination (degrees), J2000. Leo and Lynx are here because they are cats. */
type Chart = { at: [number, number]; size: number; stars: [number, number, number][]; lines: [number, number][]; small?: boolean }
// `at` is the place on screen (x as a share of the half width), third star value is brightness
export const CHARTS: Chart[] = [
  { at: [0.50, 0.40], size: 0.50, small: true, stars: [[10.139, 11.97, 1], [10.122, 16.76, 0.5], [10.333, 19.84, 0.85], [10.278, 23.42, 0.5], [9.879, 26.01, 0.5], [9.764, 23.77, 0.6], [11.235, 20.52, 0.7], [11.237, 15.43, 0.55], [11.818, 14.57, 0.85]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [2, 6], [6, 8], [8, 7], [7, 0], [6, 7]] },
  { at: [0.88, -0.10], size: 0.44, stars: [[5.919, 7.41, 1], [5.419, 6.35, 0.75], [5.679, -1.94, 0.75], [5.604, -1.2, 0.75], [5.533, -0.3, 0.7], [5.796, -9.67, 0.7], [5.242, -8.2, 1], [5.585, 9.93, 0.45]], lines: [[0, 1], [0, 2], [1, 4], [2, 3], [3, 4], [2, 5], [4, 6], [5, 6], [0, 7], [1, 7]] },
  { at: [0.02, 0.72], size: 0.44, small: true, stars: [[11.062, 61.75, 0.9], [11.031, 56.38, 0.75], [11.897, 53.69, 0.75], [12.257, 57.03, 0.55], [12.9, 55.96, 0.9], [13.399, 54.93, 0.8], [13.792, 49.31, 0.85]], lines: [[0, 1], [1, 2], [2, 3], [3, 0], [3, 4], [4, 5], [5, 6]] },
  { at: [0.86, 0.80], size: 0.24, small: true, stars: [[0.153, 59.15, 0.75], [0.675, 56.54, 0.8], [0.945, 60.72, 0.85], [1.43, 60.24, 0.7], [1.907, 63.67, 0.55]], lines: [[0, 1], [1, 2], [2, 3], [3, 4]] },
  { at: [-0.70, 0.76], size: 0.32, stars: [[20.69, 45.28, 1], [20.371, 40.26, 0.8], [20.77, 33.97, 0.7], [19.75, 45.13, 0.65], [19.512, 27.96, 0.65], [19.938, 35.08, 0.45]], lines: [[0, 1], [1, 5], [5, 4], [3, 1], [1, 2]] },
  { at: [0.06, -0.62], size: 0.40, stars: [[9.351, 34.39, 0.7], [9.314, 36.8, 0.5], [8.38, 43.19, 0.55], [7.445, 49.21, 0.5], [6.955, 58.42, 0.5], [6.327, 59.01, 0.5]], lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 5]] },
]
/** Flattens a chart onto the page, centred, with its longer side `size` either way. East is left, as in the sky. */
export function plot({ stars, size }: Chart) {
  const rad = Math.PI / 180, mean = (k: number) => stars.reduce((a, s) => a + s[k], 0) / stars.length, a0 = mean(0) * 15 * rad, d0 = mean(1) * rad
  const p = stars.map(([h, dec]) => { const a = h * 15 * rad - a0, d = dec * rad, c = Math.sin(d0) * Math.sin(d) + Math.cos(d0) * Math.cos(d) * Math.cos(a); return [(-Math.cos(d) * Math.sin(a)) / c, (Math.cos(d0) * Math.sin(d) - Math.sin(d0) * Math.cos(d) * Math.cos(a)) / c] })
  const lo = [0, 1].map((k) => Math.min(...p.map((q) => q[k]))), hi = [0, 1].map((k) => Math.max(...p.map((q) => q[k]))), s = size / Math.max(hi[0] - lo[0], hi[1] - lo[1])
  return p.map((q) => [(q[0] - (lo[0] + hi[0]) / 2) * s, (q[1] - (lo[1] + hi[1]) / 2) * s])
}
