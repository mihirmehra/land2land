import type { Metadata } from "next"
import PaymentManagementPage from "@/components/admin/payment-management-page"

export const metadata: Metadata = {
  title: "Payment Management | Land2Land Admin",
  description: "Review Land2Land Razorpay subscription payment history and verification status.",
}

export default function AdminPaymentsPage() {
  return <PaymentManagementPage />
}
