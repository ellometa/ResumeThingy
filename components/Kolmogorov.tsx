"use client"

import { useEffect, useRef } from "react"
import { Flow } from "./flowSolver"

const SIZE = 128 // drawn grid; the solver itself runs at 64 x 64
const SCALE = 3.6 // vorticity that maps to full colour

// navy through cyan (spinning one way) and magenta (the other), white at the strongest cores
const LUT = Array.from({ length: 512 }, (_, i) => {
  const t = (i - 255.5) / 255.5
  const a = Math.min(1, Math.abs(t) ** 0.8)
  const hue = t < 0 ? [0.25, 0.9, 1] : [1, 0.25, 0.8]
  const white = Math.max(0, a - 0.8) * 4
  return [0.03, 0.07, 0.17].map((bg, c) => Math.min(255, (bg + (hue[c] - bg) * a + white * 0.5) * 255))
})

/** A live 2D Kolmogorov flow: sinusoidal forcing that breaks into turbulence, solved in the browser. */
export default function Kolmogorov() {
  const canvas = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    const el = canvas.current!
    const ctx = el.getContext("2d")!
    const image = ctx.createImageData(SIZE, SIZE)
    const field = new Float64Array(SIZE * SIZE)
    const scratchRe = new Float64Array(SIZE * SIZE)
    const scratchIm = new Float64Array(SIZE * SIZE)
    const flow = new Flow()
    let frame = 0, last = 0, visible = true

    const draw = () => {
      flow.vorticity(SIZE, field, scratchRe, scratchIm)
      for (let i = 0; i < field.length; i++) {
        const c = LUT[Math.max(0, Math.min(511, Math.round((field[i] / SCALE) * 255.5 + 255.5)))]
        image.data[i * 4] = c[0]
        image.data[i * 4 + 1] = c[1]
        image.data[i * 4 + 2] = c[2]
        image.data[i * 4 + 3] = 255
      }
      ctx.putImageData(image, 0, 0)
    }
    const run = (now: number) => {
      frame = 0
      if (!visible) return
      if (now - last >= 32) {
        last = now
        for (let s = 0; s < 6; s++) flow.step(0.01)
        draw()
      }
      frame = requestAnimationFrame(run)
    }

    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      // no motion: show one developed frame
      for (let s = 0; s < 3000; s++) flow.step(0.01)
      draw()
      return
    }
    draw()
    const seen = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      if (visible && !frame) frame = requestAnimationFrame(run)
    })
    seen.observe(el)
    return () => {
      seen.disconnect()
      cancelAnimationFrame(frame)
    }
  }, [])

  return (
    <figure className="shot flow">
      <canvas ref={canvas} width={SIZE} height={SIZE} role="img" aria-label="Live simulation of 2D Kolmogorov turbulence: vorticity of a forced flow breaking into eddies" />
      <figcaption>Live: forced 2D Kolmogorov flow, solved in your browser</figcaption>
    </figure>
  )
}
