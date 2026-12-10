import type { H3Event } from 'h3'
import { createError,setHeader,getHeader,readBody } from 'h3'
import { requireDentalUser,sameOriginRequest } from './auth'
import { AppointmentDataError,supabaseAppointments } from '../data/supabase-appointments'
export async function appointmentOperation<T>(operation:()=>T|Promise<T>):Promise<T> {
  try { return await operation() } catch(cause) {
    if (cause instanceof AppointmentDataError) throw createError({statusCode:cause.statusCode,message:cause.message,data:{message:cause.message}})
    throw createError({statusCode:500,message:'No se pudo consultar o guardar la cita.'})
  }
}
export async function authorizedAppointments(event:H3Event) {
  setHeader(event,'Cache-Control','no-store')
  await requireDentalUser(event)
  const config=useRuntimeConfig(event)
  return appointmentOperation(()=>supabaseAppointments({url:config.supabaseUrl,secretKey:config.supabaseSecretKey}))
}
export async function appointmentBody(event:H3Event) {
  sameOriginRequest(event)
  if (!getHeader(event,'content-type')?.startsWith('application/json')) throw createError({statusCode:415,message:'Se requiere JSON.'})
  const body=await readBody(event)
  if (!body || typeof body!=='object' || Array.isArray(body) || JSON.stringify(body).length>5000) throw createError({statusCode:400,message:'Datos de cita no válidos.'})
  return body as Record<string,unknown>
}
