"use client"

import { useEffect, useRef } from "react"

const POINTS = 14
const HEAD = 9
const HOVER = 24

/** A drop of liquid that stretches behind the pointer and swells over anything clickable. */
export default function Cursor() {
  const ref = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    // touch screens and reduced motion keep the normal cursor
    if (!matchMedia("(pointer: fine) and (prefers-reduced-motion: no-preference)").matches) return
    const canvas = ref.current!
    const ctx = canvas.getContext("2d")!
    const root = document.documentElement
    const colour = getComputedStyle(root).getPropertyValue("--accent").trim()

    const trail = Array.from({ length: POINTS }, () => ({ x: -100, y: -100 }))
    let mouse = { x: -100, y: -100 }
    let radius = HEAD
    let goal = HEAD
    let frame = 0

    const resize = () => {
      const dpr = 1
      canvas.width = innerWidth * dpr
      canvas.height = innerHeight * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    }

    const circle = (x: number, y: number, r: number) => {
      ctx.moveTo(x + r, y)
      ctx.arc(x, y, r, 0, Math.PI * 2)
    }

    const draw = () => {
      let moved = 0
      trail.forEach((p, i) => {
        const to = i === 0 ? mouse : trail[i - 1]
        const ease = i === 0 ? 0.45 : 0.5
        const dx = (to.x - p.x) * ease
        const dy = (to.y - p.y) * ease
        p.x += dx
        p.y += dy
        moved += Math.abs(dx) + Math.abs(dy)
      })
      moved += Math.abs(goal - radius)
      radius += (goal - radius) * 0.2

      ctx.clearRect(0, 0, innerWidth, innerHeight)
      ctx.fillStyle = colour
      for (let i = 0; i < POINTS; i++) {
        const a = trail[i]
        const ra = i === 0 ? radius : HEAD * (1 - i / POINTS)
        ctx.beginPath()
        circle(a.x, a.y, ra)
        ctx.fill()
        const b = trail[i + 1]
        if (!b) continue
        // bridge neighbouring drops with a tapered neck so they read as one body
        const rb = HEAD * (1 - (i + 1) / POINTS)
        const angle = Math.atan2(b.y - a.y, b.x - a.x) + Math.PI / 2
        const [cos, sin] = [Math.cos(angle), Math.sin(angle)]
        const na = Math.min(ra, HEAD)
        ctx.beginPath()
        ctx.moveTo(a.x + cos * na, a.y + sin * na)
        ctx.lineTo(b.x + cos * rb, b.y + sin * rb)
        ctx.lineTo(b.x - cos * rb, b.y - sin * rb)
        ctx.lineTo(a.x - cos * na, a.y - sin * na)
        ctx.fill()
      }
      frame = moved > 0.1 ? requestAnimationFrame(draw) : 0
    }
    const wake = () => (frame ||= requestAnimationFrame(draw))

    // stays small over the dot cats so it does not hide them
    const aim = (el: Element | null) => (goal = el?.closest(".pix") ? 3 : el?.closest("a, button, summary, input, label") ? HOVER : HEAD)
    // one hit test per frame at most, however many scroll events arrive
    let queued = 0
    const scroll = () => {
      queued ||= requestAnimationFrame(() => {
        queued = 0
        aim(document.elementFromPoint(mouse.x, mouse.y))
        wake()
      })
    }
    const move = (e: PointerEvent) => {
      if (mouse.x < 0) trail.forEach((p) => Object.assign(p, { x: e.clientX, y: e.clientY }))
      mouse = { x: e.clientX, y: e.clientY }
      aim(e.target instanceof Element ? e.target : null)
      root.classList.add("liquid")
      wake()
    }
    const leave = () => {
      mouse = { x: -100, y: -100 }
      root.classList.remove("liquid")
      wake()
    }
    const press = () => ((goal = HEAD * 0.6), wake())

    resize()
    addEventListener("resize", resize)
    addEventListener("pointermove", move, { passive: true })
    addEventListener("pointerdown", press)
    addEventListener("scroll", scroll, { passive: true })
    root.addEventListener("pointerleave", leave)
    return () => {
      removeEventListener("resize", resize)
      removeEventListener("pointermove", move)
      removeEventListener("pointerdown", press)
      removeEventListener("scroll", scroll)
      root.removeEventListener("pointerleave", leave)
      root.classList.remove("liquid")
      cancelAnimationFrame(frame)
      cancelAnimationFrame(queued)
    }
  }, [])

  return <canvas ref={ref} className="cursor" aria-hidden="true" />
}
