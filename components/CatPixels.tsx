"use client"

import { useEffect, useRef } from "react"
import { loadSprites, type Sprite } from "./catSprites"

// A photo rebuilt from thousands of dots. Near the pointer, each K x K patch of dots
// flies together into one outlined pixel cat; away from it the dots drift back home.

const SPACING = 3.8 // css px between dots
// magenta, cyan, violet, coral, mint and gold, picked from the rainbow hero
const RAINBOW = [[1, 0.25, 0.8], [0.25, 0.9, 1], [0.62, 0.45, 1], [1, 0.5, 0.45], [0.35, 1, 0.7], [1, 0.82, 0.35]]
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

type Cat = {
  x: number; y: number; tone: number; rgb: number[]; coat: number; pixel: number; index: number
  awake: number; ox: number; oy: number; vx: number; vy: number; seed: number
}
type Dot = {
  x: number; y: number; tone: number; mask: number; sub: number; rgb: number[]
  cat: Cat | null; tx: number; ty: number; code: string; paint: number[]; edge: boolean; lead: boolean; delay: number
}

/** The colour a patch is most known for: bright subject pixels count most, then the hue is pushed to full saturation. */
function vivid(members: { rgb: number[]; sub: number }[]) {
  let w = 0
  const sum = [0, 0, 0]
  for (const d of members) {
    const weight = d.sub * (Math.max(...d.rgb) ** 3 + 0.002)
    w += weight
    for (let c = 0; c < 3; c++) sum[c] += d.rgb[c] * weight
  }
  const avg = sum.map((v) => (w > 0 ? v / w : 0))
  const top = Math.max(...avg, 0.001)
  const n = avg.map((v) => v / top)
  const mid = (n[0] + n[1] + n[2]) / 3
  return n.map((v) => Math.min(1, Math.max(0, mid + (v - mid) * 1.8)))
}
type Props = { src: string; alt: string; className: string; focus: [number, number]; zoom?: number; gamma?: number; native?: boolean; vignette?: [number, number]; cutout?: boolean | number; introMs?: number }

