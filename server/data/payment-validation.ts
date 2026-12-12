import { paymentMethods } from '../../app/types/payment.ts'
import type { PaymentRecord } from '../../app/types/payment'
import type { Appointment } from '../../app/types/dashboard'
import { validDate } from '../../app/utils/calendar.ts'

export class PaymentError extends Error {
  statusCode:number
  constructor(status:number,message:string) {super(message);this.statusCode=status}
}
const fail=(message:string):never=>{throw new PaymentError(400,message)}
export function validatePaymentInput(value:unknown,today:string) {
  if(!value||typeof value!=='object'||Array.isArray(value)) fail('Datos de pago no válidos.')
  const input=value as Record<string,unknown>
  if(typeof input.requestId!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(input.requestId)) fail('Identificador de pago no válido. Actualiza el formulario.')
  if(!Number.isSafeInteger(input.patientId)||(input.patientId as number)<1) fail('Selecciona un paciente registrado.')
  if(typeof input.date!=='string'||!validDate(input.date)||input.date>today) fail('La fecha de pago debe ser válida y no posterior a hoy.')
  if(input.kind!=='session'&&input.kind!=='advance') fail('Selecciona pago de citas o registro manual.')
  const method=input.method??'not_recorded'
  if(method!=='not_recorded'&&!paymentMethods.some(item=>item.value===method)) fail('Método de pago no válido.')
  if(typeof input.notes!=='string'||input.notes.length>1000) fail('Las notas deben tener como máximo 1000 caracteres.')
  if(!Array.isArray(input.appointmentIds)||input.appointmentIds.length>50||input.appointmentIds.some(id=>!Number.isSafeInteger(id)||id<1)||new Set(input.appointmentIds).size!==input.appointmentIds.length) fail('Selecciona hasta 50 citas distintas del paciente.')
  const ids=input.appointmentIds as number[]
  const manualQuantity=input.kind==='advance'&&input.sessionCount!==undefined
  if(manualQuantity&&(!Number.isSafeInteger(input.sessionCount)||(input.sessionCount as number)<1||(input.sessionCount as number)>1000)) fail('Sesiones debe ser una cantidad entera entre 1 y 1000.')
  if(input.kind==='session'&&input.sessionCount!==undefined&&input.sessionCount!==ids.length) fail('La cantidad de sesiones debe coincidir con las citas seleccionadas.')
  const sessionCount=input.kind==='session'?ids.length:manualQuantity?input.sessionCount as number:undefined
  const amount=input.kind==='session'||manualQuantity?input.unitAmountCents:input.amountCents
  if(!Number.isSafeInteger(amount)||(amount as number)<=0||(amount as number)>100000000) fail('Ingresa un monto mayor que cero, con hasta dos decimales y un máximo de S/ 1 000 000.')
  if(input.kind==='session'&&!ids.length) fail('Selecciona al menos una cita para pagar.')
  if(input.kind==='advance'&&ids.length) fail('Un registro manual se guarda sin citas asociadas.')
  const amountCents=(amount as number)*(sessionCount??1)
  if(!Number.isSafeInteger(amountCents)||amountCents>100000000) fail('El monto total supera el máximo permitido.')
  return {id:input.requestId as string,patientId:input.patientId as number,date:input.date as string,kind:input.kind as PaymentRecord['kind'],method:method as PaymentRecord['method'],amountCents,unitAmountCents:input.kind==='session'||manualQuantity?amount as number:null,sessionCount,appointmentIds:ids,notes:(input.notes as string).trim()}
}
export function paymentFingerprint(payment:PaymentRecord) {
  return JSON.stringify([payment.id,payment.date,payment.kind,payment.method,payment.amountCents,payment.unitAmountCents,payment.sessionCount??(payment.kind==='session'?payment.appointmentIds.length:null),[...payment.appointmentIds].sort((a,b)=>a-b),payment.notes,payment.createdBy])
}
export function paymentSessions(appointments:Appointment[],patientId:number,ids:number[]) {
  return ids.map(id=>{
    const item=appointments.find(appointment=>appointment.id===id&&appointment.patientId===patientId)
    if(!item) fail('Una de las citas no existe o pertenece a otro paciente. Actualiza la agenda.')
    if(item.status==='cancelada'||item.status==='no_asistio') fail('No se pueden pagar citas canceladas o marcadas como No asistió.')
    return {id:item.id,date:item.date,time:item.time,treatment:item.treatment,dentist:item.dentist,consultingRoom:item.consultingRoom??''}
  })
}
export function validateStoredPayments(value:unknown):PaymentRecord[] {
  if(value===undefined) return []
  if(!Array.isArray(value)||value.length>1000) fail('El historial de pagos no es válido o supera el límite de registros por paciente.')
  const records=value as PaymentRecord[]
  for(const record of records) {
    if(!record||typeof record!=='object'||Array.isArray(record)) fail('Registro de pago no válido.')
    const input=validatePaymentInput({...record,requestId:record.id,patientId:1},'9999-12-31')
    if(input.amountCents!==record.amountCents||typeof record.createdBy!=='string'||!record.createdBy||record.createdBy.length>150||typeof record.createdAt!=='string'||!Number.isFinite(Date.parse(record.createdAt))||!Array.isArray(record.sessions)||record.sessions.length!==record.appointmentIds.length) fail('Registro de pago no válido.')
    if(new Set(record.sessions.map(item=>item?.id)).size!==record.sessions.length) fail('Hay citas duplicadas en el detalle del pago.')
    for(const session of record.sessions) if(!session||!record.appointmentIds.includes(session.id)||typeof session.date!=='string'||!validDate(session.date)||typeof session.time!=='string'||!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(session.time)||[session.treatment,session.dentist,session.consultingRoom].some(text=>typeof text!=='string'||text.length>500)) fail('Detalle de cita no válido en el pago.')
  }
  if(new Set(records.map(item=>item.id)).size!==records.length) fail('Hay pagos con identificadores duplicados.')
  return records
}
