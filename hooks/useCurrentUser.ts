"use client"

import { useEffect, useState } from "react"
import { backend, type BackendRecord } from "@/lib/backend"

export function useCurrentUser() {
    const [user, setUser] = useState<BackendRecord | null>(() => backend.authStore.record)

    useEffect(() => {
        const syncUser = () => setUser(backend.authStore.record)
        syncUser()
        return backend.authStore.onChange(syncUser)
    }, [])

    return user
}
