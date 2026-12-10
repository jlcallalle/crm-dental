import { requireDentalUser } from '../../../utils/auth'
import { authorizedPatients,patientBody,patientId,patientOperation } from '../../../utils/patient-api'
export default defineEventHandler(async event=>{
  const db=await authorizedPatients(event)
  const user=await requireDentalUser(event)
  if (user.role!=='admin') throw createError({statusCode:403,message:'Solo los administradores pueden restaurar pacientes.'})
  const body=await patientBody(event)
  return patientOperation(()=>db.setDeleted(patientId(event),body.version as number,false))
})
