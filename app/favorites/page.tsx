import type { Metadata } from "next"
import Header from "@/components/layout/header"
import Footer from "@/components/layout/footer"
import SavedPropertiesView from "@/components/favorites/saved-properties-view"

export const metadata: Metadata = {
  title: "Saved Properties | Land2Land",
  description: "Your saved land and property listings.",
  robots: { index: false },
}

export default function FavoritesPage() {
  return (
    <>
      <Header />
      <main className="min-h-screen bg-background">
        <div className="mx-auto max-w-6xl px-4 py-8">
          <SavedPropertiesView />
        </div>
      </main>
      <Footer />
    </>
  )
}
