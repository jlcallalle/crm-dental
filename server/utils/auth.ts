import { randomBytes } from 'node:crypto'
import { createError, getHeader, getRequestURL, useSession } from 'h3'
import type { H3Event } from 'h3'
import { AuthDataError, crmRole, publicUser, supabaseAuth } from '../data/supabase-auth'

// Stable for this server process; deployments can configure NUXT_SESSION_PASSWORD.
const temporarySecret = randomBytes(32).toString('hex')

export function dentalSession(event: H3Event, remember = true) {
  const config = useRuntimeConfig(event)
  return useSession<{ userId: string }>(event, {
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

export function authClient(event: H3Event) {
  const config = useRuntimeConfig(event)
  return supabaseAuth({ url: config.supabaseUrl, secretKey: config.supabaseSecretKey })
}

export async function authOperation<T>(operation: () => T | Promise<T>): Promise<T> {
  try { return await operation() } catch (error) {
    if (error instanceof AuthDataError) throw createError({ statusCode: error.statusCode, message: error.message })
    if (error && typeof error === 'object' && 'statusCode' in error) throw error
    throw createError({ statusCode: 500, message: 'No se pudo completar la operación de usuarios.' })
  }
}

export async function currentDentalUser(event: H3Event) {
  if (event.context.dentalUser) return event.context.dentalUser as ReturnType<typeof publicUser>
  const session = await dentalSession(event)
  if (!session.data.userId) return null
  try {
    const user = await authOperation(() => authClient(event).get(session.data.userId!))
    const profile = publicUser(user)
    if (!crmRole(user) || !profile.active) { await session.clear(); return null }
    event.context.dentalUser = profile
    return profile
  } catch (error) {
    if ((error as { statusCode?: number }).statusCode === 401) { await session.clear(); return null }
    throw error
  }
}

export async function requireDentalUser(event: H3Event, adminOnly = false) {
  const user = await currentDentalUser(event)
  if (!user) throw createError({ statusCode: 401, message: 'Inicia sesión para continuar.' })
  if (adminOnly && user.role !== 'admin') throw createError({ statusCode: 403, message: 'Solo los administradores pueden gestionar usuarios.' })
  return user
}
