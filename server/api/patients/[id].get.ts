import { authorizedPatients, patientId, patientOperation } from '../../utils/patient-api'
export default defineEventHandler(async event => {
  const db = await authorizedPatients(event), id = patientId(event)
  const patient = await patientOperation(() => db.get(id))
  if (!patient) throw createError({ statusCode: 404, message: 'Paciente no encontrado.' })
  return patient
})
