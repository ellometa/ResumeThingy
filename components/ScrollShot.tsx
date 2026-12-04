"use client"

import { useEffect, useRef } from "react"

type Overlay = { src: string; width: number; height: number; box: number[] }
type Props = { src: string; width: number; height: number; alt: string; overlay?: Overlay }

const DRIFT = 260 // px the page scroll moves the screenshot in total
const clamp = (v: number) => Math.min(1, Math.max(0, v))

/** A full-page screenshot in a frame you can scroll yourself; the page scroll also moves it a little as the card passes. */
export default function ScrollShot({ src, width, height, alt, overlay }: Props) {
  const frame = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = frame.current!
    const card = el.closest("li")
    if (!card || matchMedia("(prefers-reduced-motion: reduce)").matches) return
    let queued = 0, visible = false, manualUntil = 0

    const place = () => {
      queued = 0
      if (!visible || performance.now() < manualUntil) return
      const vh = innerHeight
      const arrive = clamp((vh - card.getBoundingClientRect().top) / (vh - 90))
      const next = card.nextElementSibling
      // while the next card slides up over this one, most of the page scrolls past
      const cover = next ? clamp((vh - next.getBoundingClientRect().top) / (vh - 90)) : 0
      const p = next ? 0.25 * arrive + 0.75 * cover : arrive
      // only a gentle drift; the visitor scrolls the rest themselves
      el.scrollTop = p * Math.min(DRIFT, el.scrollHeight - el.clientHeight)
    }
    const queue = () => { if (!queued) queued = requestAnimationFrame(place) }
    const hold = () => { manualUntil = performance.now() + 2500 }

    const seen = new IntersectionObserver(([e]) => { visible = e.isIntersecting; queue() }, { rootMargin: "100px" })
    seen.observe(el)
    addEventListener("scroll", queue, { passive: true })
    el.addEventListener("wheel", hold, { passive: true })
    el.addEventListener("touchstart", hold, { passive: true })
    el.addEventListener("keydown", hold)
    queue()
    return () => {
      seen.disconnect()
      removeEventListener("scroll", queue)
      cancelAnimationFrame(queued)
      el.removeEventListener("wheel", hold)
      el.removeEventListener("touchstart", hold)
      el.removeEventListener("keydown", hold)
    }
  }, [])

  const scroller = (
    <div ref={frame} className="scroll-frame" tabIndex={0} role="region" aria-label={`${alt} (scrollable)`}>
      <img src={src} width={width} height={height} alt={overlay ? "" : alt} loading="lazy" style={!overlay && width <= 900 ? { maxWidth: 430, margin: "0 auto" } : undefined} />
    </div>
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
