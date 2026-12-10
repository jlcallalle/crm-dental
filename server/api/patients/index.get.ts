import { authorizedPatients, patientOperation } from '../../utils/patient-api'
export default defineEventHandler(async event => {
  const db = await authorizedPatients(event)
  return patientOperation(() => db.list())
})
