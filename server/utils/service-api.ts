import type { H3Event } from 'h3'
import { createError, setHeader, getHeader, readBody } from 'h3'
import { requireDentalUser, sameOriginRequest } from './auth'
import { ServiceDataError, supabaseServices } from '../data/supabase-services'

export async function serviceOperation<T>(operation: () => Promise<T> | T): Promise<T> {
  try { return await operation() } catch (cause) {
    if (cause instanceof ServiceDataError) throw createError({ statusCode:cause.statusCode, message:cause.message, data:{ message:cause.message } })
    throw createError({ statusCode:500,message:'No se pudo consultar o guardar el servicio.' })
  }
}
export async function authorizedServices(event: H3Event, write = false) {
  setHeader(event,'Cache-Control','no-store')
  const user = await requireDentalUser(event)
  if (write && user.role !== 'admin') throw createError({ statusCode:403,message:'Solo los administradores pueden modificar el catálogo de servicios.' })
  const config = useRuntimeConfig(event)
  return serviceOperation(() => supabaseServices({url:config.supabaseUrl,secretKey:config.supabaseSecretKey}))
}
export async function serviceBody(event: H3Event) {
  sameOriginRequest(event)
  if (!getHeader(event,'content-type')?.startsWith('application/json')) throw createError({statusCode:415,message:'Se requiere JSON.'})
  const body = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 5000) throw createError({statusCode:400,message:'Datos del servicio no válidos.'})
  return body as Record<string,unknown>
}
