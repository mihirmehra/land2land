"use client"

import { useState, useEffect, useRef, startTransition, useCallback } from "react"
import { Search, Building2, MapPin, ArrowRight, Mic, MicOff, Loader2, X, Navigation, AlertCircle, ChevronDown, Sprout } from "lucide-react"
import { Button } from "@/components/ui/button"
import { useRouter } from "next/navigation"
import Link from "next/link"
import { cn, BUDGET_RANGES, formatPriceToIndian, getPropertyUrl } from "@/lib/utils"
import { useVoiceSearch } from "@/hooks/use-voice-search"
import { useGeolocation, type GeoLocation } from "@/hooks/use-geolocation"
import { useLanguage } from "@/components/i18n/language-provider"

const PLACEHOLDER_SUGGESTIONS = [
  "Agricultural land in Punjab",
  "Residential land near me",
  "1 Acre land in Haryana",
  "Commercial land on main road",
  "Industrial land in Gujarat",
  "Land investment in Rajasthan",
  "Land near highway",
  "Farmland with irrigation",
  "Land under 30 lakh",
  "Corner land listings",
  "Land with water & electricity",
  "Freehold land for sale",
]

const PLACEHOLDER_SUGGESTIONS_HI = [
  "पंजाब में खेती की ज़मीन",
  "मेरे पास रहने की ज़मीन",
  "हरियाणा में 1 एकड़ ज़मीन",
  "मेन रोड पर कमर्शियल ज़मीन",
  "गुजरात में इंडस्ट्रियल ज़मीन",
  "राजस्थान में ज़मीन में निवेश",
  "हाईवे के पास ज़मीन",
  "सिंचाई वाली खेती की ज़मीन",
  "30 लाख से कम की ज़मीन",
  "कॉर्नर ज़मीन की लिस्टिंग",
  "पानी और बिजली वाली ज़मीन",
  "फ्रीहोल्ड ज़मीन बिक्री के लिए",
]

// Budget categories for quick selection
const BUDGET_CATEGORIES = BUDGET_RANGES.slice(0, 6).map((range) => ({
  name: range.label,
  href: `/properties?minPrice=${range.min}${range.max ? `&maxPrice=${range.max}` : ''}`,
}))

const locations = [
  "Punjab",
  "Haryana",
  "Uttar Pradesh",
  "Rajasthan",
  "Madhya Pradesh",
  "Maharashtra",
  "Karnataka",
  "Tamil Nadu",
]

const projectTypes = [
  "Agricultural Land",
  "Residential Land",
  "Commercial Land",
  "Industrial Land",
  "Farmland",
  "Vacant Land",
  "Abadi Land",
]

const projectStatus = ["Available Now", "Clear Title", "Corner Plot", "High ROI Potential"]

// Near me search patterns to detect
const NEAR_ME_PATTERNS = [
  /near\s*(?:me|by|here)/i,
  /nearby/i,
  /close\s*(?:to\s*me|by)/i,
  /around\s*(?:me|here)/i,
  /in\s*my\s*(?:area|location|vicinity)/i,
  /closest/i,
  /nearest/i,
]

function isNearMeQuery(query: string): boolean {
  return NEAR_ME_PATTERNS.some(pattern => pattern.test(query))
}

interface VoiceSearchResult {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  properties: any[]
  pagination: {
    page: number
    limit: number
    total: number
    pages: number
  }
  parsed: {
    locations: string[]
    propertyTypes: string[]
    bhk: number | null
    budget: { min: number | null; max: number | null } | null
    status: string[]
    segments: string[]
    developers: string[]
    keywords: string[]
    isNearMeSearch?: boolean
    maxDistanceKm?: number | null
    // New fields
    amenities?: string[]
    connectivityTypes?: string[]
    possessionYear?: string | null
    sectors?: string[]
    nearbyLandmarks?: string[]
  }
  location?: {
    latitude: number
    longitude: number
    source: string
    city?: string
  } | null
}

