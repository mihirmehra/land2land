"use client"

import Link from "next/link"
import { useEffect, useRef, useState } from "react"
import { usePathname } from "next/navigation"
import type { LucideIcon } from "lucide-react"
import {
  Home,
  Heart,
  Plus,
  User,
  LayoutDashboard,
  List,
  Users,
  MessageSquare,
  BarChart3,
  Settings,
  CircleDollarSign,
  Menu,
  X,
  ClipboardList,
  MessageCircle,
  Search,
} from "lucide-react"
import { cn } from "@/lib/utils"

type UserRole = "admin" | "associate" | "builder" | "buyer" | "customer"

interface DashboardBottomNavProps {
  userRole: UserRole
}

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
}

const NAV_HEIGHT = "4rem"

function getNavItems(userRole: UserRole): NavItem[] {
  switch (userRole) {
    case "buyer":
    case "customer":
      return [
        { label: "Home", href: "/buyer", icon: Home },
        { label: "Favorites", href: "/buyer/favorites", icon: Heart },
        { label: "Messages", href: "/buyer/messages", icon: MessageSquare },
      ]

    case "associate":
      return [
        { label: "Dashboard", href: "/associate/dashboard", icon: LayoutDashboard },
        { label: "Points", href: "/associate/rewards", icon: CircleDollarSign },
        { label: "Leads", href: "/associate/leads", icon: Users },
      ]

    case "builder":
      return [
        { label: "Dashboard", href: "/builder", icon: LayoutDashboard },
        { label: "Listings", href: "/builder/properties", icon: List },
        { label: "Leads", href: "/builder/leads", icon: Users },
      ]

    case "admin":
      return [
        { label: "Dashboard", href: "/admin/dashboard", icon: BarChart3 },
        { label: "Properties", href: "/admin/properties", icon: List },
        { label: "Users", href: "/admin/users", icon: Users },
      ]

    default:
      return []
  }
}

/** The primary create/browse action that used to be the floating centre button. */
function getPrimaryAction(userRole: UserRole): NavItem | null {
  switch (userRole) {
    case "buyer":
    case "customer":
      return { label: "Browse properties", href: "/properties", icon: Search }
    case "associate":
      return { label: "Add new property", href: "/associate/properties/new", icon: Plus }
    case "builder":
      return { label: "Add new property", href: "/builder/properties/new", icon: Plus }
    case "admin":
      return { label: "Add new property", href: "/admin/properties/new", icon: Plus }
    default:
      return null
  }
}

function getMoreItems(userRole: UserRole): NavItem[] {
  switch (userRole) {
    case "buyer":
    case "customer":
      return [
        { label: "Profile", href: "/buyer/profile", icon: User },
        { label: "Settings", href: "/buyer/settings", icon: Settings },
      ]
    case "associate":
      return [
        { label: "My properties", href: "/associate/properties", icon: List },
        { label: "Profile", href: "/associate/profile", icon: User },
      ]
    case "builder":
      return [{ label: "Profile", href: "/builder/profile", icon: User }]
    case "admin":
      return [
        { label: "Review listings", href: "/admin/properties/review", icon: ClipboardList },
        { label: "Buyer messages", href: "/admin/buyer-messages", icon: MessageCircle },
        { label: "Settings", href: "/admin/seo", icon: Settings },
      ]
    default:
      return []
  }
}

const itemBase =
  "relative flex h-full min-w-0 flex-1 flex-col items-center justify-center gap-1 px-1 text-[11px] font-medium leading-none transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring"

export default function DashboardBottomNav({ userRole }: DashboardBottomNavProps) {
  const pathname = usePathname()
  const navItems = getNavItems(userRole)
  const primaryAction = getPrimaryAction(userRole)
  const moreItems = [...(primaryAction ? [primaryAction] : []), ...getMoreItems(userRole)]
  const [moreOpen, setMoreOpen] = useState(false)
  const navRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!moreOpen) return
    const dismissOutside = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) setMoreOpen(false)
    }
    const dismissEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMoreOpen(false)
    }
    document.addEventListener("pointerdown", dismissOutside)
    document.addEventListener("keydown", dismissEscape)
    return () => {
      document.removeEventListener("pointerdown", dismissOutside)
      document.removeEventListener("keydown", dismissEscape)
    }
  }, [moreOpen])

  if (!navItems.length) return null

  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(href + "/"))
  const moreActive = moreItems.some((item) => isActive(item.href))

  return (
    <>
      {/* Reserves exactly the nav's height (bar + bottom inset) so content never hides behind it */}
      <div
        className="md:hidden"
        style={{ height: `calc(${NAV_HEIGHT} + env(safe-area-inset-bottom, 0px))` }}
        aria-hidden="true"
      />

      <nav
        ref={navRef}
        aria-label="Dashboard navigation"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-white shadow-[0_-4px_16px_rgba(20,40,25,0.06)] md:hidden"
        style={{
          paddingBottom: "env(safe-area-inset-bottom, 0px)",
          paddingLeft: "env(safe-area-inset-left, 0px)",
          paddingRight: "env(safe-area-inset-right, 0px)",
        }}
      >
        {moreOpen && (
          <div
            id="dashboard-bottom-nav-more"
            role="menu"
            aria-label="Additional dashboard navigation"
            className="absolute bottom-full z-[60] mb-2 w-60 overflow-hidden rounded-2xl border border-border bg-popover py-2 text-popover-foreground shadow-xl"
            style={{
              right: "max(8px, env(safe-area-inset-right, 0px))",
              maxWidth: "calc(100vw - 1rem)",
            }}
          >
            {moreItems.map(({ label, href, icon: Icon }) => (
              <Link
                key={href}
                role="menuitem"
                href={href}
                onClick={() => setMoreOpen(false)}
                aria-current={isActive(href) ? "page" : undefined}
                className={cn(
                  "flex min-h-11 items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted",
                  isActive(href) ? "font-bold text-primary" : "font-medium",
                )}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </div>
        )}

        <div className="flex items-stretch" style={{ height: NAV_HEIGHT }}>
          {navItems.map(({ label, href, icon: Icon }) => {
            const active = isActive(href)
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn(itemBase, active ? "text-primary" : "text-muted-foreground hover:text-foreground")}
              >
                {active && (
                  <span aria-hidden="true" className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-primary" />
                )}
                <Icon size={22} strokeWidth={active ? 2.4 : 2} aria-hidden="true" />
                <span className="max-w-full truncate">{label}</span>
              </Link>
            )
          })}

          <button
            type="button"
            aria-label="More dashboard options"
            aria-expanded={moreOpen}
            aria-controls="dashboard-bottom-nav-more"
            aria-haspopup="menu"
            onClick={() => setMoreOpen((open) => !open)}
            className={cn(
              itemBase,
              moreActive || moreOpen ? "text-primary" : "text-muted-foreground hover:text-foreground",
            )}
          >
            {(moreActive || moreOpen) && (
              <span aria-hidden="true" className="absolute inset-x-6 top-0 h-0.5 rounded-b-full bg-primary" />
            )}
            {moreOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  )
}
