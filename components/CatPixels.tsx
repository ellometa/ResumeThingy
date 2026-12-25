"use client"

import { useEffect, useRef } from "react"
import { loadSprites, type Sprite } from "./catSprites"

// A photo rebuilt from thousands of dots. Near the pointer, each K x K patch of dots
// flies together into one outlined pixel cat; away from it the dots drift back home.

const SPACING = 3.8 // css px between dots
// magenta, cyan, violet, coral, mint and gold, picked from the rainbow hero
const RAINBOW = [[0.27, 0.56, 1], [1, 0.8, 0.28], [0.27, 0.56, 1], [1, 0.8, 0.28], [0.27, 0.56, 1], [1, 0.8, 0.28]]
const STRIDE = 15 // floats per dot: home xy, base rgb+size, target xy+delay+cat, paint rgb+kind, id

// All motion runs on the GPU. Each dot carries its resting look and its place in its cat once;
// per frame only the few dozen cats upload their state (position, wakefulness) in a tiny texture.
const VERT = `
attribute vec2 home;
attribute vec4 look; // base rgb, size
attribute vec4 aim;  // offset in the cat, delay, cat index (-1: none)
attribute vec4 coat; // paint rgb, kind (0 scenery, 1 filler, 2 lead)
attribute float id;
uniform sampler2D cats; // per cat: x, y, awake, pixel
uniform float catCount, pass, spot, reach, intro, dpr;
uniform vec2 res, pointer;
varying vec2 vShape;
varying vec3 vColour;
void main() {
  vec2 p = home;
  if (intro > 0.0) {
    // sin() of a big argument is unreliable on phone GPUs, so only small numbers reach it
    float turn = fract(id * 0.6180339) * 6.2831853, far = 0.35 + 0.65 * fract(id * 0.7548777);
    p += vec2(cos(turn), sin(turn)) * far * 260.0 * intro * intro;
  }
  float size = look.w, square = 0.0;
  vec3 col = look.rgb;
  vec4 cat = vec4(0.0);
  if (aim.w >= 0.0) cat = texture2D(cats, vec2((aim.w + 0.5) / catCount, 0.5));
  bool live = cat.z > 0.001;
  if (live) {
    float t = smoothstep(aim.z, aim.z + 0.65, cat.z);
    if (coat.w < 0.5) size *= 1.0 - t;
    else {
      float swirl = sin(t * 3.14159) * (aim.z - 0.17) * 40.0;
      p += (cat.xy + aim.xy - p) * t + vec2(swirl, -swirl);
      if (coat.w > 1.5) {
        size += (cat.w + 0.7 - size) * t;
        square = smoothstep(0.45, 0.9, t);
        col = mix(col, coat.rgb, square);
      } else size *= 1.0 - smoothstep(0.5, 1.0, t);
    }
  } else if (spot > 0.001) {
    // what the cats have not claimed streaks away from the pointer and thins out
    vec2 d = p - pointer;
    float dist = max(length(d), 0.0001);
    float n = spot * (1.0 - smoothstep(reach * 0.8, reach * 1.7, dist));
    p += d / dist * n * 16.0;
    size *= 1.0 - 0.7 * n;
  }
  // pass 0 draws everything but formed cat pixels; pass 1 draws those on top
  bool formed = coat.w > 1.5 && live;
  if (pass < 0.5 ? formed : !formed) size = 0.0;
  vShape = vec2(size * dpr, square);
  vColour = min(col, 1.0);
  gl_PointSize = size * dpr;
  gl_Position = vec4(p.x / res.x * 2.0 - 1.0, 1.0 - p.y / res.y * 2.0, 0.0, 1.0);
  // some GPUs still draw a 1px speck for a zero-sized point, so move those off screen
  if (size < 0.5) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`

const FRAG = `
precision mediump float;
varying vec2 vShape;
varying vec3 vColour;
void main() {
  float edge = 1.2 / max(vShape.x, 1.0);
  float disc = 1.0 - smoothstep(0.5 - edge, 0.5, length(gl_PointCoord - 0.5));
  float a = mix(disc, 1.0, vShape.y);
  gl_FragColor = vec4(vColour * a, a);
}`

const ramp = (from: number, to: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)))
  return t * t * (3 - 2 * t)
}
const rgbOf = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)


