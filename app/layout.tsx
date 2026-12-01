import type { Metadata } from "next"
import { Doto, Geist, Instrument_Serif, JetBrains_Mono, Space_Grotesk, Unbounded } from "next/font/google"
import Tester from "@/components/Tester"
import Cursor from "@/components/Cursor"
import data from "@/data/resume.json"
import "./globals.css"

const sans = Geist({ subsets: ["latin"], variable: "--sans" })
const grotesk = Space_Grotesk({ subsets: ["latin"], variable: "--grotesk" })
const serif = Instrument_Serif({ subsets: ["latin"], weight: "400", variable: "--serif" })
const wide = Unbounded({ subsets: ["latin"], variable: "--wide" })
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--mono" })
const dot = Doto({ subsets: ["latin"], axes: ["ROND"], variable: "--dot" })

const description = `${data.tagline} ${data.intro}`

export const metadata: Metadata = {
  metadataBase: new URL("https://aayush-yadav.vercel.app"),
  title: data.name,
  description,
  authors: [{ name: data.name }],
  openGraph: { title: data.name, description, type: "website", url: "/" },
  twitter: { card: "summary", title: data.name, description },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={[sans, mono, dot, grotesk, serif, wide].map((f) => f.variable).join(" ")}
      data-type="dot"
      suppressHydrationWarning
    >
      <body>
        {children}
        <Tester />
        <Cursor />
      </body>
    </html>
  )
}
