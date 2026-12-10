import { requireDentalUser,sameOriginRequest } from '../../utils/auth'
import { DniLookupError,lookupDni } from '../../data/decolecta-dni'
export default defineEventHandler(async event=>{
  setHeader(event,'Cache-Control','no-store')
  await requireDentalUser(event)
  sameOriginRequest(event)
  if (!getHeader(event,'content-type')?.startsWith('application/json')) throw createError({statusCode:415,message:'Se requiere JSON.'})
  const body = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 100) throw createError({statusCode:400,message:'Datos de consulta no válidos.'})
  try { return await lookupDni(body.dni,useRuntimeConfig(event).decolectaApiKey) }
  catch(cause) {
    if (cause instanceof DniLookupError) throw createError({statusCode:cause.statusCode,message:cause.message,data:{message:cause.message}})
    throw createError({statusCode:502,message:'No se pudo consultar el DNI.'})
  }
})
