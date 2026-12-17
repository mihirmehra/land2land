import type { Metadata } from "next"
import LoginForm from "@/components/forms/login-form"
import ListLandPromo from "@/components/auth/list-land-promo"
import Link from "next/link"
import { redirect } from "next/navigation"
import { getCurrentUser } from "@/lib/auth"
import { dashboardPathFor } from "@/lib/dashboard-path"

export const metadata: Metadata = {
  title: "Login | Land2Land",
  description: "Login to your Land2Land account to manage land properties, find investments, or connect with associates.",
}

export const dynamic = "force-dynamic"

export default async function LoginPage() {
  const user = await getCurrentUser()
  if (user) redirect(dashboardPathFor(user.user_type))

  return (
    <main className="median-login-page min-h-screen w-full median-auth-page lg:grid lg:h-[calc(100dvh-4rem)] lg:min-h-0 lg:grid-cols-[65fr_35fr] lg:overflow-hidden">
      {/* Left: List Your Land promo (65%) — hidden on small screens */}
      <section className="median-login-promo-scroll relative hidden min-h-0 overflow-y-auto lg:block lg:h-full" aria-label="List your land on Land2Land">
        <ListLandPromo />
      </section>

      {/* Right: Login form (35%) */}
      <section className="flex justify-center px-4 py-12 sm:px-6">
        <div className="w-full max-w-sm">
          <div className="space-y-6">
            <div className="space-y-2 text-center">
              <h1 className="text-2xl font-bold text-foreground">Welcome Back</h1>
              <p className="text-sm text-muted-foreground">Sign in to your Land2Land account</p>
            </div>

            <LoginForm />

            <div className="space-y-2 text-center text-sm">
              <p className="text-muted-foreground">
                Don&apos;t have an account?{" "}
                <Link href="/auth/register" className="text-primary hover:underline font-medium">
                  Create one
                </Link>
              </p>
              <Link href="#" className="text-primary hover:underline block">
                Forgot password?
              </Link>
            </div>
          </div>
        </div>
      </section>
    </main>
  )
}
