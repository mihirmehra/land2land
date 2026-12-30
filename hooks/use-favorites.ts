"use client"

import { useCallback, useEffect } from "react"
import useSWR, { mutate as globalMutate } from "swr"
import {
  clearLocalFavorites,
  readLocalFavorites,
  toggleLocalFavorite,
  writeLocalFavorites,
  type LocalFavorite,
} from "@/lib/favorites-local"

const SERVER_KEY = "/api/buyer/favorites"
const LOCAL_KEY = "favorites:local"

interface ServerState {
  authenticated: boolean
  ids: string[]
}

async function fetchServerState(): Promise<ServerState> {
  const response = await fetch(SERVER_KEY, { credentials: "same-origin" })
  if (response.status === 401) return { authenticated: false, ids: [] }
  if (!response.ok) throw new Error("Failed to load favorites")
  const data = await response.json()
  return { authenticated: true, ids: Array.isArray(data.ids) ? data.ids : [] }
}

const revalidateServer = () => globalMutate((key) => typeof key === "string" && key.startsWith(SERVER_KEY))

// Shared across every card on the page so a guest login triggers one merge, not one per card.
let mergeInFlight: Promise<void> | null = null

async function mergeGuestFavorites() {
  const local = readLocalFavorites()
  if (local.length === 0) return
  const response = await fetch(SERVER_KEY, {
    method: "POST",
    credentials: "same-origin",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ property_ids: local.map((item) => item._id) }),
  })
  // Only clear the guest store once the server has accepted the merge.
  if (!response.ok) return
  clearLocalFavorites()
  await Promise.all([globalMutate(LOCAL_KEY, [], { revalidate: false }), revalidateServer()])
}

export function useFavorites() {
  const server = useSWR(SERVER_KEY, fetchServerState, { revalidateOnFocus: true, shouldRetryOnError: false })
  const local = useSWR<LocalFavorite[]>(LOCAL_KEY, () => readLocalFavorites(), { revalidateOnFocus: false })

  const authenticated = server.data?.authenticated === true

  useEffect(() => {
    if (!authenticated || mergeInFlight || readLocalFavorites().length === 0) return
    mergeInFlight = mergeGuestFavorites()
      .catch(() => undefined)
      .finally(() => {
        mergeInFlight = null
      })
  }, [authenticated])

  const ready = server.data !== undefined || server.error !== undefined
  const serverIds = server.data?.ids
  const localIds = local.data

  const isFavorite = useCallback(
    (id: string) => (authenticated ? !!serverIds?.includes(id) : !!localIds?.some((item) => item._id === id)),
    [authenticated, serverIds, localIds],
  )

  const toggle = useCallback(
    async (listing: LocalFavorite): Promise<boolean> => {
      const id = listing._id
      if (!authenticated) {
        const { next } = toggleLocalFavorite(readLocalFavorites(), listing)
        writeLocalFavorites(next)
        await globalMutate(LOCAL_KEY, next, { revalidate: false })
        return true
      }

      const saved = !serverIds?.includes(id)
      await server.mutate(
        async () => {
          const response = await fetch(saved ? SERVER_KEY : `${SERVER_KEY}/${id}`, {
            method: saved ? "POST" : "DELETE",
            credentials: "same-origin",
            headers: saved ? { "Content-Type": "application/json" } : undefined,
            body: saved ? JSON.stringify({ property_id: id }) : undefined,
          })
          if (!response.ok) throw new Error("Failed to update favorites")
          const data = await response.json()
          return { authenticated: true, ids: data.ids as string[] }
        },
        {
          optimisticData: {
            authenticated: true,
            ids: saved ? [id, ...(serverIds ?? [])] : (serverIds ?? []).filter((value) => value !== id),
          },
          rollbackOnError: true,
          revalidate: false,
        },
      ).catch(() => undefined)
      await revalidateServer()
      return server.data?.ids.includes(id) === saved
    },
    [authenticated, serverIds, server],
  )

  return { ready, authenticated, isFavorite, toggle, localFavorites: localIds ?? [] }
}

export interface SavedPropertiesData {
  ids: string[]
  properties: Array<LocalFavorite & Record<string, unknown>>
}

export function useSavedProperties() {
  const { ready, authenticated, localFavorites, toggle } = useFavorites()
  const remote = useSWR<SavedPropertiesData>(
    authenticated ? `${SERVER_KEY}?include=properties` : null,
    async (url: string) => {
      const response = await fetch(url, { credentials: "same-origin" })
      if (!response.ok) throw new Error("Failed to load saved properties")
      return response.json()
    },
    { revalidateOnFocus: true },
  )

  return {
    authenticated,
    loading: !ready || (authenticated && remote.isLoading),
    error: authenticated ? (remote.error as Error | undefined) : undefined,
    retry: () => remote.mutate(),
    properties: authenticated ? (remote.data?.properties ?? []) : (localFavorites as SavedPropertiesData["properties"]),
    remove: (listing: LocalFavorite) => toggle(listing),
  }
}
