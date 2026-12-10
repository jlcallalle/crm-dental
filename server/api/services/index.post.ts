import { authorizedServices, serviceOperation, serviceBody } from '../../utils/service-api'
export default defineEventHandler(async event => {
  const db = await authorizedServices(event, true)
  const input = await serviceBody(event)
  const service = await serviceOperation(() => db.create(input))
  setResponseStatus(event,201)
  return service
})
