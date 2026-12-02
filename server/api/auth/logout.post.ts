import { dentalSession, sameOriginRequest } from '../../utils/auth'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  sameOriginRequest(event)
  const session = await dentalSession(event)
  await session.clear()
  return { user: null }
})
