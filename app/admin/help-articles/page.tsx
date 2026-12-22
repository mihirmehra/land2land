import type { Metadata } from "next"
import HelpArticlesPage from "@/components/admin/help-articles-page"

export const metadata: Metadata = {
  title: "Help Centre | Land2Land Admin",
  description: "Manage the Help Centre guides shown to each user role.",
}

export default function AdminHelpArticlesPage() {
  return <HelpArticlesPage />
}
