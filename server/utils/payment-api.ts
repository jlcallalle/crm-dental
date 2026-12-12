import type { H3Event } from 'h3'
import { PaymentError } from '../data/payment-validation'
import { requireDentalUser } from './auth'
import { authorizedPatients, patientOperation } from './patient-api'
export async function paymentOperation<T>(operation:()=>Promise<T>|T):Promise<T> {
  try { return await operation() } catch(error) {
    if(error instanceof PaymentError) throw createError({statusCode:error.statusCode,message:error.message,data:{message:error.message}})
    if(error&&typeof error==='object'&&'statusCode' in error) throw error
    throw createError({statusCode:500,message:'No se pudo consultar o registrar el pago.'})
  }
}
export async function authorizedPayments(event:H3Event) {
  const user=await requireDentalUser(event)
  const patients=await authorizedPatients(event)
  return {user,patients,patientOperation}
}
