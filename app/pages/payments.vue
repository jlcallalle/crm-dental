<script setup lang="ts">
import { paymentMethods } from '~/types/payment'
import type { PaymentView } from '~/types/payment'
import { solesToCents, paymentCsv } from '~/utils/payments'
import { money } from '~/utils/clinical'
import { clockLabel, movePeriod } from '~/utils/calendar'
import { formatDate } from '~/composables/useDentalDashboard'
useHead({title:'Pagos | CRM Dental'})
const {patients,today,appointments}=useDentalDashboard()
const patientStore=usePatientStore(), agenda=useAppointmentStore(), ledger=usePaymentStore()
await ledger.load()
const route=useRoute()
const month=ref(today.value.slice(0,7)), patientId=ref(patients.value.some(item=>item.id===Number(route.query.patientId))?String(route.query.patientId):'')
const kind=ref<'session'|'advance'>('session'), date=ref(today.value)
const unitPrice=ref('50'), manualSessionCount=ref<number|string>(1), notes=ref(''), search=ref('')
const selected=ref<number[]>([]), saving=ref(false), error=ref(''), notice=ref(''), requestId=ref('')
const detailPatient=ref<number|null>(null)
const monthTitle=computed(()=>formatDate(month.value+'-01',{month:'long',year:'numeric'}))
const selectedPatient=computed(()=>patients.value.find(item=>item.id===Number(patientId.value)))
const paidIds=computed(()=>new Set(ledger.rows.value.filter(item=>item.source==='payments').flatMap(item=>item.appointmentIds)))
const eligible=computed(()=>appointments.value.filter(item=>item.patientId===Number(patientId.value)&&item.date.startsWith(month.value+'-')&&!['cancelada','no_asistio'].includes(item.status)&&!paidIds.value.has(item.id)).sort((a,b)=>(a.date+a.time).localeCompare(b.date+b.time)))
const quantity=computed(()=>{
  if(kind.value==='session') return selected.value.length
  const count=Number(manualSessionCount.value)
  return Number.isSafeInteger(count)&&count>=1&&count<=1000?count:0
})
const total=computed(()=>(solesToCents(unitPrice.value)??0)*quantity.value)
const blocked=computed(()=>saving.value||ledger.loading.value||!ledger.loaded.value||!!ledger.loadError.value||!!patientStore.loadError.value)
const sessionBlocked=computed(()=>kind.value==='session'&&(agenda.loading.value||!agenda.loaded.value||!!agenda.loadError.value))
const canSubmit=computed(()=>!blocked.value&&!sessionBlocked.value&&!!selectedPatient.value&&total.value>0&&total.value<=100000000)
watch([patientId,month,kind],()=>{selected.value=[]})
watch([patientId,kind,date,unitPrice,manualSessionCount,notes,selected],()=>{requestId.value=''},{deep:true})
watch(eligible,items=>{selected.value=selected.value.filter(id=>items.some(item=>item.id===id))})
function changeMonth(direction:number) { month.value=movePeriod('month',month.value+'-01',direction).slice(0,7) }
const normalize=(text:string)=>text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase()
const monthRows=computed(()=>ledger.loadError.value?[]:ledger.rows.value.filter(item=>item.date.startsWith(month.value+'-')))
const historical=computed(()=>monthRows.value.filter(item=>normalize(item.patientName+' '+item.diagnosis).includes(normalize(search.value.trim()))))
const groups=computed(()=>{
  const map=new Map<number,{patientId:number;name:string;diagnosis:string;archived:boolean;rows:PaymentView[];total:number;last:string;sessionCount:number}>()
  for(const item of historical.value) {
    if(!map.has(item.patientId)) map.set(item.patientId,{patientId:item.patientId,name:item.patientName,diagnosis:item.diagnosis,archived:item.patientArchived,rows:[],total:0,last:item.date,sessionCount:0})
    const group=map.get(item.patientId)!
    group.rows.push(item);group.total+=item.amountCents;group.last=group.last>item.date?group.last:item.date
    group.sessionCount+=item.sessionCount??item.appointmentIds.length
  }
  return [...map.values()].sort((a,b)=>b.last.localeCompare(a.last)||a.name.localeCompare(b.name,'es'))
})
const historyTotal=computed(()=>historical.value.reduce((sum,item)=>sum+item.amountCents,0))
const paidCount=computed(()=>historical.value.reduce((sum,item)=>sum+(item.sessionCount??item.appointmentIds.length),0))
const detail=computed(()=>groups.value.find(group=>group.patientId===detailPatient.value))
const concept=(item:PaymentView)=>item.kind==='advance'?'Registro Manual':item.source==='evolution'?'Abono de evolución clínica':'Pago de citas'
const methodLabel=(value:string)=>paymentMethods.find(item=>item.value===value)?.label??'No registrado'
async function submit() {
  if(!canSubmit.value) return
  saving.value=true;error.value='';notice.value=''
  if(!requestId.value) requestId.value=crypto.randomUUID()
  try {
    await ledger.register({requestId:requestId.value,patientId:Number(patientId.value),date:date.value,kind:kind.value,appointmentIds:kind.value==='session'?[...selected.value]:[],sessionCount:quantity.value,unitAmountCents:solesToCents(unitPrice.value),notes:notes.value})
    notice.value=kind.value==='advance'?'Registro Manual guardado correctamente.':'Pago registrado correctamente.'
    month.value=date.value.slice(0,7);selected.value=[];manualSessionCount.value=1;notes.value='';requestId.value=''
  } catch(cause) {error.value=paymentErrorMessage(cause)}
  finally {saving.value=false}
}
function exportCsv() {
  const url=URL.createObjectURL(new Blob([paymentCsv(historical.value)],{type:'text/csv;charset=utf-8;'}))
  const link=document.createElement('a');link.href=url;link.download=`pagos-${month.value}.csv`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
</script>

<template>
  <div class="payments-page">
    <header class="payments-header"><div><p class="payments-eyebrow">PAGOS</p><h1>Pagos</h1><p>Registra pagos por citas o de forma manual.</p></div><div class="payments-month" role="group" aria-label="Mes de consulta"><button type="button" class="payments-month-arrow" aria-label="Mes anterior" :disabled="saving" @click="changeMonth(-1)"><i class="bx bx-chevron-left" aria-hidden="true" /></button><span class="payments-month-label" aria-live="polite" aria-atomic="true">{{ monthTitle }}</span><button type="button" class="payments-month-arrow" aria-label="Mes siguiente" :disabled="saving" @click="changeMonth(1)"><i class="bx bx-chevron-right" aria-hidden="true" /></button></div></header>
    <div v-if="ledger.loadError.value" class="alert alert-danger" role="alert">{{ ledger.loadError.value }} <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="ledger.loading.value" @click="ledger.load">Reintentar</button></div>
    <p v-if="ledger.loading.value" role="status" class="text-muted">Cargando pagos…</p>
    <p v-if="notice" role="status" class="alert alert-success">{{ notice }}</p>
    <section class="card payments-card" aria-labelledby="payment-register-heading"><div class="card-body">
      <div class="payments-card-heading"><div><h2 id="payment-register-heading">Registrar pago</h2><p>{{ kind==='session'?'El total se calcula según las sesiones seleccionadas y el precio por sesión.':'El total se calcula como sesiones × precio por sesión.' }}</p></div><strong class="payments-amount">{{ money(total) }}</strong></div>
      <form @submit.prevent="submit"><fieldset :disabled="blocked">
        <div class="row g-3 mb-4"><div class="col-md-8"><label for="payment-patient" class="form-label">Paciente</label><select id="payment-patient" v-model="patientId" class="form-select" required><option disabled value="">Selecciona un paciente</option><option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">{{ patient.name }}</option></select></div><div class="col-md-4"><label for="payment-date" class="form-label">Fecha de pago</label><input id="payment-date" v-model="date" type="date" class="form-control" :max="today" required /></div></div>
        <fieldset class="mb-4"><legend class="font-size-14 fw-semibold mb-2">¿Qué deseas registrar?</legend><div class="payment-kind-options"><label :class="{active:kind==='session'}"><input v-model="kind" type="radio" value="session" name="payment-kind" /><span><strong>Pagar citas</strong><small>Elige una o varias citas del paciente en {{ monthTitle }}.</small></span></label><label :class="{active:kind==='advance'}"><input v-model="kind" type="radio" value="advance" name="payment-kind" /><span><strong>Registro Manual</strong><small>Recibe un pago sin asociarlo todavía a citas específicas.</small></span></label></div></fieldset>
        <div v-if="kind==='advance'" class="payment-info mb-3"><strong>El registro manual quedará a nombre del paciente.</strong><p class="mb-0 mt-2">Se registra sin citas asociadas y no marcará citas como pagadas automáticamente.</p></div>
        <div v-else class="mb-4">
          <p v-if="agenda.loadError.value" role="alert" class="alert alert-danger">{{ agenda.loadError.value }} <button type="button" class="btn btn-sm btn-outline-danger" @click="agenda.load">Actualizar agenda</button></p>
          <p v-else-if="agenda.loading.value" role="status">Cargando citas…</p>
          <p v-else-if="!selectedPatient" class="text-muted">Selecciona un paciente para consultar sus citas.</p>
          <p v-else-if="!eligible.length" class="payment-info">No hay citas pendientes de pago en {{ monthTitle }}. Las citas canceladas y las inasistencias no se incluyen.</p>
          <div v-else class="payment-appointments"><label v-for="appointment in eligible" :key="appointment.id" :class="{selected:selected.includes(appointment.id)}"><input v-model="selected" type="checkbox" :value="appointment.id" /><span><strong>{{ formatDate(appointment.date,{day:'2-digit',month:'short',year:'numeric'}) }} · {{ clockLabel(appointment.time) }}</strong><small>{{ appointment.treatment }} · {{ appointment.dentist }} · {{ appointment.consultingRoom || 'Sin asignar' }}</small></span></label></div>
        </div>
        <div class="row g-3 mb-4">
          <div class="col-md-6"><label for="payment-session-count" class="form-label">Sesiones</label><input v-if="kind==='session'" id="payment-session-count" :value="selected.length" type="number" class="form-control" disabled aria-describedby="payment-session-count-help" /><input v-else id="payment-session-count" v-model.number="manualSessionCount" type="number" min="1" max="1000" step="1" required class="form-control" aria-describedby="payment-session-count-help" /><small id="payment-session-count-help" class="text-muted d-block mt-2">{{ kind==='session'?'Cantidad de sesiones seleccionadas.':'Cantidad cubierta por este pago sin asociación.' }}</small></div>
          <div class="col-md-6"><label for="payment-amount" class="form-label">Precio por sesión</label><input id="payment-amount" v-model="unitPrice" class="form-control" inputmode="decimal" placeholder="50" required aria-describedby="payment-price-help" /><small id="payment-price-help" class="text-muted d-block mt-2">Precio por defecto: {{ money(5000) }}</small></div>
        </div>
        <div class="mb-4"><label for="payment-notes" class="form-label">Notas <small class="text-muted">(opcional)</small></label><input id="payment-notes" v-model="notes" class="form-control" maxlength="1000" placeholder="Detalle opcional" /></div>
        <div class="payment-summary"><div><strong>{{ kind==='advance'?'Resumen del registro manual':'Resumen del pago' }}</strong><p class="mb-0 mt-2">{{ selectedPatient?.name || 'Selecciona un paciente' }} · {{ quantity }} sesiones × {{ money(solesToCents(unitPrice)??0) }}<template v-if="kind==='advance'"> · Sin citas asociadas</template></p></div><div class="text-end"><small>Total a registrar</small><strong>{{ money(total) }}</strong></div></div>
        <p v-if="error" role="alert" class="alert alert-danger mt-3">{{ error }}</p>
        <div class="text-end mt-3"><button type="submit" class="btn btn-primary px-4" :disabled="!canSubmit"><i class="bx bx-save me-2" aria-hidden="true" />{{ saving?'Registrando…':kind==='advance'?'Registro Manual':'Registrar pago' }}</button></div>
      </fieldset></form>
    </div></section>
    <section class="card payments-card" aria-labelledby="payment-history-heading"><div class="card-body">
      <div class="payments-card-heading"><div><h2 id="payment-history-heading"><i class="bx bx-user-check me-2" aria-hidden="true" />Pagos históricos del mes</h2><p>{{ groups.length }} pacientes con pago registrado en {{ monthTitle }}</p></div><strong class="payments-amount">{{ money(historyTotal) }}</strong></div>
      <div class="payments-history-toolbar"><label class="visually-hidden" for="payments-search">Buscar paciente o diagnóstico</label><input id="payments-search" v-model="search" class="form-control" placeholder="Buscar paciente o diagnóstico…" type="search" /><span>{{ paidCount }} sesiones cubiertas</span><div class="d-flex gap-2"><button type="button" class="btn btn-light" :disabled="saving||ledger.loading.value" @click="ledger.load">Actualizar</button><button type="button" class="btn btn-primary" :disabled="!historical.length||!!ledger.loadError.value||ledger.loading.value" @click="exportCsv"><i class="bx bx-download me-1" aria-hidden="true" />Exportar CSV</button></div></div>
      <div class="table-responsive"><table class="table align-middle payments-table"><thead><tr><th scope="col">Paciente</th><th scope="col">Diagnóstico</th><th scope="col">Último pago</th><th scope="col">Sesiones</th><th scope="col">Monto pagado</th><th scope="col" class="text-end">Acciones</th></tr></thead><tbody>
        <tr v-for="group in groups" :key="group.patientId"><td>{{ group.name }} <small v-if="group.archived" class="text-muted">(archivado)</small></td><td>{{ group.diagnosis || '—' }}</td><td>{{ formatDate(group.last,{day:'2-digit',month:'2-digit',year:'numeric'}) }}</td><td>{{ group.sessionCount || '—' }}</td><td class="fw-semibold text-nowrap">{{ money(group.total) }}</td><td class="text-end"><button type="button" class="btn btn-sm btn-light" :aria-label="`Ver pagos de ${group.name}`" @click="detailPatient=group.patientId"><i class="bx bx-show me-1" aria-hidden="true" />Ver detalle</button></td></tr>
        <tr v-if="!groups.length"><td colspan="6" class="text-center text-muted py-4">{{ ledger.loadError.value?'No se pudo cargar el historial.':ledger.loading.value?'Cargando pagos…':'No hay pagos con estos filtros.' }}</td></tr>
      </tbody></table></div>
      <p class="text-muted small mb-0">Incluye los abonos anteriores registrados en Evolución clínica. Los pagos por citas y los registros manuales se muestran según su fecha de recepción.</p>
    </div></section>
    <DentalDialog v-if="detail" :title="`Pagos de ${detail.name}`" @close="detailPatient=null"><p class="text-muted text-capitalize">{{ monthTitle }} · {{ money(detail.total) }}</p><article v-for="entry in detail.rows" :key="entry.id" class="payment-detail"><div class="d-flex justify-content-between gap-3"><strong>{{ concept(entry) }}</strong><strong>{{ money(entry.amountCents) }}</strong></div><p class="text-muted my-2">{{ formatDate(entry.date,{day:'2-digit',month:'2-digit',year:'numeric'}) }} · {{ methodLabel(entry.method) }}</p><p v-if="entry.sessionCount && entry.unitAmountCents" class="text-muted small">{{ entry.sessionCount }} sesiones × {{ money(entry.unitAmountCents) }}</p><p v-if="entry.notes" class="payment-notes">{{ entry.notes }}</p><ul v-if="entry.sessions.length" class="mb-0"><li v-for="session in entry.sessions" :key="session.id">{{ formatDate(session.date,{day:'2-digit',month:'2-digit'}) }} · {{ session.time }} · {{ session.treatment }}</li></ul><small v-else class="text-muted">{{ entry.source==='evolution'?'Abono anterior de evolución clínica.':'Sin citas asociadas.' }}</small></article><div class="text-end mt-3"><button type="button" class="btn btn-light" @click="detailPatient=null">Cerrar</button></div></DentalDialog>
  </div>
</template>

<style scoped>
.payments-page{color:#25334b}.payments-header{display:flex;align-items:center;justify-content:space-between;gap:20px;flex-wrap:wrap;margin-bottom:24px}.payments-eyebrow{font-size:13px;font-weight:700;margin-bottom:18px}.payments-header h1{font-size:30px;font-weight:700;margin:0 0 5px}.payments-header p:last-child{color:#66748e;margin:0;font-size:13px}.payments-month{display:flex;align-items:center;justify-content:space-between;gap:8px;width:224px;min-height:48px;border:1px solid #e9e2dd;border-radius:8px;background:#fff;padding:5px 8px}.payments-month-label{flex:1;text-align:center;white-space:nowrap;font-size:13px;font-weight:600;color:#0c223b}.payments-month-arrow{display:inline-flex;align-items:center;justify-content:center;flex-shrink:0;width:28px;height:36px;border:0;border-radius:5px;background:transparent;color:#0c223b;font-size:19px;cursor:pointer}.payments-month-arrow:hover:not(:disabled){background:#f4f5f9}.payments-month-arrow:focus-visible{outline:2px solid #556ee6;outline-offset:2px}.payments-month-arrow:disabled{opacity:.5;cursor:default}.payments-card{border:1px solid #e9e2dd;border-radius:12px;box-shadow:none;margin-bottom:24px}.payments-card>.card-body{padding:27px}.payments-card-heading{display:flex;justify-content:space-between;align-items:center;gap:20px;margin-bottom:26px}.payments-card-heading h2{font-size:26px;font-weight:700;margin:0 0 6px;color:#26364d}.payments-card-heading p{color:#69758f;margin:0;font-size:13px}.payments-amount{font-size:26px;color:#0c223b;white-space:nowrap}.payments-page .form-label{font-size:13px;font-weight:500}.payment-kind-options{display:grid;grid-template-columns:1fr 1fr;gap:16px}.payment-kind-options label{display:flex;gap:12px;align-items:flex-start;border:1px solid #dce1ef;border-radius:9px;padding:17px;cursor:pointer;margin:0}.payment-kind-options label.active{border:2px solid #6b64cf;background:#f5f4fc;padding:16px;box-shadow:0 0 0 3px #e4e0ff}.payment-kind-options input{margin-top:3px;accent-color:#5c55b3;width:18px;height:18px}.payment-kind-options small,.payment-appointments small{display:block;margin-top:7px;color:#71809b;font-size:12px}.payment-info{background:#f2f8ff;border:1px solid #c8dfff;border-radius:9px;padding:17px;color:#476383;font-size:13px}.payment-summary{display:flex;justify-content:space-between;align-items:center;gap:20px;background:#f7f7fc;border:1px solid #e1e3f3;border-radius:10px;padding:22px 18px;font-size:13px}.payment-summary small{display:block;color:#71809b;margin-bottom:8px}.payment-summary .text-end strong{font-size:24px;white-space:nowrap}.payment-appointments{border:1px solid #e1e6ef;border-radius:8px;max-height:290px;overflow:auto}.payment-appointments label{display:flex;gap:13px;align-items:center;padding:14px;margin:0;border-bottom:1px solid #edf0f6;cursor:pointer;font-size:13px}.payment-appointments label:last-child{border-bottom:0}.payment-appointments label.selected{background:#f3f4ff}.payment-appointments input{accent-color:#5c55b3}.payments-history-toolbar{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:16px;margin:12px 0 24px}.payments-history-toolbar>.form-control{max-width:430px}.payments-history-toolbar>span{font-size:13px}.payments-table th{background:white;border-bottom:1px solid #e9e2dd;color:#4e5d79;font-size:13px;padding:16px}.payments-table td{font-size:13px;padding:17px 16px}.payment-detail{border:1px solid #e2e7f0;border-radius:8px;padding:16px;margin:14px 0;font-size:13px}.payment-notes{white-space:pre-wrap;overflow-wrap:anywhere}.payment-detail li{margin-top:7px;overflow-wrap:anywhere}@media(max-width:767px){.payment-kind-options{grid-template-columns:1fr}.payments-card>.card-body{padding:20px}.payments-card-heading{align-items:flex-start;flex-wrap:wrap}.payments-card-heading h2{font-size:22px}.payments-header h1{font-size:26px}.payment-summary{flex-wrap:wrap}.payments-history-toolbar>.form-control{max-width:none}.payments-month{width:100%;justify-content:space-between}}
</style>