export default function AdvancedSearch() {
  const { lang } = useLanguage()
  const [searchTerm, setSearchTerm] = useState("")
  const [suggestions, setSuggestions] = useState<string[]>([])
  const [showSuggestions, setShowSuggestions] = useState(false)
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const [properties, setProperties] = useState<any[]>([])
  const [placeholderIndex, setPlaceholderIndex] = useState(0)
  const [isTyping, setIsTyping] = useState(false)
  const [selectedState, setSelectedState] = useState("")
  const [displayedPlaceholder, setDisplayedPlaceholder] = useState("Agricultural land in Punjab")
  const searchRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const router = useRouter()
  
  // Voice search specific states
  const [voiceSearchResults, setVoiceSearchResults] = useState<VoiceSearchResult | null>(null)
  const [isVoiceSearching, setIsVoiceSearching] = useState(false)
  const [showVoiceResults, setShowVoiceResults] = useState(false)
  const [locationStatus, setLocationStatus] = useState<"idle" | "requesting" | "granted" | "denied" | "error">("idle")
  const voiceSearchTimeoutRef = useRef<NodeJS.Timeout | null>(null)
  
  // Geolocation hook
  const { 
    location: userLocation, 
    isLoading: isGettingLocation, 
    error: locationError,
    requestLocation,
    permissionState 
  } = useGeolocation()

  // Perform voice search API call with optional location
  const performVoiceSearch = useCallback(async (query: string, location?: GeoLocation | null) => {
    if (!query.trim()) return
    
    setIsVoiceSearching(true)
    try {
      // Build URL with location params if available
      let url = `/api/search/voice?q=${encodeURIComponent(query)}&limit=6`
      
      if (location) {
        url += `&lat=${location.latitude}&lng=${location.longitude}`
        url += `&loc_source=${location.source}`
        if (location.city) {
          url += `&city=${encodeURIComponent(location.city)}`
        }
      }
      
      const response = await fetch(url)
      if (response.ok) {
        const data = await response.json()
        setVoiceSearchResults(data)
        setShowVoiceResults(true)
        setShowSuggestions(false)
      }
    } catch (error) {
      console.error("[v0] Voice search error:", error)
    } finally {
      setIsVoiceSearching(false)
    }
  }, [])
  
  // Handle voice search with location detection for "near me" queries
  const handleVoiceResult = useCallback(async (text: string) => {
    setSearchTerm(text)
    
    // Check if this is a "near me" type query
    const isNearMe = isNearMeQuery(text)
    
    if (isNearMe) {
      // We need location for this query
      setLocationStatus("requesting")
      
      try {
        const location = await requestLocation()
        setLocationStatus(location ? "granted" : "denied")
        
        // Debounce and perform search with location
        if (voiceSearchTimeoutRef.current) {
          clearTimeout(voiceSearchTimeoutRef.current)
        }
        voiceSearchTimeoutRef.current = setTimeout(() => {
          performVoiceSearch(text, location)
        }, 300)
      } catch {
        setLocationStatus("error")
        // Still perform search without location
        if (voiceSearchTimeoutRef.current) {
          clearTimeout(voiceSearchTimeoutRef.current)
        }
        voiceSearchTimeoutRef.current = setTimeout(() => {
          performVoiceSearch(text, null)
        }, 300)
      }
    } else {
      // Regular search without location
      setLocationStatus("idle")
      if (voiceSearchTimeoutRef.current) {
        clearTimeout(voiceSearchTimeoutRef.current)
      }
      voiceSearchTimeoutRef.current = setTimeout(() => {
        performVoiceSearch(text, userLocation)
      }, 500)
    }
  }, [requestLocation, performVoiceSearch, userLocation])

  const { isListening, isSupported: voiceSupported, startListening, stopListening, error: voiceError } = useVoiceSearch({
    lang: "en-IN", // Use Indian English for better recognition
    onResult: handleVoiceResult,
  })
  
  // Cleanup timeout on unmount
  useEffect(() => {
    return () => {
      if (voiceSearchTimeoutRef.current) {
        clearTimeout(voiceSearchTimeoutRef.current)
      }
    }
  }, [])

  // Typewriter effect for placeholder - deferred to not block LCP
  const [animationReady, setAnimationReady] = useState(false)

  // Defer animation start until after LCP
  useEffect(() => {
    if ('requestIdleCallback' in window) {
      const id = window.requestIdleCallback(() => {
        startTransition(() => setAnimationReady(true))
      }, { timeout: 3000 })
      return () => window.cancelIdleCallback(id)
    } else {
      const timeout = setTimeout(() => {
        startTransition(() => setAnimationReady(true))
      }, 1000)
      return () => clearTimeout(timeout)
    }
  }, [])

  useEffect(() => {
    if (searchTerm || !animationReady) return // Don't animate if user is typing or not ready

    const phrases = lang === "hi" ? PLACEHOLDER_SUGGESTIONS_HI : PLACEHOLDER_SUGGESTIONS
    const currentSuggestion = Array.from(phrases[placeholderIndex % phrases.length])
    let charIndex = 0
    let isDeleting = false

    const typeInterval = setInterval(() => {
      if (!isDeleting) {
        if (charIndex <= currentSuggestion.length) {
          setDisplayedPlaceholder(currentSuggestion.slice(0, charIndex).join(""))
          charIndex++
        } else {
          setTimeout(() => {
            isDeleting = true
          }, 2000)
        }
      } else {
        if (charIndex > 0) {
          charIndex--
          setDisplayedPlaceholder(currentSuggestion.slice(0, charIndex).join(""))
        } else {
          isDeleting = false
          setPlaceholderIndex((prev) => (prev + 1) % phrases.length)
        }
      }
    }, isDeleting ? 50 : 100)

    return () => clearInterval(typeInterval)
  }, [placeholderIndex, searchTerm, animationReady, lang])

  // Defer property fetching to not block initial render - only fetch when user focuses on search
  useEffect(() => {
    if (!showSuggestions || properties.length > 0) return

    const fetchProperties = async () => {
      try {
        const response = await fetch("/api/properties?limit=50&fields=property_name,address,neighborhood")
        const data = await response.json()
        setProperties(data.properties || [])
      } catch {
        // Silently fail - suggestions will work with static data
      }
    }

    // Use requestIdleCallback to not block main thread
    if ("requestIdleCallback" in window) {
      window.requestIdleCallback(fetchProperties)
    } else {
      setTimeout(fetchProperties, 200)
    }
  }, [showSuggestions, properties.length])

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
        setShowSuggestions(false)
        setShowVoiceResults(false)
      }
    }
    document.addEventListener("mousedown", handleClickOutside)
    return () => document.removeEventListener("mousedown", handleClickOutside)
  }, [])

  useEffect(() => {
    if (searchTerm.length < 2) {
      setSuggestions([])
      return
    }

    const allSuggestions = [
      ...locations,
      ...projectTypes,
      ...projectStatus,
      ...properties.map((p) => p.property_name),
      ...properties.map((p) => p.address),
      ...properties.map((p) => p.neighborhood),
    ]

    const filtered = allSuggestions
      .filter((item) => item && item.toLowerCase().includes(searchTerm.toLowerCase()))
      .filter((item, index, self) => self.indexOf(item) === index)
      .slice(0, 8)

    setSuggestions(filtered)
  }, [searchTerm, properties])

  const buildSearchUrl = (term: string) => {
    const params = new URLSearchParams()
    if (term.trim()) params.set("search", term.trim())
    if (selectedState) params.set("state", selectedState)
    return `/properties?${params.toString()}`
  }

  const handleSearch = () => {
    if (searchTerm.trim() || selectedState) {
      setShowVoiceResults(false)
      setVoiceSearchResults(null)
      router.push(buildSearchUrl(searchTerm))
    }
  }

  const handleSuggestionClick = (suggestion: string) => {
    setSearchTerm(suggestion)
    setShowSuggestions(false)
    setShowVoiceResults(false)
    router.push(buildSearchUrl(suggestion))
  }
  
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const handleVoiceResultClick = (property: any) => {
    setShowVoiceResults(false)
    setVoiceSearchResults(null)
    router.push(getPropertyUrl(property))
  }
  
  const closeVoiceResults = () => {
    setShowVoiceResults(false)
    setVoiceSearchResults(null)
    setLocationStatus("idle")
  }
  
  // Get location source badge text
  const getLocationBadge = (source: string) => {
    switch (source) {
      case "browser":
        return "GPS Location"
      case "ip":
        return "Approximate Location"
      case "default":
        return "Default Location"
      default:
        return "Location"
    }
  }

  return (
    <div className="relative z-10 mx-auto w-[calc(100%-2.5rem)] max-w-[1600px] sm:w-[calc(100%-4rem)] lg:w-[83.5%]">
      <h2 className="sr-only">Search verified land listings across India</h2>

      {/* Mode tabs are flush with the panel's top-left edge so they read as one object */}
      <nav aria-label="Buy or list land" className="relative z-10 -mb-px flex items-end">
        <Link
          href="/properties"
          aria-current="page"
          className="inline-flex h-11 flex-none items-center justify-center gap-2 rounded-t-[clamp(14px,1.2vw,22px)] bg-forest px-4 text-[13px] font-bold text-white sm:px-6 sm:text-base lg:h-[clamp(44px,2.98vw,56px)] lg:min-w-[clamp(140px,11.2vw,210px)] lg:px-[clamp(20px,2vw,36px)] lg:text-[clamp(15px,1.06vw,20px)]"
        >
          <Search className="size-4 lg:size-[clamp(16px,1.15vw,22px)]" aria-hidden="true" />
          Buy Land
        </Link>
        <Link
          href="/associate/register"
          className="inline-flex h-11 min-w-0 flex-1 items-center justify-center gap-2 whitespace-nowrap rounded-t-[clamp(14px,1.2vw,22px)] bg-white/90 px-3 text-[13px] font-bold text-forest backdrop-blur-sm transition-colors hover:bg-white sm:flex-none sm:px-6 sm:text-base lg:h-[clamp(44px,2.98vw,56px)] lg:min-w-[clamp(190px,15.4vw,290px)] lg:px-[clamp(20px,2vw,36px)] lg:text-[clamp(15px,1.06vw,20px)]"
        >
          <Sprout className="size-4 text-brand lg:size-[clamp(16px,1.15vw,22px)]" aria-hidden="true" />
          List Your Land Free
        </Link>
      </nav>

      <div
        className="overflow-visible rounded-b-[clamp(18px,1.5vw,28px)] rounded-tr-[clamp(18px,1.5vw,28px)] border border-line bg-white shadow-[0_24px_60px_-28px_rgba(23,74,44,0.4)]"
        ref={searchRef}
      >
        {/* Main Search Area */}
        <div className="p-3 sm:p-4 lg:p-[clamp(14px,0.85vw,16px)]">
          <div className="flex flex-col gap-3 md:flex-row md:gap-[clamp(10px,0.8vw,16px)]">
            <div className="flex min-w-0 flex-1 flex-col rounded-[clamp(14px,1.2vw,22px)] border border-line bg-ivory transition-all duration-200 focus-within:border-brand focus-within:ring-2 focus-within:ring-brand/20 md:flex-row md:items-stretch">
            <div className="flex-1 relative group">
              <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink transition-colors group-focus-within:text-brand lg:left-[clamp(16px,1.2vw,24px)] lg:size-[clamp(20px,1.4vw,26px)]" aria-hidden="true" />
              <input
                ref={inputRef}
                type="text"
                data-i18n-skip-attributes
                aria-label={lang === "hi" ? "ज़मीन और प्रॉपर्टी खोजें" : "Search land and properties"}
                placeholder={searchTerm ? "" : `${lang === "hi" ? "खोजें" : "Search"} "${displayedPlaceholder}|"`}
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value)
                  setShowSuggestions(true)
                  setIsTyping(e.target.value.length > 0)
                }}
                onFocus={() => setShowSuggestions(true)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    handleSearch()
                  }
                }}
                className={cn(
                  "h-[52px] w-full bg-transparent pl-12 pr-12 text-base text-ink",
                  "rounded-t-[clamp(14px,1.2vw,22px)] md:rounded-l-[clamp(14px,1.2vw,22px)] md:rounded-tr-none",
                  "focus:outline-none",
                  "lg:h-[clamp(52px,3.72vw,70px)] lg:pl-[clamp(48px,3.6vw,68px)] lg:text-[clamp(15px,1.06vw,20px)]",
                  "placeholder:text-ink-soft/80"
                )}
              />

              {/* Voice Search Button */}
              {voiceSupported && (
                <button
                  type="button"
                  onClick={isListening ? stopListening : startListening}
                  className={cn(
                    "absolute right-3 top-1/2 -translate-y-1/2 p-2 rounded-lg transition-all duration-300",
                    isListening
                      ? "bg-destructive/10 text-destructive voice-pulse"
                      : "text-muted-foreground hover:text-primary hover:bg-primary/10"
                  )}
                  aria-label={isListening ? "Stop voice search" : "Start voice search"}
                  title={isListening ? 'Listening... Try "1 acre land near me"' : 'Search by voice - Try "1 acre land near me"'}
                >
                  {isListening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
                </button>
              )}

              {/* Voice Error Message */}
              {voiceError && (
                <p className="absolute -bottom-6 left-0 text-xs text-destructive">{voiceError}</p>
              )}

              {/* Suggestions Dropdown */}
              {showSuggestions && suggestions.length > 0 && !showVoiceResults && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-border rounded-xl shadow-xl max-h-72 overflow-y-auto z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="p-2">
                    <p className="px-3 py-2 text-xs font-medium text-muted-foreground uppercase tracking-wider">Suggestions</p>
                    {suggestions.map((suggestion, index) => (
                      <button
                        key={index}
                        onClick={() => handleSuggestionClick(suggestion)}
                        className="w-full text-left px-3 py-2.5 rounded-lg hover:bg-muted transition-colors flex items-center gap-3 group"
                      >
                        <div className="p-1.5 rounded-lg bg-muted group-hover:bg-primary/10 transition-colors">
                          <Search className="h-3.5 w-3.5 text-muted-foreground group-hover:text-primary" />
                        </div>
                        <span className="text-sm text-foreground">{suggestion}</span>
                        <ArrowRight className="h-4 w-4 text-muted-foreground ml-auto opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
              
              {/* Location Request / Voice Search Loading Indicator */}
              {(isVoiceSearching || locationStatus === "requesting" || isGettingLocation) && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-border rounded-xl shadow-xl p-4 z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="flex items-center gap-3">
                    {locationStatus === "requesting" || isGettingLocation ? (
                      <>
                        <div className="relative">
                          <Navigation className="h-5 w-5 text-primary" />
                          <Loader2 className="h-3 w-3 text-primary animate-spin absolute -bottom-1 -right-1" />
                        </div>
                        <div>
                          <span className="text-sm text-foreground font-medium">Getting your location...</span>
                          <p className="text-xs text-muted-foreground">This helps find properties near you</p>
                        </div>
                      </>
                    ) : (
                      <>
                        <Loader2 className="h-5 w-5 text-primary animate-spin" />
                        <span className="text-sm text-muted-foreground">Searching for properties...</span>
                      </>
                    )}
                  </div>
                </div>
              )}
              
              {/* Voice Search Results Dropdown */}
              {showVoiceResults && voiceSearchResults && !isVoiceSearching && !isGettingLocation && (
                <div className="absolute top-full left-0 right-0 mt-2 bg-white border border-border rounded-xl shadow-xl max-h-[450px] overflow-y-auto z-50 animate-in fade-in slide-in-from-top-2 duration-200">
                  <div className="p-3">
                    {/* Header with parsed info */}
                    <div className="flex items-center justify-between mb-3 pb-2 border-b border-border">
                      <div className="flex items-center gap-2">
                        <div className="p-1.5 rounded-lg bg-primary/10">
                          {voiceSearchResults.parsed?.isNearMeSearch ? (
                            <Navigation className="h-4 w-4 text-primary" />
                          ) : (
                            <Mic className="h-4 w-4 text-primary" />
                          )}
                        </div>
                        <div>
                          <p className="text-xs font-medium text-foreground">
                            {voiceSearchResults.parsed?.isNearMeSearch ? "Properties Near You" : "Voice Search Results"}
                          </p>
                          <p className="text-[10px] text-muted-foreground">
                            Found {voiceSearchResults.pagination.total} properties
                            {voiceSearchResults.parsed?.isNearMeSearch && voiceSearchResults.parsed?.maxDistanceKm && (
                              <span> within {voiceSearchResults.parsed.maxDistanceKm} km</span>
                            )}
                          </p>
                        </div>
                      </div>
                      <button 
                        onClick={closeVoiceResults}
                        className="p-1.5 rounded-lg hover:bg-muted transition-colors"
                      >
                        <X className="h-4 w-4 text-muted-foreground" />
                      </button>
                    </div>
                    
                    {/* Location Info Banner (for near-me searches) */}
                    {voiceSearchResults.location && (
                      <div className="flex items-center gap-2 p-2 rounded-lg bg-blue-50 border border-blue-100 mb-3">
                        <Navigation className="h-3.5 w-3.5 text-blue-600 flex-shrink-0" />
                        <div className="flex-1 min-w-0">
                          <p className="text-[10px] text-blue-700 font-medium">
                            {getLocationBadge(voiceSearchResults.location.source)}
                          </p>
                          {voiceSearchResults.location.city && (
                            <p className="text-[10px] text-blue-600 truncate">
                              {voiceSearchResults.location.city}
                            </p>
                          )}
                        </div>
                        {voiceSearchResults.location.source === "ip" && (
                          <div className="flex items-center gap-1 text-[9px] text-blue-500">
                            <AlertCircle className="h-3 w-3" />
                            <span>~5km accuracy</span>
                          </div>
                        )}
                      </div>
                    )}
                    
                    {/* Parsed Filters Tags */}
                    {voiceSearchResults.parsed && (
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {voiceSearchResults.parsed.isNearMeSearch && (
                          <span className="px-2 py-0.5 text-[10px] font-medium bg-blue-100 text-blue-700 rounded-full flex items-center gap-1">
                            <Navigation className="h-2.5 w-2.5" />
                            Near Me
                          </span>
                        )}
                        {voiceSearchResults.parsed.locations.map((loc, i) => (
                          <span key={`loc-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-blue-100 text-blue-700 rounded-full">
                            {loc}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.propertyTypes.map((type, i) => (
                          <span key={`type-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-emerald-100 text-emerald-700 rounded-full">
                            {type}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.bhk && (
                          <span className="px-2 py-0.5 text-[10px] font-medium bg-purple-100 text-purple-700 rounded-full">
                            {voiceSearchResults.parsed.bhk} BHK
                          </span>
                        )}
                        {voiceSearchResults.parsed.budget && (
                          <span className="px-2 py-0.5 text-[10px] font-medium bg-amber-100 text-amber-700 rounded-full">
                            {voiceSearchResults.parsed.budget.max 
                              ? `Under ${formatPriceToIndian(voiceSearchResults.parsed.budget.max)}`
                              : voiceSearchResults.parsed.budget.min 
                                ? `From ${formatPriceToIndian(voiceSearchResults.parsed.budget.min)}`
                                : ""}
                          </span>
                        )}
                        {voiceSearchResults.parsed.status.map((st, i) => (
                          <span key={`st-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-cyan-100 text-cyan-700 rounded-full">
                            {st.replace(/_/g, " ")}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.developers.map((dev, i) => (
                          <span key={`dev-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-rose-100 text-rose-700 rounded-full">
                            {dev}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.sectors?.map((sector, i) => (
                          <span key={`sector-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-indigo-100 text-indigo-700 rounded-full capitalize">
                            {sector}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.amenities?.map((amenity, i) => (
                          <span key={`amenity-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-teal-100 text-teal-700 rounded-full capitalize">
                            {amenity}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.connectivityTypes?.map((type, i) => (
                          <span key={`conn-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-orange-100 text-orange-700 rounded-full capitalize flex items-center gap-1">
                            <MapPin className="h-2.5 w-2.5" />
                            {type}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.nearbyLandmarks?.map((landmark, i) => (
                          <span key={`landmark-${i}`} className="px-2 py-0.5 text-[10px] font-medium bg-sky-100 text-sky-700 rounded-full capitalize">
                            Near {landmark}
                          </span>
                        ))}
                        {voiceSearchResults.parsed.possessionYear && (
                          <span className="px-2 py-0.5 text-[10px] font-medium bg-lime-100 text-lime-700 rounded-full">
                            {voiceSearchResults.parsed.possessionYear === "immediate" 
                              ? "Ready to Move" 
                              : `Possession ${voiceSearchResults.parsed.possessionYear}`}
                          </span>
                        )}
                      </div>
                    )}
                    
                    {/* Property Results */}
                    {voiceSearchResults.properties.length > 0 ? (
                      <div className="space-y-2">
                        {voiceSearchResults.properties.map((property) => (
                          <button
                            key={property._id}
                            onClick={() => handleVoiceResultClick(property)}
                            className="w-full text-left p-2.5 rounded-xl hover:bg-muted transition-colors flex items-center gap-3 group border border-transparent hover:border-border"
                          >
                            {/* Property Thumbnail */}
                            <div className="w-16 h-12 rounded-lg overflow-hidden bg-muted flex-shrink-0">
                              {property.main_thumbnail ? (
                                <img 
                                  src={property.main_thumbnail} 
                                  alt={property.property_name}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <div className="w-full h-full flex items-center justify-center">
                                  <Building2 className="h-5 w-5 text-muted-foreground/50" />
                                </div>
                              )}
                            </div>
                            
                            {/* Property Info */}
                            <div className="flex-1 min-w-0">
                              <h4 className="text-sm font-medium text-foreground line-clamp-1 group-hover:text-primary transition-colors">
                                {property.property_name}
                              </h4>
                              <div className="flex items-center gap-2 text-[10px] text-muted-foreground mt-0.5">
                                <span className="flex items-center gap-0.5">
                                  <MapPin className="h-3 w-3" />
                                  {property.city || property.address?.split(",")[0]}
                                </span>
                                {property.bedrooms > 0 && (
                                  <span className="px-1.5 py-0.5 bg-muted rounded">
                                    {property.bedrooms} BHK
                                  </span>
                                )}
                                {/* Distance badge for near-me searches */}
                                {property.distanceText && (
                                  <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded flex items-center gap-0.5">
                                    <Navigation className="h-2.5 w-2.5" />
                                    {property.distanceText}
                                  </span>
                                )}
                              </div>
                            </div>
                            
                            {/* Price */}
                            <div className="text-right flex-shrink-0">
                              <p className="text-sm font-semibold text-primary">
                                {formatPriceToIndian(property.lowest_price)}
                              </p>
                              {property.max_price && property.max_price !== property.lowest_price && (
                                <p className="text-[10px] text-muted-foreground">onwards</p>
                              )}
                            </div>
                            
                            <ArrowRight className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity flex-shrink-0" />
                          </button>
                        ))}
                        
                        {/* View All Results Button */}
                        {voiceSearchResults.pagination.total > 6 && (
                          <button
                            onClick={handleSearch}
                            className="w-full p-2.5 rounded-xl bg-primary/5 hover:bg-primary/10 text-primary text-sm font-medium transition-colors flex items-center justify-center gap-2"
                          >
                            View all {voiceSearchResults.pagination.total} results
                            <ArrowRight className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    ) : (
                      <div className="py-6 text-center">
                        <Building2 className="h-8 w-8 text-muted-foreground/50 mx-auto mb-2" />
                        <p className="text-sm text-muted-foreground">No properties found</p>
                        <p className="text-xs text-muted-foreground mt-1">
                          {voiceSearchResults.parsed?.isNearMeSearch 
                            ? "Try increasing the search radius or search in a different area"
                            : "Try a different search term"}
                        </p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="relative border-t border-line md:w-[clamp(180px,15vw,280px)] md:flex-none md:border-l md:border-t-0">
              <MapPin className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-ink lg:left-[clamp(16px,1.2vw,24px)] lg:size-[clamp(20px,1.4vw,26px)]" aria-hidden="true" />
              <select
                aria-label="Select location"
                value={selectedState}
                onChange={(e) => setSelectedState(e.target.value)}
                className="h-[52px] w-full cursor-pointer appearance-none rounded-b-[clamp(14px,1.2vw,22px)] bg-transparent pl-12 pr-10 text-base font-medium text-ink focus:outline-none md:rounded-b-none md:rounded-r-[clamp(14px,1.2vw,22px)] lg:h-[clamp(52px,3.72vw,70px)] lg:pl-[clamp(48px,3.6vw,68px)] lg:text-[clamp(15px,1.06vw,20px)]"
              >
                <option value="">All India</option>
                {locations.map((state) => (
                  <option key={state} value={state}>
                    {state}
                  </option>
                ))}
              </select>
              <ChevronDown className="pointer-events-none absolute right-4 top-1/2 size-4 -translate-y-1/2 text-ink lg:size-[clamp(16px,1.2vw,22px)]" aria-hidden="true" />
            </div>
            </div>

            <Button
              onClick={handleSearch}
              size="lg"
              className="h-[52px] rounded-[clamp(14px,1.2vw,22px)] bg-brand px-8 text-base font-bold text-white shadow-lg shadow-brand/25 transition-all duration-200 hover:bg-forest hover:shadow-xl hover:shadow-brand/30 md:w-[clamp(140px,12.7vw,240px)] md:flex-none md:px-6 lg:h-[clamp(52px,3.72vw,70px)] lg:text-[clamp(15px,1.12vw,21px)]"
            >
              <Search className="mr-2 size-5 lg:size-[clamp(20px,1.3vw,25px)]" aria-hidden="true" />
              Search
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
