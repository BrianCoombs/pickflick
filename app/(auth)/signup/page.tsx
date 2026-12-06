/*
<ai_context>
This client page provides the signup form using shadcn/ui components and Neon Auth.
</ai_context>
*/

"use client"

import { Button } from "@/components/ui/button"
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle
} from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Separator } from "@/components/ui/separator"
import { authClient } from "@/lib/auth/client"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { Suspense, useActionState } from "react"
import { safeNextPath } from "@/lib/auth/next-path"
import { signupAction } from "../login/actions"

function signInWithGoogle(next: string) {
  authClient.signIn.social({
    provider: "google",
    callbackURL: `${window.location.origin}${next}`
  })
}

// useSearchParams needs a Suspense boundary for the static build
export default function SignUpPage() {
  return (
    <Suspense>
      <SignUpPageForm />
    </Suspense>
  )
}

function SignUpPageForm() {
  const next = safeNextPath(useSearchParams().get("next"))
  const nextQuery =
    next === "/sessions" ? "" : `?next=${encodeURIComponent(next)}`

  const [state, formAction, isPending] = useActionState(
    async (_prev: { error: string } | null, formData: FormData) => {
      const result = await signupAction(formData)
      return result ?? null
    },
    null
  )

  return (
    <Card className="w-full max-w-sm shadow-[6px_6px_0_#000]">
      <CardHeader>
        <CardTitle>Membership</CardTitle>
        <CardDescription>
          Sign up to start a session with friends.
        </CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        <Button
          type="button"
          variant="outline"
          className="w-full"
          onClick={() => signInWithGoogle(next)}
        >
          <svg className="mr-2 size-4" viewBox="0 0 24 24">
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          Continue with Google
        </Button>

        <div className="flex items-center gap-3">
          <Separator className="flex-1 bg-neutral-400" />
          <span className="text-xs text-neutral-600">or</span>
          <Separator className="flex-1 bg-neutral-400" />
        </div>
      </CardContent>

      <form action={formAction}>
        <input type="hidden" name="next" value={next} />
        <CardContent className="space-y-4 pt-0">
          {state?.error && (
            <p className="text-destructive text-sm">{state.error}</p>
          )}

          <div className="space-y-2">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              name="email"
              type="email"
              placeholder="you@example.com"
              required
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              name="password"
              type="password"
              minLength={6}
              required
            />
          </div>
        </CardContent>

        <CardFooter className="flex flex-col gap-4">
          <Button type="submit" className="w-full" disabled={isPending}>
            {isPending ? "Creating account..." : "Sign up"}
          </Button>

          <p className="text-sm text-neutral-600">
            Already have an account?{" "}
            <Link
              href={`/login${nextQuery}`}
              className="text-store-red-ink underline"
            >
              Sign in
            </Link>
          </p>
        </CardFooter>
      </form>
    </Card>
  )
}
