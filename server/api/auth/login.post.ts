import { authClient, authOperation, dentalSession, sameOriginRequest } from '../../utils/auth'
import { crmRole, publicUser } from '../../data/supabase-auth'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  sameOriginRequest(event)
  if (!getHeader(event, 'content-type')?.startsWith('application/json')) {
    throw createError({ statusCode: 415, statusMessage: 'Se requiere JSON' })
  }
  const body = await readBody(event)
  if (typeof body?.username !== 'string' || typeof body?.password !== 'string' ||
    body.username.length > 254 || body.password.length > 200 || !body.password || !body.username.includes('@')) {
    throw createError({ statusCode: 401, statusMessage: 'Usuario o contraseña incorrectos' })
  }
  const user = await authOperation(() => authClient(event).signIn(body.username.trim().toLowerCase(), body.password))
  if (!crmRole(user) || !publicUser(user).active) throw createError({ statusCode: 403, message: 'Esta cuenta no tiene acceso al CRM Dental.' })
  const session = await dentalSession(event, body.remember !== false)
  await session.clear()
  await session.update({ userId: user.id })
  return { user: user.email }
})
