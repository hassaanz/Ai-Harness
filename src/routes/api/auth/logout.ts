import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { getCookieHeader, getClearCookieHeader } from '~/lib/auth/session'

export const Route = createFileRoute('/api/auth/logout')({
  server: {
    handlers: {
      POST: createServerFn({ method: 'POST' })
        .handler(async ({ response }) => {
          response.headers.append('Set-Cookie', getClearCookieHeader())
          return { success: true }
        }),
    },
  },
})

export const logoutRoute = Route
