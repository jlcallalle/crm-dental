import { authorizedAppointments,appointmentOperation,appointmentBody } from '../../utils/appointment-api'
export default defineEventHandler(async event=>{
  const db=await authorizedAppointments(event)
  const body=await appointmentBody(event)
  const item=await appointmentOperation(()=>db.create(body))
  setResponseStatus(event,201)
  return item
})
