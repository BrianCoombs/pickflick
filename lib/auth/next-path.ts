// Where to send someone after they sign in. Only paths on this site are
// allowed, so a crafted link can't bounce a fresh login to another site.
const DEFAULT_NEXT = "/sessions"
const AUTH_PAGES = ["/login", "/signup"]

export function safeNextPath(value: unknown): string {
  if (typeof value !== "string") return DEFAULT_NEXT
  // "//host" and "/\host" are read by browsers as another site
  if (
    !value.startsWith("/") ||
    value.startsWith("//") ||
    value.startsWith("/\\")
  ) {
    return DEFAULT_NEXT
  }
  const path = value.split(/[?#]/)[0]
  if (AUTH_PAGES.some(page => path === page || path.startsWith(`${page}/`))) {
    return DEFAULT_NEXT
  }
  return value
}

// The auth proxy sends signed-out visitors to /login with the original
// query copied over but not the path. Replace that with a single `next`.
export function loginPathFor(
  loginLocation: string,
  pathname: string,
  search: string
): string {
  const loginPath = loginLocation.split("?")[0]
  const next = encodeURIComponent(`${pathname}${search}`)
  return `${loginPath}?next=${next}`
}

// The link friends open to join a session
export function inviteUrl(origin: string, shortCode: string): string {
  return `${origin}/sessions/join?code=${encodeURIComponent(shortCode)}`
}
