import { authorizedPayments } from '../../utils/payment-api'
import { paymentViews } from '../../../app/utils/payments'
export default defineEventHandler(async event=>{
  const {patients,patientOperation}=await authorizedPayments(event)
  return paymentViews(await patientOperation(()=>patients.list(true)))
})
