import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { findUserByEmail, createUser } from '~/lib/db/store'
import { verifyPassword } from '~/lib/auth/password'
import { createSession, getCookieHeader } from '~/lib/auth/session'

export const Route = createFileRoute('/api/auth/login')({
  server: {
    handlers: {
      POST: createServerFn({ method: 'POST' })
        .validator((data: { email: string; password: string }) => data)
        .handler(async ({ data, response }) => {
          const user = await findUserByEmail(data.email)

          if (!user) {
            throw new Error('Invalid email or password')
          }

          const isValid = await verifyPassword(data.password, user.passwordHash)

          if (!isValid) {
            throw new Error('Invalid email or password')
          }

          const { passwordHash: _, ...safeUser } = user
          const sessionToken = await createSession(safeUser)

          response.headers.append('Set-Cookie', getCookieHeader(sessionToken))

          return { success: true, user: safeUser }
        }),
    },
  },
})

export const loginRoute = Route
