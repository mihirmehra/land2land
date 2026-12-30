"use client"

import { useState } from "react"
import { isFirebaseConfigured } from "@/lib/firebase"
import { dashboardPathFor, socialSignIn } from "@/lib/social-auth"
import { Button } from "@/components/ui/button"
import SocialAccountTypeDialog from "@/components/auth/social-account-type-dialog"
import type { SocialUserType } from "@/lib/social-account-type"

interface GoogleSignInButtonProps {
  mode?: "login" | "register"
  initialUserType?: SocialUserType
  onSuccess?: () => void
  onError?: (error: string) => void
  disabled?: boolean
}

export default function GoogleSignInButton({
  mode = "login",
  initialUserType,
  onSuccess,
  onError,
  disabled = false,
}: GoogleSignInButtonProps) {
  const [loading, setLoading] = useState(false)
  const [dialogOpen, setDialogOpen] = useState(false)

  // If Firebase is not configured, render a disabled button
  if (!isFirebaseConfigured) {
    return (
      <Button
        type="button"
        variant="outline"
        disabled
        className="w-full h-9 text-xs flex items-center justify-center gap-2 opacity-50 cursor-not-allowed"
        title="Google sign-in is not configured"
      >
        <svg className="w-4 h-4" viewBox="0 0 24 24">
          <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
          <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
          <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
          <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
        </svg>
        <span>{mode === "register" ? "Sign up with Google" : "Sign in with Google"}</span>
      </Button>
    )
  }

  const handleGoogleSignIn = async (userType: SocialUserType) => {
    if (disabled || loading) return
    setDialogOpen(false)
    setLoading(true)

    try {
      const user = await socialSignIn("google", userType)
      onSuccess?.()
      window.location.assign(dashboardPathFor(user.user_type))
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : "Google sign-in failed"
      onError?.(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return (
    <>
    <SocialAccountTypeDialog
      open={dialogOpen}
      providerLabel="Google"
      initialType={initialUserType}
      onConfirm={handleGoogleSignIn}
      onCancel={() => setDialogOpen(false)}
    />
    <Button
      type="button"
      variant="outline"
      onClick={() => setDialogOpen(true)}
      disabled={loading || disabled}
      aria-busy={loading}
      aria-haspopup="dialog"
      className="w-full h-9 text-xs flex items-center justify-center gap-2"
    >
      {loading ? (
        <span>Connecting...</span>
      ) : (
        <>
          <svg className="w-4 h-4" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
            />
          </svg>
          <span>{mode === "register" ? "Sign up with Google" : "Sign in with Google"}</span>
        </>
      )}
    </Button>
    </>
  )
}
