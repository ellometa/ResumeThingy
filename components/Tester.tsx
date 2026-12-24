"use client"

import { useEffect, useState } from "react"

const GROUPS = [
  { key: "cats", label: "Pixel cats", options: [["morph", "In place"], ["scatter", "Scatter"], ["drift", "Drift"]] },
  { key: "colour", label: "Colour", options: [["coats", "Coats"], ["ice", "Ice blue"], ["real", "Real"]] },
] as const

// hero backdrop layers: independent on/off switches, stored as "on" | "off"
const TOGGLES = [["bgGrid", "Blueprint grid"], ["bgDots", "Dot grid + cursor glow"], ["bgAurora", "Aurora + grain"], ["bgPaths", "Market paths"]] as const

const SLIDERS = [
  { key: "bgStrength", label: "Backdrop strength", min: 10, max: 100, show: (v: string) => `${v}%` },
  { key: "cluster", label: "Cat size", min: 12, max: 72, show: (v: string) => `${v} × ${v} = ${Number(v) ** 2} pixels per cat` },
  { key: "reach", label: "Reach", min: 40, max: 260, show: (v: string) => `${v} px around the cursor` },
] as const

const DEFAULTS: Record<string, string> = { cats: "scatter", colour: "real", cluster: "12", reach: "149", bgStrength: "100", bgGrid: "on", bgDots: "off", bgAurora: "off", bgPaths: "off" }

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
    // ?cats=morph&colour=real shares an exact combination
    const query = new URLSearchParams(location.search)
    let saved: Record<string, string> = {}
    try {
      saved = JSON.parse(localStorage.getItem("lab-5") || "{}")
    } catch {}
    for (const g of GROUPS) {
      const value = query.get(g.key) ?? saved[g.key]
      if (g.options.some(([id]) => id === value)) next[g.key] = value!
    }
    for (const [key] of TOGGLES) {
      const value = query.get(key) ?? saved[key]
      if (value === "on" || value === "off") next[key] = value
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
      localStorage.setItem("lab-5", JSON.stringify(next))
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
          <fieldset>
            <legend>Hero background</legend>
            {TOGGLES.map(([key, name]) => (
              <label key={key}>
                <input type="checkbox" checked={choice[key] === "on"} onChange={(e) => pick(key, e.target.checked ? "on" : "off")} />
                <span>{name}</span>
              </label>
            ))}
          </fieldset>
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
        {open ? "close" : "✦ tune page"}
      </button>
    </div>
  )
}
