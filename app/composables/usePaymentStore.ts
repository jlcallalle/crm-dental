import type { PaymentView } from '~/types/payment'
import type { Patient } from '~/types/dashboard'
export function paymentErrorMessage(cause:unknown) {
  const error=cause as {data?:{data?:{message?:string};message?:string}}
  return error.data?.data?.message??error.data?.message??'No se pudo consultar o registrar el pago. Inténtalo nuevamente.'
}
export function usePaymentStore() {
  const rows=useState<PaymentView[]>('dental-payments',()=>[])
  const loaded=useState('dental-payments-loaded',()=>false), loading=useState('dental-payments-loading',()=>false)
  const loadError=useState('dental-payments-error',()=>'')
  const request=useRequestFetch(), patients=usePatientStore()
  async function load() {
    loading.value=true; loadError.value=''
    try {rows.value=await request<PaymentView[]>('/api/payments');loaded.value=true}
    catch(cause) {loadError.value=paymentErrorMessage(cause)}
    finally {loading.value=false}
  }
  async function register(input:Record<string,unknown>) {
    const result=await request<{patient:Patient;payment:PaymentView}>('/api/payments',{method:'POST',body:input,retry:0})
    patients.remember(result.patient)
    if(!rows.value.some(item=>item.id===result.payment.id&&item.patientId===result.payment.patientId)) rows.value.unshift(result.payment)
    rows.value.sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt))
    return result.payment
  }
  return {rows,loaded,loading,loadError,load,register}
}
