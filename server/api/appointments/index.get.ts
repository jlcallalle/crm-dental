import { authorizedAppointments,appointmentOperation } from '../../utils/appointment-api'
export default defineEventHandler(async event=>{
  const db=await authorizedAppointments(event)
  return appointmentOperation(()=>db.list())
})
