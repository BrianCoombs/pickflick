"use client"

import { useState } from "react"
import { Loader2 } from "lucide-react"
import { addMoreMovies } from "@/actions/db/movies-actions"
import { SessionSettingsForm } from "@/components/session-settings-form"
import { Button } from "@/components/ui/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog"
import { toast } from "@/hooks/use-toast"
import type { SessionPreferences } from "@/lib/sessions/preferences"
import { BATCH_SIZE, type MatchMode } from "@/lib/sessions/progress"
import type { SessionSettings } from "@/lib/sessions/settings-form"
import { mediaCopy } from "@/lib/titles/copy"
import type { MediaType } from "@/lib/titles/title"

interface AddMoreProps {
  sessionId: string
  mediaType: MediaType
  matchMode: MatchMode
  preferences: SessionPreferences
  // After a batch lands: refresh the swipe screen, or leave the results page
  onAdded: () => void
}

// "Add 50 more" with the same rules, or with new filters or watchlists for
// the next batch. Shown once everyone's done and after a match. Nothing
// resets: earlier swipes and matches stay.
export function AddMore({
  sessionId,
  mediaType,
  matchMode,
  preferences,
  onAdded
}: AddMoreProps) {
  const copy = mediaCopy(mediaType)
  const [adding, setAdding] = useState(false)
  const [rulesOpen, setRulesOpen] = useState(false)

  const addMore = async (newRules?: SessionSettings) => {
    if (adding) return
    setAdding(true)
    try {
      const result = await addMoreMovies(sessionId, newRules)
      if (!result.isSuccess) {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive"
        })
        return
      }
      const data = result.data
      if ("reason" in data) {
        if (data.reason === "exhausted") {
          toast({
            title: "Shelf's empty",
            description: newRules
              ? `No new ${copy.plural} match those rules. Try looser ones.`
              : `No more ${copy.plural} match these settings. Try new rules.`
          })
        } else if (data.reason === "already-added") {
          toast({
            title: "Already restocked",
            description: `Someone else just added more ${copy.plural}.`
          })
          setRulesOpen(false)
          onAdded()
        } else if (data.reason === "failed") {
          toast({
            title: "Couldn't restock",
            description: `Loading more ${copy.plural} failed. Try again in a moment.`,
            variant: "destructive"
          })
        } else {
          toast({
            title: "Can't add more now",
            description: "Someone may still be swiping."
          })
        }
        return
      }
      toast({
        title: "Restocked",
        description: `${data.added} more ${copy.plural} on the shelf.`
      })
      setRulesOpen(false)
      onAdded()
    } catch {
      toast({
        title: "Error",
        description: `Couldn't add more ${copy.plural}. Try again.`,
        variant: "destructive"
      })
    } finally {
      setAdding(false)
    }
  }

  return (
    <>
      <Button size="lg" onClick={() => addMore()} disabled={adding}>
        {adding && !rulesOpen ? (
          <>
            <Loader2 className="animate-spin" /> Restocking...
          </>
        ) : (
          `Add ${BATCH_SIZE} more`
        )}
      </Button>
      <Button
        size="lg"
        variant="outline"
        onClick={() => setRulesOpen(true)}
        disabled={adding}
      >
        New rules for the next {BATCH_SIZE}
      </Button>

      <Dialog
        open={rulesOpen}
        onOpenChange={next => !adding && setRulesOpen(next)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto overscroll-contain pb-0 sm:max-w-[480px] sm:pb-0">
          <DialogHeader className="pr-6 text-left">
            <DialogTitle>New rules for the next {BATCH_SIZE}</DialogTitle>
            <DialogDescription>
              Everyone keeps their swipes and matches. The next {BATCH_SIZE}{" "}
              {copy.plural} follow these rules.
            </DialogDescription>
          </DialogHeader>
          <SessionSettingsForm
            initial={{ mediaType, matchMode, preferences }}
            sessionId={sessionId}
            submitLabel={`Add ${BATCH_SIZE} with these rules`}
            submitting={adding}
            onSubmit={settings => addMore(settings)}
            rulesOnly
          />
        </DialogContent>
      </Dialog>
    </>
  )
}
