"use client"

import { Button } from "@/components/ui/button"
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetTitle
} from "@/components/ui/sheet"
import { boxBackLine } from "@/lib/titles/card"
import type { Title } from "@/lib/titles/title"

// The full description, like reading the back of a rental case. A bottom
// sheet, so it covers the poster and buttons instead of pushing the layout.
export function BackOfTheBox({
  title,
  kind,
  open,
  onOpenChange
}: {
  title: Title
  kind: string
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const line = boxBackLine(title)
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side="bottom"
        className="bg-store-paper text-store-navy border-store-navy shadow-offset-black mx-auto flex max-h-[70dvh] max-w-md flex-col gap-0 rounded-none border-t-2 border-dashed p-0"
      >
        <div className="overflow-y-auto px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5">
          <SheetTitle className="font-display text-store-navy pr-8 text-xl leading-tight">
            {title.name}
          </SheetTitle>
          {title.tagline && (
            <p className="font-marker text-store-red-ink mt-1 text-base">
              {title.tagline}
            </p>
          )}
          <SheetDescription className="sr-only">
            The full description of this {kind}
          </SheetDescription>
          {line && <p className="mt-2 text-xs">{line}</p>}
          {(title.cast ?? []).length > 0 && (
            <p className="mt-2 text-xs">
              <span className="font-semibold">Starring</span>{" "}
              {title.cast.join(", ")}
            </p>
          )}
          {title.overview && (
            <p className="mt-3 text-sm leading-relaxed">{title.overview}</p>
          )}
          <SheetClose asChild>
            <Button variant="default" className="mt-4 w-full">
              Put it back
            </Button>
          </SheetClose>
        </div>
      </SheetContent>
    </Sheet>
  )
}
