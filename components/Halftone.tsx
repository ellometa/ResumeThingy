"use client"

import { useEffect, useRef } from "react"

const VERT = `attribute vec2 p; void main() { gl_Position = vec4(p, 0.0, 1.0); }`

// One dot per rotated grid cell; dot area follows the brightness sampled at the cell centre.
const FRAG = `
precision mediump float;
uniform sampler2D img;
uniform vec2 res, imgRes, mouse, focus;
uniform float cell;
uniform vec3 ink;
const float A = 0.4;
void main() {
  mat2 rot = mat2(cos(A), sin(A), -sin(A), cos(A));
  vec2 g = rot * gl_FragCoord.xy / cell;
  vec2 centre = (floor(g) + 0.5) * cell * rot;
  // "cover" fit
  float s = max(res.x / imgRes.x, res.y / imgRes.y);
  vec2 uv = (centre - 0.5 * res) / (imgRes * s) + 0.5;
  vec3 c = texture2D(img, vec2(uv.x, 1.0 - uv.y)).rgb;
  float l = smoothstep(0.08, 0.95, dot(c, vec3(0.299, 0.587, 0.114)));
  // keep the subject, fade the background
  l *= 1.0 - smoothstep(0.28, 0.62, distance(uv, focus));
  float near = 1.0 - smoothstep(0.0, cell * 16.0, distance(centre, mouse));
  float r = cell * 0.62 * sqrt(l) * (1.0 + 0.45 * near);
  float d = distance(gl_FragCoord.xy, centre);
  float a = (1.0 - smoothstep(r - 1.0, r + 1.0, d)) * step(0.01, l);
  gl_FragColor = vec4(ink * a, a);
}`

type Props = { src: string; className?: string; focus?: [number, number] }

export default function Halftone({ src, className, focus = [0.5, 0.55] }: Props) {
  const ref = useRef<HTMLCanvasElement>(null)
  const [fx, fy] = focus

  useEffect(() => {
    const canvas = ref.current!
    const gl = canvas.getContext("webgl", { premultipliedAlpha: true })
    if (!gl) return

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

    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer())
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW)
    gl.enableVertexAttribArray(0)
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0)

    const u = (name: string) => gl.getUniformLocation(prog, name)
    const uRes = u("res")
    const uMouse = u("mouse")
    const uCell = u("cell")
    const ink = getComputedStyle(canvas).getPropertyValue("--accent").trim() || "#6fd3ff"
    gl.uniform3f(u("ink"), ...([1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16) / 255) as [number, number, number]))
    gl.uniform2f(u("focus"), fx, fy)

    let mouse = [-1e4, -1e4]
    let frame = 0
    let ready = false
    const draw = () => {
      frame = 0
      if (!ready) return
      const dpr = Math.min(devicePixelRatio, 2)
      const w = Math.round(canvas.clientWidth * dpr)
      const h = Math.round(canvas.clientHeight * dpr)
      if (canvas.width !== w || canvas.height !== h) {
        canvas.width = w
        canvas.height = h
        gl.viewport(0, 0, w, h)
      }
      gl.uniform2f(uRes, w, h)
      gl.uniform1f(uCell, 7 * dpr)
      gl.uniform2f(uMouse, mouse[0] * dpr, h - mouse[1] * dpr)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
    }
    // draws only when something changes, so an idle page costs nothing
    const request = () => (frame ||= requestAnimationFrame(draw))

    const image = new Image()
    image.onload = () => {
      gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image)
      for (const wrap of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, wrap, gl.CLAMP_TO_EDGE)
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
      gl.uniform2f(u("imgRes"), image.width, image.height)
      ready = true
      request()
    }
    image.src = src

    const move = (e: PointerEvent) => {
      const box = canvas.getBoundingClientRect()
      mouse = [e.clientX - box.left, e.clientY - box.top]
      request()
    }
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    if (!calm) addEventListener("pointermove", move, { passive: true })
    const resize = new ResizeObserver(request)
    resize.observe(canvas)

    return () => {
      removeEventListener("pointermove", move)
      resize.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [src, fx, fy])

  return <canvas ref={ref} className={className} aria-hidden="true" />
}
