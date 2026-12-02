import { randomBytes, timingSafeEqual, createHash } from 'node:crypto'
import { createError, getHeader, getRequestURL, useSession } from 'h3'
import type { H3Event } from 'h3'

// Stable for this server process; deployments can configure NUXT_SESSION_PASSWORD.
const temporarySecret = randomBytes(32).toString('hex')

export function dentalSession(event: H3Event, remember = true) {
  const config = useRuntimeConfig(event)
  return useSession<{ username: string }>(event, {
    name: 'crm-dental-session',
    password: config.sessionPassword || temporarySecret,
    maxAge: 60 * 60 * 8,
    sessionHeader: false,
    cookie: {
      httpOnly: true,
      sameSite: 'lax',
      secure: getRequestURL(event).protocol === 'https:',
      path: '/',
      ...(remember ? {} : { expires: undefined })
    }
  })
}

export function sameOriginRequest(event: H3Event) {
  const origin = getHeader(event, 'origin')
  if (origin && origin !== getRequestURL(event).origin) {
    throw createError({ statusCode: 403, statusMessage: 'Origen no permitido' })
  }
}

export function credentialMatches(actual: string, expected: string) {
  const hash = (value: string) => createHash('sha256').update(value).digest()
  return timingSafeEqual(hash(actual), hash(expected))
}
