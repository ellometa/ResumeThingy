"use client"

import { useEffect, useRef } from "react"
import { SKY_FRAG } from "./aurora"
import { CHARTS, plot } from "./charts"
import { FAR, STRIDE, STROKES, pose } from "./runner"

/* Units everywhere below: y runs -1 to 1, x runs -aspect to aspect. */
const FULL = `#version 300 es
out vec2 uv; void main() { uv = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2); gl_Position = vec4(uv * 2.0 - 1.0, 0.0, 1.0); }`
const BLIT = `#version 300 es
precision highp float; in vec2 uv; out vec4 o; uniform sampler2D tex; uniform float on;
void main() {
  vec3 c = max(texture(tex, uv).rgb - vec3(0.00121, 0.00212, 0.00304), 0.0) * 1.5 * on;
  c = c / (1.0 + 0.35 * c);
  c = mix(12.92 * c, 1.055 * pow(max(c, 1e-5), vec3(1.0 / 2.4)) - 0.055, step(0.0031308, c));
  c = vec3(4.0, 7.0, 10.0) / 255.0 + c * (1.0 - vec3(4.0, 7.0, 10.0) / 255.0);
  c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0;
  o = vec4(c, 1.0);
}`
const SHARED = `
uniform float time, aspect, px, on; uniform vec2 look;
const vec3 ICE = vec3(0.62, 0.80, 1.0), BLUE = vec3(0.22, 0.50, 1.0), GOLD = vec3(1.0, 0.80, 0.42);
float quiet(float x) { return aspect > 1.05 ? mix(0.38, 1.0, smoothstep(-0.38, 0.06, x / aspect)) : 1.0; } // dimmer behind the words
`
/* position (x as a share of the half width when a.w > 0), brightness, colour, depth */
const STAR_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a; layout(location = 1) in vec4 b;
${SHARED}
out vec3 col; out float big;
void main() {
  vec2 p = vec2(a.x * aspect + b.w, a.y);
  float depth = a.w, seed = b.x;
  p -= look * vec2(0.05, 0.03) * depth;
  float tw = 0.62 + 0.38 * sin(time * (0.6 + 2.2 * fract(seed * 7.3)) + seed * 40.0);
  tw *= 0.85 + 0.15 * sin(time * 5.3 + seed * 91.0);
  float m = a.z * mix(1.0, tw, 0.85);
  float rise = clamp(on * 2.2 - fract(seed * 13.7) * 1.2, 0.0, 1.0);
  col = (1.0 + 1.1 * (1.0 - smoothstep(0.45, 0.9, a.z))) * mix(mix(BLUE, ICE, smoothstep(0.0, 0.5, b.y)), GOLD, smoothstep(0.72, 0.95, b.y)) * m * rise * quiet(p.x);
  big = smoothstep(0.45, 0.9, a.z);
  gl_Position = vec4(p.x / aspect, p.y, 0.0, 1.0);
  gl_PointSize = px * mix(1.6 + 4.0 * a.z * fract(seed * 3.1 + 0.4), 40.0 * a.z, big);
}`
const STAR_FRAG = `#version 300 es
precision highp float; in vec3 col; in float big; out vec4 o;
void main() {
  vec2 q = gl_PointCoord * 2.0 - 1.0; float r = length(q), fade = smoothstep(1.0, 0.6, r);
  float dot_ = exp(-r * r * 4.5);
  float glow = exp(-r * r * 90.0) * 2.0 + 0.16 / (1.0 + r * r * 60.0) + 0.55 * (exp(-abs(q.x) * 55.0) * exp(-abs(q.y) * 5.5) + exp(-abs(q.y) * 55.0) * exp(-abs(q.x) * 5.5));
  o = vec4(col * mix(dot_, glow, big) * fade, 1.0);
}`
/* threads: two ends, drawn as thin quads. e = start time, brightness, pace, 0 */
const LINE_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 ends; layout(location = 1) in vec4 off; layout(location = 2) in vec4 e;
${SHARED}
uniform float fixedOn, thick; // half a thread, in page units
out float k, side, lum, len;
void main() {
  vec2 A = vec2(ends.x * aspect + off.x, ends.y) - look * vec2(0.05, 0.03), B = vec2(ends.z * aspect + off.y, ends.w) - look * vec2(0.05, 0.03);
  float draw = fixedOn > 0.5 ? 1.0 : smoothstep(0.0, 1.0, (time - e.x) * 1.4);
  k = float(gl_VertexID >> 1); side = float(gl_VertexID & 1) * 2.0 - 1.0;
  vec2 d = B - A; len = length(d); vec2 u = d / max(len, 1e-5);
  float gap = fixedOn > 0.5 ? 0.0 : min(0.014, len * 0.2); // charts stop short of the star
  A += u * gap; B -= u * gap;
  vec2 p = mix(A, A + (B - A) * draw, k);
  p += vec2(-u.y, u.x) * side * thick;
  lum = e.y * quiet(p.x) * step(0.001, draw);
  gl_Position = vec4(p.x / aspect, p.y, 0.0, 1.0);
}`
const LINE_FRAG = `#version 300 es
precision highp float; in float k, side, lum, len; out vec4 o;
${SHARED}
void main() {
  float pulse = exp(-pow((fract(time * 0.13 - k * len * 0.6 + len * 3.7) - 0.5) * 9.0, 2.0));
  o = vec4(mix(BLUE, ICE, 0.35 + 0.65 * pulse) * lum * (0.55 + 1.1 * pulse) * smoothstep(1.0, 0.3, abs(side)) * on, 1.0);
}`
/* a cat: strokes melted into a single body of moving light. Drawn in tiles: each knows which strokes can reach it, and empty ones are dropped */
const TILES = [28, 16]
const CAT_VERT = `#version 300 es
precision highp float;
uniform vec4 cat, S[${STROKES.length}]; uniform vec3 R[${STROKES.length}]; uniform float tilt; // cat: x, y, size (negative runs left), brightness
${SHARED}
out vec2 p; out float dim; flat out uint reach;
void main() {
  vec2 c = vec2(gl_VertexID & 1, gl_VertexID >> 1), n = vec2(${TILES[0]}, ${TILES[1]}), tile = vec2(gl_InstanceID % ${TILES[0]}, gl_InstanceID / ${TILES[0]});
  vec2 lo = vec2(-1.12, -0.20), size = (vec2(1.22, 0.98) - lo) / n, mid = lo + (tile + 0.5) * size;
  float around = length(size) * 0.5, nearest = 9.0;
  reach = 0u;
  for (int i = 0; i < ${STROKES.length}; i++) {
    vec2 a = S[i].xy, ab = S[i].zw - a; float h = clamp(dot(mid - a, ab) / dot(ab, ab), 0.0, 1.0), d = length(mid - a - ab * h) - mix(R[i].x, R[i].y, h) - around;
    nearest = min(nearest, d); if (d < 0.24) reach |= 1u << uint(i);
  }
  if (nearest > 0.17) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  p = lo + (tile + c) * size;
  float s = abs(cat.z), ct = cos(tilt), st = sin(tilt); vec2 w = vec2(p.x * sign(cat.z), p.y);
  w = cat.xy + vec2(w.x * ct - w.y * st, w.x * st + w.y * ct) * s - look * vec2(0.09, 0.05);
  dim = quiet(w.x); gl_Position = vec4(w.x / aspect, w.y, 0.0, 1.0);
}`
const CAT_FRAG = `#version 300 es
precision highp float;
in vec2 p; in float dim; flat in uint reach; out vec4 o;
uniform vec4 cat, S[${STROKES.length}]; uniform vec3 R[${STROKES.length}]; uniform float own;
${SHARED}
float hash(vec2 q) { vec3 v = fract(vec3(q.xyx) * 0.1031); v += dot(v, v.yzx + 33.33); return fract((v.x + v.y) * v.z); }
float noise(vec2 q) { vec2 i = floor(q), f = fract(q); f = f * f * (3.0 - 2.0 * f); return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), f.x), f.y); }
float melt(float a, float b, float k) { float h = max(k - abs(a - b), 0.0) / k; return min(a, b) - h * h * k * 0.25; }
float body(vec2 q, int from, int to) {
  float d = 9.0;
  for (int i = from; i < to; i++) { if ((reach >> uint(i) & 1u) == 0u) continue; vec2 a = S[i].xy, ab = S[i].zw - a; float h = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0); d = melt(d, length(q - a - ab * h) - mix(R[i].x, R[i].y, h), R[i].z); }
  return d;
}
vec3 light(float d, float flow, float stars, float aa) {
  if (d > 0.17) return vec3(0.0);
  float in_ = smoothstep(aa, -aa, d), rim = exp(-abs(d) * 34.0), sheet = pow(0.5 + 0.5 * sin(p.x * 3.4 + p.y * 2.0 - time * 1.9 + own + flow * 2.2), 3.0);
  vec3 silk = mix(mix(BLUE, ICE, 0.25 + 0.75 * flow), GOLD, sheet * 0.9);
  vec3 c = silk * in_ * (0.10 + 0.62 * flow * flow + 0.40 * sheet * flow) + mix(ICE, GOLD, sheet * 0.6) * rim * (0.26 + 0.52 * flow) * mix(0.55, 1.0, in_);
  c += mix(ICE, GOLD, step(0.6, flow)) * stars * in_;
  return c + mix(mix(BLUE, ICE, 0.5), GOLD, sheet * 0.6) * exp(-max(d, 0.0) * 16.0) * 0.12 * (1.0 - in_) * smoothstep(0.17, 0.09, d);
}
void main() {
  // silk: long folds sliding from nose to tail
  vec2 q = vec2(p.x * 2.6 + time * 1.5 + own, p.y * 9.0 + 0.9 * sin(p.x * 4.0 + time * 1.3));
  float flow = noise(q) * 0.62 + noise(q * vec2(2.1, 2.3) + 7.0) * 0.38; flow = smoothstep(0.22, 0.80, flow);
  // stars inside, as if the cat were cut out of a brighter sky
  vec2 g = (p + vec2(time * 0.05, 0.0)) * 26.0, cell = floor(g), spot = 0.2 + 0.6 * vec2(hash(cell + own), hash(cell + 31.7));
  float pick = hash(cell + 77.1), stars = step(0.45, pick) * exp(-dot(g - cell - spot, g - cell - spot) * 70.0) * (0.35 + 1.9 * pow(0.5 + 0.5 * sin(time * (1.2 + 3.0 * pick) + pick * 90.0), 4.0));
  float unit = fwidth(p.y) + 1e-5, near = body(p, ${FAR}, ${STROKES.length}), far = body(p, 0, ${FAR});
  float over = smoothstep(unit, -unit, near);
  vec3 c = light(near, max(flow, 0.22), stars, unit) + light(far, max(flow, 0.35), stars, unit) * 0.62 * (1.0 - 0.65 * over);
  vec2 edge = smoothstep(vec2(-1.12, -0.20), vec2(-1.02, -0.10), p) * smoothstep(vec2(1.22, 0.98), vec2(1.12, 0.88), p);
  o = vec4(c * cat.w * dim * edge.x * edge.y, 1.0);
}`
/* the sparks it leaves behind: stroke, place along it, seed, seed */
const DUST_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a;
uniform vec4 cat, S[${STROKES.length}]; uniform float tilt;
${SHARED}
out vec3 col;
void main() {
  vec4 s4 = S[int(a.x)]; float life = fract(a.w + time * (0.16 + 0.16 * a.z)), s = abs(cat.z), ct = cos(tilt), st = sin(tilt), curl = life * 5.0 + a.z * 40.0;
  vec2 p = mix(s4.xy, s4.zw, a.y) + vec2(-life * 1.7, (a.z - 0.45) * life * 0.34) + 0.07 * life * vec2(cos(curl), sin(curl));
  vec2 w = vec2(p.x * sign(cat.z), p.y); w = cat.xy + vec2(w.x * ct - w.y * st, w.x * st + w.y * ct) * s - look * vec2(0.09, 0.05);
  float lum = (1.0 - life) * (1.0 - life) * smoothstep(0.0, 0.10, life) * (0.5 + 0.5 * sin(time * 4.0 + a.w * 90.0));
  col = mix(ICE, GOLD, step(0.55, fract(a.w * 7.0))) * lum * cat.w * 1.5 * quiet(w.x);
  gl_Position = vec4(w.x / aspect, w.y, 0.0, 1.0); gl_PointSize = px * (1.5 + 2.6 * fract(a.z * 11.0));
}`
const DUST_FRAG = `#version 300 es
precision highp float; in vec3 col; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; o = vec4(col * exp(-dot(q, q) * 2.6), 1.0); }`

/* Two cats: size, height, lap (s), start in the lap, direction */
const CATS = [
  { size: 0.46, y: -0.60, lap: 12.5, from: 0.30, dir: 1 },
  { size: 0.25, y: 0.30, lap: 16.7, from: 0.08, dir: -1 },
]
const SPARKS = 420, SWAY = 0.6 // how far the sky leans after the pointer
const STARS = 4200, TAU = Math.PI * 2

export default function NightSky({ className, label }: { className?: string; label: string }) {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const holder = ref.current!, canvas = holder.querySelector("canvas")!, ctx = canvas.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" })
    if (!ctx) return
    const gl = ctx, stop = new AbortController(), { signal } = stop, still = matchMedia("(prefers-reduced-motion: reduce)").matches
    const program = (v: string, f: string) => {
      const p = gl.createProgram()!
      for (const [type, src] of [[gl.VERTEX_SHADER, v], [gl.FRAGMENT_SHADER, f]] as const) { const s = gl.createShader(type)!; gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(s)); gl.attachShader(p, s) }
      gl.linkProgram(p)
      const at = new Map<string, WebGLUniformLocation | null>()
      return { p, u: (n: string) => { if (!at.has(n)) at.set(n, gl.getUniformLocation(p, n)); return at.get(n)! } }
    }
    const sky = program(FULL, SKY_FRAG), blit = program(FULL, BLIT), star = program(STAR_VERT, STAR_FRAG), line = program(LINE_VERT, LINE_FRAG), dust = program(DUST_VERT, DUST_FRAG), feline = program(CAT_VERT, CAT_FRAG)
    if (![sky, blit, star, line, dust, feline].every((q) => gl.getProgramParameter(q.p, gl.LINK_STATUS))) { canvas.style.display = "none"; return }

    let seed = 5
    const rnd = () => { seed = (seed + 0x6d2b79f5) | 0; let q = Math.imul(seed ^ (seed >>> 15), 1 | seed); q = (q + Math.imul(q ^ (q >>> 7), 61 | q)) ^ q; return ((q ^ (q >>> 14)) >>> 0) / 4294967296 }
    /** One buffer of vec4s, `per` to a vertex or an instance. */
    const buffer = (data: Float32Array | null, per: number, divisor: number, bytes = 0) => {
      const vao = gl.createVertexArray(), buf = gl.createBuffer()
      gl.bindVertexArray(vao); gl.bindBuffer(gl.ARRAY_BUFFER, buf)
      if (data) gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW); else gl.bufferData(gl.ARRAY_BUFFER, bytes, gl.DYNAMIC_DRAW)
      for (let i = 0; i < per; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, per * 16, i * 16); gl.vertexAttribDivisor(i, divisor) }
      return { vao, buf }
    }

    /* the field: half of it scattered, half along a milky band */
    const field: number[] = []
    for (let i = 0; i < STARS; i++) {
      const band = rnd() < 0.5, x = rnd() * 2.1 - 1.05, g = (rnd() + rnd() + rnd() - 1.5) * 0.42
      const y = band ? x * 0.55 + 0.12 + g : rnd() * 2.1 - 1.05, m = 0.20 + 0.16 * rnd() ** 2 + 0.52 * rnd() ** (band ? 26 : 18)
      field.push(x, y, m, 0.4 + rnd() * 1.2, rnd(), rnd(), 0, 0)
    }
    const fieldBuf = buffer(new Float32Array(field), 2, 0)

    /* the charts, laid out again when the shape of the window changes */
    let chartStars = { vao: null as WebGLVertexArrayObject | null, n: 0 }, chartLines = { vao: null as WebGLVertexArrayObject | null, n: 0 }, wasWide: boolean | null = null
    const lay = (wide: boolean) => {
      if (wide === wasWide) return
      wasWide = wide
      const s: number[] = [], l: number[] = []
      CHARTS.filter((c) => wide || c.small).forEach((c, i) => {
        const p = plot(c), cx = wide ? c.at[0] : (c.at[0] - 0.45) * 1.1, z = wide ? 1 : 0.9
        p.forEach(([x, y], j) => s.push(cx, c.at[1] + y * z, 0.45 + 0.5 * c.stars[j][2], 1, rnd(), j ? 0.25 + rnd() * 0.45 : 0.95, 0, x * z))
        c.lines.forEach(([a, b], j) => l.push(cx, c.at[1] + p[a][1] * z, cx, c.at[1] + p[b][1] * z, p[a][0] * z, p[b][0] * z, 0, 0, 0.9 + i * 0.35 + j * 0.22, 0.62, 1, 0))
      })
      chartStars = { vao: buffer(new Float32Array(s), 2, 0).vao, n: s.length / 8 }; chartLines = { vao: buffer(new Float32Array(l), 3, 1).vao, n: l.length / 12 }
    }

    const sparks = buffer(new Float32Array(Array.from({ length: SPARKS }, () => [FAR + Math.floor(rnd() * (STROKES.length - FAR)), rnd(), rnd(), rnd()]).flat()), 1, 0)
    const strokes = new Float32Array(STROKES.length * 4)
    gl.useProgram(feline.p); gl.uniform3fv(feline.u("R"), STROKES.flat())

    const MOST = 8, live = new Float32Array(MOST * 12), liveBuf = buffer(null, 3, 1, live.byteLength)
    const bare = gl.createVertexArray(), deep = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float")
    const tex = gl.createTexture(), fbo = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)

    let w = 1, h = 1, sw = 1, sh = 1, aspect = 1, scale = 1, frame = 0, seen = true, last = 0, slow = 0, count = 0, steps = 0, clock = 0, skyAt = -1e9, calm = 0
    const cam = { x: 0, y: 0 }, look = { x: 0, y: 0 }
    const wake = () => { if (!frame && seen && !document.hidden && !signal.aborted) { last = 0; frame = requestAnimationFrame(draw) } }
    const size = () => {
      const cw = holder.clientWidth, ch = holder.clientHeight
      if (!cw || !ch) return
      aspect = cw / ch; scale = Math.min(devicePixelRatio || 1, [1.6, 1.25, 1][steps]) // all soft light: past 1.6 the eye gains nothing
      w = canvas.width = Math.round(cw * scale); h = canvas.height = Math.round(ch * scale)
      const k = 420 / Math.max(cw, ch); sw = Math.round(cw * k); sh = Math.round(ch * k)
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, deep ? gl.RGBA16F : gl.RGBA, sw, sh, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      lay(aspect > 1.05); skyAt = -1e9; wake()
    }
    if (!still && matchMedia("(pointer: fine)").matches) {
      // measured against the window, not the canvas: scrolling the page must never swing the sky
      addEventListener("pointermove", (e) => { cam.x = ((e.clientX / innerWidth) * 2 - 1) * SWAY; cam.y = (1 - (e.clientY / innerHeight) * 2) * SWAY }, { passive: true, signal })
      document.documentElement.addEventListener("pointerleave", () => { cam.x = cam.y = 0 }, { signal })
    }
    addEventListener("scroll", () => { calm = Math.min(1, Math.max(0, scrollY / (holder.offsetHeight || 1))) }, { passive: true, signal })
    const near = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake() }, { rootMargin: "200px" }); near.observe(canvas)
    document.addEventListener("visibilitychange", wake, { signal })
    const watch = new ResizeObserver(size); watch.observe(holder)
    canvas.addEventListener("webglcontextlost", () => { stop.abort(); canvas.style.opacity = "0" }, { signal })

    const draw = (now: number) => {
      frame = 0
      if (signal.aborted) return
      const ms = last ? now - last : 16; last = now
      clock += Math.min(ms, 100) / 1000 // stands still while the sky is out of view, so it resumes where it was left
      if (!still && ms < 200) { count++; if (ms > 21) slow++; if (count > 90) { if (slow > 45 && steps < 2) { steps++; size() } slow = count = 0 } }
      const t = still ? 9 : clock, on = still ? 1 : Math.min(1, t / 1.6), ease = 1 - Math.exp(-Math.min(ms, 50) / 380)
      look.x += (cam.x - look.x) * ease; look.y += (cam.y - look.y) * ease

      gl.disable(gl.BLEND)
      if (now - skyAt > 45) {
        skyAt = now
        gl.bindFramebuffer(gl.FRAMEBUFFER, fbo)
        if (aspect > 1.05) gl.viewport(0, 0, sw, sh); else gl.viewport(-sw * 0.8, 0, sw * 1.8, sh) // on phones, the lit side of it
        gl.useProgram(sky.p); gl.uniform2f(sky.u("res"), sw, sh); gl.uniform1f(sky.u("time"), t + 40); gl.uniform2f(sky.u("look"), look.x, look.y); gl.uniform1f(sky.u("calm"), calm)
        gl.bindVertexArray(bare); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      }
      gl.viewport(0, 0, w, h)
      gl.useProgram(blit.p); gl.uniform1f(blit.u("on"), on); gl.bindVertexArray(bare); gl.bindTexture(gl.TEXTURE_2D, tex); gl.drawArrays(gl.TRIANGLES, 0, 3)

      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE)
      const use = (q: typeof star) => { gl.useProgram(q.p); gl.uniform1f(q.u("time"), t); gl.uniform1f(q.u("aspect"), aspect); gl.uniform1f(q.u("px"), scale * Math.min(1, 0.45 + 0.55 * (h / scale) / 800)); gl.uniform1f(q.u("on"), on); gl.uniform2f(q.u("look"), look.x, look.y) }
      const threads = (vao: WebGLVertexArrayObject | null, n: number, fixed: number) => { use(line); gl.uniform1f(line.u("fixedOn"), fixed); gl.uniform1f(line.u("thick"), 1.6 * scale / h); gl.bindVertexArray(vao); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, n) }
      use(star); gl.bindVertexArray(fieldBuf.vao); gl.drawArrays(gl.POINTS, 0, aspect > 1.05 ? STARS : STARS * 0.4); gl.bindVertexArray(chartStars.vao); gl.drawArrays(gl.POINTS, 0, chartStars.n)
      threads(chartLines.vao, chartLines.n, still ? 1 : 0)

      let n = 0
      const thread = (ax: number, ay: number, bx: number, by: number, lum: number) => { if (n < MOST) live.set([0, ay, 0, by, ax, bx, 0, 0, 0, lum, 1, 0], n++ * 12) }
      // a meteor now and then
      const lap = Math.floor(t / 7.5), m = (t - lap * 7.5) / 0.9
      if (m < 1 && lap > 0 && !still) { const r = (k: number) => { const v = Math.sin(lap * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }, x = (r(1) * 1.2 - 0.2) * aspect, y = 0.95 - r(2) * 0.4, hx = x - m * 0.9, hy = y - m * 0.42; for (let i = 0; i < 8; i++) thread(hx + i * 0.034, hy + i * 0.016, hx + (i + 1) * 0.034, hy + (i + 1) * 0.016, Math.sin(m * Math.PI) * (1 - i / 8) ** 2 * 1.8) }

      CATS.forEach((c, i) => {
        const s = c.size * (aspect > 1.05 ? 1 : 0.8), lap = still ? 0.62 : t / c.lap + c.from, span = aspect + s * 2.6
        // it surges and eases rather than sliding along at one speed, and rides a long swell
        const run = lap % 1, surge = 0.012 * Math.sin(run * TAU * 3), x = (-span + (run + surge) * 2 * span) * c.dir, y = c.y + 0.055 * Math.sin(x * 1.7 + i * 2) + 0.02 * Math.sin(x * 4.1 + i), tilt = Math.atan(0.0935 * Math.cos(x * 1.7 + i * 2) + 0.05 * Math.cos(x * 4.1 + i))
        pose(((run + surge) * 2 * span) / s / STRIDE, strokes)
        for (const q of [feline, dust]) {
          use(q); gl.uniform4fv(q.u("S"), strokes); gl.uniform4f(q.u("cat"), x, y, s * c.dir, [1, 0.95][i] * on); gl.uniform1f(q.u("tilt"), tilt)
          if (q === feline) { gl.uniform1f(q.u("own"), i * 5.3); gl.bindVertexArray(bare); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, TILES[0] * TILES[1]) } else if (!still) { gl.bindVertexArray(sparks.vao); gl.drawArrays(gl.POINTS, 0, SPARKS) }
        }
      })
      if (n) { gl.bindBuffer(gl.ARRAY_BUFFER, liveBuf.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, live, 0, n * 12); threads(liveBuf.vao, n, 1) }
      if (!still) frame = seen && !document.hidden ? requestAnimationFrame(draw) : 0
    }
    size()
    return () => { stop.abort(); cancelAnimationFrame(frame); near.disconnect(); watch.disconnect() }
  }, [])
  return <div ref={ref} className={className} role="img" aria-label={label}><canvas /></div>
}
