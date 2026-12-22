import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import HelpCenter from "@/components/help/help-center"
import { resolveHelpRole } from "@/lib/help-content"
import { loadHelpArticlesForRole } from "@/lib/help-articles"

export const dynamic = "force-dynamic"

export default async function HelpPage() {
  const user = await getCurrentUser()
  const role = resolveHelpRole(user?.user_type)
  if (!role) redirect("/auth/login")
  const articles = await loadHelpArticlesForRole(role)
  return <HelpCenter role={role} articles={articles} />
}
