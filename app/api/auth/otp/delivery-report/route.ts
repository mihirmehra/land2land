import { NextResponse } from "next/server"
import { isAuthorizedReport, parseDeliveryReport } from "@/lib/otp-auth/delivery-report"
import { recordDeliveryReport } from "@/lib/otp-auth"
import { logOtpEvent } from "@/lib/otp-auth/log"

export const dynamic = "force-dynamic"

/**
 * Provider delivery-report (DLR) callback. Authenticated with a shared secret
 * (OTP_DLR_WEBHOOK_SECRET) and fail-closed when it is not configured. Reports
 * only move a challenge to DELIVERED / DELIVERY_FAILED; they never create,
 * verify or consume a challenge.
 */
export async function POST(request: Request) {
  const auth = isAuthorizedReport(request)
  if (auth === "unconfigured") return NextResponse.json({ ok: false }, { status: 503 })
  if (auth === "denied") return NextResponse.json({ ok: false }, { status: 401 })

  const body = await request.json().catch(() => null)
  const report = parseDeliveryReport(body)
  if (!report) return NextResponse.json({ ok: true, applied: false })

  try {
    const applied = await recordDeliveryReport({ provider: "airtel", ...report })
    logOtpEvent({
      event: "otp.delivery_report",
      provider: "airtel",
      providerRef: report.providerRef,
      deliveryState: report.state,
      providerCode: report.providerCode,
      detail: applied ? "applied" : "ignored",
    })
    return NextResponse.json({ ok: true, applied })
  } catch {
    return NextResponse.json({ ok: false }, { status: 500 })
  }
}
