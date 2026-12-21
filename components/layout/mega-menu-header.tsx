"use client"

import { useState, useEffect, type ReactNode } from "react"
import Link from "next/link"
import Image from "next/image"
import { usePathname } from "next/navigation"
import {
  Menu,
  X,
  LogOut,
  User,
  UserRound,
  ChevronDown,
  Search,
  House as Home,
  BookOpen,
  Users,
  Layers,
  TrendingUp,
  Handshake,
  ShoppingBag,
} from "lucide-react"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu"
import { cn } from "@/lib/utils"
import { LanguageToggle } from "@/components/i18n/language-toggle"

import { LAND_TYPE_LIST } from "@/lib/land-types-content"

interface CurrentUser {
  id: string
  email: string
  username: string
  user_type: "customer" | "associate" | "admin"
}

const landTypes = LAND_TYPE_LIST.map((t) => ({ name: t.label, href: `/land/${t.slug}` }))

const navLinkBase =
  "relative flex h-full items-center gap-[clamp(4px,0.42vw,8px)] whitespace-nowrap px-[clamp(8px,0.85vw,16px)] text-[clamp(13px,0.9vw,17px)] font-semibold text-ink transition-colors hover:text-brand focus-visible:outline-none focus-visible:text-brand"

const navActiveClass =
  "text-brand after:absolute after:inset-x-[clamp(8px,0.85vw,16px)] after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand"

// Icons only appear where the nav has room for them (matches the wide-desktop reference)
const navIconClass = "hidden size-[18px] shrink-0 text-brand min-[1500px]:block"

function NavLink({
  href,
  active,
  className,
  children,
}: {
  href: string
  active: boolean
  className?: string
  children: ReactNode
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        navLinkBase,
        active &&
          "text-brand after:absolute after:inset-x-[clamp(8px,0.85vw,16px)] after:bottom-0 after:h-0.5 after:rounded-full after:bg-brand",
        className,
      )}
    >
      {children}
    </Link>
  )
}

