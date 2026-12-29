"use client"

import Link from "next/link"
import { usePathname, useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Home, Package, MessageSquare, Star, LogOut, User, UserPlus, Award, CalendarClock } from "lucide-react"

export default function AssociateDashboardNav() {
  const pathname = usePathname()
  const router = useRouter()

  const handleLogout = async () => {
    await fetch("/api/auth/logout", { method: "POST" })
    router.push("/")
  }

  const isActive = (href: string) => pathname === href || pathname.startsWith(href + "/")

  const navItems = [
    { href: "/associate/dashboard", label: "Dashboard", icon: Home },
    { href: "/associate/properties", label: "Properties", icon: Package },
    { href: "/associate/leads", label: "Leads", icon: UserPlus },
    { href: "/associate/site-visits", label: "Site Visits", icon: CalendarClock },
    { href: "/associate/reviews", label: "My Reputation", icon: Star },
    { href: "/associate/rewards#tasks", label: "Available Tasks", icon: Award },
    { href: "/associate/rewards#submissions", label: "My Submissions", icon: Award },
    { href: "/associate/rewards", label: "My Rewards", icon: Award },
    { href: "/associate/rewards#redeem", label: "Redeem Points", icon: Award },
    { href: "/associate/rewards#history", label: "Points History", icon: Award },
    { href: "/associate/tickets", label: "Support Tickets", icon: MessageSquare },
    { href: "/associate/profile", label: "Profile", icon: User },
  ]

  return (
    <nav className="w-full md:w-56 border-b md:border-r md:border-b-0 border-border bg-muted/30">
      <div className="flex md:flex-col gap-1 p-4 overflow-x-auto md:overflow-x-visible">
        {navItems.map((item) => {
          const Icon = item.icon
          return (
            <Link
              key={item.href}
              href={item.href}
              className={`flex items-center gap-2 px-3 py-2 text-xs font-medium rounded whitespace-nowrap transition-colors ${
                isActive(item.href) ? "bg-primary text-primary-foreground" : "text-foreground hover:bg-muted"
              }`}
            >
              <Icon size={16} />
              {item.label}
            </Link>
          )
        })}

        <Button
          onClick={handleLogout}
          variant="outline"
          size="sm"
          className="text-xs h-8 ml-auto md:ml-0 md:mt-auto w-full md:w-auto bg-transparent justify-start"
        >
          <LogOut size={16} className="mr-2" />
          Logout
        </Button>
      </div>
    </nav>
  )
}
