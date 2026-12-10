import { authorizedPatients, patientBody, patientId, patientOperation } from '../../utils/patient-api'
import type { Patient } from '../../../app/types/dashboard'
export default defineEventHandler(async event => {
  const db = await authorizedPatients(event), id = patientId(event)
  const body = await patientBody(event)
  if (!Number.isSafeInteger(body.version) || Number(body.version) < 1 || !body.changes || typeof body.changes !== 'object' || Array.isArray(body.changes)) throw createError({ statusCode: 400, message: 'Envía los cambios y la versión del paciente.' })
  return patientOperation(() => db.update(id, body.changes as Partial<Patient>, Number(body.version)))
})
