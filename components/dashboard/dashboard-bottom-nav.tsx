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
} from "lucide-react"

type UserRole = "admin" | "associate" | "builder" | "buyer" | "customer"

interface DashboardBottomNavProps {
  userRole: UserRole
}

interface NavItem {
  label: string
  href: string
  icon: LucideIcon
  /** If true, this slot uses the FAB (center action button) style */
  isFab?: boolean
}

function getNavItems(userRole: UserRole): NavItem[] {
  switch (userRole) {
    case "buyer":
    case "customer":
      return [
        { label: "Home", href: "/buyer", icon: Home },
        { label: "Favorites", href: "/buyer/favorites", icon: Heart },
        { label: "Browse", href: "/properties", icon: Plus, isFab: true },
        { label: "Messages", href: "/buyer/messages", icon: MessageSquare },
      ]

    case "associate":
      return [
        { label: "Dashboard", href: "/associate/dashboard", icon: LayoutDashboard },
        { label: "Points", href: "/associate/rewards", icon: CircleDollarSign },
        { label: "Add", href: "/associate/properties/new", icon: Plus, isFab: true },
        { label: "Leads", href: "/associate/leads", icon: Users },
      ]

    case "builder":
      return [
        { label: "Dashboard", href: "/builder", icon: LayoutDashboard },
        { label: "Listings", href: "/builder/properties", icon: List },
        { label: "Add", href: "/builder/properties/new", icon: Plus, isFab: true },
        { label: "Leads", href: "/builder/leads", icon: Users },
      ]

    case "admin":
      return [
        { label: "Dashboard", href: "/admin/dashboard", icon: BarChart3 },
        { label: "Properties", href: "/admin/properties", icon: List },
        { label: "Add", href: "/admin/properties/new", icon: Plus, isFab: true },
        { label: "Users", href: "/admin/users", icon: Users },
      ]

    default:
      return []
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
      return [
        { label: "Profile", href: "/builder/profile", icon: User },
      ]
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

export default function DashboardBottomNav({ userRole }: DashboardBottomNavProps) {
  const pathname = usePathname()
  const navItems = getNavItems(userRole)
  const moreItems = getMoreItems(userRole)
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
      {/* Safe-area-aware spacer so content does not hide behind the nav */}
      <div
        className="md:hidden"
        style={{ height: "calc(4.5rem + env(safe-area-inset-bottom, 0px))" }}
        aria-hidden="true"
      />

      <nav
        ref={navRef}
        aria-label="Dashboard navigation"
        className="fixed bottom-0 left-0 right-0 z-40 border-t border-border bg-card md:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom, 0px)" }}
      >
        {moreOpen && (
          <div
            id="dashboard-bottom-nav-more"
            role="menu"
            aria-label="Additional dashboard navigation"
            className="absolute bottom-full right-2 z-[60] mb-3 w-60 overflow-hidden rounded-2xl border border-border bg-popover py-2 text-popover-foreground shadow-xl"
            style={{ right: "max(8px, env(safe-area-inset-right, 0px))", maxWidth: "calc(100vw - 2rem)" }}
          >
            {moreItems.map(({ label, href, icon: Icon }) => (
              <Link
                key={href}
                role="menuitem"
                href={href}
                onClick={() => setMoreOpen(false)}
                aria-current={isActive(href) ? "page" : undefined}
                className={`flex min-h-11 items-center gap-3 px-4 py-3 text-sm transition-colors hover:bg-muted ${isActive(href) ? "font-bold text-primary" : "font-medium"}`}
              >
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            ))}
          </div>
        )}

        <div className="relative flex items-center justify-around px-1 pb-1 pt-1.5">
          {navItems.map((item) => {
            const active = isActive(item.href)
            const Icon = item.icon

            if (item.isFab) {
              return (
                <div key={item.href} className="relative flex flex-1 items-center justify-center">
                  <Link href={item.href} aria-label={item.label} className="fab">
                    <Icon size={24} />
                  </Link>
                </div>
              )
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                aria-label={item.label}
                aria-current={active ? "page" : undefined}
                className={`bottom-nav-item${active ? " active" : ""}`}
              >
                <Icon size={22} />
                <span>{item.label}</span>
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
            className={`bottom-nav-item${moreActive || moreOpen ? " active" : ""}`}
          >
            {moreOpen ? <X size={22} aria-hidden="true" /> : <Menu size={22} aria-hidden="true" />}
            <span>More</span>
          </button>
        </div>
      </nav>
    </>
  )
}
