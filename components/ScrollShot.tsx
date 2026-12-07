"use client"

import { useEffect, useRef } from "react"

type Overlay = { src: string; width: number; height: number; box: number[] }
type Props = { src: string; width: number; height: number; alt: string; overlay?: Overlay }

const DRIFT = 260 // px the page scroll moves the screenshot in total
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
    // on a full-window screenshot the whole picture is the target, and the chat inside it is what lights up
    const zone = (el.closest(".stage-box") as HTMLElement | null) ?? el
    const calm = matchMedia("(prefers-reduced-motion: reduce)").matches
    let queued = 0, visible = false, maxDrift = 0, lastTop = -1

    const measure = () => {
      maxDrift = Math.min(DRIFT, Math.max(0, el.scrollHeight - el.clientHeight))
    }

    // ── drift with the page scroll ──
    const place = () => {
      queued = 0
      if (calm || !card || !visible || maxDrift <= 0 || el.classList.contains("live")) return
      const vh = innerHeight
      const arrive = clamp((vh - card.getBoundingClientRect().top) / (vh - 90))
      const next = card.nextElementSibling
      // while the next card slides up over this one, most of the page scrolls past
      const cover = next ? clamp((vh - next.getBoundingClientRect().top) / (vh - 90)) : 0
      const p = next ? 0.25 * arrive + 0.75 * cover : arrive
      const target = p * maxDrift
      if (Math.abs(target - lastTop) >= 0.5) {
        lastTop = target
        el.scrollTop = target
      }
    }
    const queue = () => { if (visible && !queued) queued = requestAnimationFrame(place) }

    // ── unlocking ──
    const hint = (on: boolean) => el.classList.toggle("hint", on)
    // the offer appears the moment the pointer reaches the screen, and goes when it leaves
    const enter = (e: PointerEvent) => { if (e.pointerType === "mouse" && !el.classList.contains("live")) hint(true) }
    const leave = (e: PointerEvent) => {
      if (e.pointerType !== "mouse") return
      lock()
      if (document.activeElement === el) el.blur()
    }
    // data-lenis-prevent lets the smooth-scroll engine leave this region to the browser while it is unlocked
    const unlock = () => { hint(false); el.classList.add("live"); el.setAttribute("data-lenis-prevent", "") }
    const lock = () => { el.classList.remove("live"); el.removeAttribute("data-lenis-prevent"); hint(false); queue() }
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") el.blur() }

    const ro = new ResizeObserver(() => { measure(); queue() })
    ro.observe(el)
    const img = el.querySelector("img")
    img?.addEventListener("load", measure)
    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { measure(); queue() } }, { rootMargin: "100px" })
    seen.observe(el)
    addEventListener("scroll", queue, { passive: true })
    const press = () => { unlock(); el.focus({ preventScroll: true }) }
    zone.addEventListener("pointerenter", enter)
    zone.addEventListener("pointerleave", leave)
    zone.addEventListener("pointerdown", press)
    el.addEventListener("focus", unlock)
    el.addEventListener("blur", lock)
    el.addEventListener("keydown", key)
    measure()
    queue()
    return () => {
      ro.disconnect()
      img?.removeEventListener("load", measure)
      seen.disconnect()
      removeEventListener("scroll", queue)
      cancelAnimationFrame(queued)
      zone.removeEventListener("pointerenter", enter)
      zone.removeEventListener("pointerleave", leave)
      zone.removeEventListener("pointerdown", press)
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
