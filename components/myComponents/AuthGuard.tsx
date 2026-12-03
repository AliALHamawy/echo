"use client"

import { backend } from "@/lib/backend"
import EchoLoadingScreen from "@/components/myComponents/EchoLoadingScreen"
import { useRouter } from "next/navigation"
import { useEffect, useState } from "react"

const AuthGuard = ({ children }: { children: React.ReactNode }) => {
    const router = useRouter()
    const [isChecking, setIsChecking] = useState(true)

    useEffect(() => {
        const checkStartedAt = Date.now()
        let isActive = true
        let readyTimer: number | undefined

        const checkAuth = () => {
            if (!backend.authStore.isValid) {
                if (readyTimer !== undefined) {
                    window.clearTimeout(readyTimer)
                }
                router.replace("/auth")
                return
            }

            if (readyTimer !== undefined) {
                window.clearTimeout(readyTimer)
            }

            const remainingTime = Math.max(0, 650 - (Date.now() - checkStartedAt))
            readyTimer = window.setTimeout(() => {
                if (isActive) {
                    setIsChecking(false)
                }
            }, remainingTime)
        }

        void backend.authStore.load().then(checkAuth)
        const unsubscribe = backend.authStore.onChange(() => checkAuth())

        return () => {
            isActive = false
            unsubscribe()
            if (readyTimer !== undefined) {
                window.clearTimeout(readyTimer)
            }
        }
    }, [router])

    if (isChecking) {
        return <EchoLoadingScreen />
    }

    return children
}

export default AuthGuard