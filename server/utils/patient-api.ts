import type { H3Event } from 'h3'
import { createError, setHeader, readBody, getHeader, getRouterParam } from 'h3'
import { dentalSession, sameOriginRequest } from './auth'
import { supabasePatients } from '../data/supabase-patients'
import { PatientDataError } from '../data/patient-validation'

export async function patientOperation<T>(operation: () => T | Promise<T>): Promise<T> {
  try { return await operation() } catch (error) {
    if (error instanceof PatientDataError) throw createError({ statusCode: error.statusCode, message: error.message, data: { message: error.message } })
    throw createError({ statusCode: 500, message: 'No se pudo guardar o consultar el paciente.' })
  }
}
export async function authorizedPatients(event: H3Event) {
  setHeader(event, 'Cache-Control', 'no-store')
  const session = await dentalSession(event)
  if (!session.data.username) throw createError({ statusCode: 401, message: 'Inicia sesión para acceder a los pacientes.' })
  const config = useRuntimeConfig(event)
  return patientOperation(() => supabasePatients({ url: config.supabaseUrl, secretKey: config.supabaseSecretKey }))
}
export async function patientBody(event: H3Event) {
  sameOriginRequest(event)
  if (!getHeader(event, 'content-type')?.startsWith('application/json')) throw createError({ statusCode: 415, message: 'Se requiere JSON.' })
  const body = await readBody(event)
  if (!body || typeof body !== 'object' || Array.isArray(body) || JSON.stringify(body).length > 3000000) throw createError({ statusCode: 400, message: 'Datos del paciente no válidos.' })
  return body as Record<string, unknown>
}
export function patientId(event: H3Event) {
  const raw = getRouterParam(event, 'id') ?? '', id = Number(raw)
  if (!/^\d+$/.test(raw) || !Number.isSafeInteger(id) || id < 1) throw createError({ statusCode: 400, message: 'Identificador de paciente no válido.' })
  return id
}
