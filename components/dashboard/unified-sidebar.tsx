"use client"

import React from "react"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useState } from "react"
import { Button } from "@/components/ui/button"
import { cn } from "@/lib/utils"
import {
  Home,
  Package,
  Users,
  Grid3X3,
  MapPin,
  Zap,
  Building2,
  Hammer,
  MessageSquare,
  BookOpen,
  Search,
  Heart,
  FileText,
  Settings,
  User,
  BarChart3,
  Menu,
  X,
  ChevronDown,
  MessageCircle,
  PanelLeftClose,
  PanelLeftOpen,
  Code2,
  ClipboardCheck,
  ClipboardList,
  CircleDollarSign,
  ShieldCheck,
  Star,
  Wallet,
  PanelsTopLeft,
  House,
  CircleHelp,
  CalendarClock,
  Smartphone,
} from "lucide-react"

type UserRole = "admin" | "associate" | "builder" | "buyer" | "customer"

interface NavItem {
  href: string
  label: string
  icon: React.ElementType
}

interface NavSection {
  title: string
  items: NavItem[]
  collapsible?: boolean
}

interface UnifiedSidebarProps {
  userRole: UserRole
}

const getNavConfig = (role: UserRole): NavSection[] => {
  switch (role) {
    case "admin":
      return [
        {
          title: "Main",
          items: [
            { href: "/", label: "Home", icon: House },
            { href: "/admin/dashboard", label: "Dashboard", icon: Home },
            { href: "/help", label: "Help Centre", icon: CircleHelp },
          ],
        },
        {
          title: "Management",
          items: [
            { href: "/admin/properties", label: "Properties", icon: Package },
            { href: "/admin/properties/review", label: "Review Queue", icon: ClipboardCheck },
            { href: "/admin/rera-requests", label: "RERA Requests", icon: ShieldCheck },
            { href: "/admin/site-visits", label: "Site Visits", icon: CalendarClock },
            { href: "/admin/users", label: "Users", icon: Users },
            { href: "/admin/agents", label: "Agent Management", icon: Users },
            { href: "/admin/subscription-plans", label: "Plan Management", icon: Wallet },
            { href: "/admin/payments", label: "Payment Management", icon: CircleDollarSign },
            { href: "/admin/invoice-settings", label: "Invoices", icon: FileText },
            { href: "/admin/showcases", label: "Showcase Management", icon: PanelsTopLeft },
            { href: "/admin/tickets", label: "Support Tickets", icon: MessageSquare },
            { href: "/admin/messages", label: "Buyer Messages", icon: MessageCircle },
            { href: "/admin/contacts", label: "Contacts", icon: MessageCircle },
            { href: "/admin/quotes", label: "Quotes", icon: FileText },
          ],
        },
        {
          title: "Engagement",
          items: [
            { href: "/admin/reward-center", label: "Tasks & Submissions", icon: ClipboardList },
            { href: "/admin/rewards", label: "Points & Redemptions", icon: CircleDollarSign },
            { href: "/admin/reviews", label: "Reviews", icon: Star },
          ],
        },
        {
          title: "Configuration",
          collapsible: true,
          items: [
            { href: "/admin/categories", label: "Categories", icon: Grid3X3 },
            { href: "/admin/states", label: "States", icon: MapPin },
            { href: "/admin/locations", label: "Locations", icon: MapPin },
            { href: "/admin/amenities", label: "Amenities", icon: Zap },
            { href: "/admin/developers", label: "Developers", icon: Building2 },
            { href: "/admin/facilities", label: "Facilities", icon: Hammer },
            { href: "/admin/app-updates", label: "App Updates", icon: Smartphone },
          ],
        },
        {
          title: "Content",
          collapsible: true,
          items: [
            { href: "/admin/blog", label: "Blog", icon: BookOpen },
            { href: "/admin/seo", label: "SEO", icon: Search },
            { href: "/admin/head-tags", label: "Head Tags", icon: Code2 },
            { href: "/admin/help-articles", label: "Help Articles", icon: CircleHelp },
          ],
        },
      ]
    case "associate":
      return [
        {
          title: "Main",
          items: [
            { href: "/", label: "Home", icon: House },
            { href: "/associate/dashboard", label: "Dashboard", icon: Home },
            { href: "/associate/properties", label: "Properties", icon: Package },
            { href: "/associate/leads", label: "Leads", icon: Users },
            { href: "/associate/site-visits", label: "Site Visits", icon: CalendarClock },
            { href: "/associate/rewards", label: "Tasks & Points", icon: CircleDollarSign },
            { href: "/associate/reviews", label: "My Reviews", icon: Star },
            { href: "/associate/subscription", label: "My Plan", icon: Wallet },
            { href: "/associate/tickets", label: "Support Tickets", icon: MessageSquare },
            { href: "/associate/profile", label: "Profile", icon: User },
            { href: "/help", label: "Help Centre", icon: CircleHelp },
          ],
        },
      ]
    case "builder":
      return [
        {
          title: "Main",
          items: [
            { href: "/builder", label: "Dashboard", icon: Home },
            { href: "/builder/properties", label: "Properties", icon: Package },
            { href: "/builder/leads", label: "Leads", icon: Users },
            { href: "/builder/messages", label: "Messages", icon: MessageSquare },
            { href: "/builder/analytics", label: "Analytics", icon: BarChart3 },
          ],
        },
        {
          title: "Account",
          items: [
            { href: "/builder/profile", label: "Profile", icon: User },
            { href: "/builder/settings", label: "Settings", icon: Settings },
            { href: "/help", label: "Help Centre", icon: CircleHelp },
          ],
        },
      ]
    case "buyer":
    case "customer":
      return [
        {
          title: "Main",
          items: [
            { href: "/", label: "Home", icon: House },
            { href: "/buyer", label: "Dashboard", icon: Home },
            { href: "/buyer/saved-properties", label: "Saved Properties", icon: Heart },
            { href: "/buyer/inquiries", label: "Inquiries", icon: FileText },
            { href: "/buyer/site-visits", label: "Site Visits", icon: CalendarClock },
            { href: "/buyer/messages", label: "Messages", icon: MessageSquare },
          ],
        },
        {
          title: "Account",
          items: [
            { href: "/buyer/profile", label: "Profile", icon: User },
            { href: "/buyer/settings", label: "Settings", icon: Settings },
            { href: "/help", label: "Help Centre", icon: CircleHelp },
          ],
        },
      ]
    default:
      return []
  }
}

