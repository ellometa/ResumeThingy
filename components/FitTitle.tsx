"use client"

import { useEffect, useRef } from "react"

/** A heading whose type size is set so its widest line fills the column exactly. */
export default function FitTitle({ children, max = 190 }: { children: React.ReactNode; max?: number }) {
  const outer = useRef<HTMLHeadingElement>(null)
  const inner = useRef<HTMLSpanElement>(null)

  useEffect(() => {
    const h = outer.current!, span = inner.current!
    const fit = () => {
      span.style.fontSize = "100px"
      const wide = span.offsetWidth
      if (wide > 0) span.style.fontSize = `${Math.min(max, (100 * h.clientWidth) / wide)}px`
    }
    fit()
    document.fonts?.ready.then(fit)
    const watch = new ResizeObserver(fit)
    watch.observe(h)
    return () => watch.disconnect()
  }, [max])

  return (
    <h1 ref={outer} className="name">
      <span ref={inner} className="fit">{children}</span>
    </h1>
  )
}
