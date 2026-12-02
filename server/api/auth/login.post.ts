import { credentialMatches, dentalSession, sameOriginRequest } from '../../utils/auth'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  sameOriginRequest(event)
  if (!getHeader(event, 'content-type')?.startsWith('application/json')) {
    throw createError({ statusCode: 415, statusMessage: 'Se requiere JSON' })
  }
  const body = await readBody(event)
  const config = useRuntimeConfig(event)
  if (typeof body?.username !== 'string' || typeof body?.password !== 'string' ||
    !credentialMatches(body.username, config.adminUsername) ||
    !credentialMatches(body.password, config.adminPassword)) {
    throw createError({ statusCode: 401, statusMessage: 'Usuario o contraseña incorrectos' })
  }
  const session = await dentalSession(event, body.remember !== false)
  await session.clear()
  await session.update({ username: config.adminUsername })
  return { user: config.adminUsername }
})
