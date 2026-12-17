"use client"

import type { ReactNode } from "react"

interface PropertyFormWrapperProps {
  title: string
  description?: string
  children: ReactNode
}

export default function PropertyFormWrapper({ title, description, children }: PropertyFormWrapperProps) {
  return (
    <div className="property-submission-form w-full max-w-4xl mx-auto space-y-6 overscroll-y-contain">
      <div className="space-y-2">
        <h1 className="text-3xl font-bold text-foreground">{title}</h1>
        {description && <p className="text-muted-foreground">{description}</p>}
      </div>
      {children}
    </div>
  )
}
