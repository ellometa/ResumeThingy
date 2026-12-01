import type { Metadata } from "next"
import { Doto, Fredoka, JetBrains_Mono, Nunito } from "next/font/google"
import Cursor from "@/components/Cursor"
import data from "@/data/resume.json"
import "./globals.css"

const sans = Nunito({ subsets: ["latin"], variable: "--sans" })
const round = Fredoka({ subsets: ["latin"], variable: "--round" })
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
    <html lang="en" className={`${sans.variable} ${mono.variable} ${dot.variable} ${round.variable}`}>
      <body>
        {children}
        <Cursor />
      </body>
    </html>
  )
}
