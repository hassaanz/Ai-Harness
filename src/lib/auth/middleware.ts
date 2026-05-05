import { createServerFn } from '@tanstack/react-start'
import type { User } from '~/types'
import { getSession } from '~/lib/auth/session'

const SESSION_COOKIE_NAME = 'ai-harness-session'

export async function requireAuth(request?: Request): Promise<User> {
  const cookieHeader = request?.headers.get('cookie') || ''
  const sessionMatch = cookieHeader.match(new RegExp(`${SESSION_COOKIE_NAME}=([^;]+)`))

  if (!sessionMatch) {
    throw new Error('Not authenticated')
  }

  const user = await getSession(sessionMatch[1])

  if (!user) {
    throw new Error('Session expired')
  }

  return user
}

export async function getAuthUser(request?: Request): Promise<User | null> {
  try {
    return await requireAuth(request)
  } catch {
    return null
  }
}

export const getAuthServerFn = createServerFn({ method: 'GET' })
  .handler(async ({ request }) => {
    return getAuthUser(request)
  })

export const requireAuthServerFn = createServerFn({ method: 'GET' })
  .handler(async ({ request }) => {
    return requireAuth(request)
  })
