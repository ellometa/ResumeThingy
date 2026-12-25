"use client"

import { useEffect, useRef } from "react"
import { SKY_FRAG } from "./aurora"
import { CHARTS, plot } from "./charts"
import { BONES, CHART, JOINTS, pose } from "./runner"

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
/* a cat's dust: bone, place along it, place across it, seed */
const DUST_VERT = `#version 300 es
precision highp float;
layout(location = 0) in vec4 a; layout(location = 1) in vec4 r; // radii, far side, trail
uniform vec2 J[${JOINTS}]; uniform vec4 cat; // x, y, size (negative runs left), brightness
uniform ivec2 bones[${BONES.length}]; uniform float tilt;
${SHARED}
out vec3 col;
void main() {
  ivec2 bone = bones[int(a.x)];
  vec2 A = J[bone.x], B = J[bone.y], d = B - A; float l = length(d);
  vec2 u = l > 1e-4 ? d / l : vec2(1.0, 0.0), n = vec2(-u.y, u.x);
  float seed = a.w, ang = a.z * 6.2832;
  float rad = mix(r.x, r.y, a.y);
  vec2 p = mix(A, B, a.y) + n * sin(ang) * rad;
  if (l < 1e-3) p = A + vec2(cos(ang), sin(ang)) * rad * sqrt(fract(seed * 17.0) * 0.5 + 0.5);
  // rounded ends, so the joints close up
  p += u * cos(ang * 3.0) * rad * 0.35;
  float edge = abs(sin(ang));
  // what it sheds: grains left hanging behind, drifting and going out
  float life = 1.0;
  if (r.w > 0.5) {
    life = fract(seed * 9.1 + time * (0.25 + 0.2 * fract(seed * 5.0)));
    float back = life * 1.5;
    p.x -= back; p.y += (fract(seed * 23.0) - 0.45) * life * 0.42 + 0.03 * sin(time * 2.0 + seed * 50.0);
    life = (1.0 - life) * (1.0 - life) * smoothstep(0.0, 0.08, life) * 0.55;
  } else p += 0.006 * vec2(sin(time * 3.0 + seed * 60.0), cos(time * 2.6 + seed * 80.0));
  float s = abs(cat.z), dir = sign(cat.z);
  vec2 w = vec2(p.x * dir, p.y); float ct = cos(tilt), st = sin(tilt); w = vec2(w.x * ct - w.y * st, w.x * st + w.y * ct);
  w = cat.xy + w * s - look * vec2(0.09, 0.05);
  // shimmer: a slow sheet of light passing nose to tail, and grains that flash on their own
  float sheet = pow(0.5 + 0.5 * sin(p.x * 5.0 + p.y * 3.0 - time * 3.2), 5.0);
  float spark = pow(0.5 + 0.5 * sin(time * (2.0 + 5.0 * fract(seed * 3.3)) + seed * 100.0), 14.0);
  float lum = (0.22 + 0.50 * edge * edge + 0.95 * sheet + 4.0 * spark * step(0.6, fract(seed * 31.0))) * mix(1.0, 0.42, r.z) * life;
  if (int(a.x) == ${BONES.length - 1} && r.w < 0.5) lum = 1.6;
  vec3 tint = mix(mix(BLUE, ICE, 0.35 + 0.65 * edge), GOLD, clamp(sheet * 0.85 + spark * 0.5, 0.0, 1.0));
  if (int(a.x) == ${BONES.length - 1}) tint = GOLD;
  col = tint * lum * cat.w * quiet(w.x);
  gl_Position = vec4(w.x / aspect, w.y, 0.0, 1.0);
  gl_PointSize = px * (1.3 + 1.5 * fract(seed * 11.0) + 3.0 * spark) * mix(0.75, 1.15, clamp(s * 2.0, 0.0, 1.0));
}`
const DUST_FRAG = `#version 300 es
precision highp float; in vec3 col; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; o = vec4(col * exp(-dot(q, q) * 2.6), 1.0); }`

