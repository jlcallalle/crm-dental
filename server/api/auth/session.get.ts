import { currentDentalUser } from '../../utils/auth'

export default defineEventHandler(async event => {
  setHeader(event, 'Cache-Control', 'no-store')
  const profile = await currentDentalUser(event)
  return { user: profile?.email || null, profile }
})
