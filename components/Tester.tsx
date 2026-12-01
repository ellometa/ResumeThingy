"use client"

import { useEffect, useState } from "react"

const GROUPS = [
  { key: "type", label: "Headlines", options: [["dot", "Dot matrix"], ["serif", "Editorial"], ["wide", "Futuristic"], ["grotesk", "Grotesk"]] },
  { key: "cats", label: "Pixel cats", options: [["morph", "In place"], ["scatter", "Scatter"], ["drift", "Drift"]] },
  { key: "colour", label: "Colour", options: [["ice", "Ice blue"], ["minecraft", "Minecraft"], ["real", "Real"]] },
] as const

const SLIDERS = [
  { key: "cluster", label: "Cat size", min: 12, max: 32, show: (v: string) => `${v} × ${v} = ${Number(v) ** 2} pixels per cat` },
  { key: "reach", label: "Reach", min: 40, max: 260, show: (v: string) => `${v} px around the cursor` },
] as const

const DEFAULTS: Record<string, string> = { type: "dot", cats: "morph", colour: "ice", cluster: "20", reach: "130" }

/** Bottom-left panel for comparing styles. Choices live on <html> and are remembered on this device. */
export default function Tester() {
  const [choice, setChoice] = useState(DEFAULTS)
  const [open, setOpen] = useState(false)

  const apply = (next: Record<string, string>) => {
    Object.assign(document.documentElement.dataset, next)
    dispatchEvent(new Event("lab"))
    setChoice(next)
  }

  useEffect(() => {
    const next = { ...DEFAULTS }
    // ?type=serif&cats=morph&colour=real shares an exact combination
    const query = new URLSearchParams(location.search)
    let saved: Record<string, string> = {}
    try {
      saved = JSON.parse(localStorage.getItem("lab") || "{}")
    } catch {}
    for (const g of GROUPS) {
      const value = query.get(g.key) ?? saved[g.key]
      if (g.options.some(([id]) => id === value)) next[g.key] = value!
    }
    for (const s of SLIDERS) {
      const value = Number(query.get(s.key) ?? saved[s.key])
      if (value >= s.min && value <= s.max) next[s.key] = String(value)
    }
    apply(next)
  }, [])

  const pick = (key: string, value: string) => {
    const next = { ...choice, [key]: value }
    apply(next)
    try {
      localStorage.setItem("lab", JSON.stringify(next))
    } catch {}
  }

  return (
    <div className="tester">
      {open && (
        <div className="tester-body" id="tester">
          {SLIDERS.map((s) => (
            <label key={s.key} className="tester-slider">
              <span>{s.label}</span>
              <output>{s.show(choice[s.key])}</output>
              <input type="range" min={s.min} max={s.max} value={choice[s.key]} onChange={(e) => pick(s.key, e.target.value)} />
            </label>
          ))}
          {GROUPS.map((g) => (
            <fieldset key={g.key}>
              <legend>{g.label}</legend>
              {g.options.map(([id, name]) => (
                <label key={id}>
                  <input type="radio" name={g.key} checked={choice[g.key] === id} onChange={() => pick(g.key, id)} />
                  <span>{name}</span>
                </label>
              ))}
            </fieldset>
          ))}
        </div>
      )}
      <button type="button" aria-expanded={open} aria-controls="tester" onClick={() => setOpen(!open)}>
        {open ? "close" : "✦ tune cats"}
      </button>
    </div>
  )
}
