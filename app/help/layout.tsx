import type React from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import DashboardLayoutWrapper from "@/components/dashboard/dashboard-layout-wrapper"
import { resolveHelpRole } from "@/lib/help-content"

export const dynamic = "force-dynamic"
export const revalidate = 0

export const metadata: Metadata = {
  title: "Help Centre | Land2Land",
  description: "Step-by-step guides and answers for your Land2Land dashboard.",
  robots: { index: false, follow: false },
}

export default async function HelpLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()
  if (!user) redirect("/auth/login")
  if (!resolveHelpRole(user.user_type)) redirect("/")

  return (
    <DashboardLayoutWrapper userRole={user.user_type as "admin" | "associate" | "builder" | "buyer" | "customer"} userName={user.username} profilePicture={user.profile_picture}>
      {children}
    </DashboardLayoutWrapper>
  )
}
