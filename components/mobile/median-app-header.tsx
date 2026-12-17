"use client"

import { useEffect, useState } from "react"
import Image from "next/image"
import Link from "next/link"
import {
  Building2,
  ChevronDown,
  LayoutDashboard,
  List,
  LogIn,
  LogOut,
  UserRound,
  Users,
} from "lucide-react"
import MedianNotificationCenter from "@/components/mobile/median-notification-center"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"

type AppRole = "customer" | "buyer" | "associate" | "admin" | "builder"

type AppUser = {
  id: string
  username?: string
  display_name?: string
  email?: string
  user_type: AppRole
  profile_picture?: string | null
}

const roles: AppRole[] = ["customer", "buyer", "associate", "admin", "builder"]

function getProfileItems(user: AppUser | null) {
  if (!user) {
    return [
      { label: "Sign in", href: "/auth/login", icon: LogIn },
      { label: "Create account", href: "/auth/register", icon: UserRound },
    ]
  }

  if (user.user_type === "admin") {
    return [
      { label: "Admin dashboard", href: "/admin/dashboard", icon: LayoutDashboard },
      { label: "Review listings", href: "/admin/properties/review", icon: List },
      { label: "Manage users", href: "/admin/users", icon: Users },
    ]
  }

  if (user.user_type === "associate") {
    return [
      { label: "My profile", href: "/associate/profile", icon: UserRound },
      { label: "My dashboard", href: "/associate/dashboard", icon: LayoutDashboard },
      { label: "My properties", href: "/associate/properties", icon: Building2 },
    ]
  }

  if (user.user_type === "builder") {
    return [
      { label: "My profile", href: "/builder/profile", icon: UserRound },
      { label: "My dashboard", href: "/builder", icon: LayoutDashboard },
      { label: "My properties", href: "/builder/properties", icon: Building2 },
    ]
  }

  return [
    { label: "My profile", href: "/buyer/profile", icon: UserRound },
    { label: "My dashboard", href: "/buyer", icon: LayoutDashboard },
    { label: "Saved properties", href: "/buyer/saved-properties", icon: List }
  ]
}

export default function MedianAppHeader() {
  const [currentUser, setCurrentUser] = useState<AppUser | null>(null)
  const [authResolved, setAuthResolved] = useState(false)
  const [avatarFailed, setAvatarFailed] = useState(false)
  const displayName = currentUser?.display_name?.trim() || currentUser?.username?.trim() || currentUser?.email?.split("@")[0] || "Your account"
  const initials = displayName.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase()

  useEffect(() => {
    const controller = new AbortController()

    fetch("/api/auth/me", {
      credentials: "include",
      cache: "no-store",
      signal: controller.signal,
    })
      .then((response) => response.json())
      .then((data) => {
        const user = data?.user
        if (user && typeof user.id === "string" && roles.includes(user.user_type)) {
          setCurrentUser({
            id: user.id,
            username: typeof user.username === "string" ? user.username : "",
            display_name: typeof user.display_name === "string" ? user.display_name : "",
            email: typeof user.email === "string" ? user.email : "",
            user_type: user.user_type,
            profile_picture: typeof user.profile_picture === "string" ? user.profile_picture : null,
          })
          setAvatarFailed(false)
        }
      })
      .catch(() => undefined)
      .finally(() => setAuthResolved(true))

    return () => controller.abort()
  }, [])

  const handleLogout = async () => {
    try {
      const response = await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "include",
      })
      if (response.ok) {
        setCurrentUser(null)
        window.location.assign("/")
      }
    } catch {
      // Keep the current session UI if the logout request did not complete.
    }
  }

  return (
    <>
      <header
        className="median-app-header fixed inset-x-0 top-0 z-50 border-b border-[#edf1ed] bg-white shadow-[0_3px_12px_rgba(20,40,25,0.05)] backdrop-blur-xl"
        style={{ height: "calc(52px + env(safe-area-inset-top, 0px))" }}
      >
        <nav
          aria-label="App navigation"
          className="mx-auto flex h-full w-full max-w-5xl items-center justify-between gap-2 px-3 sm:px-6 lg:px-10"
          style={{
            paddingTop: "env(safe-area-inset-top, 0px)",
            paddingLeft: "max(12px, env(safe-area-inset-left, 0px))",
            paddingRight: "max(12px, env(safe-area-inset-right, 0px))",
          }}
        >
          <Link href="/" aria-label="Land2Land home" className="flex min-w-0 flex-1 items-center">
            <Image
              src="/images/logo.png"
              alt="Land2Land"
              width={280}
              height={56}
              priority
              sizes="(max-width: 359px) 124px, (max-width: 640px) 142px, 210px"
              className="h-auto w-[124px] max-w-full object-contain object-left min-[360px]:w-[136px] sm:w-[190px] lg:w-[210px]"
            />
          </Link>

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-3">
            <MedianNotificationCenter />

            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  aria-label={authResolved ? `Profile menu for ${displayName}` : "Profile menu"}
                  className="flex h-10 min-w-[66px] shrink-0 items-center justify-center gap-1.5 rounded-full border border-[#e8eee8] bg-white px-1.5 text-foreground shadow-[0_3px_12px_rgba(20,40,25,0.07)] transition-colors hover:bg-[#f7faf6] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <span className="relative flex size-7 shrink-0 items-center justify-center overflow-hidden rounded-full bg-primary/10 text-[11px] font-bold text-primary">
                    {currentUser?.profile_picture && !avatarFailed ? (
                      <Image
                        src={currentUser.profile_picture}
                        alt=""
                        width={28}
                        height={28}
                        unoptimized
                        onError={() => setAvatarFailed(true)}
                        className="size-full object-cover"
                      />
                    ) : currentUser ? (
                      initials
                    ) : (
                      <UserRound className="size-4" aria-hidden="true" />
                    )}
                  </span>
                  <ChevronDown className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>

              <DropdownMenuContent align="end" sideOffset={8} className="w-64 max-w-[calc(100vw-1.5rem)] border-border bg-popover p-2 text-popover-foreground">
                <DropdownMenuLabel className="truncate px-3 py-2 text-sm font-semibold">
                  {authResolved && currentUser ? displayName : "Your account"}
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                {getProfileItems(currentUser).map(({ label, href, icon: Icon }) => (
                  <DropdownMenuItem key={href} asChild className="min-h-11 cursor-pointer gap-2.5 rounded-lg px-3">
                    <Link href={href}>
                      <Icon className="size-4 text-primary" aria-hidden="true" />
                      {label}
                    </Link>
                  </DropdownMenuItem>
                ))}
                {currentUser && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onSelect={() => void handleLogout()} className="min-h-11 cursor-pointer gap-2.5 rounded-lg px-3 text-destructive focus:text-destructive">
                      <LogOut className="size-4" aria-hidden="true" />
                      Sign out
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </nav>
      </header>

      <div
        className="median-app-header-spacer w-full shrink-0"
        style={{ height: "calc(52px + env(safe-area-inset-top, 0px))" }}
        aria-hidden="true"
      />
    </>
  )
}
