"use client"

import { useState } from "react"
import { useRouter } from "next/navigation"
import {
  deleteMovieSession,
  startMovieSession
} from "@/actions/db/movies-actions"
import { toast } from "@/hooks/use-toast"
import { inviteUrl } from "@/lib/auth/next-path"

// Start, delete, copy and share for a session, shared by the lobby and the
// swipe screen
export function useSessionControls(sessionId: string) {
  const router = useRouter()
  const [deleting, setDeleting] = useState(false)
  const [starting, setStarting] = useState(false)
  const shortCode = sessionId.slice(0, 8).toLowerCase()

  // Stays true after a successful start; the participants poll swaps the
  // lobby for the swipe screen
  const startSession = async () => {
    setStarting(true)
    try {
      const result = await startMovieSession(sessionId)
      if (!result.isSuccess) {
        setStarting(false)
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive"
        })
      }
    } catch {
      setStarting(false)
      toast({
        title: "Error",
        description: "Failed to start session",
        variant: "destructive"
      })
    }
  }

  const deleteSession = async () => {
    setDeleting(true)
    try {
      const result = await deleteMovieSession(sessionId)
      if (result.isSuccess) {
        router.push("/sessions")
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive"
        })
      }
    } catch {
      toast({
        title: "Error",
        description: "Failed to delete session",
        variant: "destructive"
      })
    } finally {
      setDeleting(false)
    }
  }

  // Copy puts the invite link on the clipboard; opening it joins the session
  const copyLink = async () => {
    const link = inviteUrl(window.location.origin, shortCode)
    try {
      await navigator.clipboard.writeText(link)
      toast({
        title: "Link copied",
        description: `Opening it joins ${shortCode}`
      })
    } catch {
      toast({
        title: "Error",
        description: "Couldn't copy the link",
        variant: "destructive"
      })
    }
  }

  const shareSession = async () => {
    const shareData = {
      title: "Join my PickFlick session",
      text: `Join my PickFlick session (code ${shortCode})`,
      url: inviteUrl(window.location.origin, shortCode)
    }
    try {
      if (navigator.share && navigator.canShare?.(shareData)) {
        await navigator.share(shareData)
      } else {
        await copyLink()
      }
    } catch (error) {
      if (error instanceof Error && error.name !== "AbortError") {
        toast({
          title: "Error",
          description: "Couldn't share the session",
          variant: "destructive"
        })
      }
    }
  }

  return {
    shortCode,
    deleting,
    starting,
    startSession,
    deleteSession,
    copyLink,
    shareSession
  }
}
