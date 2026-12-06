import type { SourceType } from "../watchlists/sources"
import type { MediaType } from "./title"

const TV_SOURCES: readonly SourceType[] = ["trakt"]

// Letterboxd and Anwesh's site only list films, so TV sessions can only use
// Trakt. Pass { letterboxd: letterboxdEnabled() } on the server so
// LETTERBOXD_ENABLED=false keeps it out of pools too, not just the UI.
export function allowedSourceTypes(
  mediaType: MediaType,
  { letterboxd = true }: { letterboxd?: boolean } = {}
): readonly SourceType[] {
  if (mediaType === "tv") return TV_SOURCES
  return letterboxd ? ["trakt", "letterboxd", "site"] : ["trakt", "site"]
}
