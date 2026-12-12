import type { PaymentRecord } from '../../../app/types/payment'
import { validatePaymentInput, paymentSessions, paymentFingerprint } from '../../data/payment-validation'
import { authorizedPayments, paymentOperation } from '../../utils/payment-api'
import { appointmentOperation, authorizedAppointments } from '../../utils/appointment-api'
import { sameOriginRequest } from '../../utils/auth'
import { paymentViews } from '../../../app/utils/payments'
export default defineEventHandler(async event=>{
  const {user,patients,patientOperation}=await authorizedPayments(event)
  sameOriginRequest(event)
  if(!getHeader(event,'content-type')?.startsWith('application/json')) throw createError({statusCode:415,message:'Se requiere JSON.'})
  const body=await readBody(event)
  if(JSON.stringify(body??'').length>6000) throw createError({statusCode:413,message:'Datos de pago demasiado grandes.'})
  const today=new Intl.DateTimeFormat('sv-SE',{timeZone:'America/Lima'}).format(new Date())
  const input=await paymentOperation(()=>validatePaymentInput(body,today))
  const patient=await patientOperation(()=>patients.get(input.patientId))
  if(!patient) throw createError({statusCode:404,message:'Paciente no encontrado.'})
  const {patientId:ownerId,...record}=input
  const payment:PaymentRecord={...record,sessions:[],createdAt:new Date().toISOString(),createdBy:user.id}
  const previous=patient.payments?.find(item=>item.id===payment.id)
  if(previous) {
    if(paymentFingerprint(previous)!==paymentFingerprint(payment)) throw createError({statusCode:409,message:'Ese identificador corresponde a otro pago.'})
    return {patient,payment:paymentViews([patient]).find(item=>item.id===payment.id)!}
  }
  if(input.kind==='session') {
    const agenda=await authorizedAppointments(event)
    const appointments=await appointmentOperation(()=>agenda.list())
    payment.sessions=await paymentOperation(()=>paymentSessions(appointments,input.patientId,input.appointmentIds))
  }
  const saved=await patientOperation(()=>patients.appendPayment(ownerId,payment))
  setResponseStatus(event,201)
  return {patient:saved,payment:paymentViews([saved]).find(item=>item.id===payment.id)!}
})
