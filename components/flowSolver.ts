// 2D Kolmogorov flow: the vorticity equation on a 2π-periodic box, forced by F·cos(n·y) and solved
// pseudo-spectrally (2/3 dealiasing, integrating-factor Heun step). Small enough to run in the browser.

const tables = new Map<number, { cos: Float64Array; sin: Float64Array; rev: Uint32Array }>()

function table(n: number) {
  let t = tables.get(n)
  if (!t) {
    const bits = Math.log2(n)
    const rev = new Uint32Array(n)
    for (let i = 0; i < n; i++) for (let b = 0; b < bits; b++) if (i & (1 << b)) rev[i] |= 1 << (bits - 1 - b)
    const cos = new Float64Array(n / 2), sin = new Float64Array(n / 2)
    for (let i = 0; i < n / 2; i++) (cos[i] = Math.cos((2 * Math.PI * i) / n)), (sin[i] = Math.sin((2 * Math.PI * i) / n))
    tables.set(n, (t = { cos, sin, rev }))
  }
  return t
}

const tr = new Float64Array(512), ti = new Float64Array(512)

/** In-place 1D FFT of n values at off, off+stride, ... Forward uses e^-i, inverse e^+i (unscaled). */
function fft1(re: Float64Array, im: Float64Array, off: number, stride: number, n: number, inverse: boolean) {
  const { cos, sin, rev } = table(n)
  for (let i = 0; i < n; i++) (tr[rev[i]] = re[off + i * stride]), (ti[rev[i]] = im[off + i * stride])
  const sign = inverse ? 1 : -1
  for (let size = 2; size <= n; size *= 2) {
    const half = size / 2, step = n / size
    for (let start = 0; start < n; start += size) {
      for (let k = 0; k < half; k++) {
        const wr = cos[k * step], wi = sign * sin[k * step]
        const a = start + k, b = a + half
        const xr = tr[b] * wr - ti[b] * wi, xi = tr[b] * wi + ti[b] * wr
        tr[b] = tr[a] - xr
        ti[b] = ti[a] - xi
        tr[a] += xr
        ti[a] += xi
      }
    }
  }
  for (let i = 0; i < n; i++) (re[off + i * stride] = tr[i]), (im[off + i * stride] = ti[i])
}

/** 2D FFT; the inverse is scaled by 1/n². */
export function fft2(re: Float64Array, im: Float64Array, n: number, inverse: boolean) {
  for (let r = 0; r < n; r++) fft1(re, im, r * n, 1, n, inverse)
  for (let c = 0; c < n; c++) fft1(re, im, c, n, n, inverse)
  if (inverse) for (let i = 0; i < n * n; i++) (re[i] /= n * n), (im[i] /= n * n)
}

const wave = (j: number, n: number) => (j < n / 2 ? j : j - n)

export class Flow {
  readonly n: number
  readonly nu: number
  readonly drag: number
  readonly force: number
  readonly wavenumber: number
  re: Float64Array
  im: Float64Array
  private k2: Float64Array
  private mask: Uint8Array
  private a: [Float64Array, Float64Array, Float64Array, Float64Array, Float64Array, Float64Array]
  private r0: [Float64Array, Float64Array]
  private r1: [Float64Array, Float64Array]
  private w1: [Float64Array, Float64Array]
  time = 0

  /** n: grid size (power of two). nu: viscosity. drag: large-scale friction. wavenumber: forcing cos(wavenumber·y). */
  constructor(n = 64, nu = 0.002, drag = 0.05, force = 0.4, wavenumber = 4) {
    this.n = n
    this.nu = nu
    this.drag = drag
    this.force = force
    this.wavenumber = wavenumber
    const size = n * n
    const mk = () => new Float64Array(size)
    this.re = mk()
    this.im = mk()
    this.a = [mk(), mk(), mk(), mk(), mk(), mk()]
    this.r0 = [mk(), mk()]
    this.r1 = [mk(), mk()]
    this.w1 = [mk(), mk()]
    this.k2 = mk()
    this.mask = new Uint8Array(size)
    for (let jy = 0; jy < n; jy++) {
      for (let jx = 0; jx < n; jx++) {
        const kx = wave(jx, n), ky = wave(jy, n)
        this.k2[jy * n + jx] = kx * kx + ky * ky
        this.mask[jy * n + jx] = Math.abs(kx) <= n / 3 && Math.abs(ky) <= n / 3 ? 1 : 0
      }
    }
    // a few random large eddies to start from
    let seed = 7
    const rand = () => ((seed = (seed * 16807) % 2147483647) / 2147483647) - 0.5
    for (let jy = 0; jy < n; jy++) {
      for (let jx = 0; jx < n; jx++) {
        const i = jy * n + jx
        if (this.mask[i] && this.k2[i] > 0 && this.k2[i] < 100) (this.re[i] = rand() * 0.5 * n), (this.im[i] = rand() * 0.5 * n)
      }
    }
    this.hermitian()
  }

