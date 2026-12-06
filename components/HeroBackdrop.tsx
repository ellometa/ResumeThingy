"use client"

import { useEffect, useRef, useState } from "react"

const LAYERS = ["grid", "dots", "aurora", "paths"] as const
type Layer = (typeof LAYERS)[number]

const KEY: Record<Layer, string> = { grid: "bgGrid", dots: "bgDots", aurora: "bgAurora", paths: "bgPaths" }

/**
 * Quiet layers behind the hero, all dim and fading toward the text. In development the tuning panel switches
 * each one on or off (data-bg-* on <html>); without it all four are shown.
 */
export default function HeroBackdrop() {
  const [on, setOn] = useState<Set<Layer>>(new Set())
  const [strength, setStrength] = useState(1)
  useEffect(() => {
    const read = () => {
      const d = document.documentElement.dataset
      setOn(new Set(LAYERS.filter((l) => d[KEY[l]] !== "off")))
      setStrength(Math.min(1, Math.max(0.1, Number(d.bgStrength || 100) / 100)))
    }
    read()
    addEventListener("lab", read)
    return () => removeEventListener("lab", read)
  }, [])
  return (
    <div className="hero-bg" aria-hidden="true" style={{ opacity: strength }}>
      {on.has("aurora") && <Aurora />}
      {on.has("grid") && <Blueprint />}
      {on.has("paths") && <Paths />}
      {on.has("dots") && <Dots />}
    </div>
  )
}

function Aurora() {
  return (
    <div className="bg-aurora">
      <i className="b1" /><i className="b2" /><i className="b3" />
      <u className="grain" />
    </div>
  )
}

function Blueprint() {
  return (
    <div className="bg-grid">
      <span className="tick tl">19.0760° N</span>
      <span className="tick br">72.8777° E</span>
      <b className="plus a" /><b className="plus b" /><b className="plus c" /><b className="plus d" />
    </div>
  )
}

// a handful of faint geometric-Brownian paths, drawn once per size
function Paths() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext("2d")!
    const draw = () => {
      const dpr = Math.min(devicePixelRatio || 1, 2), w = cv.clientWidth, h = cv.clientHeight
      cv.width = w * dpr; cv.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      let s = 11
      const rnd = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296)
      const norm = () => Math.sqrt(-2 * Math.log(rnd() || 1e-9)) * Math.cos(2 * Math.PI * rnd())
      const steps = Math.ceil(w / 6)
      for (let p = 0; p < 16; p++) {
        let y = h * (0.35 + 0.3 * rnd())
        ctx.beginPath(); ctx.moveTo(0, y)
        for (let i = 1; i <= steps; i++) { y += norm() * 2.4 + (h * 0.5 - y) * 0.0009; ctx.lineTo(i * 6, y) }
        ctx.strokeStyle = `rgba(160,190,255,${0.05 + 0.05 * rnd()})`
        ctx.lineWidth = 1; ctx.stroke()
      }
    }
    draw()
    const ro = new ResizeObserver(draw)
    ro.observe(cv)
    return () => ro.disconnect()
  }, [])
  return <canvas ref={ref} className="bg-paths" />
}

// dot-matrix grid; dots near the cursor swell and take the cat's colours, then settle back
function Dots() {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const cv = ref.current!, ctx = cv.getContext("2d")!
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    const GAP = 30, REACH = 170
    let w = 0, h = 0, dpr = 1, raf = 0, glow = 0, mx = -999, my = -999, visible = true
    const size = () => {
      dpr = Math.min(devicePixelRatio || 1, 2); w = cv.clientWidth; h = cv.clientHeight
      cv.width = w * dpr; cv.height = h * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint()
    }
    const paint = () => {
      ctx.clearRect(0, 0, w, h)
      const ox = (w % GAP) / 2, oy = (h % GAP) / 2
      for (let x = ox; x < w; x += GAP) for (let y = oy; y < h; y += GAP) {
        const d = Math.hypot(x - mx, y - my), k = glow * Math.max(0, 1 - d / REACH) ** 1.5
        if (k > 0.01) {
          ctx.fillStyle = `hsla(${(x * 0.35 + y * 0.2) % 360},90%,68%,${0.16 + 0.84 * k})`
          ctx.beginPath(); ctx.arc(x, y, 1 + 2 * k, 0, 7); ctx.fill()
        } else {
          ctx.fillStyle = "rgba(190,205,230,0.13)"
          ctx.fillRect(x - 0.5, y - 0.5, 1, 1)
        }
      }
    }
    let target = 0
    const loop = () => {
      glow += (target - glow) * 0.12
      paint()
      raf = Math.abs(target - glow) > 0.01 || target ? requestAnimationFrame(loop) : 0
      if (!raf && glow < 0.02) { glow = 0; paint() }
    }
    const kick = () => { if (!raf && visible) raf = requestAnimationFrame(loop) }
    const move = (e: PointerEvent) => {
      if (calm || e.pointerType !== "mouse") return
      const r = cv.getBoundingClientRect()
      const k = r.width / (cv.clientWidth || 1) // the page may be zoomed (html zoom), so rect and canvas units differ
      mx = (e.clientX - r.left) / k; my = (e.clientY - r.top) / k
      target = mx > -40 && my > -40 && mx < w + 40 && my < h + 40 ? 1 : 0
      kick()
    }
    const leave = () => { target = 0; kick() }
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (!visible) { cancelAnimationFrame(raf); raf = 0 } }, { threshold: 0 })
    seen.observe(cv)
    const ro = new ResizeObserver(size)
    ro.observe(cv)
    addEventListener("pointermove", move, { passive: true })
    document.documentElement.addEventListener("pointerleave", leave)
    size()
    return () => { cancelAnimationFrame(raf); seen.disconnect(); ro.disconnect(); removeEventListener("pointermove", move); document.documentElement.removeEventListener("pointerleave", leave) }
  }, [])
  return <canvas ref={ref} className="bg-dots" />
}
