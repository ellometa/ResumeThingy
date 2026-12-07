"use client"

import { useEffect } from "react"
import Lenis from "lenis"

/** Gives the page a crisp response with a light touch of inertia instead of feeling heavy. */
export default function SmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.18, // higher than default (0.1) so wheel/trackpad input reacts immediately while keeping a light tail
      wheelMultiplier: 1.05,
      anchors: true, // in-page links glide too, and still stop below the sticky header (scroll-padding-top)
    })
    return () => lenis.destroy()
  }, [])
  return null
}
