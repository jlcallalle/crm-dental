export const paymentMethods = [
  { value:'efectivo', label:'Efectivo' }, { value:'yape', label:'Yape' },
  { value:'plin', label:'Plin' }, { value:'transferencia', label:'Transferencia' },
  { value:'tarjeta', label:'Tarjeta' }, { value:'otro', label:'Otro' }
] as const
export type PaymentMethod = typeof paymentMethods[number]['value'] | 'not_recorded'
export interface PaymentSession {
  id:number; date:string; time:string; treatment:string; dentist:string; consultingRoom:string
}
export interface PaymentRecord {
  id:string; date:string; kind:'session'|'advance'; method:PaymentMethod
  amountCents:number; unitAmountCents:number|null; appointmentIds:number[]; sessions:PaymentSession[]
  sessionCount?:number
  notes:string; createdAt:string; createdBy:string
}
export interface PaymentView extends Omit<PaymentRecord,'method'|'kind'> {
  patientId:number; patientName:string; diagnosis:string; patientArchived:boolean
  source:'payments'|'evolution'; method:PaymentMethod|'not_recorded'; kind:'session'|'advance'|'clinical'
}
