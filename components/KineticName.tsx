"use client"

import { useEffect, useRef, type CSSProperties } from "react"
import "./kinetic.css"

const REST = 500 // resting weight
const WAVE_EVERY = 7000, WAVE_MS = 2600, WAVE_WEIGHT = 140
const REACH = 1.5 // pointer radius, in letter widths
const POINTER_WEIGHT = 400, TILT = 18 // TILT peaks at about 8 degrees after falloff
const STIFF = 170, DAMP = 21 // a touch under critical, so letters settle with a small overshoot

const PAPER = [238, 243, 241], ICE = [138, 185, 255], GOLD = [255, 211, 92]
const mix = (a: number[], b: number[], t: number) => a.map((v, i) => v + (b[i] - v) * t)
const bell = (x: number, width: number) => Math.exp(-((x / width) ** 2))

/** The name, sized so its widest line fills the column, with weight and light that move through its letters. */
export default function KineticName({ lines, max = 190 }: { lines: string[]; max?: number }) {
  const outer = useRef<HTMLHeadingElement>(null)
  const inner = useRef<HTMLSpanElement>(null)
  const cols = Math.max(...lines.map((l) => l.length))

  useEffect(() => {
    const h = outer.current!, span = inner.current!
    const letters = Array.from(span.querySelectorAll<HTMLElement>(".kname-l"), (el) => ({
      el,
      x: 0, y: 0, // centre, in viewport px relative to the h1
      now: [0, 0, 0], vel: [0, 0, 0], to: [0, 0, 0], // heat, rotateX, rotateY
      css: "",
    }))
    const still = matchMedia("(prefers-reduced-motion: reduce)")

    let left = 0, top = 0, width = 1, unit = 1
    let pointer: { x: number; y: number } | null = null
    let ready = false, seen = false, dead = false
    let raf = 0, timer = 0, last = 0, waveAt = 0

    /* ---- layout reads: only from resize, scroll and pointerenter ---- */
    const locate = () => {
      const box = h.getBoundingClientRect()
      // Browsers with currentCSSZoom report rects in pointer space; older ones report them unzoomed.
      const root = document.documentElement
      const k = "currentCSSZoom" in root ? 1 : Number(getComputedStyle(root).zoom) || 1
      left = box.left * k
      top = box.top * k
      return (box.width * k) / (h.offsetWidth || 1)
    }
    const fit = () => {
      span.style.fontSize = "100px"
      const wide = span.offsetWidth
      if (wide > 0) span.style.fontSize = `${Math.min(max, (100 * h.clientWidth) / wide)}px`
      const scale = locate()
      for (const l of letters) { // offsets ignore transforms, so a tilted letter still measures true
        l.x = (l.el.offsetLeft + l.el.offsetWidth / 2) * scale
        l.y = (l.el.offsetTop + l.el.offsetHeight / 2) * scale
      }
      unit = (letters[0]?.el.offsetWidth || 1) * scale
      width = span.offsetWidth * scale || 1
      aim()
    }

    /* ---- pointer targets ---- */
    const aim = () => {
      let changed = false
      for (const l of letters) {
        let heat = 0, rx = 0, ry = 0
        if (pointer) {
          const dx = (pointer.x - left - l.x) / unit, dy = (pointer.y - top - l.y) / unit
          heat = Math.max(0, 1 - (dx * dx + dy * dy) / (REACH * REACH)) ** 2
          rx = -dy * heat * TILT
          ry = dx * heat * TILT
        }
        if (heat !== l.to[0] || rx !== l.to[1] || ry !== l.to[2]) { l.to = [heat, rx, ry]; changed = true }
      }
      if (changed) wake()
    }

    /* ---- the loop ---- */
    const frame = (t: number) => {
      raf = 0
      const dt = Math.min(0.032, (t - last) / 1000 || 0.016)
      last = t
      if (t >= waveAt + WAVE_MS) waveAt += WAVE_EVERY * Math.ceil((t - waveAt - WAVE_MS + 1) / WAVE_EVERY)
      const waving = t >= waveAt
      // the light comes off the aurora, so it enters from the right and leaves on the left
      const head = 1.35 - ((t - waveAt) / WAVE_MS) * 2
      let moving = false

      for (const l of letters) {
        for (let i = 0; i < 3; i++) {
          const gap = l.to[i] - l.now[i]
          l.vel[i] += (gap * STIFF - l.vel[i] * DAMP) * dt
          l.now[i] += l.vel[i] * dt
          const eps = i ? 0.02 : 0.002
          if (Math.abs(gap) < eps && Math.abs(l.vel[i]) < eps * 10) { l.now[i] = l.to[i]; l.vel[i] = 0 }
          else moving = true
        }
        const [heat, rx, ry] = l.now
        const at = l.x / width - (l.y / width) * 0.25 - head // slanted front: the lower line lights a beat later
        const glow = waving ? bell(at, 0.2) : 0
        const warm = waving ? bell(at - 0.3, 0.13) : 0

        const weight = Math.round(Math.min(900, Math.max(REST, REST + glow * WAVE_WEIGHT + heat * POINTER_WEIGHT)))
        const tint = mix(mix(PAPER, ICE, Math.min(1, Math.max(0, glow * 0.75 + heat * 0.4))), GOLD, warm * 0.38)
        const color = `rgb(${tint.map(Math.round).join(" ")})`
        const tilted = Math.abs(rx) + Math.abs(ry) > 0.05
        const transform = tilted ? `perspective(5em) rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)` : ""
        const css = weight + color + transform
        if (css !== l.css) {
          l.css = css
          l.el.style.fontWeight = String(weight)
          l.el.style.color = color
          l.el.style.transform = transform
        }
      }
      if (moving || waving) raf = requestAnimationFrame(frame)
      else timer = window.setTimeout(wake, waveAt - t)
    }
    const sleep = () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      raf = 0
    }
    const wake = () => {
      if (raf || !ready || !seen || document.hidden || still.matches) return
      clearTimeout(timer)
      last = 0
      raf = requestAnimationFrame(frame)
    }

    /* ---- listeners ---- */
    const move = (e: PointerEvent) => {
      if (e.pointerType === "touch") return
      pointer = { x: e.clientX, y: e.clientY }
      aim()
    }
    const leave = () => { pointer = null; aim() }
    const scroll = () => { if (seen) { locate(); if (pointer) aim() } }
    const enter = () => { locate() }
    const visible = () => { if (document.hidden) sleep(); else wake() }
    const motion = () => {
      if (!still.matches) return wake()
      sleep()
      for (const l of letters) {
        l.now = [0, 0, 0]; l.vel = [0, 0, 0]; l.css = ""
        l.el.style.fontWeight = l.el.style.color = l.el.style.transform = ""
      }
    }

    fit()
    document.fonts?.addEventListener("loadingdone", fit)
    const size = new ResizeObserver(fit)
    size.observe(h)
    const view = new IntersectionObserver(([e]) => {
      seen = e.isIntersecting
      if (seen) { locate(); wake() } else sleep()
    })
    view.observe(h)
    // the CSS entrance owns the letters until it ends
    Promise.allSettled(letters.flatMap((l) => l.el.getAnimations().map((a) => a.finished))).then(() => {
      if (dead) return
      ready = true
      waveAt = performance.now() + 1600
      wake()
    })
    addEventListener("pointermove", move, { passive: true })
    document.documentElement.addEventListener("pointerleave", leave)
    addEventListener("scroll", scroll, { passive: true })
    h.addEventListener("pointerenter", enter)
    document.addEventListener("visibilitychange", visible)
    still.addEventListener("change", motion)

    return () => {
      dead = true
      sleep()
      document.fonts?.removeEventListener("loadingdone", fit)
      size.disconnect()
      view.disconnect()
      removeEventListener("pointermove", move)
      document.documentElement.removeEventListener("pointerleave", leave)
      removeEventListener("scroll", scroll)
      h.removeEventListener("pointerenter", enter)
      document.removeEventListener("visibilitychange", visible)
      still.removeEventListener("change", motion)
    }
  }, [max, lines.join("\n")]) // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <h1 ref={outer} className="name kname" style={{ "--max": `${max}px`, "--cols": cols } as CSSProperties}>
      <span className="sr">{lines.join(" ")}</span>
      <span ref={inner} className="kname-fit" aria-hidden="true">
        {lines.map((line, r) => (
          <span key={r} className="kname-line">
            {Array.from(line, (ch, c) => (
              <span key={c} className="kname-l" style={{ "--c": c, "--r": r } as CSSProperties}>{ch}</span>
            ))}
          </span>
        ))}
      </span>
    </h1>
  )
}
