"use client"

import { useEffect, useRef } from "react"

// A photo rebuilt from thousands of dots. Near the pointer, each 4x4 block of dots
// merges into one tiny cat; away from it the cat melts back into dots.

const SPACING = 3.8 // css px between dots
const BLOCK = 4 // dots per mini cat, each way
const REACH = 120 // css px around the pointer that wakes the mini cats
const STRIDE = 9 // floats per dot: x, y, size, morph, sprite, flip, r, g, b

const VERT = `
attribute vec2 pos;
attribute vec4 shape; // size, morph, sprite, flip
attribute vec3 colour;
uniform vec2 res;
uniform float dpr;
varying vec4 vShape;
varying vec3 vColour;
void main() {
  vShape = vec4(shape.x * dpr, shape.yzw);
  vColour = colour;
  gl_PointSize = shape.x * dpr;
  gl_Position = vec4(pos.x / res.x * 2.0 - 1.0, 1.0 - pos.y / res.y * 2.0, 0.0, 1.0);
  if (shape.x < 0.5) gl_Position = vec4(2.0, 2.0, 0.0, 1.0);
}`

const FRAG = `
precision mediump float;
uniform sampler2D atlas;
varying vec4 vShape;
varying vec3 vColour;
void main() {
  vec2 p = gl_PointCoord;
  float edge = 1.2 / max(vShape.x, 1.0);
  float dotA = 1.0 - smoothstep(0.5 - edge, 0.5, length(p - 0.5));
  if (vShape.w > 0.5) p.x = 1.0 - p.x;
  float catA = texture2D(atlas, vec2((p.x + vShape.z) / 4.0, p.y)).a;
  float a = mix(dotA, catA, smoothstep(0.12, 0.62, vShape.y));
  gl_FragColor = vec4(vColour * a, a);
}`

/** Four tiny cats (face, sitting, loaf, leaping), drawn bold so they read at 15px. */
function drawAtlas() {
  const c = document.createElement("canvas")
  c.width = 512
  c.height = 128
  const x = c.getContext("2d")!
  x.fillStyle = x.strokeStyle = "#fff"
  x.lineCap = x.lineJoin = "round"
  const tri = (...p: number[]) => {
    x.beginPath()
    x.moveTo(p[0], p[1])
    x.lineTo(p[2], p[3])
    x.lineTo(p[4], p[5])
    x.fill()
  }
  const oval = (cx: number, cy: number, rx: number, ry: number) => {
    x.beginPath()
    x.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2)
    x.fill()
  }
  const hole = (draw: () => void) => {
    x.globalCompositeOperation = "destination-out"
    draw()
    x.globalCompositeOperation = "source-over"
  }
  const head = (cx: number, cy: number, r: number) => {
    oval(cx, cy, r, r * 0.84)
    tri(cx - r * 0.98, cy - r * 0.1, cx - r * 0.86, cy - r * 1.35, cx - r * 0.12, cy - r * 0.72)
    tri(cx + r * 0.98, cy - r * 0.1, cx + r * 0.86, cy - r * 1.35, cx + r * 0.12, cy - r * 0.72)
    hole(() => {
      oval(cx - r * 0.4, cy - r * 0.05, r * 0.18, r * 0.25)
      oval(cx + r * 0.4, cy - r * 0.05, r * 0.18, r * 0.25)
      tri(cx - r * 0.13, cy + r * 0.28, cx + r * 0.13, cy + r * 0.28, cx, cy + r * 0.46)
    })
  }
  const tail = (width: number, ...p: number[]) => {
    x.lineWidth = width
    x.beginPath()
    x.moveTo(p[0], p[1])
    x.bezierCurveTo(p[2], p[3], p[4], p[5], p[6], p[7])
    x.stroke()
  }
  // 0: face
  head(64, 76, 52)
  // 1: sitting
  oval(186, 92, 32, 30)
  tail(14, 206, 112, 250, 116, 246, 70, 232, 58)
  head(180, 46, 29)
  // 2: loaf
  oval(334, 84, 46, 30)
  tail(14, 362, 96, 384, 90, 380, 52, 362, 48)
  head(298, 58, 28)
  // 3: leaping
  oval(446, 78, 38, 20)
  x.lineWidth = 12
  for (const [x1, y1, x2, y2] of [[422, 84, 402, 108], [438, 90, 434, 114], [464, 90, 474, 112], [476, 82, 498, 100]]) {
    x.beginPath()
    x.moveTo(x1, y1)
    x.lineTo(x2, y2)
    x.stroke()
  }
  tail(12, 478, 74, 506, 70, 500, 38, 484, 26)
  head(412, 56, 26)
  return c
}

