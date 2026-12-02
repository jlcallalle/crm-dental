import { dentalSession } from '../../utils/auth'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  const session = await dentalSession(event)
  return { user: session.data.username || null }
})
