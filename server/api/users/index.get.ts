import { authClient, authOperation, requireDentalUser } from '../../utils/auth'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  await requireDentalUser(event, true)
  const page = Number(getQuery(event).page ?? 1)
  if (!Number.isSafeInteger(page) || page < 1 || page > 10000) throw createError({ statusCode: 400, message: 'Página no válida.' })
  return authOperation(() => authClient(event).list(page))
})
