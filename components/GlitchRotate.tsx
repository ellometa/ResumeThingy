"use client"

import { useEffect, useRef, useState } from "react"

const NOISE = "!<>-_\\/[]{}=+*^?#01"
const HOLD = 2400 // ms each title stays readable

/** Cycles through titles, scrambling each one into place. The full list is kept for screen readers. */
export default function GlitchRotate({ items }: { items: string[] }) {
  const [text, setText] = useState(items[0])
  const [kick, setKick] = useState(0) // bumps per title to replay the CSS glitch
  const at = useRef(0)

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      const t = setInterval(() => setText(items[(at.current = (at.current + 1) % items.length)]), HOLD)
      return () => clearInterval(t)
    }
    let raf = 0, wait = 0
    const run = () => {
      const from = items[at.current]
      const to = items[(at.current = (at.current + 1) % items.length)]
      const len = Math.max(from.length, to.length)
      // each character gets its own start/finish frame so the swap ripples left to right
      const plan = Array.from({ length: len }, (_, i) => {
        const start = Math.floor(Math.random() * 10)
        return { start, end: start + 8 + Math.floor(Math.random() * 14), c: "" }
      })
      let frame = 0
      setKick((k) => k + 1)
      const tick = () => {
        let out = "", done = 0
        plan.forEach((p, i) => {
          if (frame >= p.end) { done++; out += to[i] ?? "" }
          else if (frame >= p.start) {
            if (!p.c || Math.random() < 0.28) p.c = NOISE[Math.floor(Math.random() * NOISE.length)]
            out += p.c
          } else out += from[i] ?? ""
        })
        setText(out)
        if (done === len) { wait = window.setTimeout(run, HOLD); return }
        frame++
        raf = requestAnimationFrame(tick)
      }
      tick()
    }
    wait = window.setTimeout(run, HOLD)
    return () => { cancelAnimationFrame(raf); clearTimeout(wait) }
  }, [items])

  return (
    <p className="glitch" role="group" aria-label={items.join(", ")}>
      <span className="glitch-p" aria-hidden="true">&gt; </span>
      <span key={kick} className="glitch-t" data-t={text} aria-hidden="true">{text}</span>
      <span className="glitch-c" aria-hidden="true" />
    </p>
  )
}
