"use client"

import { useEffect } from "react"
import Lenis from "lenis"

/** Gives the page a little weight: wheel scrolling eases toward its target instead of stepping, and lets go softly. */
export default function SmoothScroll() {
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const lenis = new Lenis({
      autoRaf: true,
      lerp: 0.075, // lower is heavier; the library's default is 0.1
      wheelMultiplier: 0.95,
      anchors: true, // in-page links glide too, and still stop below the sticky header (scroll-padding-top)
    })
    return () => lenis.destroy()
  }, [])
  return null
}