export default function MegaMenuHeader() {
  const pathname = usePathname()
  const [mounted, setMounted] = useState(false)
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null)
  const [headerHidden, setHeaderHidden] = useState(false)
  const [headerScrolled, setHeaderScrolled] = useState(false)

  const isActive = (href: string) => (href === "/" ? pathname === "/" : pathname?.startsWith(href) ?? false)
  const landTypeActive = pathname?.startsWith("/land/") ?? false
  const guidesActive = isActive("/guides") || isActive("/bigha-to-acre")

  // Auto-hide header on scroll down, reveal on scroll up
  useEffect(() => {
    let lastScrollY = window.scrollY
    let ticking = false

    const handleScroll = () => {
      if (!ticking) {
        window.requestAnimationFrame(() => {
          const currentScrollY = window.scrollY
          const delta = currentScrollY - lastScrollY

          setHeaderScrolled(currentScrollY > 10)

          // Only hide after scrolling down 50px to avoid flickering on small swipes
          if (currentScrollY > 10) {
            if (delta > 6) {
              // Scrolling down — hide header to reclaim screen space
              setHeaderHidden(true)
              // Always close mobile menu when header hides
              setMobileMenuOpen(false)
            } else if (delta < -4) {
              // Scrolling up — reveal header
              setHeaderHidden(false)
            }
          } else {
            // At the very top — always show
            setHeaderHidden(false)
          }

          lastScrollY = currentScrollY
          ticking = false
        })
        ticking = true
      }
    }

    window.addEventListener("scroll", handleScroll, { passive: true })
    return () => window.removeEventListener("scroll", handleScroll)
  }, [])

  useEffect(() => {
    setMounted(true)

    // Defer auth check to not block initial render
    const checkAuth = async () => {
      try {
        const response = await fetch("/api/auth/me", {
          credentials: "include",
          // IMPORTANT: Never cache auth responses - each user must get their own session
          cache: "no-store",
        })
        if (response.ok) {
          const data = await response.json()
          // API returns user: null for unauthenticated users
          if (data.user) {
            setCurrentUser(data.user)
          }
        }
      } catch {
        // Network error - user not logged in
      }
    }

    // Use requestIdleCallback to not block main thread
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(checkAuth)
    } else {
      setTimeout(checkAuth, 100)
    }
  }, [])

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" })
    setCurrentUser(null)
    window.location.href = "/"
  }

  const getDashboardLink = () => {
    if (!currentUser) return "/dashboard"
    if (currentUser.user_type === "associate") return "/associate/dashboard"
    if (currentUser.user_type === "admin") return "/admin/dashboard"
    return "/buyer"
  }

  const getDashboardLabel = () => {
    if (!currentUser) return "My Dashboard"
    if (currentUser.user_type === "associate") return "Associate Dashboard"
    if (currentUser.user_type === "admin") return "Admin Dashboard"
    return "Buyer Dashboard"
  }

  const profileButtonClass =
    "flex size-[clamp(40px,2.7vw,52px)] shrink-0 items-center justify-center rounded-full bg-sage text-forest transition-colors hover:bg-leaf/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"

  return (
    <>
      {/* 1. FIXED HEADER: Removed from document flow to prevent Flexbox squishing */}
      <header
        className={`font-body fixed top-0 left-0 right-0 z-50 w-full bg-white border-b border-line flex-none header-scroll-aware${headerHidden ? " header-hidden" : ""}${headerScrolled ? " header-scrolled" : ""}`}
        style={{ height: "var(--l2l-header-h)" }}
      >
        <nav aria-label="Main navigation" className="flex h-full w-full items-center justify-between gap-3 overflow-visible px-4 md:px-6 xl:px-[clamp(24px,2.1vw,40px)]">
          {/* Logo Container - Hardlocked with inline minWidth/minHeight to prevent WebView squishing */}
          <Link href="/" className="flex items-center shrink-0" aria-label="Land2Land home">
            <Image
              src="/images/logo.png"
              alt="Land2Land Logo"
              width={260}
              height={52}
              priority
              className="h-auto shrink-0 object-contain object-left w-[150px] md:w-[200px] xl:w-[clamp(190px,13.8vw,260px)]"
              style={{ minWidth: "150px", minHeight: "30px" }}
            />
          </Link>

          {/* Desktop Mega Menu Navigation */}
          <div className="hidden h-full items-center lg:flex">
            <NavLink href="/" active={isActive("/")}>
              <Home className={navIconClass} aria-hidden="true" />
              Home
            </NavLink>

            {/* State Guides keeps the Bigha to Acre converter reachable */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(navLinkBase, guidesActive && navActiveClass)}
                >
                  <BookOpen className={navIconClass} aria-hidden="true" />
                  State Guides
                  <ChevronDown className="h-4 w-4 text-ink" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-60 rounded-xl border-line p-1.5">
                <DropdownMenuItem asChild className="rounded-lg text-ink focus:bg-mint focus:text-forest">
                  <Link href="/guides" className="w-full">
                    State Guides
                  </Link>
                </DropdownMenuItem>
                <DropdownMenuItem asChild className="rounded-lg text-ink focus:bg-mint focus:text-forest">
                  <Link href="/bigha-to-acre" className="w-full">
                    Bigha to Acre Converter
                  </Link>
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>

            <NavLink href="/properties" active={isActive("/properties")}>
              <Search className={navIconClass} aria-hidden="true" />
              Explore Lands
            </NavLink>

            <NavLink href="/find-associate" active={isActive("/find-associate")} className="hidden xl:flex">
              <Users className={navIconClass} aria-hidden="true" />
              Find Associate
            </NavLink>

            {/* Land Types Dropdown */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button
                  type="button"
                  className={cn(navLinkBase, landTypeActive && navActiveClass)}
                >
                  <Layers className={navIconClass} aria-hidden="true" />
                  Land Types
                  <ChevronDown className="h-4 w-4 text-ink" aria-hidden="true" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="start" className="w-56 rounded-xl border-line p-1.5">
                {landTypes.map((type) => (
                  <DropdownMenuItem key={type.name} asChild className="rounded-lg text-ink focus:bg-mint focus:text-forest">
                    <Link href={type.href} className="w-full">
                      {type.name}
                    </Link>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>

            <NavLink href="/investments" active={isActive("/investments")} className="hidden xl:flex">
              <TrendingUp className={navIconClass} aria-hidden="true" />
              Investments
            </NavLink>
          </div>

          {/* Desktop Auth - Locked minimum width so it doesn't shift other elements when it loads */}
          <div className="hidden shrink-0 items-center justify-end gap-2 lg:flex">
            <LanguageToggle />
            {mounted ? (
              currentUser ? (
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <button type="button" className={profileButtonClass} aria-label={`Account menu for ${currentUser.username}`}>
                      <User size={20} aria-hidden="true" />
                    </button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end" className="rounded-xl border-line p-1.5">
                    <div className="px-2 py-1.5 text-xs font-medium text-ink-soft">{currentUser.username}</div>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem asChild className="rounded-lg focus:bg-mint focus:text-forest">
                      <Link href={getDashboardLink()}>{getDashboardLabel()}</Link>
                    </DropdownMenuItem>
                    {currentUser.user_type === "admin" && (
                      <>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem asChild className="rounded-lg focus:bg-mint focus:text-forest">
                          <Link href="/admin/dashboard">Admin Settings</Link>
                        </DropdownMenuItem>
                      </>
                    )}
                    <DropdownMenuSeparator />
                    <DropdownMenuItem onClick={handleLogout} className="rounded-lg focus:bg-mint focus:text-forest">
                      <LogOut size={16} className="mr-2" />
                      Logout
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              ) : (
                <>
                  <Link
                    href="/auth/login"
                    aria-label="Post Free to Sell Land"
                    className="inline-flex h-[clamp(40px,2.7vw,52px)] items-center justify-center gap-2 whitespace-nowrap rounded-full border border-brand bg-white px-[clamp(14px,1.1vw,22px)] text-[clamp(13px,0.8vw,15px)] font-semibold text-forest transition-colors hover:bg-mint focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                  >
                    <Handshake className="hidden size-[18px] text-brand min-[1500px]:block" aria-hidden="true" />
                    <span className="min-[1340px]:hidden">Sell Land</span>
                    <span className="hidden min-[1340px]:inline">Post Free to Sell Land</span>
                  </Link>
                  <Link
                    href="/auth/register"
                    aria-label="Post Free to Buy Land"
                    className="inline-flex h-[clamp(40px,2.7vw,52px)] items-center justify-center gap-2 whitespace-nowrap rounded-full bg-forest px-[clamp(14px,1.1vw,22px)] text-[clamp(13px,0.8vw,15px)] font-semibold text-white transition-colors hover:bg-forest/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2"
                  >
                    <ShoppingBag className="hidden size-[18px] min-[1500px]:block" aria-hidden="true" />
                    <span className="min-[1340px]:hidden">Buy Land</span>
                    <span className="hidden min-[1340px]:inline">Post Free to Buy Land</span>
                  </Link>
                  <Link href="/auth/login" className={profileButtonClass} aria-label="Sign in">
                    <UserRound size={22} aria-hidden="true" />
                  </Link>
                </>
              )
            ) : null}
          </div>

          {/* Mobile App-Bar Actions - Hardlocked container width and SVG constraints */}
          <div
            className="lg:hidden flex items-center gap-1 shrink-0 justify-end"
            style={{ minWidth: "120px" }}
          >
            <Link
              href="/properties"
              className="app-bar-action p-2 text-ink hover:text-brand transition-colors rounded-full shrink-0"
              aria-label="Search properties"
            >
              <Search size={22} className="shrink-0" style={{ minWidth: "22px", minHeight: "22px" }} />
            </Link>

            <Link
              href={currentUser ? getDashboardLink() : "/auth/login"}
              className="app-bar-action p-2 text-ink hover:text-brand transition-colors rounded-full shrink-0"
              aria-label={currentUser ? "My account" : "Sign in"}
            >
              <User size={22} className="shrink-0" style={{ minWidth: "22px", minHeight: "22px" }} />
            </Link>

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="app-bar-action p-2 text-ink hover:text-brand transition-colors rounded-full shrink-0"
              aria-label="Toggle menu"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-navigation"
            >
              {mobileMenuOpen ? (
                <X size={22} className="shrink-0" style={{ minWidth: "22px", minHeight: "22px" }} />
              ) : (
                <Menu size={22} className="shrink-0" style={{ minWidth: "22px", minHeight: "22px" }} />
              )}
            </button>
          </div>
        </nav>
      </header>

      {/* 2. INVISIBLE SPACER: Prevents the page content from hiding under the fixed header */}
      <div className="w-full flex-none block" style={{ height: "var(--l2l-header-h)" }} aria-hidden="true" />

      {/* Mobile Navigation */}
      {mobileMenuOpen && (
        <nav
          id="mobile-navigation"
          aria-label="Mobile navigation"
          className="mobile-navigation font-body lg:hidden border-t border-line bg-white fixed left-0 right-0 bottom-0 top-16 z-40 overflow-y-auto"
        >
          <div className="flex flex-col gap-1 px-4 py-3">
            <Link
              href="/"
              className="px-3 py-2.5 text-sm font-semibold text-ink hover:text-forest hover:bg-mint rounded-lg transition-colors"
            >
              Home
            </Link>

            <Link
              href="/guides"
              className="px-3 py-2.5 text-sm font-semibold text-ink hover:text-forest hover:bg-mint rounded-lg transition-colors"
            >
              State Guides
            </Link>

            <Link
              href="/bigha-to-acre"
              className="px-3 py-2.5 text-sm font-semibold text-ink hover:text-forest hover:bg-mint rounded-lg transition-colors"
            >
              Bigha to Acre Converter
            </Link>

            <Link
              href="/find-associate"
              className="px-3 py-2.5 text-sm font-semibold text-ink hover:text-forest hover:bg-mint rounded-lg transition-colors"
            >
              Find Associate
            </Link>

            <div className="border-t border-line my-2" />
            <p className="px-3 py-1 text-xs font-semibold text-ink-soft uppercase tracking-wider">Land Types</p>
            {landTypes.map((type) => (
              <Link
                key={type.name}
                href={type.href}
                className="px-3 py-2 text-sm text-ink-soft hover:text-forest hover:bg-mint rounded-lg transition-colors"
              >
                {type.name}
              </Link>
            ))}

            <Link
              href="/investments"
              className="px-3 py-2.5 text-sm font-semibold text-ink hover:text-forest hover:bg-mint rounded-lg transition-colors"
            >
              Investments
            </Link>

            <div className="border-t border-line my-2" />
            {mounted && (
              <div className="flex gap-2 mt-3">
                {currentUser ? (
                  <>
                    <Link
                      href={getDashboardLink()}
                      className="inline-flex h-10 flex-1 items-center justify-center rounded-full border border-forest bg-white px-3 text-xs font-semibold text-forest hover:bg-mint"
                    >
                      {getDashboardLabel()}
                    </Link>
                    <button
                      type="button"
                      onClick={handleLogout}
                      className="inline-flex h-10 flex-1 items-center justify-center rounded-full bg-forest px-3 text-xs font-semibold text-white hover:bg-forest/90"
                    >
                      Logout
                    </button>
                  </>
                ) : (
                  <>
                    <Link
                      href="/auth/login"
                      className="inline-flex h-10 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full border border-forest bg-white px-2 text-center text-[11px] font-semibold text-forest hover:bg-mint sm:text-xs"
                    >
                      Post Free to Sell Land
                    </Link>
                    <Link
                      href="/auth/register"
                      className="inline-flex h-10 min-w-0 flex-1 items-center justify-center whitespace-nowrap rounded-full bg-forest px-2 text-center text-[11px] font-semibold text-white hover:bg-forest/90 sm:text-xs"
                    >
                      Post Free to Buy Land
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </nav>
      )}
    </>
  )
}
