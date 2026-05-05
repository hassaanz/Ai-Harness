import { sealData, unsealData } from 'iron-session'
import type { User } from '~/types'

const SESSION_PASSWORD = process.env.SESSION_PASSWORD || 'password-password-password-that-is-32-chars!'
const SESSION_TTL = 60 * 60 * 24 * 7

const SESSION_COOKIE_NAME = 'ai-harness-session'

export async function createSession(user: User): Promise<string> {
  return sealData(
    { user, expiresAt: Date.now() + SESSION_TTL * 1000 },
    { password: SESSION_PASSWORD, ttl: SESSION_TTL }
  )
}

export async function getSession(sessionToken: string): Promise<User | null> {
  try {
    const session = await unsealData<{ user: User; expiresAt: number }>(sessionToken, {
      password: SESSION_PASSWORD,
    })

    if (!session.user || session.expiresAt < Date.now()) {
      return null
    }

    return session.user
  } catch {
    return null
  }
}

export function getCookieHeader(sessionToken: string): string {
  return `${SESSION_COOKIE_NAME}=${sessionToken}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${SESSION_TTL}`
}

export function getClearCookieHeader(): string {
  return `${SESSION_COOKIE_NAME}=; Path=/; HttpOnly; SameSite=Strict; Max-Age=0`
}
