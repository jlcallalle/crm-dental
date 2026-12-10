import { authorizedPatients, patientBody, patientOperation } from '../../utils/patient-api'
export default defineEventHandler(async event => {
  const db = await authorizedPatients(event)
  const input = await patientBody(event)
  const patient = await patientOperation(() => db.create(input))
  setResponseStatus(event, 201)
  return patient
})
