import type React from "react"
import type { Metadata } from "next"
import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import DashboardLayoutWrapper from "@/components/dashboard/dashboard-layout-wrapper"

// Force dynamic rendering - auth-protected pages should never be cached
export const dynamic = "force-dynamic"
export const revalidate = 0

export const metadata: Metadata = {
  title: "Admin Panel | Land2Land",
  description: "Admin dashboard for managing platform",
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await getCurrentUser()

  if (!user) {
    redirect("/auth/login")
  }

  if (user.user_type === "associate") {
    redirect("/associate/dashboard")
  }

  if (user.user_type !== "admin") {
    redirect("/buyer")
  }

  return (
    <DashboardLayoutWrapper userRole="admin" userName={user.username} profilePicture={user.profile_picture}>
      {children}
    </DashboardLayoutWrapper>
  )
}
