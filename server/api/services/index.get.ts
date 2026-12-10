import { authorizedServices, serviceOperation } from '../../utils/service-api'
export default defineEventHandler(async event => {
  const db = await authorizedServices(event)
  return serviceOperation(() => db.list())
})
