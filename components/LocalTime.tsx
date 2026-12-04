"use client"

import { useEffect, useState } from "react"

const format = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit", hour12: false, timeZone: "Asia/Kolkata" })

/** Mumbai's clock, so a visitor knows whether it is a sensible hour to write. Blank until mounted to avoid a server/client mismatch. */
export default function LocalTime() {
  const [now, setNow] = useState("")
  useEffect(() => {
    const tick = () => setNow(format.format(new Date()))
    tick()
    const timer = setInterval(tick, 15000)
    return () => clearInterval(timer)
  }, [])
  return <span className="clock">{now || "--:--"} IST</span>
}
