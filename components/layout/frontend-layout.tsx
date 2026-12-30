"use client"

import type React from "react"
import { Suspense, lazy } from "react"
import { usePathname } from "next/navigation"
import MegaMenuHeader from "./mega-menu-header"
import MedianAppHeader from "@/components/mobile/median-app-header"
import NavigationProgress from "./navigation-progress"
import RoutePrefetcher from "./route-prefetcher"
import MedianBridge from "@/components/mobile/median-bridge"
import AppUpdateGate from "@/components/mobile/app-update-gate"
import PushIdentitySync from "@/components/mobile/push-identity-sync"
import PushClickRouter from "@/components/mobile/push-click-router"
import ConnectivityRecoveryController from "@/components/mobile/connectivity-recovery-controller"
import AndroidAppDownloadPrompt from "@/components/mobile/android-app-download-prompt"
import PullToRefresh from "@/components/mobile/pull-to-refresh"
import PageTransition from "./page-transition"
import { LanguageFloatingButton } from "@/components/i18n/language-toggle"
import CompareTray from "@/components/property/compare-tray"

// Lazy load non-critical below-fold components
const Footer = lazy(() => import("./footer"))
const BottomNav = lazy(() => import("./bottom-nav"))
const WhatsAppButton = lazy(() => import("@/components/ui/whatsapp-button"))

export default function FrontendLayout({ children, isMedianApp }: { children: React.ReactNode; isMedianApp: boolean }) {
  const pathname = usePathname()
  
  // Check if we're on a dashboard page
  const isDashboardPage = pathname?.startsWith("/admin") || 
                         pathname?.startsWith("/builder") || 
                         pathname?.startsWith("/buyer") || 
                         pathname?.startsWith("/dashboard") ||
                         pathname?.startsWith("/associate")
  
  const isAuthPage = pathname?.startsWith("/auth")

  // Don't render the mega menu header and footer for dashboard pages
  if (isDashboardPage) {
    return (
      <>
        <MedianBridge />
        <AppUpdateGate />
        <PushIdentitySync />
        <PushClickRouter />
        {pathname !== "/offline" && <ConnectivityRecoveryController />}
        <PullToRefresh />
        {children}
        <LanguageFloatingButton className="bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] lg:bottom-5 lg:left-auto lg:right-5" />
      </>
    )
  }
  
  return (
    <>
      {isMedianApp ? <MedianAppHeader /> : <MegaMenuHeader />}
      <MedianBridge />
      <AppUpdateGate />
      <PushIdentitySync />
      <PushClickRouter />
      <ConnectivityRecoveryController />
      <PullToRefresh />
      <Suspense fallback={null}>
        <NavigationProgress />
      </Suspense>
      <RoutePrefetcher />
      <PageTransition>{children}</PageTransition>
      <CompareTray />
      {!isAuthPage && !isMedianApp && <AndroidAppDownloadPrompt />}
      {!isAuthPage && !isMedianApp && (
        <Suspense fallback={<div className="min-h-[600px] bg-gradient-to-b from-gray-50 to-white" />}>
          <Footer />
        </Suspense>
      )}
      <LanguageFloatingButton className="bottom-[calc(env(safe-area-inset-bottom,0px)+96px)] lg:hidden" />
      <Suspense fallback={null}>
        <BottomNav />
      </Suspense>
      <Suspense fallback={null}>
        <WhatsAppButton />
      </Suspense>
    </>
  )
}
