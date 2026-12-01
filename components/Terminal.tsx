"use client"

import { FormEvent, useRef, useState } from "react"
import data from "@/data/resume.json"

type Entry = { cmd: string; out: string }

const slug = (name: string) => name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/-$/, "")

function run(input: string): string {
  const [cmd, ...rest] = input.trim().toLowerCase().split(/\s+/)
  const arg = rest.join("-")
  switch (cmd) {
    case "help":
      return "whoami · ls · cat <project> · skills · contact · resume · meow · clear"
    case "whoami":
      return data.intro
    case "ls":
      return data.projects.map((p) => `${slug(p.name)}/`).join("  ")
    case "cat": {
      const project = data.projects.find((p) => arg && slug(p.name).startsWith(arg.replace(/\/$/, "")))
      return project ? `${project.summary}\n${project.points.map((t) => `- ${t}`).join("\n")}` : "cat: no such project (try ls)"
    }
    case "skills":
      return Object.entries(data.skills).map(([k, v]) => `${k}: ${v}`).join("\n")
    case "contact":
      return [data.email, ...data.links.map((l) => l.href)].join("\n")
    case "resume":
      window.open(data.resume, "_blank", "noopener")
      return "opening resume…"
    case "meow":
      return " /\\_/\\\n( o.o )\n > ^ <"
    case "":
      return ""
    default:
      return `${cmd}: command not found (try help)`
  }
}

const intro: Entry[] = [
  { cmd: "whoami", out: data.intro },
  { cmd: "ls ./projects", out: data.projects.map((p) => `${slug(p.name)}/`).join("  ") },
]

export default function Terminal() {
  const [log, setLog] = useState<Entry[]>(intro)
  const [value, setValue] = useState("")
  const body = useRef<HTMLDivElement>(null)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    if (value.trim().toLowerCase() === "clear") setLog([])
    else setLog((l) => [...l, { cmd: value, out: run(value) }])
    setValue("")
    requestAnimationFrame(() => body.current?.scrollTo(0, body.current.scrollHeight))
  }

  return (
    <div className="term">
      <p className="term-title">aayush@portfolio: ~</p>
      <div className="term-body" ref={body} role="log" aria-live="polite">
        {log.map((entry, i) => (
          <div key={i} className="term-entry" style={{ animationDelay: `${i * 0.35}s` }}>
            <p className="term-cmd">{entry.cmd}</p>
            <p>{entry.out}</p>
          </div>
        ))}
      </div>
      <form onSubmit={submit} className="term-input">
        <label htmlFor="term">$</label>
        <input
          id="term"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="type help"
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          aria-label="Terminal command"
        />
      </form>
    </div>
  )
}