const BLUE = [0.15, 0.47, 0.95], YELLOW = [1, 0.8, 0.28]
const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** Re-tints a colour onto a blue / yellow pair: warm and green hues go yellow, cool and violet go blue, pink goes yellow. Brightness and whiteness are kept. */
function duo(r: number, g: number, b: number): [number, number, number] {
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn
  if (mx <= 0) return [0, 0, 0]
  let h = d === 0 ? 0 : mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4
  h = (h * 60 + 360) % 360
  const toBlue = smooth(150, 210, h) * (1 - smooth(290, 330, h))
  const tint = [0, 1, 2].map((i) => YELLOW[i] + (BLUE[i] - YELLOW[i]) * toBlue)
  const k = (mx / Math.max(...tint)) * (1 - 0.42 * toBlue) // the blues sit deeper, like the night sky behind the page
  const keep = (1 - Math.min(1, (d / mx) * 1.6)) * (1 - 0.15 * toBlue)
  return [0, 1, 2].map((i) => tint[i] * k * (1 - keep) + mx * keep) as [number, number, number]
}

type Cat = {
  x: number; y: number; tone: number; r: number; g: number; b: number; coat: number; pixel: number; index: number
  awake: number; ox: number; oy: number; vx: number; vy: number; seed: number
}

/** The colour a patch is most known for: bright subject pixels count most, then the hue is pushed to full saturation. */
function vivid(members: Int32Array, mLen: number, dR: Float32Array, dG: Float32Array, dB: Float32Array, dSub: Float32Array, retint = true): [number, number, number] {
  let w = 0, sr = 0, sg = 0, sb = 0
  for (let i = 0; i < mLen; i++) {
    const idx = members[i]
    const r = dR[idx], g = dG[idx], b = dB[idx]
    const mx = r > g ? (r > b ? r : b) : (g > b ? g : b)
    const weight = dSub[idx] * (mx * mx * mx + 0.002)
    w += weight
    sr += r * weight
    sg += g * weight
    sb += b * weight
  }
  const ar = w > 0 ? sr / w : 0
  const ag = w > 0 ? sg / w : 0
  const ab = w > 0 ? sb / w : 0
  const top = Math.max(ar, ag, ab, 0.001)
  const nr = ar / top, ng = ag / top, nb = ab / top
  const mid = (nr + ng + nb) / 3
  const out = [
    Math.min(1, Math.max(0, mid + (nr - mid) * 1.8)),
    Math.min(1, Math.max(0, mid + (ng - mid) * 1.8)),
    Math.min(1, Math.max(0, mid + (nb - mid) * 1.8)),
  ] as [number, number, number]
  return retint ? duo(...out) : out
}
type Props = { src: string; alt: string; className: string; focus: [number, number]; zoom?: number; gamma?: number; native?: boolean; vignette?: [number, number]; cutout?: boolean | number; introMs?: number; original?: boolean }

