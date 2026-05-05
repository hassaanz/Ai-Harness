import { createFileRoute, redirect } from '@tanstack/react-router'
import { createServerFn } from '@tanstack/react-start'
import { createUser } from '~/lib/db/store'
import { createSession, getCookieHeader } from '~/lib/auth/session'

export const Route = createFileRoute('/api/auth/register')({
  server: {
    handlers: {
      POST: createServerFn({ method: 'POST' })
        .validator((data: { email: string; name: string; password: string }) => data)
        .handler(async ({ data, response }) => {
          const existingUser = await findUserByEmail(data.email)

          if (existingUser) {
            throw new Error('User with this email already exists')
          }

          const user = await createUser(data.email, data.name, data.password)
          const sessionToken = await createSession(user)

          response.headers.append('Set-Cookie', getCookieHeader(sessionToken))

          return { success: true, user }
        }),
    },
  },
})

async function findUserByEmail(email: string) {
  const { findUserByEmail: findUser } = await import('~/lib/db/store')
  return findUser(email)
}

export const registerRoute = Route
