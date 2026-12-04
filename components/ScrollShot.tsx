"use client"

import { useEffect, useRef } from "react"

type Overlay = { src: string; width: number; height: number; box: number[] }
type Props = { src: string; width: number; height: number; alt: string; overlay?: Overlay }

const DRIFT = 260 // px the page scroll moves the screenshot in total
const DWELL = 700 // ms the pointer rests on a card before it offers to scroll
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/**
 * A full-page screenshot in a frame. The page always scrolls freely: by default the frame cannot scroll itself and only
 * drifts as its card passes. Resting the pointer on it offers "Click to scroll"; a click (or keyboard focus) unlocks it,
 * and moving away, Escape or clicking elsewhere locks it again.
 */
export default function ScrollShot({ src, width, height, alt, overlay }: Props) {
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = frame.current!
    const card = el.closest("li")
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let queued = 0, visible = false, dwell = 0, inside = false

    // ── drift with the page scroll ──
    const place = () => {
      queued = 0
      if (calm || !card || !visible || el.classList.contains("live")) return
      const vh = innerHeight
      const arrive = clamp((vh - card.getBoundingClientRect().top) / (vh - 90))
      const next = card.nextElementSibling
      // while the next card slides up over this one, most of the page scrolls past
      const cover = next ? clamp((vh - next.getBoundingClientRect().top) / (vh - 90)) : 0
      const p = next ? 0.25 * arrive + 0.75 * cover : arrive
      el.scrollTop = p * Math.min(DRIFT, el.scrollHeight - el.clientHeight)
    }
    const queue = () => { if (!queued) queued = requestAnimationFrame(place) }

    // ── unlocking ──
    const hint = (on: boolean) => el.classList.toggle("hint", on)
    const arm = () => { clearTimeout(dwell); hint(false); dwell = window.setTimeout(() => hint(true), DWELL) }
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse") { inside = true; arm() } }
    const leave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      inside = false
      clearTimeout(dwell)
      lock()
      if (document.activeElement === el) el.blur()
    }
    // page scrolling under a resting pointer restarts the wait, so a fast scroll never flashes the hint
    const pageScrolled = () => { queue(); if (inside && !el.classList.contains("live")) arm() }
    const unlock = () => { clearTimeout(dwell); hint(false); el.classList.add("live") }
    const lock = () => { el.classList.remove("live"); hint(false); queue() }
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") el.blur() }

    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; queue() }, { rootMargin: "100px" })
    seen.observe(el)
    addEventListener("scroll", pageScrolled, { passive: true })
    el.addEventListener("pointerenter", enter)
    el.addEventListener("pointerleave", leave)
    el.addEventListener("pointerdown", () => { unlock(); el.focus({ preventScroll: true }) })
    el.addEventListener("focus", unlock)
    el.addEventListener("blur", lock)
    el.addEventListener("keydown", key)
    queue()
    return () => {
      clearTimeout(dwell)
      seen.disconnect()
      removeEventListener("scroll", pageScrolled)
      cancelAnimationFrame(queued)
      el.removeEventListener("pointerenter", enter)
      el.removeEventListener("pointerleave", leave)
      el.removeEventListener("focus", unlock)
      el.removeEventListener("blur", lock)
      el.removeEventListener("keydown", key)
    }
  }, [])

  const scroller = (
    <>
      <div ref={frame} className="scroll-frame" tabIndex={0} role="region" aria-label={`${alt} (scroll area, click or focus to scroll)`}>
        <img src={src} width={width} height={height} alt={overlay ? "" : alt} loading="lazy" style={!overlay && width <= 900 ? { maxWidth: 430, margin: "0 auto" } : undefined} />
      </div>
      <span className="scroll-hint on-hint" aria-hidden="true">Click to scroll</span>
      <span className="scroll-hint on-live" aria-hidden="true">Scrolling · Esc to release</span>
    </>
  )

  // with an overlay, the scroller sits over part of a full-window screenshot (box = left, top, width, height in %)
  if (overlay) {
    const [left, top, w, h] = overlay.box
    return (
      <figure className="shot scroll stage">
        <div className="stage-box">
          <img src={overlay.src} width={overlay.width} height={overlay.height} alt={alt} loading="lazy" />
          <div className="stage-scroll" style={{ left: `${left}%`, top: `${top}%`, width: `${w}%`, height: `${h}%` }}>{scroller}</div>
        </div>
      </figure>
    )
  }

  return (
    <figure className="shot scroll">
      {scroller}
    </figure>
  )
}