const ramp = (from: number, to: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - from) / (to - from)))
  return t * t * (3 - 2 * t)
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

    gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true)
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawAtlas())
    gl.generateMipmap(gl.TEXTURE_2D)
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR)

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    for (const [name, size, offset] of [["pos", 2, 0], ["shape", 4, 2], ["colour", 3, 6]] as const) {
      const at = gl.getAttribLocation(prog, name)
      gl.enableVertexAttribArray(at)
      gl.vertexAttribPointer(at, size, gl.FLOAT, false, STRIDE * 4, offset * 4)
    }
    const uRes = gl.getUniformLocation(prog, "res")
    const uDpr = gl.getUniformLocation(prog, "dpr")

    const hex = getComputedStyle(root).getPropertyValue("--accent").trim() || "#6fd3ff"
    const accent = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)

    // per dot (home position, brightness, mask, colour) and per block (motion)
    let cols = 0, rows = 0, bx = 0, by = 0, pad = 0
    let dots = new Float32Array(), blocks = new Float32Array(), vertices = new Float32Array()
    let frame = 0
    let pointer = { x: -1e5, y: -1e5 }
    const image = new Image()

    const build = (assemble: boolean) => {
      const w = holder.clientWidth
      const h = holder.clientHeight
      if (!w || !h || !image.width) return
      cols = Math.min(168, Math.round(w / SPACING))
      rows = Math.round((cols * h) / w)
      const step = w / cols
      // the canvas overhangs the photo so scattering cats are not cut off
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
      const middle = []
      for (let j = Math.floor(rows * 0.2); j < rows * 0.8; j++) for (let i = Math.floor(cols * 0.2); i < cols * 0.8; i++) middle.push(lum[j * cols + i])
      middle.sort((a, b) => a - b)
      const low = middle[Math.floor(middle.length * 0.03)]
      const span = Math.max(0.2, middle[Math.floor(middle.length * 0.985)] - low)
      for (let i = 0; i < lum.length; i++) lum[i] = Math.min(1, Math.max(0, (lum[i] - low) / span))

      dots = new Float32Array(cols * rows * 7) // x, y, tone, mask, r, g, b
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i
          // unsharp mask against the 5x5 neighbourhood keeps eyes and whiskers crisp
          let sum = 0, n = 0
          for (let v = -2; v <= 2; v++) {
            for (let u = -2; u <= 2; u++) {
              const l = lum[(j + v) * cols + i + u]
              if (i + u >= 0 && i + u < cols && l !== undefined) (sum += l), n++
            }
          }
          const sharp = Math.min(1, Math.max(0, lum[k] + (lum[k] - sum / n) * 1.3))
          const tone = sharp ** gamma // below 1 lifts a dark coat
          const d = Math.hypot((i + 0.5) / cols - 0.5, (j + 0.5) / rows - 0.5)
          const mask = 1 - ramp(0.37, 0.52, d)
          dots.set([pad + (i + 0.5) * step, pad + (j + 0.5) * step, tone, mask, rgb[k * 4] / 255, rgb[k * 4 + 1] / 255, rgb[k * 4 + 2] / 255], k * 7)
        }
      }

      bx = Math.ceil(cols / BLOCK)
      by = Math.ceil(rows / BLOCK)
      // x, y, tone, mask, r, g, b, count, awake, ox, oy, vx, vy, seed
      blocks = new Float32Array(bx * by * 14)
      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const b = (Math.floor(j / BLOCK) * bx + Math.floor(i / BLOCK)) * 14
          for (let f = 0; f < 7; f++) blocks[b + f] += dots[(j * cols + i) * 7 + f]
          blocks[b + 7]++
        }
      }
      for (let b = 0; b < blocks.length; b += 14) {
        for (let f = 0; f < 7; f++) blocks[b + f] /= blocks[b + 7]
        blocks[b + 13] = Math.random()
        if (assemble && !calm) {
          blocks[b + 9] = (Math.random() - 0.5) * w * 0.9
          blocks[b + 10] = (Math.random() - 0.5) * h * 0.9
          blocks[b + 8] = 1
        }
      }
      vertices = new Float32Array(cols * rows * STRIDE)
      wake()
    }

    const draw = (time: number) => {
      frame = 0
      const rect = canvas.getBoundingClientRect()
      const px = pointer.x - rect.left
      const py = pointer.y - rect.top
      const mode = root.dataset.cats || "scatter"
      const real = root.dataset.colour === "real"
      const step = holder.clientWidth / cols
      let busy = false

      for (let b = 0; b < blocks.length; b += 14) {
        const hx = blocks[b], hy = blocks[b + 1], seed = blocks[b + 13]
        let awake = blocks[b + 8], ox = blocks[b + 9], oy = blocks[b + 10], vx = blocks[b + 11], vy = blocks[b + 12]
        const dx = hx + ox - px, dy = hy + oy - py
        const near = calm ? 0 : Math.max(0, 1 - Math.hypot(hx - px, hy - py) / REACH)
        const moving = Math.abs(ox) + Math.abs(oy) > 1.5
        // cats stay cats while they are still on their way home
        const goal = Math.max(Math.min(1, near * 2.2), moving ? Math.min(1, Math.hypot(ox, oy) / 14) : 0)
        awake += (goal - awake) * (goal > awake ? 0.2 : 0.05)

        if (mode === "scatter") {
          const d = Math.hypot(dx, dy) || 1
          const reach = REACH * (0.45 + ((seed * 7.3) % 1) * 0.85)
          const push = Math.max(0, 1 - d / reach)
          const angle = Math.atan2(dy, dx) + (((seed * 13.7) % 1) - 0.5) * 1.5
          const force = push * (1.2 + seed * 2.4)
          vx += Math.cos(angle) * force - ox * 0.008
          vy += Math.sin(angle) * force - oy * 0.008
          vx *= 0.87
          vy *= 0.87
          ox += vx
          oy += vy
        } else {
          let tx = 0, ty = 0
          if (mode === "drift" && near > 0) {
            const d = Math.hypot(hx - px, hy - py) || 1
            tx = near * (((hx - px) / d) * 14 + Math.sin(time / 420 + seed * 9) * 6)
            ty = near * (((hy - py) / d) * 14 - 16 + Math.cos(time / 380 + seed * 7) * 5)
          }
          ox += (tx - ox) * 0.09
          oy += (ty - oy) * 0.09
          vx = vy = 0
        }
        if (awake > 0.004 || Math.abs(ox) + Math.abs(oy) + Math.abs(vx) + Math.abs(vy) > 0.05) busy = true
        else awake = ox = oy = vx = vy = 0
        blocks[b + 8] = awake
        blocks[b + 9] = ox
        blocks[b + 10] = oy
        blocks[b + 11] = vx
        blocks[b + 12] = vy
      }

      for (let j = 0; j < rows; j++) {
        for (let i = 0; i < cols; i++) {
          const k = j * cols + i
          const d = k * 7
          const b = (Math.floor(j / BLOCK) * bx + Math.floor(i / BLOCK)) * 14
          const tone = dots[d + 2], mask = dots[d + 3]
          const blockTone = blocks[b + 2], blockMask = blocks[b + 3]
          // only blocks that are part of the picture turn into cats
          const awake = blockMask > 0.18 ? blocks[b + 8] : 0
          // one dot per block grows into the cat (clamped for the short blocks at the edges)
          const leader = i % BLOCK === Math.min(1, cols - 1 - (i - (i % BLOCK))) && j % BLOCK === Math.min(1, rows - 1 - (j - (j % BLOCK)))

          const size = mask < 0.06 ? 0 : real
            ? step * 1.24 * mask * (0.72 + 0.28 * tone)
            : step * 1.4 * Math.sqrt(tone) * mask
          let x = dots[d], y = dots[d + 1], out = size, morph = 0
          let r: number, g: number, bl: number
          if (leader) {
            const hop = mode === "scatter" ? Math.abs(Math.sin(time / 90 + blocks[b + 13] * 6)) * Math.min(7, Math.hypot(blocks[b + 11], blocks[b + 12]) * 2) : 0
            x += (blocks[b] - x) * awake + blocks[b + 9]
            y += (blocks[b + 1] - y) * awake + blocks[b + 10] - hop
            const catSize = step * BLOCK * (1.08 + 0.24 * blockTone) * Math.min(1, blockMask * 1.4)
            out = size + (catSize - size) * awake
            morph = awake
          } else {
            // followers fade where they are while the cat grows, then gather into it
            const gather = ramp(0.55, 1, awake)
            x += (blocks[b] + blocks[b + 9] - x) * gather
            y += (blocks[b + 1] + blocks[b + 10] - y) * gather
            out = size * (1 - ramp(0.3, 0.9, awake))
          }
          if (real) {
            const lift = 1.18 + 0.14 * morph
            r = Math.min(1, (dots[d + 4] + (blocks[b + 4] - dots[d + 4]) * morph) * lift)
            g = Math.min(1, (dots[d + 5] + (blocks[b + 5] - dots[d + 5]) * morph) * lift)
            bl = Math.min(1, (dots[d + 6] + (blocks[b + 6] - dots[d + 6]) * morph) * lift)
          } else {
            const t = tone + (blockTone - tone) * morph
            const glow = 0.42 + 0.58 * t + 0.25 * morph
            const white = Math.max(0, t - 0.7) * 2.2
            r = Math.min(1, accent[0] * glow + white * 0.55)
            g = Math.min(1, accent[1] * glow + white * 0.2)
            bl = Math.min(1, accent[2] * glow)
          }
          const sprite = Math.floor(blocks[b + 13] * 4)
          const flip = mode === "scatter" && Math.abs(blocks[b + 11]) > 0.2 ? Number(blocks[b + 11] > 0) : Number(blocks[b + 13] > 0.5)
          vertices.set([x, y, out, morph, sprite, flip, r, g, bl], k * STRIDE)
        }
      }
      gl.bufferData(gl.ARRAY_BUFFER, vertices, gl.DYNAMIC_DRAW)
      gl.clear(gl.COLOR_BUFFER_BIT)
      gl.drawArrays(gl.POINTS, 0, cols * rows)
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
    addEventListener("lab", wake)

    return () => {
      resize.disconnect()
      removeEventListener("pointermove", move)
      removeEventListener("pointerdown", move)
      removeEventListener("pointerup", away)
      removeEventListener("pointercancel", away)
      root.removeEventListener("pointerleave", away)
      removeEventListener("scroll", wake)
      removeEventListener("lab", wake)
      cancelAnimationFrame(frame)
    }
  }, [src, fx, fy, zoom, gamma])

  return (
    <div ref={box} className={`pix ${className}`} role="img" aria-label={alt}>
      <canvas ref={ref} aria-hidden="true" />
    </div>
  )
}
