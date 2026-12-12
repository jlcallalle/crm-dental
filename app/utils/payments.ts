import type { Patient } from '../types/dashboard'
import type { PaymentView } from '../types/payment'

export function solesToCents(value:string|number) {
  const text=String(value).trim().replace(',','.')
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(text)) return null
  const [whole,decimal='']=text.split('.')
  const cents=Number(whole)*100+Number(decimal.padEnd(2,'0'))
  return Number.isSafeInteger(cents)&&cents>0&&cents<=100000000?cents:null
}
export function paymentViews(patients:Patient[],month=''):PaymentView[] {
  const result:PaymentView[]=[]
  for(const patient of patients) {
    const owner={patientId:patient.id,patientName:patient.name,diagnosis:patient.diagnosis??'',patientArchived:!!patient.deletedAt}
    for(const entry of patient.payments??[]) if(!month||entry.date.startsWith(month+'-')) result.push({...entry,...owner,source:'payments'})
    for(const entry of patient.clinicalRecord?.evolution??[]) {
      const cents=Math.round(entry.payment*100)
      if(cents>0&&Number.isSafeInteger(cents)&&(!month||entry.date.startsWith(month+'-'))) result.push({id:`legacy-${patient.id}-${entry.id}`,...owner,source:'evolution',date:entry.date,kind:'clinical',method:'not_recorded',amountCents:cents,unitAmountCents:null,appointmentIds:[],sessions:[],notes:entry.treatment,createdAt:entry.date+'T12:00:00Z',createdBy:entry.dentist})
    }
  }
  return result.sort((a,b)=>b.date.localeCompare(a.date)||b.createdAt.localeCompare(a.createdAt)||b.id.localeCompare(a.id))
}
export function paymentCsv(rows:PaymentView[]) {
  const field=(value:unknown)=>{
    let text=String(value??'')
    if(/^[\s]*[=+\-@]/.test(text)||/^[\t\r\n]/.test(text)) text="'"+text
    return '"'+text.replace(/"/g,'""')+'"'
  }
  return '\uFEFF'+[['Fecha','Paciente','Concepto','Sesiones','Precio por sesión (S/)','Citas asociadas','Método','Monto (S/)','Notas'],...rows.map(row=>[row.date,row.patientName,row.kind==='advance'?'Registro Manual':row.kind==='clinical'?'Abono de evolución':'Pago de citas',row.sessionCount??(row.appointmentIds.length||''),row.unitAmountCents==null?'':(row.unitAmountCents/100).toFixed(2),row.appointmentIds.length,row.method==='not_recorded'?'No registrado':row.method,(row.amountCents/100).toFixed(2),row.notes])].map(row=>row.map(field).join(';')).join('\r\n')
}
