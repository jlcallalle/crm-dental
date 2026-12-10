import { authorizedAppointments,appointmentOperation,appointmentBody } from '../../utils/appointment-api'
export default defineEventHandler(async event=>{
  const db=await authorizedAppointments(event)
  const body=await appointmentBody(event)
  const raw=getRouterParam(event,'id') ?? ''
  if (!/^\d+$/.test(raw)) throw createError({statusCode:400,message:'Identificador de cita no válido.'})
  return appointmentOperation(()=>db.update(Number(raw),body.changes,body.version as number))
})
