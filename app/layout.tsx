import type React from "react"
import type { Metadata, Viewport } from "next"
import { Geist, Geist_Mono, Manrope, Inter, Caveat, Noto_Sans_Devanagari } from "next/font/google"
import Script from "next/script" // <-- Imported next/script
import { cookies, headers } from "next/headers"
import { LanguageProvider } from "@/components/i18n/language-provider"
import { LANGUAGE_COOKIE, isLanguage } from "@/lib/i18n/shared"
import "./globals.css"
import FrontendLayout from "@/components/layout/frontend-layout"
import { Toaster } from "@/components/ui/sonner"
import CustomHeadTags from "@/components/layout/custom-head-tags"
import HeadTagsInjector from "@/components/layout/head-tags-injector"
import { isMedianUserAgent } from "@/lib/median-server"

// Disable caching for this layout to ensure custom head tags are always fresh
export const revalidate = 0

const geist = Geist({
  subsets: ["latin"],
  display: "swap",
  preload: true,
  adjustFontFallback: true,
})
const geistMono = Geist_Mono({
  subsets: ["latin"],
  display: "swap",
  preload: true,
  adjustFontFallback: true,
})

const manrope = Manrope({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-manrope",
})
const inter = Inter({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-inter",
})
const devanagari = Noto_Sans_Devanagari({
  subsets: ["devanagari", "latin"],
  display: "swap",
  preload: false,
  variable: "--font-devanagari",
})
const caveat = Caveat({
  subsets: ["latin"],
  display: "swap",
  preload: false,
  variable: "--font-caveat",
})

