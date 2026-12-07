"use client"

import { useEffect, useRef, useState } from "react"

const NOISE = "!<>-_\\/[]{}=+*^?#01"
const HOLD = 1500 // ms each title stays readable

/** Cycles through titles, scrambling each one into place. The full list is kept for screen readers. */
export default function GlitchRotate({ items }: { items: string[] }) {
  const ref = useRef<HTMLParagraphElement>(null)
  const [text, setText] = useState(items[0])
  const [kick, setKick] = useState(0) // bumps per title to replay the CSS glitch
  const [paused, setPaused] = useState(false)
  const at = useRef(0)

  useEffect(() => {
    const el = ref.current
    let visible = true
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches
    let raf = 0, wait = 0, iv = 0
    const startLoop = () => {
      if (reduced) {
        if (!iv) iv = window.setInterval(() => setText(items[(at.current = (at.current + 1) % items.length)]), HOLD)
        return
      }
      if (!wait && !raf) wait = window.setTimeout(run, HOLD)
    }
    const stopLoop = () => {
      cancelAnimationFrame(raf); raf = 0
      clearTimeout(wait); wait = 0
      clearInterval(iv); iv = 0
    }
    const run = () => {
      wait = 0
      if (!visible) return
      const from = items[at.current]
      const to = items[(at.current = (at.current + 1) % items.length)]
      const len = Math.max(from.length, to.length)
      // each character gets its own start/finish frame so the swap ripples left to right
      const plan = Array.from({ length: len }, () => {
        const start = Math.floor(Math.random() * 6)
        return { start, end: start + 5 + Math.floor(Math.random() * 8), c: "" }
      })
      let frame = 0
      setKick((k) => k + 1)
      const tick = () => {
        if (!visible) { raf = 0; return }
        let out = "", done = 0
        plan.forEach((p, i) => {
          if (frame >= p.end) { done++; out += to[i] ?? "" }
          else if (frame >= p.start) {
            if (!p.c || Math.random() < 0.28) p.c = NOISE[Math.floor(Math.random() * NOISE.length)]
            out += p.c
          } else out += from[i] ?? ""
        })
        setText(out)
        if (done === len) { raf = 0; wait = window.setTimeout(run, HOLD); return }
        frame++
        raf = requestAnimationFrame(tick)
      }
      tick()
    }
    const seen = el ? new IntersectionObserver(([e]) => {
      visible = e.isIntersecting
      setPaused(!visible)
      if (visible) startLoop()
      else stopLoop()
    }, { threshold: 0 }) : null
    if (el && seen) seen.observe(el)
    else startLoop()
    return () => { seen?.disconnect(); stopLoop() }
  }, [items])

  return (
    <p ref={ref} className={paused ? "glitch paused" : "glitch"} role="group" aria-label={items.join(", ")}>
      <span className="glitch-p" aria-hidden="true">&gt; </span>
      <span key={kick} className="glitch-t" data-t={text} aria-hidden="true">{text}</span>
      <span className="glitch-c" aria-hidden="true" />
    </p>
  )
}
