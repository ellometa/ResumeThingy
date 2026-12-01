"use client"

import { useEffect, useRef } from "react"
import { COATS, HEAD, POSES } from "./catSprites"

// A photo rebuilt from thousands of dots. Near the pointer, each K x K patch of dots
// flies together into one blocky pixel cat; away from it the dots drift back home.

const SPACING = 3.8 // css px between dots
const STRIDE = 7 // floats per drawn dot: x, y, size, square, r, g, b
const LEVEL: Record<string, number> = { b: 0.74, s: 0.45, l: 1, n: 0.9 } // brightness per sprite colour

const VERT = `
attribute vec2 pos;
attribute vec2 shape; // size, squareness
attribute vec3 colour;
uniform vec2 res;
uniform float dpr;
varying vec2 vShape;
varying vec3 vColour;
void main() {
  vShape = vec2(shape.x * dpr, shape.y);
  vColour = colour;
  gl_PointSize = shape.x * dpr;
  gl_Position = vec4(pos.x / res.x * 2.0 - 1.0, 1.0 - pos.y / res.y * 2.0, 0.0, 1.0);
  // some GPUs still draw a 1px speck for a zero-sized point, so move those off screen
  if (shape.x < 0.5) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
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
const coats: Record<string, number[]>[] = COATS.map((c) => Object.fromEntries(Object.entries(c).map(([k, v]) => [k, rgbOf(v)])))

type Cat = {
  x: number; y: number; tone: number; rgb: number[]; coat: number; pixel: number
  awake: number; ox: number; oy: number; vx: number; vy: number; seed: number
}
type Dot = {
  x: number; y: number; tone: number; mask: number; rgb: number[]
  cat: Cat | null; tx: number; ty: number; code: string; lead: boolean; delay: number
}
type Props = { src: string; alt: string; className: string; focus: [number, number]; zoom?: number; gamma?: number }

export default function CatPixels({ src, alt, className, focus, zoom = 1, gamma = 1.15 }: Props) {
  const box = useRef<HTMLDivElement>(null)
  const ref = useRef<HTMLCanvasElement>(null)
  const [fx, fy] = focus

  useEffect(() => {
    const holder = box.current!
    const canvas = ref.current!
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true })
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

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    for (const [name, size, offset] of [["pos", 2, 0], ["shape", 2, 2], ["colour", 3, 4]] as const) {
      const at = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, offset * 4)
    }
    const uRes = gl.getUniformLocation(prog, "res")
    const uDpr = gl.getUniformLocation(prog, "dpr")
    const accent = rgbOf(getComputedStyle(root).getPropertyValue("--accent").trim() || "#6fd3ff")

    let cols = 0, rows = 0, step = 0, pad = 0, k = 0
    let intro = 0 // 1 → 0 while the picture assembles on first load
    let dots: Dot[] = []
    let cats: Cat[] = []
    let vertices = new Float32Array()
    let frame = 0
    let pointer = { x: -1e5, y: -1e5 }
    const image = new Image()

    const setting = (name: string, fallback: number) => Number(root.dataset[name]) || fallback

    /** Cuts the dots into k x k patches and gives every dot its place in that patch's cat. */
    const group = () => {
      k = setting("cluster", 20)
      cats = []
      for (const d of dots) d.cat = null
      for (let cj = Math.floor((rows % k) / 2); cj + k <= rows; cj += k) {
        for (let ci = Math.floor((cols % k) / 2); ci + k <= cols; ci += k) {
          const members: Dot[] = []
          for (let j = 0; j < k; j++) for (let i = 0; i < k; i++) members.push(dots[(cj + j) * cols + ci + i])
          const mean = (get: (d: Dot) => number) => members.reduce((sum, d) => sum + get(d), 0) / members.length
          // patches that are mostly empty sky stay as plain dots
          if (mean((d) => d.mask) < 0.4) continue
          const seed = Math.random()
          // under 16 dots a side only the 12px face has room to stay readable
          const sprite = k < 16 ? HEAD : POSES[Math.floor(seed * POSES.length)]
          const n = sprite.length
          const side = k * step * 0.96
          const cat: Cat = {
            x: (members[0].x + members[members.length - 1].x) / 2,
            y: (members[0].y + members[members.length - 1].y) / 2,
            tone: mean((d) => d.tone),
            rgb: [0, 1, 2].map((c) => mean((d) => d.rgb[c])),
            coat: Math.floor(Math.random() * coats.length),
            pixel: side / n,
            awake: 0, ox: 0, oy: 0, vx: 0, vy: 0, seed,
          }
          const flip = Math.random() > 0.5
          const taken = new Set<number>()
          members.forEach((d, at) => {
            const u = Math.floor((((at % k) + 0.5) * n) / k)
            const v = Math.floor(((Math.floor(at / k) + 0.5) * n) / k)
            const code = sprite[v][flip ? n - 1 - u : u]
            d.cat = cat
            d.code = code
            // several dots pile into each cat pixel; the first one grows to fill it
            d.lead = code !== "." && !taken.has(v * n + u)
            taken.add(v * n + u)
            d.tx = ((u + 0.5) / n - 0.5) * side
            d.ty = ((v + 0.5) / n - 0.5) * side
            d.delay = Math.random() * 0.35
          })
          cats.push(cat)
        }
      }
    }

    const build = (assemble: boolean) => {
      const w = holder.clientWidth
      const h = holder.clientHeight
      if (!w || !h || !image.width) return
      cols = Math.min(168, Math.round(w / SPACING))
      rows = Math.round((cols * h) / w)
      step = w / cols
      // the canvas overhangs the photo so wandering cats are not cut off
      pad = Math.round(w * 0.22)
      const dpr = Math.min(devicePixelRatio, 2)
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
          const mask = 1 - ramp(0.37, 0.52, Math.hypot((i + 0.5) / cols - 0.5, (j + 0.5) / rows - 0.5))
          dots.push({
            x: pad + (i + 0.5) * step,
            y: pad + (j + 0.5) * step,
            tone: sharp ** gamma, // gamma below 1 lifts a dark coat
            mask,
            rgb: [rgb[at * 4] / 255, rgb[at * 4 + 1] / 255, rgb[at * 4 + 2] / 255],
            cat: null, tx: 0, ty: 0, code: ".", lead: false, delay: 0,
          })
        }
      }
      group()
      vertices = new Float32Array(dots.length * STRIDE)
      intro = assemble && !calm ? 1 : 0
      wake()
    }

    const draw = (time: number) => {
      frame = 0
      const rect = canvas.getBoundingClientRect()
      const px = pointer.x - rect.left
      const py = pointer.y - rect.top
      const mode = root.dataset.cats || "morph"
      const colour = root.dataset.colour || "ice"
      const reach = setting("reach", 130)
      let busy = false

      for (const c of cats) {
        const wandered = Math.abs(c.ox) + Math.abs(c.oy)
        // a narrow ramp: a patch is clearly dots or clearly a cat, rarely in between
        const near = calm ? 0 : 1 - ramp(reach * 0.8, reach * 1.05, Math.hypot(c.x - px, c.y - py))
        const goal = Math.max(near, ramp(1.5, 16, wandered))
        c.awake += (goal - c.awake) * (goal > c.awake ? 0.13 : 0.055)

        if (mode === "scatter") {
          const dx = c.x + c.ox - px, dy = c.y + c.oy - py
          const d = Math.hypot(dx, dy) || 1
          // cats hop away only once they have fully formed
          const push = c.awake > 0.7 ? Math.max(0, 1 - d / (reach * 0.8)) : 0
          const angle = Math.atan2(dy, dx) + (c.seed - 0.5) * 1.2
          c.vx = (c.vx + Math.cos(angle) * push * (2 + c.seed * 2) - c.ox * 0.01) * 0.86
          c.vy = (c.vy + Math.sin(angle) * push * (2 + c.seed * 2) - c.oy * 0.01) * 0.86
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

      for (let i = 0; i < dots.length; i++) {
        const d = dots[i]
        const c = d.cat
        const dotSize = d.mask < 0.06 ? 0
          : colour === "real" ? step * 1.24 * d.mask * (0.72 + 0.28 * d.tone)
          : step * 1.4 * Math.sqrt(d.tone) * d.mask
        let r: number, g: number, b: number
        if (colour === "real") {
          r = d.rgb[0] * 1.2
          g = d.rgb[1] * 1.2
          b = d.rgb[2] * 1.2
        } else {
          const glow = 0.42 + 0.58 * d.tone
          const white = Math.max(0, d.tone - 0.7) * 2.2
          r = accent[0] * glow + white * 0.55
          g = accent[1] * glow + white * 0.2
          b = accent[2] * glow
        }
        let x = d.x, y = d.y, size = dotSize, square = 0
        if (intro > 0) {
          x += Math.sin(i * 12.9898) * 260 * intro * intro
          y += Math.cos(i * 78.233) * 260 * intro * intro
        }
        if (c && c.awake > 0.001 && d.code === ".") {
          // dots outside the cat's outline stay put and dim, so the big picture carries on behind it
          const t = ramp(d.delay, d.delay + 0.65, c.awake)
          size *= 1 - 0.5 * t
          r *= 1 - 0.4 * t
          g *= 1 - 0.4 * t
          b *= 1 - 0.4 * t
        } else if (c && c.awake > 0.001) {
          const t = ramp(d.delay, d.delay + 0.65, c.awake)
          const swirl = Math.sin(t * Math.PI) * (d.delay - 0.17) * 40
          x += (c.x + c.ox + d.tx - x) * t + swirl
          y += (c.y + c.oy + d.ty - y) * t - swirl
          // the lead dot of each cat pixel becomes a solid square; the rest vanish into it
          size = d.lead ? dotSize + (c.pixel + 0.7 - dotSize) * t : dotSize * (1 - ramp(0.5, 1, t))
          if (d.lead) {
            square = ramp(0.45, 0.9, t)
            const light = 0.62 + 0.55 * c.tone
            const coat = coats[c.coat]
            let paint: number[]
            if (d.code === "p") paint = [0.03, 0.06, 0.14]
            else if (d.code === "e") paint = colour === "ice" ? [0.96, 0.99, 1] : coat.e
            else if (colour === "minecraft") paint = coat[d.code].map((v) => v * Math.min(1.05, light + 0.12))
            else if (colour === "real") paint = c.rgb.map((v) => (v * 0.9 + 0.16) * LEVEL[d.code] * 1.4)
            else {
              const level = LEVEL[d.code] * light
              const white = Math.max(0, LEVEL[d.code] - 0.8) * 2.2
              paint = [accent[0] * level + white * 0.5, accent[1] * level + white * 0.18, accent[2] * level]
            }
            r += (paint[0] - r) * square
            g += (paint[1] - g) * square
            b += (paint[2] - b) * square
          }
        }
        vertices.set([x, y, size, square, Math.min(1, r), Math.min(1, g), Math.min(1, b)], i * STRIDE)
      }
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, dots.length)
      if (intro > 0) {
        intro = Math.max(0, intro - 0.016)
        busy = true
      }
      // the loop sleeps once every dot is home, so a still page costs nothing
      if (busy) wake()
    }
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
      if (dots.length && setting("cluster", 20) !== k) group()
      wake()
    }

    let width = 0
    const resize = new ResizeObserver(() => {
      if (holder.clientWidth === width) return
      build(width === 0)
      width = holder.clientWidth
    })
    image.onload = () => resize.observe(holder)
    image.src = src

    addEventListener("pointermove", move, { passive: true })
    addEventListener("pointerdown", move, { passive: true })
    addEventListener("pointerup", away)
    addEventListener("pointercancel", away)
    root.addEventListener("pointerleave", away)
    addEventListener("scroll", wake, { passive: true })
    addEventListener("lab", tuned)

    return () => {
      resize.disconnect()
      removeEventListener("pointermove", move)
      removeEventListener("pointerdown", move)
      removeEventListener("pointerup", away)
      removeEventListener("pointercancel", away)
      root.removeEventListener("pointerleave", away)
      removeEventListener("scroll", wake)
      removeEventListener("lab", tuned)
      cancelAnimationFrame(frame)
    }
  }, [src, fx, fy, zoom, gamma])

  return (
    <div ref={box} className={`pix ${className}`} role="img" aria-label={alt}>
      <canvas ref={ref} aria-hidden="true" />
    </div>
  )
}
