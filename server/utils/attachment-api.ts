import type { H3Event } from 'h3'
import { AttachmentError, patientAttachments } from '../data/patient-attachments'
import { authorizedPatients, patientId, patientOperation } from './patient-api'

export async function attachmentOperation<T>(operation:()=>Promise<T>) {
  try { return await operation() } catch(error) {
    if (error instanceof AttachmentError) throw createError({statusCode:error.statusCode,message:error.message,data:{message:error.message}})
    throw createError({statusCode:502,message:'No se pudo completar la operación de adjuntos.'})
  }
}
export async function authorizedAttachments(event:H3Event) {
  const patients = await authorizedPatients(event), id = patientId(event)
  if (!await patientOperation(()=>patients.get(id))) throw createError({statusCode:404,message:'Paciente no encontrado.'})
  const config = useRuntimeConfig(event)
  const storage = await attachmentOperation(async()=>patientAttachments({url:config.supabaseUrl,secretKey:config.supabaseSecretKey}))
  return {id,storage}
}
