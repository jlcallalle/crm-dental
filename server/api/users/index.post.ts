import { authClient, authOperation, requireDentalUser, sameOriginRequest } from '../../utils/auth'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  sameOriginRequest(event)
  await requireDentalUser(event, true)
  if (!getHeader(event, 'content-type')?.startsWith('application/json')) throw createError({ statusCode: 415, message: 'Se requiere JSON.' })
  const body = await readBody(event)
  return authOperation(() => authClient(event).create(body))
})
