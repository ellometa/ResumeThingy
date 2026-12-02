"use client"

import { useEffect, useRef, useState } from "react"

/** The looping flow clip with a pause control; it starts paused when the visitor prefers reduced motion. */
export default function FlowClip() {
  const video = useRef<HTMLVideoElement>(null)
  const [playing, setPlaying] = useState(true)

  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      video.current?.pause()
      setPlaying(false)
    }
  }, [])

  const toggle = () => {
    const v = video.current!
    if (v.paused) v.play()
    else v.pause()
    setPlaying(!v.paused)
  }

  return (
    <figure className="shot flow">
      <video ref={video} src="/work/kolmogorov.mp4" autoPlay muted loop playsInline aria-label="Isometric view of 2D Kolmogorov turbulence: vorticity of a forced flow as a rippling surface" />
      <figcaption>Forced 2D Kolmogorov flow, vorticity as height</figcaption>
      <button type="button" className="clip-toggle" onClick={toggle} aria-pressed={!playing}>{playing ? "Pause" : "Play"}</button>
    </figure>
  )
}