export default function UnifiedSidebar({ userRole }: UnifiedSidebarProps) {
  const pathname = usePathname()
  const [mobileOpen, setMobileOpen] = useState(false)
  const [isMinimized, setIsMinimized] = useState(false)
  const [collapsedSections, setCollapsedSections] = useState<Record<string, boolean>>({})

  const navConfig = getNavConfig(userRole)

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/")

  const toggleSection = (title: string) => {
    setCollapsedSections((prev) => ({
      ...prev,
      [title]: !prev[title],
    }))
  }

  const SidebarContent = () => (
    <div className="flex flex-col h-full">
      {/* Minimize Button */}
      <div className={cn(
        "hidden md:flex items-center border-b border-border px-3 py-2",
        isMinimized ? "justify-center" : "justify-end"
      )}>
        <button
          onClick={() => setIsMinimized(!isMinimized)}
          className="p-1.5 rounded-md hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
          title={isMinimized ? "Expand sidebar" : "Collapse sidebar"}
        >
          {isMinimized ? (
            <PanelLeftOpen className="h-4 w-4" />
          ) : (
            <PanelLeftClose className="h-4 w-4" />
          )}
        </button>
      </div>

      {/* Navigation */}
      <div className="flex-1 overflow-y-auto py-4 px-3 space-y-6">
        {navConfig.map((section) => (
          <div key={section.title}>
            {!isMinimized && (
              section.collapsible ? (
                <button
                  onClick={() => toggleSection(section.title)}
                  className="flex items-center justify-between w-full text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2 hover:text-foreground transition-colors"
                >
                  {section.title}
                  <ChevronDown
                    className={cn(
                      "h-3 w-3 transition-transform",
                      collapsedSections[section.title] && "-rotate-90"
                    )}
                  />
                </button>
              ) : (
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider px-3 mb-2">
                  {section.title}
                </p>
              )
            )}
            {(!section.collapsible || !collapsedSections[section.title]) && (
              <div className="space-y-1">
                {section.items.map((item) => {
                  const Icon = item.icon
                  const active = isActive(item.href)
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMobileOpen(false)}
                      title={isMinimized ? item.label : undefined}
                      className={cn(
                        "flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-all",
                        active
                          ? "bg-primary text-primary-foreground shadow-sm"
                          : "text-muted-foreground hover:text-foreground hover:bg-muted",
                        isMinimized && "justify-center px-2"
                      )}
                    >
                      <Icon className="h-4 w-4 shrink-0" />
                      {!isMinimized && <span className="truncate">{item.label}</span>}
                    </Link>
                  )
                })}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )

  return (
    <>
      {/* Mobile Menu Toggle */}
      <Button
        variant="outline"
        size="icon"
        onClick={() => setMobileOpen(!mobileOpen)}
        className="md:hidden fixed bottom-4 right-4 z-50 h-12 w-12 rounded-full shadow-lg bg-primary text-primary-foreground hover:bg-primary/90"
      >
        {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
      </Button>

      {/* Mobile Overlay */}
      {mobileOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-40"
          onClick={() => setMobileOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={cn(
          "fixed left-0 top-14 h-[calc(100vh-3.5rem)] border-r border-border bg-background z-40 transition-all duration-300",
          isMinimized ? "w-16" : "w-64",
          mobileOpen ? "translate-x-0" : "-translate-x-full md:translate-x-0"
        )}
        data-minimized={isMinimized}
      >
        <SidebarContent />
      </aside>
    </>
  )
}