/* Three cats, each on its own lap. size, height, lap (s), start in the lap, direction, grains */
const CATS = [
  { size: 0.40, y: -0.62, lap: 15, from: 0.30, dir: 1, grains: 12000 },
  { size: 0.22, y: 0.02, lap: 21, from: 0.02, dir: -1, grains: 4200 },
  { size: 0.15, y: 0.44, lap: 26, from: 0.55, dir: 1, grains: 2600 },
]
const STARS = 4200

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
    const sky = program(FULL, SKY_FRAG), blit = program(FULL, BLIT), star = program(STAR_VERT, STAR_FRAG), line = program(LINE_VERT, LINE_FRAG), dust = program(DUST_VERT, DUST_FRAG)
    if (![sky, blit, star, line, dust].every((q) => gl.getProgramParameter(q.p, gl.LINK_STATUS))) { canvas.style.display = "none"; return }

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
    const field: number[] = [], bright: number[][] = []
    for (let i = 0; i < STARS; i++) {
      const band = rnd() < 0.5, x = rnd() * 2.1 - 1.05, g = (rnd() + rnd() + rnd() - 1.5) * 0.42
      const y = band ? x * 0.55 + 0.12 + g : rnd() * 2.1 - 1.05, m = 0.20 + 0.16 * rnd() ** 2 + 0.52 * rnd() ** (band ? 26 : 18)
      field.push(x, y, m, 0.4 + rnd() * 1.2, rnd(), rnd(), 0, 0)
      if (m > 0.3) bright.push([x, y])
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

    const total = BONES.reduce((a, b) => a + b[4], 0), grains: number[] = [], most = CATS[0].grains
    for (let i = 0; i < most; i++) {
      let pick = rnd() * total, b = 0
      while ((pick -= BONES[b][4]) > 0 && b < BONES.length - 1) b++
      grains.push(b, rnd(), rnd(), rnd(), BONES[b][2], BONES[b][3], BONES[b][5], rnd() < 0.22 ? 1 : 0)
    }
    const dustBuf = buffer(new Float32Array(grains), 2, 0)
    gl.useProgram(dust.p); gl.uniform2iv(dust.u("bones"), BONES.flatMap((b) => [b[0], b[1]]))
    const J = new Float32Array(JOINTS * 2)

    const MOST = 160, live = new Float32Array(MOST * 12), liveBuf = buffer(null, 3, 1, live.byteLength), liveStars = new Float32Array(MOST * 8), liveStarBuf = buffer(null, 2, 0, liveStars.byteLength)
    const bare = gl.createVertexArray(), deep = !!gl.getExtension("EXT_color_buffer_float") || !!gl.getExtension("EXT_color_buffer_half_float")
    const tex = gl.createTexture(), fbo = gl.createFramebuffer()
    gl.bindTexture(gl.TEXTURE_2D, tex)
    for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v)

    let w = 1, h = 1, sw = 1, sh = 1, aspect = 1, scale = 1, frame = 0, seen = true, last = 0, slow = 0, count = 0, steps = 0, born = 0, skyAt = -1e9, calm = 0
    const cam = { x: 0, y: 0, in: 0 }, look = { x: 0, y: 0, in: 0, px: 0, py: 0 }
    const wake = () => { if (!frame && seen && !document.hidden && !signal.aborted) { last = 0; frame = requestAnimationFrame(draw) } }
    const size = () => {
      const cw = holder.clientWidth, ch = holder.clientHeight
      if (!cw || !ch) return
      aspect = cw / ch; scale = Math.min(devicePixelRatio || 1, [2, 1.5, 1][steps])
      w = canvas.width = Math.round(cw * scale); h = canvas.height = Math.round(ch * scale)
      const k = 560 / Math.max(cw, ch); sw = Math.round(cw * k); sh = Math.round(ch * k)
      gl.bindTexture(gl.TEXTURE_2D, tex); gl.texImage2D(gl.TEXTURE_2D, 0, deep ? gl.RGBA16F : gl.RGBA, sw, sh, 0, gl.RGBA, deep ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null)
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); gl.bindFramebuffer(gl.FRAMEBUFFER, null)
      lay(aspect > 1.05); skyAt = -1e9; wake()
    }
    if (!still && matchMedia("(pointer: fine)").matches) {
      addEventListener("pointermove", (e) => { const r = canvas.getBoundingClientRect(); cam.x = ((e.clientX - r.left) / r.width) * 2 - 1; cam.y = 1 - ((e.clientY - r.top) / r.height) * 2; cam.in = Math.abs(cam.y) < 1 ? 1 : 0 }, { passive: true, signal })
      document.documentElement.addEventListener("pointerleave", () => { cam.x = cam.y = cam.in = 0 }, { signal })
    }
    addEventListener("scroll", () => { calm = Math.min(1, Math.max(0, scrollY / (holder.offsetHeight || 1))) }, { passive: true, signal })
    const near = new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) wake() }); near.observe(canvas)
    document.addEventListener("visibilitychange", wake, { signal })
    const watch = new ResizeObserver(size); watch.observe(holder)
    canvas.addEventListener("webglcontextlost", () => { stop.abort(); canvas.style.opacity = "0" }, { signal })

    const draw = (now: number) => {
      frame = 0
      if (signal.aborted) return
      born ||= now
      const ms = last ? now - last : 16; last = now
      if (!still && ms < 200) { count++; if (ms > 21) slow++; if (count > 90) { if (slow > 45 && steps < 2) { steps++; size() } slow = count = 0 } }
      const t = still ? 9 : (now - born) / 1000, on = still ? 1 : Math.min(1, t / 1.6), ease = 1 - Math.exp(-Math.min(ms, 50) / 380), quick = 1 - Math.exp(-Math.min(ms, 50) / 90)
      look.x += (cam.x - look.x) * ease; look.y += (cam.y - look.y) * ease; look.in += (cam.in - look.in) * ease; look.px += (cam.x - look.px) * quick; look.py += (cam.y - look.py) * quick

      gl.disable(gl.BLEND)
      if (now - skyAt > 30) {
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

      let n = 0, stars = 0
      const thread = (ax: number, ay: number, bx: number, by: number, lum: number) => { if (n < MOST) live.set([0, ay, 0, by, ax, bx, 0, 0, 0, lum, 1, 0], n++ * 12) }
      // the pointer strings up whichever stars are near it
      if (look.in > 0.02) {
        const X = look.px * aspect, Y = look.py, close = bright.map(([x, y]) => [x * aspect, y, Math.hypot(x * aspect - X, y - Y)]).filter((q) => q[2] < 0.34).sort((a, b) => a[2] - b[2]).slice(0, 7)
        close.forEach(([x, y, d], i) => { const lum = look.in * 0.5 * (1 - d / 0.34); thread(X, Y, x, y, lum); if (i) thread(close[i - 1][0], close[i - 1][1], x, y, lum * 0.8) })
      }
      // a meteor now and then
      const lap = Math.floor(t / 7.5), m = (t - lap * 7.5) / 0.9
      if (m < 1 && lap > 0 && !still) { const r = (k: number) => { const v = Math.sin(lap * 12.9898 + k * 78.233) * 43758.5453; return v - Math.floor(v) }, x = (r(1) * 1.2 - 0.2) * aspect, y = 0.95 - r(2) * 0.4, hx = x - m * 0.9, hy = y - m * 0.42; for (let i = 0; i < 8; i++) thread(hx + i * 0.034, hy + i * 0.016, hx + (i + 1) * 0.034, hy + (i + 1) * 0.016, Math.sin(m * Math.PI) * (1 - i / 8) ** 2 * 1.8) }

      CATS.forEach((c, i) => {
        if (aspect <= 1.05 && i === 1) return
        const s = c.size * (aspect > 1.05 ? 1 : 0.8), run = still ? 0.62 : (t / c.lap + c.from) % 1, span = aspect + s * 2.6
        const x = (-span + run * 2 * span) * c.dir, slope = 0.045, wave = 1.7, y = c.y + slope * Math.sin(x * wave + i * 2), tilt = Math.atan(slope * wave * Math.cos(x * wave + i * 2))
        // stride length matches the ground covered, so the feet do not skate
        const phase = (run * 2 * span) / s / 2.75
        pose(phase - Math.floor(phase), J, t + i * 3)
        use(dust); gl.uniform2fv(dust.u("J"), J); gl.uniform4f(dust.u("cat"), x, y, s * c.dir, [0.27, 0.36, 0.36][i] * on); gl.uniform1f(dust.u("tilt"), tilt)
        gl.bindVertexArray(dustBuf.vao); gl.drawArrays(gl.POINTS, 0, aspect > 1.05 ? c.grains : c.grains * 0.4)
        const ct = Math.cos(tilt), st = Math.sin(tilt), at = (j: number) => { const px = J[j * 2] * c.dir, py = J[j * 2 + 1]; return [x + (px * ct - py * st) * s - look.x * 0.04, y + (px * st + py * ct) * s - look.y * 0.02] }
        for (const [a, b] of CHART) { const A = at(a), B = at(b); thread(A[0], A[1], B[0], B[1], (a >= 19 && a < 25) || (b >= 19 && b < 25) ? 0.12 : 0.34) }
        for (const j of [12, 0, 1, 2, 3, 6, 8, 4, 13, 15, 16, 18]) { const [px, py] = at(j); if (stars < MOST) liveStars.set([0, py, 0.40 + 0.9 * s, 0.2, j / 27, j % 3 ? 0.5 : 0.95, 0, px], stars++ * 8) }
      })
      gl.bindBuffer(gl.ARRAY_BUFFER, liveBuf.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, live, 0, n * 12); threads(liveBuf.vao, n, 1)
      gl.bindBuffer(gl.ARRAY_BUFFER, liveStarBuf.buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, liveStars, 0, stars * 8); use(star); gl.bindVertexArray(liveStarBuf.vao); gl.drawArrays(gl.POINTS, 0, stars)
      if (!still) frame = seen && !document.hidden ? requestAnimationFrame(draw) : 0
    }
    size()
    return () => { stop.abort(); cancelAnimationFrame(frame); near.disconnect(); watch.disconnect() }
  }, [])
  return <div ref={ref} className={className} role="img" aria-label={label}><canvas /></div>
}
