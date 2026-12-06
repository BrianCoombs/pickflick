/*
<ai_context>
Protects app routes with Neon Auth. Unauthenticated visitors are sent to
/login with ?next= set to where they were going, so an invite link still
joins after signing in.
</ai_context>
*/

import type { NextRequest } from "next/server"
import { auth } from "@/lib/auth/server"
import { loginPathFor } from "@/lib/auth/next-path"

const authMiddleware = auth.middleware({ loginUrl: "/login" })

export default async function proxy(request: NextRequest) {
  const response = await authMiddleware(request)
  const location = response.headers.get("location")
  if (location) {
    const target = new URL(location, request.url)
    if (
      target.origin === request.nextUrl.origin &&
      target.pathname === "/login"
    ) {
      const path = loginPathFor(
        target.pathname,
        request.nextUrl.pathname,
        request.nextUrl.search
      )
      response.headers.set("location", new URL(path, request.url).toString())
    }
  }
  return response
}

export const config = {
  matcher: [
    "/sessions/:path*",
    "/friends/:path*",
    "/movies/:path*",
    "/history/:path*",
    "/settings/:path*"
  ]
}
