"use client"

import { useEffect, useState } from "react"

type Item = { href: string; label: string; external?: boolean }

/** Header links; the one for the section on screen carries aria-current. */
export default function SectionNav({ items }: { items: Item[] }) {
  const [current, setCurrent] = useState("")

  useEffect(() => {
    const sections = items.filter((i) => i.href.startsWith("#")).map((i) => document.querySelector(i.href)).filter(Boolean) as Element[]
    const seen = new IntersectionObserver(
      (entries) => entries.forEach((e) => e.isIntersecting && setCurrent("#" + e.target.id)),
      { rootMargin: "-40% 0px -55% 0px" },
    )
    sections.forEach((s) => seen.observe(s))
    return () => seen.disconnect()
  }, [items])

  return (
    <nav aria-label="Sections">
      {items.map((i) => (
        <a key={i.href} href={i.href} aria-current={current === i.href ? "location" : undefined} {...(i.external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{i.label}</a>
      ))}
    </nav>
  )
}