  /** Makes the spectrum belong to a real field again (w(-k) = conj(w(k))). */
  private hermitian() {
    const n = this.n
    for (let jy = 0; jy < n; jy++) {
      for (let jx = 0; jx < n; jx++) {
        const i = jy * n + jx, j = ((n - jy) % n) * n + ((n - jx) % n)
        if (i < j) (this.re[j] = this.re[i]), (this.im[j] = -this.im[i])
        else if (i === j) this.im[i] = 0
      }
    }
  }

  /** out = -u·∇w + F, from the spectrum (wr, wi) */
  private rhs(wr: Float64Array, wi: Float64Array, out: [Float64Array, Float64Array]) {
    const n = this.n, [ar, ai, br, bi, nr, ni] = this.a
    for (let jy = 0; jy < n; jy++) {
      for (let jx = 0; jx < n; jx++) {
        const i = jy * n + jx, kx = wave(jx, n), ky = wave(jy, n)
        const inv = this.k2[i] > 0 ? -1 / this.k2[i] : 0 // psi = -w / k²
        const pr = wr[i] * inv, pi = wi[i] * inv
        // pack u + i·v and wx + i·wy into one complex transform each
        ar[i] = -ky * pi + kx * pr
        ai[i] = ky * pr + kx * pi
        br[i] = -kx * wi[i] - ky * wr[i]
        bi[i] = kx * wr[i] - ky * wi[i]
      }
    }
    fft2(ar, ai, n, true)
    fft2(br, bi, n, true)
    for (let i = 0; i < n * n; i++) (nr[i] = ar[i] * br[i] + ai[i] * bi[i]), (ni[i] = 0)
    fft2(nr, ni, n, false)
    for (let i = 0; i < n * n; i++) {
      out[0][i] = this.mask[i] ? -nr[i] : 0
      out[1][i] = this.mask[i] ? -ni[i] : 0
    }
    const f = (this.force * n * n) / 2
    out[0][this.wavenumber * n] += f
    out[0][(n - this.wavenumber) * n] += f
  }

  step(dt: number) {
    const size = this.n * this.n
    const { re, im, r0, r1, w1 } = this
    this.rhs(re, im, r0)
    const e = new Float64Array(size)
    for (let i = 0; i < size; i++) {
      e[i] = Math.exp(-(this.nu * this.k2[i] + this.drag) * dt)
      w1[0][i] = e[i] * (re[i] + dt * r0[0][i])
      w1[1][i] = e[i] * (im[i] + dt * r0[1][i])
    }
    this.rhs(w1[0], w1[1], r1)
    for (let i = 0; i < size; i++) {
      re[i] = e[i] * re[i] + 0.5 * dt * (e[i] * r0[0][i] + r1[0][i])
      im[i] = e[i] * im[i] + 0.5 * dt * (e[i] * r0[1][i] + r1[1][i])
    }
    this.time += dt
  }

  /** Vorticity on an m x m grid (m >= n), by padding the spectrum with zeros. */
  vorticity(m: number, out: Float64Array, scratchRe: Float64Array, scratchIm: Float64Array) {
    const n = this.n
    scratchRe.fill(0)
    scratchIm.fill(0)
    for (let jy = 0; jy < n; jy++) {
      for (let jx = 0; jx < n; jx++) {
        if (!this.mask[jy * n + jx]) continue
        const ty = jy < n / 2 ? jy : m - (n - jy), tx = jx < n / 2 ? jx : m - (n - jx)
        scratchRe[ty * m + tx] = this.re[jy * n + jx] / (n * n)
        scratchIm[ty * m + tx] = this.im[jy * n + jx] / (n * n)
      }
    }
    fft2(scratchRe, scratchIm, m, true)
    for (let i = 0; i < m * m; i++) out[i] = scratchRe[i] * m * m
  }
}
