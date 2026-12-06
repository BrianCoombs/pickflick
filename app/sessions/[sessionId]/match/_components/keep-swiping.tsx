"use client"

import { useEffect, useRef } from "react"
import { useRouter } from "next/navigation"
import { Paper, PaperTitle } from "@/components/store/paper"
import { toast } from "@/hooks/use-toast"
import type { SessionPreferences } from "@/lib/sessions/preferences"
import { BATCH_SIZE, type MatchMode } from "@/lib/sessions/progress"
import { mediaCopy } from "@/lib/titles/copy"
import type { MediaType } from "@/lib/titles/title"
import { AddMore } from "../../_components/add-more"

interface KeepSwipingProps {
  sessionId: string
  mediaType: MediaType
  matchMode: MatchMode
  preferences: SessionPreferences
  shelfFull: boolean
}

// After a match: add more and keep going with the same squad, with the same
// rules or new ones. When anyone adds more, everyone still on this page is
// sent back to swiping.
export function KeepSwiping({
  sessionId,
  mediaType,
  matchMode,
  preferences,
  shelfFull
}: KeepSwipingProps) {
  const router = useRouter()
  const copy = mediaCopy(mediaType)
  const leavingRef = useRef(false)

  const backToSwiping = () => {
    if (leavingRef.current) return
    leavingRef.current = true
    router.replace(`/sessions/${sessionId}`)
  }

  useEffect(() => {
    const check = async () => {
      if (leavingRef.current) return
      try {
        const response = await fetch(`/api/sessions/${sessionId}/participants`)
        if (!response.ok) return
        const data = (await response.json()) as { status?: string }
        if (data.status === "started" && !leavingRef.current) {
          toast({
            title: "Back to the shelf",
            description: `Someone added more ${copy.plural}.`
          })
          backToSwiping()
        }
      } catch {
        // Try again on the next tick
      }
    }
    const interval = setInterval(check, 5000)
    return () => clearInterval(interval)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId])

  if (shelfFull) return null

  return (
    <Paper className="mt-6 p-3 text-sm">
      <PaperTitle>Keep swiping?</PaperTitle>
      <p className="mb-3">
        Add {BATCH_SIZE} more {copy.plural} for the same squad, with the same
        rules or new ones. Your picks so far stay on the receipt.
      </p>
      <div className="grid gap-3">
        <AddMore
          sessionId={sessionId}
          mediaType={mediaType}
          matchMode={matchMode}
          preferences={preferences}
          onAdded={backToSwiping}
        />
      </div>
    </Paper>
  )
}
