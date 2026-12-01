"use client"

import { useEffect, useState } from "react"

const GROUPS = [
  { key: "type", label: "Headlines", options: [["dot", "Dot matrix"], ["serif", "Editorial"], ["wide", "Futuristic"], ["grotesk", "Grotesk"]] },
  { key: "cats", label: "Mini cats", options: [["scatter", "Scatter"], ["morph", "In place"], ["drift", "Drift"]] },
  { key: "colour", label: "Colour", options: [["ice", "Ice blue"], ["real", "Real"]] },
] as const

const DEFAULTS: Record<string, string> = { type: "dot", cats: "scatter", colour: "ice" }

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
        {open ? "close" : "✦ tune style"}
      </button>
    </div>
  )
}
