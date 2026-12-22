import type React from "react"
import type { CSSProperties } from "react"
import { Manrope, Playfair_Display } from "next/font/google"
import "./showcase.css"

// Fonts are loaded here only, so the rest of the site keeps its own typography.
const body = Manrope({ subsets: ["latin"], variable: "--font-showcase-body", display: "swap" })
const heading = Playfair_Display({ subsets: ["latin"], variable: "--font-showcase-heading", display: "swap" })

const showcaseTheme = {
  "--background": "#f3f5f1",
  "--foreground": "#14211b",
  "--card": "#ffffff",
  "--card-foreground": "#14211b",
  "--popover": "#ffffff",
  "--popover-foreground": "#14211b",
  "--primary": "#1b4d3a",
  "--primary-foreground": "#f3f5f1",
  "--secondary": "#e6ebe3",
  "--secondary-foreground": "#14211b",
  "--muted": "#e6ebe3",
  "--muted-foreground": "#55655c",
  "--accent": "#e6ebe3",
  "--accent-foreground": "#14211b",
  "--border": "#d3dbd0",
  "--input": "#c4cfc1",
  "--ring": "#1b4d3a",
  "--showcase-brass": "#a8782a",
} as CSSProperties

export default function ShowcaseLayout({ children }: { children: React.ReactNode }) {
  return (
    <div
      className={`${body.variable} ${heading.variable} showcase-root min-h-screen bg-background text-foreground`}
      style={showcaseTheme}
    >
      {children}
    </div>
  )
}
