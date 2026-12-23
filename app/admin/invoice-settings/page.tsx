import type { Metadata } from "next"
import InvoiceManagementPage from "@/components/admin/invoice-management-page"

export const metadata: Metadata = {
  title: "Invoice Settings | Land2Land Admin",
  description: "Configure business and GST details for subscription invoices and review issued invoices.",
}

export default function AdminInvoiceSettingsPage() {
  return <InvoiceManagementPage />
}
