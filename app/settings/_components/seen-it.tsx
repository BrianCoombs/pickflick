"use client"

import { useState, useTransition } from "react"
import { useRouter } from "next/navigation"
import { X } from "lucide-react"
import {
  removeSeenTitle,
  updateSkipWatched,
  type MySeen,
  type SeenTitle
} from "@/actions/db/seen-actions"
import { ToggleChip } from "@/components/store/toggle-chip"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle
} from "@/components/ui/card"
import { toast } from "@/hooks/use-toast"
import { TMDbAPI } from "@/lib/api/tmdb"

// "Skip what I've seen" and the titles this person swiped up on
export function SeenIt({ seen }: { seen: MySeen }) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const [skipWatched, setSkip] = useState(seen.skipWatched)
  const [removed, setRemoved] = useState<Set<string>>(new Set())

  const toggleSkip = () => {
    const next = !skipWatched
    setSkip(next)
    startTransition(async () => {
      const result = await updateSkipWatched(next)
      if (!result.isSuccess) {
        setSkip(!next)
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive"
        })
      }
    })
  }

  const remove = (title: SeenTitle) =>
    startTransition(async () => {
      const result = await removeSeenTitle(title.mediaType, title.id)
      if (result.isSuccess) {
        setRemoved(prev => new Set(prev).add(title.key))
        router.refresh()
      } else {
        toast({
          title: "Error",
          description: result.message,
          variant: "destructive"
        })
      }
    })

  // Removed titles hide at once; the refreshed list and count drop them too,
  // so only ones still in the server's list come off the count
  const titles = seen.titles.filter(t => !removed.has(t.key))
  const count = Math.max(0, seen.count - (seen.titles.length - titles.length))

  return (
    <Card className="mt-8 overflow-hidden shadow-[6px_6px_0_#000]">
      <CardHeader>
        <CardTitle>Seen it</CardTitle>
        <CardDescription>
          Swipe a card up in a session (or tap Seen it) to add it here. It
          counts as a pass in that session.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <section className="space-y-2">
          <ToggleChip
            pressed={skipWatched}
            onPressedChange={toggleSkip}
            disabled={pending}
            className="w-full"
          >
            Skip what I&apos;ve seen
          </ToggleChip>
          <p className="text-xs text-neutral-600">
            Anything on this list, in your Trakt history or among your recent
            Letterboxd films stays out of every session you&apos;re in. Hosts
            can also skip what everyone has seen, for one session.
          </p>
        </section>

        <section className="space-y-2">
          <h3 className="font-display text-store-navy text-sm uppercase">
            {count === 0
              ? "Nothing yet"
              : `${count} ${count === 1 ? "title" : "titles"}`}
          </h3>
          {titles.length > 0 && (
            <ul className="divide-store-navy/20 divide-y">
              {titles.map(title => {
                const poster = TMDbAPI.getPosterUrl(title.posterPath, "w200")
                return (
                  <li key={title.key} className="flex items-center gap-3 py-2">
                    {poster ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={poster}
                        alt=""
                        width={32}
                        height={48}
                        loading="lazy"
                        className="h-12 w-8 shrink-0 object-cover"
                      />
                    ) : (
                      <div className="bg-store-tape-edge h-12 w-8 shrink-0" />
                    )}
                    <span className="min-w-0 flex-1 truncate text-sm">
                      {title.name}
                      {title.year && (
                        <span className="text-neutral-600">
                          {" "}
                          ({title.year})
                        </span>
                      )}
                      {title.mediaType === "tv" && (
                        <span className="text-neutral-600"> · TV</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => remove(title)}
                      disabled={pending}
                      aria-label={`Remove ${title.name} from Seen it`}
                      className="text-store-navy hover:bg-store-navy/10 flex size-11 shrink-0 items-center justify-center disabled:opacity-50"
                    >
                      <X className="size-4" />
                    </button>
                  </li>
                )
              })}
            </ul>
          )}
          {count > titles.length && (
            <p className="text-xs text-neutral-600">
              Showing the latest {titles.length}.
            </p>
          )}
        </section>
      </CardContent>
    </Card>
  )
}