export const metadata: Metadata = {
  metadataBase: new URL('https://land2land.com'),
  alternates: {
    canonical: 'https://land2land.com',
  },
  title: "Land2Land | Buy & Sell All Types of Land",
  description: "Buy, sell, and invest in all types of land — agricultural, residential land, commercial, industrial, abadi land and farmland across India. Connect with verified sellers and associates on Land2Land.",
  keywords: [
    "Land for Sale",
    "Agricultural Land",
    "Residential Land",
    "Commercial Land",
    "Industrial Land",
    "Farmland",
    "Abadi Land",
    "Land Investment",
    "Area Converter",
  ],
  authors: [{ name: "Land2Land" }],
  applicationName: "Land2Land",
  appleWebApp: {
    capable: true,
    title: "Land2Land",
    // "black-translucent" extends content under the iOS status bar and
    // pairs correctly with viewport-fit=cover for the notch / Dynamic Island.
    statusBarStyle: "black-translucent",
  },
  formatDetection: {
    telephone: false,
  },
  verification: {
    google: "HMLmt_V-xGPk7KOvW60EO-cNggppOdM6OHT47vFLdQM",
  },
  icons: {
    icon: [{ url: "/favicon-land2land.jpeg", type: "image/jpeg" }],
    apple: [{ url: "/favicon-land2land.jpeg", type: "image/jpeg" }],
  },
  openGraph: {
    type: "website",
    locale: "en_US",
    url: "https://land2land.com",
    siteName: "Land2Land",
    title: "Land2Land | Buy & Sell All Types of Land",
    description: "Buy, sell, and invest in agricultural, residential, commercial, industrial and farmland across India.",
    images: [
      {
        url: "/og-image.png",
        width: 1200,
        height: 630,
        alt: "Land2Land Marketplace",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "Land2Land | Buy & Sell All Types of Land",
    description: "Buy, sell, and invest in agricultural, residential, commercial, industrial and farmland across India.",
    images: ["/og-image.png"],
  },
}

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  // Extend content under the notch / home indicator so safe-area insets apply
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#ffffff" },
    { media: "(prefers-color-scheme: dark)", color: "#ffffff" },
  ],
}

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  const userAgent = (await headers()).get("user-agent")
  const isMedianApp = isMedianUserAgent(userAgent)
  const storedLang = (await cookies()).get(LANGUAGE_COOKIE)?.value
  const lang = isLanguage(storedLang) ? storedLang : "en"

  return (
    <html lang={lang} className={isMedianApp ? "bg-white median-app" : "bg-white"} suppressHydrationWarning>
      <head>
        <script
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: `window.dataLayer = window.dataLayer || []; function gtag(){window.dataLayer.push(arguments);} gtag('js', new Date());`,
          }}
        />
        <script async src="https://www.googletagmanager.com/gtm.js?id=GTM-M567H7WM" />
        <link rel="preconnect" href="https://hebbkx1anhila5yf.public.blob.vercel-storage.com" crossOrigin="anonymous" />
        
        {/* DNS prefetch for external resources */}
        <link rel="dns-prefetch" href="//ik.imagekit.io" />
        <link rel="preconnect" href="https://ik.imagekit.io" crossOrigin="anonymous" />
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "RealEstateAgent",
              "@id": "https://land2land.com/#organization",
              name: "Land2Land",
              alternateName: "Land2Land Real Estate",
              description: "Premium property marketplace connecting buyers, sellers, and associates in Gurgaon and Delhi NCR",
              url: "https://land2land.com",
              logo: {
                "@type": "ImageObject",
                url: "https://land2land.com/logo.png",
                width: 512,
                height: 512,
              },
              image: "https://land2land.com/og-image.png",
              telephone: "+91-1244765940",
              priceRange: "$$-$$$$",
              address: {
                "@type": "PostalAddress",
                streetAddress: "5th Floor, JMD Megapolis, 555-A, Badshahpur Sohna Rd, near Subhash Chowk, Sector 48",
                addressLocality: "Gurugram",
                addressRegion: "Haryana",
                postalCode: "122001",
                addressCountry: "IN",
              },
              geo: {
                "@type": "GeoCoordinates",
                latitude: 28.4089,
                longitude: 77.0424,
              },
              areaServed: [
                {
                  "@type": "City",
                  name: "Gurugram",
                  containedInPlace: {
                    "@type": "State",
                    name: "Haryana"
                  }
                },
                {
                  "@type": "Place",
                  name: "Delhi NCR"
                }
              ],
              sameAs: [
                "https://www.facebook.com/land2land",
                "https://www.instagram.com/land2land",
                "https://www.linkedin.com/company/land2land"
              ],
              contactPoint: {
                "@type": "ContactPoint",
                telephone: "+91-1244765940",
                contactType: "Customer Service",
                availableLanguage: ["en", "hi"],
                areaServed: "IN",
              },
              openingHoursSpecification: {
                "@type": "OpeningHoursSpecification",
                dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"],
                opens: "09:00",
                closes: "19:00",
              },
            }),
          }}
        />
        <script
          type="application/ld+json"
          suppressHydrationWarning
          dangerouslySetInnerHTML={{
            __html: JSON.stringify({
              "@context": "https://schema.org",
              "@type": "WebSite",
              "@id": "https://land2land.com/#website",
              url: "https://land2land.com",
              name: "Land2Land",
              description: "Find the best property in Gurgaon including flats, plots, villas and commercial spaces",
              publisher: {
                "@id": "https://land2land.com/#organization"
              },
              potentialAction: {
                "@type": "SearchAction",
                target: {
                  "@type": "EntryPoint",
                  urlTemplate: "https://land2land.com/properties?search={search_term_string}"
                },
                "query-input": "required name=search_term_string"
              },
            }),
          }}
        />
        <CustomHeadTags />
      </head>
      <body
        className={`${geist.className} ${manrope.variable} ${inter.variable} ${devanagari.variable} ${caveat.variable} antialiased`}
        suppressHydrationWarning
      >
        
        {/* --- Google Analytics Scripts Added Here --- */}
        <Script
          strategy="afterInteractive"
          src={`https://www.googletagmanager.com/gtag/js?id=GT-TWTD7NL7`}
        />
        <Script
          id="google-analytics"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              window.dataLayer = window.dataLayer || [];
              function gtag(){dataLayer.push(arguments);}
              gtag('js', new Date());

              gtag('config', 'GT-TWTD7NL7');
              gtag('config', 'G-5DJ4YE3VTN');
              gtag('config', 'G-SS0TB16N1B');
            `,
          }}
        />
        {/* ------------------------------------------- */}

        {/* Register service worker for offline support and Play Store quality check */}
        <Script
          id="sw-register"
          strategy="afterInteractive"
          dangerouslySetInnerHTML={{
            __html: `
              if ('serviceWorker' in navigator) {
                window.addEventListener('load', function() {
                  navigator.serviceWorker.register('/sw.js', { scope: '/' })
                    .catch(function() {});
                });
              }
            `,
          }}
        />
        <HeadTagsInjector />
        <LanguageProvider initialLang={lang}>
          <FrontendLayout isMedianApp={isMedianApp}>
            {children}
          </FrontendLayout>
          <Toaster />
        </LanguageProvider>
      </body>
    </html>
  )
}