export default function CatPixels({ src, alt, className, focus, zoom = 1, gamma = 1.15, native = false, vignette = [0.37, 0.52], cutout = false, introMs = 1100 }: Props) {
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

    let cols = 0, rows = 0, step = 0, unit = 0, pad = 0, k = 0, chosen = 0
    let intro = 0 // 1 → 0 while the picture assembles on first load, over about a second whatever the frame rate
    let introAt = 0
    // render quality: 0 is the full render; only a run of slow frames steps it down
    let tier = 0
    let slow = 0, wasBusy = false, prevDraw = 0
    let rectCache: DOMRect | null = null, rectAt = 0, rectDirty = true
    let dots: Dot[] = []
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
      for (const d of dots) (d.cat = null), (d.lead = false), (d.edge = false)
      for (let cj = Math.floor((rows % k) / 2); cj + k <= rows; cj += k) {
        for (let ci = Math.floor((cols % k) / 2); ci + k <= cols; ci += k) {
          const members: Dot[] = []
          for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) members.push(dots[(cj + j) * cols + ci + i])
          const mean = (get: (d: Dot) => number) => members.reduce((sum, d) => sum + get(d), 0) / members.length
          // patches that are mostly empty sky stay as plain dots
          if (mean((d) => d.mask) < 0.4) continue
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
          const cat: Cat = {
            x: (members[0].x + members[members.length - 1].x) / 2,
            y: (members[0].y + members[members.length - 1].y) / 2,
            tone: mean((d) => d.tone),
            rgb: vivid(members),
            coat,
            pixel: side / n,
            index: cats.length,
            awake: 0, ox: 0, oy: 0, vx: 0, vy: 0, seed,
          }
          const flip = Math.random() > 0.5
          const at = (u: number, v: number) => sprite.cells[Math.floor(((v + 0.5) * sn) / n) * sn + Math.floor((((flip ? n - 1 - u : u) + 0.5) * sn) / n)]
          const place = (d: Dot, u: number, v: number) => {
            d.tx = ((u + 0.5) / n - 0.5) * side
            d.ty = ((v + 0.5) / n - 0.5) * side
          }
          // every dot starts as scenery ("." stays put) or filler ("+" melts into the cat)
          members.forEach((d, m) => {
            const u = Math.floor((((m % k) + 0.5) * n) / k)
            const v = Math.floor(((Math.floor(m / k) + 0.5) * n) / k)
            d.cat = cat
            d.code = at(u, v) ? "+" : "."
            d.delay = Math.random() * 0.35
            place(d, u, v)
          })
          // then each cat pixel claims its own dot, in reading order so neighbours travel together
          const pixels: [number, number][] = []
          for (let v = 0; v < n; v++) for (let u = 0; u < n; u++) if (at(u, v)) pixels.push([u, v])
          pixels.forEach(([u, v], p) => {
            const d = members[Math.floor((p * members.length) / pixels.length)]
            d.code = "x"
            d.paint = at(u, v)!
            d.edge = d.paint === sprite.outline
            d.lead = true
            place(d, u, v)
          })
          cats.push(cat)
          catData = new Float32Array(cats.length * 4)
        }
      }
    }

    const build = (assemble: boolean) => {
      const w = holder.clientWidth
      const h = holder.clientHeight
      if (!w || !h || !image.width) return
      const fine = Math.min(1, setting("cluster", 12) / 24)
      cols = Math.min([168 / fine, 250, 190][tier], Math.round(w / ((w < 480 ? 2.6 : SPACING) * fine)))
      rows = Math.round((cols * h) / w)
      step = w / cols
      // cats keep their size however coarse the dot grid is
      unit = Math.min(step, SPACING * fine * 1.4)
      // the canvas overhangs the photo so wandering cats are not cut off
      pad = Math.round(w * [0.22, 0.16, 0.12][tier])
      const dpr = Math.min(devicePixelRatio, [2, 1.5, 1][tier])
      canvas.style.inset = `${-pad}px`
      canvas.style.width = `${w + pad * 2}px`
      canvas.style.height = `${h + pad * 2}px`
      canvas.width = (w + pad * 2) * dpr
      canvas.height = (h + pad * 2) * dpr
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(uRes, w + pad * 2, h + pad * 2)
      gl.uniform1f(uDpr, dpr)

      const sample = document.createElement("canvas")
      sample.width = cols
      sample.height = rows
      const ctx = sample.getContext("2d", { willReadFrequently: true })!
      const s = Math.max(cols / image.width, rows / image.height) * zoom
      ctx.drawImage(image, (cols - image.width * s) * fx, (rows - image.height * s) * fy, image.width * s, image.height * s)
      const rgb = ctx.getImageData(0, 0, cols, rows).data
      const lum = new Float32Array(cols * rows)
      for (let i = 0; i < lum.length; i++) lum[i] = (0.299 * rgb[i * 4] + 0.587 * rgb[i * 4 + 1] + 0.114 * rgb[i * 4 + 2]) / 255

      // stretch each photo to its own darkest and brightest points so dim shots stay readable
      const middle: number[] = []
      for (let j = Math.floor(rows * 0.2); j < rows * 0.8; j++) for (let i = Math.floor(cols * 0.2); i < cols * 0.8; i++) middle.push(lum[j * cols + i])
      middle.sort((a, b) => a - b)
      const low = middle[Math.floor(middle.length * 0.03)]
      const span = Math.max(0.2, middle[Math.floor(middle.length * 0.985)] - low)
      for (let i = 0; i < lum.length; i++) lum[i] = Math.min(1, Math.max(0, (lum[i] - low) / span))

      // cut the subject out of its backdrop: dark cells reachable from the picture's edge are backdrop
      const sub = new Float32Array(cols * rows).fill(1)
      if (cutout) {
        // a number sets how dark counts as backdrop, for pictures already masked to pure black
        const limit = cutout === true ? 52 : cutout
        const dark = (i: number) => Math.max(rgb[i * 4], rgb[i * 4 + 1], rgb[i * 4 + 2]) < limit
        const back = new Uint8Array(cols * rows)
        const queue: number[] = []
        const push = (i: number) => { if (!back[i] && dark(i)) (back[i] = 1), queue.push(i) }
        for (let i = 0; i < cols; i++) (push(i), push((rows - 1) * cols + i))
        for (let j = 0; j < rows; j++) (push(j * cols), push(j * cols + cols - 1))
        for (let q = 0; q < queue.length; q++) {
          const i = queue[q], x = i % cols, y = Math.floor(i / cols)
          if (x > 0) push(i - 1)
          if (x < cols - 1) push(i + 1)
          if (y > 0) push(i - cols)
          if (y < rows - 1) push(i + cols)
        }
        let keep = Float32Array.from(back, (b) => 1 - b)
        // keep a rim of fur around the cut, then soften the edge
        for (let pass = 0; pass < 3; pass++) {
          const next = new Float32Array(keep)
          for (let j = 1; j < rows - 1; j++) for (let i = 1; i < cols - 1; i++) {
            const at = j * cols + i
            if (!keep[at]) next[at] = Math.max(keep[at - 1], keep[at + 1], keep[at - cols], keep[at + cols])
          }
          keep = next
        }
        for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
          let t = 0, c = 0
          for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) if (i + u >= 0 && i + u < cols && j + v >= 0 && j + v < rows) (t += keep[(j + v) * cols + i + u]), c++
          sub[j * cols + i] = t / c
        }
      }

      dots = []
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const at = j * cols + i
          // unsharp mask against the 5x5 neighbourhood keeps eyes and whiskers crisp
          let sum = 0, n = 0
          for (let v = -2; v <= 2; v++) {
            for (let u = -2; u <= 2; u++) {
              const l = lum[(j + v) * cols + i + u]
              if (i + u >= 0 && i + u < cols && l !== undefined) (sum += l), n++
            }
          }
          const sharp = Math.min(1, Math.max(0, lum[at] + (lum[at] - sum / n) * 1.3))
          const mask = (1 - ramp(vignette[0], vignette[1], Math.hypot((i + 0.5) / cols - 0.5, (j + 0.5) / rows - 0.5))) * sub[at]
          dots.push({
            x: pad + (i + 0.5) * step,
            y: pad + (j + 0.5) * step,
            tone: sharp ** gamma, // gamma below 1 lifts a dark coat
            mask,
            sub: sub[at],
            rgb: [rgb[at * 4] / 255, rgb[at * 4 + 1] / 255, rgb[at * 4 + 2] / 255],
            cat: null, tx: 0, ty: 0, code: ".", paint: [0, 0, 0], edge: false, lead: false, delay: 0,
          })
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
      const isLead = (d: Dot) => d.lead && d.cat !== null
      // a dot with no size that never becomes a cat pixel can never show up, so it never goes to the GPU
      const shows = (d: Dot) => d.mask >= 0.06
      const plain = [...dots.keys()].filter((i) => !isLead(dots[i]) && shows(dots[i]))
      const order = plain.concat([...dots.keys()].filter((i) => isLead(dots[i])))
      firstLead = plain.length
      total = order.length
      const paintOf = (d: Dot, c: Cat, mode: string): number[] => {
        const lum = 0.3 * d.paint[0] + 0.59 * d.paint[1] + 0.11 * d.paint[2]
        if (mode === "coats") {
          // each coat gets one rainbow hue from the hero photo; the sprite only supplies the shading
          const hue = RAINBOW[c.coat % RAINBOW.length]
          const shade = 0.22 + lum * 1.05
          const shine = Math.max(0, lum - 0.72) * 1.6
          return hue.map((h) => h * shade + shine)
        }
        if (mode === "real") {
          const k2 = 0.45 + lum * 0.95
          const shine = Math.max(0, lum - 0.75) * 1.4
          return c.rgb.map((v) => v * k2 + shine)
        }
        const k2 = 0.3 + lum * 0.9
        return accent.map((a) => a * k2)
      }
      // average brightness of each cat's body (outline excluded); the very dark ones get a rim in their own hue
      const body = new Map<number, [number, number]>()
      for (const d of dots) {
        if (!isLead(d) || d.edge) continue
        const [r, g, b] = paintOf(d, d.cat!, colour)
        const acc = body.get(d.cat!.index) ?? [0, 0]
        body.set(d.cat!.index, [acc[0] + 0.2126 * r + 0.7152 * g + 0.0722 * b, acc[1] + 1])
      }
      const dark = new Map<number, boolean>()
      body.forEach(([sum, n], index) => dark.set(index, sum / n < 0.3))
      const data = new Float32Array(total * STRIDE)
      order.forEach((i, slot) => {
        const d = dots[i]
        const c = d.cat
        const size = d.mask < 0.06 ? 0
          : colour === "real" || native ? step * 1.5 * d.mask * (0.85 + 0.15 * d.tone)
          : step * 1.4 * Math.sqrt(d.tone) * d.mask
        let r: number, g: number, b: number
        if (colour === "real" || native) {
          // lift the mid-tones so the dots read as bright as the photo they came from
          r = d.rgb[0] ** 0.7 * 1.3
          g = d.rgb[1] ** 0.7 * 1.3
          b = d.rgb[2] ** 0.7 * 1.3
        } else {
          const glow = 0.42 + 0.58 * d.tone
          const white = Math.max(0, d.tone - 0.7) * 2.2
          r = accent[0] * glow + white * 0.55
          g = accent[1] * glow + white * 0.2
          b = accent[2] * glow
        }
        let pr = 0, pg = 0, pb = 0
        if (isLead(d)) {
          ;[pr, pg, pb] = paintOf(d, c!, colour)
          // a very dark cat gets a rim in its own full-strength hue, so it reads on the dark page without a white line
          if (d.edge && dark.get(c!.index)) [pr, pg, pb] = colour === "coats" ? RAINBOW[c!.coat % RAINBOW.length] : colour === "real" ? c!.rgb : accent
        }
        const kind = !c || d.code === "." ? 0 : d.code === "+" ? 1 : 2
        data.set([d.x, d.y, r, g, b, size, d.tx, d.ty, d.delay, c ? c.index : -1, pr, pg, pb, kind, i], slot * STRIDE)
      })
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW)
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
      if (!rectCache || rectDirty || time - rectAt > 250) (rectCache = canvas.getBoundingClientRect()), (rectAt = time), (rectDirty = false)
      const rect = rectCache
      const px = pointer.x - rect.left
      const py = pointer.y - rect.top
      const mode = root.dataset.cats || "scatter"
      const colour = root.dataset.colour || "real"
      const reach = setting("reach", 149)
      let busy = false
      const over = px > -pad && py > -pad && px < canvas.clientWidth && py < canvas.clientHeight
      const spotGoal = !calm && over ? 1 : 0
      spot += (spotGoal - spot) * 0.22
      if (Math.abs(spotGoal - spot) > 0.004) busy = true

      for (const c of cats) {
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
      }

      const key = `${colour}${native}`
      if (uploaded !== key) upload()
      cats.forEach((c, i) => catData.set([c.x + c.ox, c.y + c.oy, c.awake, c.pixel], i * 4))
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, Math.max(1, cats.length), 1, 0, gl.RGBA, gl.FLOAT, catData.length ? catData : new Float32Array(4))
      gl.uniform1f(uCount, Math.max(1, cats.length))
      gl.uniform1f(uSpot, spot)
      gl.uniform1f(uReach, reach)
      gl.uniform1f(uIntro, intro)
      gl.uniform2f(uPointer, px, py)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.uniform1f(uPass, 0)
      gl.drawArrays(gl.POINTS, 0, total)
      if (cats.some((c) => c.awake > 0.001)) {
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
      if (dots.length && size !== chosen) (size < 24 || chosen < 24 ? build(false) : (group(), upload()))
      wake()
    }

    let width = 0
    const resize = new ResizeObserver(() => {
      if (holder.clientWidth === width) return
      build(width === 0)
      width = holder.clientWidth
    })
    image.onload = () => loadSprites().then((all) => ((sprites = all), resize.observe(holder)))
    image.src = src

    addEventListener("pointermove", move, { passive: true })
    addEventListener("pointerdown", move, { passive: true })
    addEventListener("pointerup", away)
    addEventListener("pointercancel", away)
    root.addEventListener("pointerleave", away)
    const scrolled = () => ((rectDirty = true), wake())
    addEventListener("scroll", scrolled, { passive: true })
    addEventListener("lab", tuned)

    return () => {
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
