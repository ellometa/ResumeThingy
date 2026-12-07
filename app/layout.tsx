import type { Metadata } from "next"
import { Doto, Geist, Geist_Mono } from "next/font/google"
import Tester from "@/components/Tester"
import { Analytics } from "@vercel/analytics/next"
import Cursor from "@/components/Cursor"
import SmoothScroll from "@/components/SmoothScroll"
import data from "@/data/resume.json"
import "./globals.css"

const sans = Geist({ subsets: ["latin"], variable: "--sans" })
const mono = Geist_Mono({ subsets: ["latin"], variable: "--mono" })
const dot = Doto({ subsets: ["latin"], axes: ["ROND"], variable: "--dot" })

const description = `${data.tagline} ${data.intro}`

export const metadata: Metadata = {
  metadataBase: new URL("https://aayush-yadav.vercel.app"),
  title: data.name,
  description,
  authors: [{ name: data.name }],
  openGraph: { title: data.name, description, type: "website", url: "/" },
  twitter: { card: "summary_large_image", title: data.name, description },
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en"
      className={[sans, mono, dot].map((f) => f.variable).join(" ")}
      suppressHydrationWarning
    >
      <body suppressHydrationWarning>
        {children}
        {process.env.NODE_ENV === "development" && <Tester />}
        <Cursor />
        <SmoothScroll />
        <Analytics />
      </body>
    </html>
  )
}