export default function CatPixels({ src, alt, className, focus, zoom = 1, gamma = 1.15, native = false, vignette = [0.37, 0.52], cutout = false, introMs = 1100, original = false }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  const [fx, fy] = focus

  useEffect(() => {
    const holder = box.current!
    const canvas = ref.current!
    const gl = canvas.getContext("webgl", {
      premultipliedAlpha: true,
      // dots are round in the shader and nothing is depth tested, so multisampled colour and depth buffers
      // (about four times the canvas memory each) would only cost memory
      antialias: false,
      depth: false,
      stencil: false,
    })
    if (!gl) {
      holder.style.background = `url(${src}) center / cover`
      return
    }
    const root = document.documentElement
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches

    const prog = gl.createProgram()!
    for (const [type, code] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, FRAG]] as const) {
      const shader = gl.createShader(type)!
      gl.shaderSource(shader, code)
      gl.compileShader(shader)
      gl.attachShader(prog, shader)
    }
    gl.linkProgram(prog)
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return console.error(gl.getProgramInfoLog(prog))
    gl.useProgram(prog)
    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA)

    if (!gl.getExtension("OES_texture_float") || !gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS)) {
      holder.style.background = `url(${src}) center / cover`
      return
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    for (const [name, size, offset] of [["home", 2, 0], ["look", 4, 2], ["aim", 4, 6], ["coat", 4, 10], ["id", 1, 14]] as const) {
      const at = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, offset * 4)
    }
    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE)
    const uni = (name: string) => gl.getUniformLocation(prog, name)
    const uRes = uni("res"), uDpr = uni("dpr"), uCount = uni("catCount"), uPass = uni("pass")
    const uSpot = uni("spot"), uReach = uni("reach"), uIntro = uni("intro"), uPointer = uni("pointer")
    const accent = rgbOf(getComputedStyle(root).getPropertyValue("--accent").trim() || "#6fd3ff")

    let cols = 0, rows = 0, step = 0, unit = 0, pad = 0, cw = 0, ch = 0, k = 0, chosen = 0
    let intro = 0 // 1 → 0 while the picture assembles on first load, over about a second whatever the frame rate
    let introAt = 0
    // render quality: 0 is the full render; only a run of slow frames steps it down
    let tier = 0
    let slow = 0, wasBusy = false, prevDraw = 0, hadAwake = true, needsDraw = true
    let rectCache: DOMRect | null = null, rectAt = 0, rectDirty = true
    let dotLen = 0
    let dX = new Float32Array(0), dY = new Float32Array(0), dTone = new Float32Array(0), dMask = new Float32Array(0), dSub = new Float32Array(0)
    let dR = new Float32Array(0), dG = new Float32Array(0), dB = new Float32Array(0)
    let dPR = new Float32Array(0), dPG = new Float32Array(0), dPB = new Float32Array(0)
    let dTX = new Float32Array(0), dTY = new Float32Array(0), dDelay = new Float32Array(0)
    let dCat = new Int32Array(0), dCode = new Uint8Array(0), dEdge = new Uint8Array(0)
    let cats: Cat[] = []
    let sprites: Sprite[][] = []
    let catData = new Float32Array(4)
    let firstLead = 0, total = 0 // dots on the GPU: visible ones first, formed-cat pixels last
    let uploaded = ""
    let frame = 0
    let last = 0
    let visible = true
    let spot = 0 // 0 → 1 while the pointer is over the picture
    let pointer = { x: -1e5, y: -1e5 }
    const image = new Image()

    const setting = (name: string, fallback: number) => Number(root.dataset[name]) || fallback

    /** Cuts the dots into k x k patches and gives every dot its place in that patch's cat. */
    const group = () => {
      chosen = setting("cluster", 12)
      // cats always keep 24 x 24 pixels; smaller sizes come from a finer dot grid (see build)
      k = Math.max(24, chosen)
      cats = []
      dCat.fill(-1)
      dCode.fill(0)
      dEdge.fill(0)
      const mLen = k * k
      const members = new Int32Array(mLen)
      const pixels: number[] = []
      for (let cj = Math.floor((rows % k) / 2); cj + k <= rows; cj += k) {
        for (let ci = Math.floor((cols % k) / 2); ci + k <= cols; ci += k) {
          let mIdx = 0, maskSum = 0, toneSum = 0
          for (let j = 0; j < k; j++) {
            const rowOff = (cj + j) * cols + ci
            for (let i = 0; i < k; i++) {
              const idx = rowOff + i
              members[mIdx++] = idx
              maskSum += dMask[idx]
              toneSum += dTone[idx]
            }
          }
          // patches that are mostly empty sky stay as plain dots
          if (maskSum / mLen < 0.4) continue
          const seed = Math.random()
          // pose and coat follow the grid, so neighbouring cats never match
          const column = Math.floor(ci / k)
          const line = Math.floor(cj / k)
          const coat = (column * 2 + line * 3) % sprites.length
          const set = sprites[coat]
          const sprite = set[(column + line * 2) % set.length]
          const sn = sprite.n
          const n = sn
          const side = k * unit * 1.3
          const [vr, vg, vb] = vivid(members, mLen, dR, dG, dB, dSub, !original)
          const firstIdx = members[0], lastIdx = members[mLen - 1]
          const catIndex = cats.length
          const cat: Cat = {
            x: (dX[firstIdx] + dX[lastIdx]) / 2,
            y: (dY[firstIdx] + dY[lastIdx]) / 2,
            tone: toneSum / mLen,
            r: vr, g: vg, b: vb,
            coat,
            pixel: side / n,
            index: catIndex,
            awake: 0, ox: 0, oy: 0, vx: 0, vy: 0, seed,
          }
          const flip = Math.random() > 0.5
          const at = (u: number, v: number) => sprite.cells[Math.floor(((v + 0.5) * sn) / n) * sn + Math.floor((((flip ? n - 1 - u : u) + 0.5) * sn) / n)]
          // every dot starts as scenery (0 stays put) or filler (1 melts into the cat)
          for (let m = 0; m < mLen; m++) {
            const idx = members[m]
            const u = Math.floor((((m % k) + 0.5) * n) / k)
            const v = Math.floor(((Math.floor(m / k) + 0.5) * n) / k)
            dCat[idx] = catIndex
            dCode[idx] = at(u, v) ? 1 : 0
            dDelay[idx] = Math.random() * 0.35
            dTX[idx] = ((u + 0.5) / n - 0.5) * side
            dTY[idx] = ((v + 0.5) / n - 0.5) * side
          }
          // then each cat pixel claims its own dot, in reading order so neighbours travel together
          pixels.length = 0
          for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (at(u, v)) pixels.push((v << 8) | u)
          for (let p = 0; p < pixels.length; p++) {
            const packed = pixels[p]
            const u = packed & 255, v = packed >> 8
            const idx = members[Math.floor((p * mLen) / pixels.length)]
            const col = at(u, v)!
            dCode[idx] = 2
            dPR[idx] = col[0]; dPG[idx] = col[1]; dPB[idx] = col[2]
            dEdge[idx] = col === sprite.outline ? 1 : 0
            dTX[idx] = ((u + 0.5) / n - 0.5) * side
            dTY[idx] = ((v + 0.5) / n - 0.5) * side
          }
          cats.push(cat)
        }
      }
      catData = new Float32Array(Math.max(1, cats.length) * 4)
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, Math.max(1, cats.length), 1, 0, gl.RGBA, gl.FLOAT, catData)
      hadAwake = true
    }

    const build = (assemble: boolean) => {
      const w = holder.clientWidth
      const h = holder.clientHeight
      if (!w || !h || !image.width) return
      const fine = Math.min(1, setting("cluster", 12) / 24)
      cols = Math.min([168 / fine, 300, 190][tier], Math.round(w / ((w < 480 ? 2.6 : SPACING) * fine)))
      rows = Math.round((cols * h) / w)
      step = w / cols
      // cats keep their size however coarse the dot grid is
      unit = Math.min(step, SPACING * fine * 1.4)
      // the canvas overhangs the photo so wandering cats are not cut off
      pad = Math.round(w * [0.22, 0.16, 0.12][tier])
      cw = w + pad * 2
      ch = h + pad * 2
      const dpr = Math.min(devicePixelRatio || 1, [1.5, 1.25, 1][tier])
      canvas.style.inset = `${-pad}px`
      canvas.style.width = `${cw}px`
      canvas.style.height = `${ch}px`
      canvas.width = Math.round(cw * dpr)
      canvas.height = Math.round(ch * dpr)
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, cw, ch)
      gl.uniform1f(uDpr, dpr)

      const sample = document.createElement("canvas")
      sample.width = cols
      sample.height = rows
      const ctx = sample.getContext("2d", { willReadFrequently: true })!
      const s = Math.max(cols / image.width, rows / image.height) * zoom
      ctx.drawImage(image, (cols - image.width * s) * fx, (rows - image.height * s) * fy, image.width * s, image.height * s)
      const rgb = ctx.getImageData(0, 0, cols, rows).data
      const len = cols * rows
      const lum = new Float32Array(len)
      for (let i = 0; i < len; i++) lum[i] = (0.299 * rgb[i * 4] + 0.587 * rgb[i * 4 + 1] + 0.114 * rgb[i * 4 + 2]) / 255

      // stretch each photo to its own darkest and brightest points so dim shots stay readable
      const r0 = Math.floor(rows * 0.2), r1 = Math.ceil(rows * 0.8)
      const c0 = Math.floor(cols * 0.2), c1 = Math.ceil(cols * 0.8)
      const middle = new Float32Array(Math.max(1, (r1 - r0) * (c1 - c0)))
      let mi = 0
      for (let j = r0; j < r1; j++) for (let i = c0; i < c1; i++) middle[mi++] = lum[j * cols + i]
      const mView = mi === middle.length ? middle : middle.subarray(0, mi)
      mView.sort()
      const low = mView[Math.floor(mi * 0.03)]
      const span = Math.max(0.2, mView[Math.floor(mi * 0.985)] - low)
      for (let i = 0; i < len; i++) {
        const v = (lum[i] - low) / span
        lum[i] = v < 0 ? 0 : v > 1 ? 1 : v
      }

      // cut the subject out of its backdrop: dark cells reachable from the picture's edge are backdrop
      const sub = new Float32Array(len).fill(1)
      if (cutout) {
        // a number sets how dark counts as backdrop, for pictures already masked to pure black
        const limit = cutout === true ? 52 : cutout
        const dark = (i: number) => Math.max(rgb[i * 4], rgb[i * 4 + 1], rgb[i * 4 + 2]) < limit
        const back = new Uint8Array(len)
        const queue = new Int32Array(len)
        let qHead = 0, qTail = 0
        const push = (i: number) => { if (!back[i] && dark(i)) { back[i] = 1; queue[qTail++] = i } }
        for (let i = 0; i < cols; i++) { push(i); push((rows - 1) * cols + i) }
        for (let j = 0; j < rows; j++) { push(j * cols); push(j * cols + cols - 1) }
        while (qHead < qTail) {
          const i = queue[qHead++], x = i % cols, y = (i / cols) | 0
          if (x > 0) push(i - 1)
          if (x < cols - 1) push(i + 1)
          if (y > 0) push(i - cols)
          if (y < rows - 1) push(i + cols)
        }
        let keep = new Float32Array(len)
        for (let i = 0; i < len; i++) keep[i] = 1 - back[i]
        // keep a rim of fur around the cut, then soften the edge
        let nextBuf = new Float32Array(len)
        for (let pass = 0; pass < 3; pass++) {
          nextBuf.set(keep)
          for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) {
            const at = j * cols + i
            if (!keep[at]) nextBuf[at] = Math.max(keep[at - 1], keep[at + 1], keep[at - cols], keep[at + cols])
          }
          const tmp = keep; keep = nextBuf; nextBuf = tmp
        }
        for (let j = 0; j < rows; j++) {
          const v0 = Math.max(0, j - 1), v1 = Math.min(rows - 1, j + 1)
          for (let i = 0; i < cols; i++) {
            const u0 = Math.max(0, i - 1), u1 = Math.min(cols - 1, i + 1)
            let t = 0, c = 0
            for (let v = v0; v <= v1; v++) for (let u = u0; u <= u1; u++) { t += keep[v * cols + u]; c++ }
            sub[j * cols + i] = t / c
          }
        }
      }

      if (dotLen !== len) {
        dotLen = len
        dX = new Float32Array(len); dY = new Float32Array(len); dTone = new Float32Array(len); dMask = new Float32Array(len); dSub = new Float32Array(len)
        dR = new Float32Array(len); dG = new Float32Array(len); dB = new Float32Array(len)
        dPR = new Float32Array(len); dPG = new Float32Array(len); dPB = new Float32Array(len)
        dTX = new Float32Array(len); dTY = new Float32Array(len); dDelay = new Float32Array(len)
        dCat = new Int32Array(len); dCode = new Uint8Array(len); dEdge = new Uint8Array(len)
      }
      const [vigA, vigB] = vignette
      for (let j = 0; j < rows; j++) {
        const yPos = pad + (j + 0.5) * step
        const dy = (j + 0.5) / rows - 0.5
        const v0 = Math.max(0, j - 2), v1 = Math.min(rows - 1, j + 2)
        for (let i = 0; i < cols; i++) {
          const at = j * cols + i
          // unsharp mask against the 5x5 neighbourhood keeps eyes and whiskers crisp
          let sum = 0, n = 0
          const u0 = Math.max(0, i - 2), u1 = Math.min(cols - 1, i + 2)
          for (let v = v0; v <= v1; v++) {
            const rOff = v * cols
            for (let u = u0; u <= u1; u++) { sum += lum[rOff + u]; n++ }
          }
          const sharp = Math.min(1, Math.max(0, lum[at] + (lum[at] - sum / n) * 1.3))
          const sAt = sub[at]
          dX[at] = pad + (i + 0.5) * step
          dY[at] = yPos
          dTone[at] = sharp ** gamma
          dMask[at] = (1 - ramp(vigA, vigB, Math.hypot((i + 0.5) / cols - 0.5, dy))) * sAt
          dSub[at] = sAt
          dR[at] = rgb[at * 4] / 255
          dG[at] = rgb[at * 4 + 1] / 255
          dB[at] = rgb[at * 4 + 2] / 255
        }
      }
      if (sprites.length) group()
      upload()
      intro = assemble && !calm ? 1 : 0
      introAt = 0
      wake()
    }

    /** Writes every dot's fixed attributes to the GPU. Runs when the picture, grouping or colour changes. */
    const upload = () => {
      const colour = root.dataset.colour || "real"
      uploaded = `${colour}${native}`
      const order = new Int32Array(dotLen)
      let plainCnt = 0, leadCnt = 0
      for (let i = 0; i < dotLen; i++) {
        if (dCode[i] === 2 && dCat[i] >= 0) leadCnt++
        else if (dMask[i] >= 0.06) order[plainCnt++] = i
      }
      firstLead = plainCnt
      total = plainCnt + leadCnt
      let wLead = plainCnt
      for (let i = 0; i < dotLen; i++) {
        if (dCode[i] === 2 && dCat[i] >= 0) order[wLead++] = i
      }

      // average brightness of each cat's body (outline excluded); the very dark ones get a rim in their own hue
      const bodySum = new Float32Array(cats.length)
      const bodyCnt = new Uint16Array(cats.length)
      for (let slot = firstLead; slot < total; slot++) {
        const i = order[slot]
        if (dEdge[i]) continue
        const c = cats[dCat[i]]
        const lum = 0.3 * dPR[i] + 0.59 * dPG[i] + 0.11 * dPB[i]
        let pr: number, pg: number, pb: number
        if (colour === "coats") {
          const hue = RAINBOW[c.coat % RAINBOW.length]
          const shade = 0.22 + lum * 1.05
          const shine = Math.max(0, lum - 0.72) * 1.6
          pr = hue[0] * shade + shine; pg = hue[1] * shade + shine; pb = hue[2] * shade + shine
        } else if (colour === "real") {
          const k3 = 0.45 + lum * 0.95
          const shine = Math.max(0, lum - 0.75) * 1.4
          pr = c.r * k3 + shine; pg = c.g * k3 + shine; pb = c.b * k3 + shine
        } else {
          const k3 = 0.3 + lum * 0.9
          pr = accent[0] * k3; pg = accent[1] * k3; pb = accent[2] * k3
        }
        bodySum[c.index] += 0.2126 * pr + 0.7152 * pg + 0.0722 * pb
        bodyCnt[c.index]++
      }
      const isDark = new Uint8Array(cats.length)
      for (let i = 0; i < cats.length; i++) if (bodyCnt[i] && bodySum[i] / bodyCnt[i] < 0.3) isDark[i] = 1

      const data = new Float32Array(total * STRIDE)
      const isRealOrNative = colour === "real" || native
      for (let slot = 0; slot < total; slot++) {
        const i = order[slot]
        const ci = dCat[i]
        const c = ci >= 0 ? cats[ci] : null
        const mask = dMask[i], tone = dTone[i]
        const size = mask < 0.06 ? 0
          : isRealOrNative ? step * 1.5 * mask * (0.85 + 0.15 * tone) * (original ? 1 : 0.8 + 0.2 * Math.min(1, 2 * (0.3 * dR[i] + 0.59 * dG[i] + 0.11 * dB[i]) ** 0.6))
          : step * 1.4 * Math.sqrt(tone) * mask
        let r: number, g: number, b: number
        if (isRealOrNative) {
          // lift the mid-tones so the dots read as bright as the photo they came from
          let lr = dR[i] ** 0.7 * 1.3, lg = dG[i] ** 0.7 * 1.3, lb = dB[i] ** 0.7 * 1.3
          if (original) { r = lr; g = lg; b = lb } else {
            // deepen the shadows, keep the highlights, and break the flat areas up with grain
            const l = 0.3 * lr + 0.59 * lg + 0.11 * lb
            const curve = Math.min(1, Math.max(0, (l - 0.04) / 0.96)) ** 1.12 * 1.3
            const grain = 1 + (((Math.sin(i * 12.9898) * 43758.5453) % 1 + 1) % 1 - 0.5) * 0.16
            const f = (l > 0.001 ? curve / l : 0) * grain
            ;[r, g, b] = duo(lr * f, lg * f, lb * f)
          }
        } else {
          const glow = 0.42 + 0.58 * tone
          const white = Math.max(0, tone - 0.7) * 2.2
          r = accent[0] * glow + white * 0.55
          g = accent[1] * glow + white * 0.2
          b = accent[2] * glow
        }
        let pr = 0, pg = 0, pb = 0
        if (dCode[i] === 2 && c !== null) {
          if (dEdge[i] && isDark[c.index]) {
            if (colour === "coats") {
              const hue = RAINBOW[c.coat % RAINBOW.length]
              pr = hue[0]; pg = hue[1]; pb = hue[2]
            } else if (colour === "real") {
              pr = c.r; pg = c.g; pb = c.b
            } else {
              pr = accent[0]; pg = accent[1]; pb = accent[2]
            }
          } else {
            const lum = 0.3 * dPR[i] + 0.59 * dPG[i] + 0.11 * dPB[i]
            if (colour === "coats") {
              const hue = RAINBOW[c.coat % RAINBOW.length]
              const shade = 0.22 + lum * 1.05
              const shine = Math.max(0, lum - 0.72) * 1.6
              pr = hue[0] * shade + shine; pg = hue[1] * shade + shine; pb = hue[2] * shade + shine
            } else if (colour === "real") {
              const k3 = 0.45 + lum * 0.95
              const shine = Math.max(0, lum - 0.75) * 1.4
              pr = c.r * k3 + shine; pg = c.g * k3 + shine; pb = c.b * k3 + shine
            } else {
              const k3 = 0.3 + lum * 0.9
              pr = accent[0] * k3; pg = accent[1] * k3; pb = accent[2] * k3
            }
          }
        }
        const kind = ci < 0 ? 0 : dCode[i]
        const off = slot * STRIDE
        data[off] = dX[i]; data[off + 1] = dY[i]
        data[off + 2] = r; data[off + 3] = g; data[off + 4] = b; data[off + 5] = size
        data[off + 6] = dTX[i]; data[off + 7] = dTY[i]; data[off + 8] = dDelay[i]; data[off + 9] = ci
        data[off + 10] = pr; data[off + 11] = pg; data[off + 12] = pb; data[off + 13] = kind
        data[off + 14] = i
      }
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
      needsDraw = true
    }

    const draw = (time: number) => {
      frame = 0
      // offscreen canvases do nothing, and 120 Hz screens are held to 60 draws a second
      if (!visible) return
      if (time - last < 15) return wake()
      // frames that stay slow while things move mean the GPU is struggling: drop one quality step
      if (wasBusy && prevDraw) slow = time - prevDraw > 34 ? slow + 1 : Math.max(0, slow - 1)
      prevDraw = time
      if (slow > 24 && tier < 2) {
        tier++
        slow = 0
        build(false)
        return wake()
      }
      last = time
      // the canvas box is read at most every 250 ms, and again after any scroll, instead of forcing layout on every frame
      if (!rectCache || rectDirty || time - rectAt > 250) { rectCache = canvas.getBoundingClientRect(); rectAt = time; rectDirty = false }
      const rect = rectCache
      const px = pointer.x - rect.left
      const py = pointer.y - rect.top
      const mode = root.dataset.cats || "scatter"
      const colour = root.dataset.colour || "real"
      const reach = setting("reach", 149)
      let busy = false
      const over = px > -pad && py > -pad && px < cw && py < ch
      const spotGoal = !calm && over ? 1 : 0
      spot += (spotGoal - spot) * 0.22
      if (Math.abs(spotGoal - spot) > 0.004) busy = true

      let anyAwake = false
      for (let i = 0; i < cats.length; i++) {
        const c = cats[i]
        const wandered = Math.abs(c.ox) + Math.abs(c.oy)
        // a narrow ramp: a patch is clearly dots or clearly a cat, rarely in between
        const near = calm ? 0 : 1 - ramp(reach * 0.9, reach * 0.98, Math.hypot(c.x - px, c.y - py))
        const goal = Math.max(near, ramp(1.5, 16, wandered))
        c.awake += (goal - c.awake) * (goal > c.awake ? 0.4 : 0.11)

        if (mode === "scatter") {
          const dx = c.x + c.ox - px, dy = c.y + c.oy - py
          const d = Math.hypot(dx, dy) || 1
          // cats hop away as soon as they have formed, and start early
          const push = c.awake > 0.45 ? Math.max(0, 1 - d / (reach * 0.95)) : 0
          const angle = Math.atan2(dy, dx) + (c.seed - 0.5) * 1.2
          c.vx = (c.vx + Math.cos(angle) * push * (4.4 + c.seed * 3.6) - c.ox * 0.012) * 0.84
          c.vy = (c.vy + Math.sin(angle) * push * (4.4 + c.seed * 3.6) - c.oy * 0.012) * 0.84
          c.ox += c.vx
          c.oy += c.vy
        } else {
          const lift = mode === "drift" ? near : 0
          c.ox += (lift * Math.sin(time / 520 + c.seed * 9) * 8 - c.ox) * 0.08
          c.oy += (lift * (Math.cos(time / 430 + c.seed * 7) * 6 - 10) - c.oy) * 0.08
          c.vx = c.vy = 0
        }
        const unsettled = Math.abs(goal - c.awake) > 0.004 || Math.abs(c.vx) + Math.abs(c.vy) > 0.05 || (mode === "drift" && near > 0)
        if (unsettled) busy = true
        else if (goal < 0.004) c.awake = c.ox = c.oy = 0
        if (c.awake > 0.001) anyAwake = true
        const off = i * 4
        catData[off] = c.x + c.ox
        catData[off + 1] = c.y + c.oy
        catData[off + 2] = c.awake
        catData[off + 3] = c.pixel
      }

      const key = `${colour}${native}`
      if (uploaded !== key) upload()
      if (!needsDraw && !busy && !anyAwake && !wasBusy && intro <= 0 && spot <= 0.001) return
      needsDraw = false
      if (anyAwake || hadAwake) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, Math.max(1, cats.length), 1, gl.RGBA, gl.FLOAT, catData)
        hadAwake = anyAwake
      }
      gl.uniform1f(uCount, Math.max(1, cats.length))
      gl.uniform1f(uSpot, spot)
      gl.uniform1f(uReach, reach)
      gl.uniform1f(uIntro, intro)
      gl.uniform2f(uPointer, px, py)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(uPass, 0)
      gl.drawArrays(gl.POINTS, 0, total)
      if (anyAwake) {
        gl.uniform1f(uPass, 1)
        gl.drawArrays(gl.POINTS, firstLead, total - firstLead)
      }
      // the picture assembles once most of it is on screen, so nobody sees half of it arrive
      if (intro > 0 && framed) {
        intro = Math.max(0, intro - Math.min(0.08, (time - (introAt || time)) / introMs))
        introAt = time
        busy = true
      } else introAt = 0
      // the loop sleeps once every dot is home, so a still page costs nothing
      wasBusy = busy
      if (busy) wake()
    }
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible) wake()
    }, { rootMargin: "200px" })
    seen.observe(holder)
    let framed = false
    const onScreen = new IntersectionObserver(([e]) => {
      framed = e.isIntersecting && (e.intersectionRatio >= 0.6 || e.intersectionRect.height >= innerHeight * 0.6)
      if (framed) wake()
    }, { threshold: [0, 0.3, 0.6, 1] })
    onScreen.observe(holder)
    const wake = () => (frame ||= requestAnimationFrame(draw))

    const move = (e: PointerEvent) => {
      pointer = { x: e.clientX, y: e.clientY }
      wake()
    }
    const away = (e: PointerEvent) => {
      if (e.type !== "pointerleave" && e.pointerType === "mouse") return
      pointer = { x: -1e5, y: -1e5 }
      wake()
    }
    const tuned = () => {
      const size = setting("cluster", 12)
      if (dotLen && size !== chosen) (size < 24 || chosen < 24 ? build(false) : (group(), upload()))
      wake()
    }

    let width = 0, loaded = false, nearBuild = false
    const resize = new ResizeObserver(() => {
      if (holder.clientWidth === width) return
      build(width === 0)
      width = holder.clientWidth
    })
    const startIfReady = () => {
      if (loaded && nearBuild) resize.observe(holder)
    }
    const prefetch = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) { nearBuild = true; prefetch.disconnect(); startIfReady() }
    }, { rootMargin: "600px" })
    prefetch.observe(holder)
    image.onload = () => loadSprites().then((all) => { sprites = all; loaded = true; startIfReady() })
    image.src = src

    addEventListener("pointermove", move, { passive: true })
    addEventListener("pointerdown", move, { passive: true })
    addEventListener("pointerup", away)
    addEventListener("pointercancel", away)
    root.addEventListener("pointerleave", away)
    const scrolled = () => {
      rectDirty = true
      if (!visible) return
      if (wasBusy || intro > 0 || spot > 0.001 || (pointer.x > -1e4 && pointer.y > -1e4)) wake()
    }
    addEventListener("scroll", scrolled, { passive: true })
    addEventListener("lab", tuned)

    return () => {
      prefetch.disconnect()
      resize.disconnect()
      seen.disconnect()
      onScreen.disconnect()
      removeEventListener("pointermove", move)
      removeEventListener("pointerdown", move)
      removeEventListener("pointerup", away)
      removeEventListener("pointercancel", away)
      root.removeEventListener("pointerleave", away)
      removeEventListener("scroll", scrolled)
      removeEventListener("lab", tuned)
      cancelAnimationFrame(frame)
    }
  }, [src, fx, fy, zoom, gamma, native, vignette[0], vignette[1], cutout, introMs])

  return (
    <div ref={box} className={`pix ${className}`} role="img" aria-label={alt}>
      <canvas ref={ref} aria-hidden="true" />
    </div>
  )
}
