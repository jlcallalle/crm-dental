import { authorizedServices, serviceOperation, serviceBody } from '../../utils/service-api'
export default defineEventHandler(async event => {
  const db = await authorizedServices(event, true)
  const body = await serviceBody(event)
  const raw = getRouterParam(event,'id') ?? ''
  if (!/^\d+$/.test(raw)) throw createError({statusCode:400,message:'Identificador de servicio no válido.'})
  return serviceOperation(() => db.update(Number(raw), body, body.version as number))
})
