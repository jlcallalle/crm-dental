<script setup lang="ts">
import { appointmentStatuses } from '~/types/dashboard'
import type { Appointment, AppointmentStatus } from '~/types/dashboard'
import { patientSessions } from '~/utils/patient-sessions'
import { clockLabel, durationMinutes } from '~/utils/calendar'
import { formatDate } from '~/composables/useDentalDashboard'

const props = defineProps<{patientId:number}>()
const {appointments,loading,loadError,loaded,load} = useAppointmentStore()
const {patients} = usePatientStore()
const status = ref<AppointmentStatus | ''>('')
const showAll = ref(false), printError = ref('')
const selectedId = ref<number | null>(null)
const sessions = computed(()=>patientSessions(appointments.value,props.patientId))
const filtered = computed(()=>patientSessions(appointments.value,props.patientId,status.value))
const visible = computed(()=>showAll.value ? filtered.value : filtered.value.slice(0,5))
const selected = computed(()=>sessions.value.find(item=>item.id === selectedId.value))
const groups = computed(()=>{
  const months = new Map<string,Appointment[]>()
  for (const item of visible.value) {
    const month = item.date.slice(0,7)
    if (!months.has(month)) months.set(month,[])
    months.get(month)!.push(item)
  }
  return [...months].map(([month,items])=>({month,items,title:formatDate(`${month}-01`,{month:'long',year:'numeric'})}))
})
const statusInfo = (value:AppointmentStatus) => appointmentStatuses.find(item=>item.value === value)
const countStatus = (items:Appointment[],value:AppointmentStatus) => items.filter(item=>item.status === value).length
const sessionDate = (date:string) => `${formatDate(date,{weekday:'long'})} ${formatDate(date,{day:'2-digit',month:'2-digit',year:'numeric'})}`
function printSessions() {
  printError.value = ''
  const popup = window.open('','_blank','width=1000,height=800')
  if (!popup) { printError.value = 'Permite abrir la ventana de impresión para guardar el historial como PDF.'; return }
  popup.opener = null
  const escape = (value:unknown) => String(value ?? '').replace(/[&<>"']/g,char=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]!))
  const name = patients.value.find(item=>item.id === props.patientId)?.name ?? 'Paciente'
  const rows = filtered.value.map(item=>`<tr><td>${escape(sessionDate(item.date))}<br>${escape(clockLabel(item.time))}</td><td>${escape(item.treatment)}</td><td>${escape(item.dentist)}</td><td>${escape(item.consultingRoom || 'Sin asignar')}</td><td>${durationMinutes(item)} min</td><td>${escape(statusInfo(item.status)?.label)}</td></tr>`).join('')
  popup.document.write(`<!doctype html><html lang="es"><head><meta charset="utf-8"><title>Historial de sesiones</title><style>body{font:13px Arial,sans-serif;color:#16233a;margin:30px}h1{font-size:24px}table{width:100%;border-collapse:collapse;margin-top:24px}th,td{padding:10px;border:1px solid #ddd;text-align:left;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere}th{background:#f5f6fa}thead{display:table-header-group}tr{break-inside:avoid}@page{size:A4 landscape;margin:12mm}</style></head><body><h1>Historial de sesiones</h1><p>${escape(name)}</p><p>${filtered.value.length} registros · ${escape(status.value ? statusInfo(status.value)?.label : 'Todos los estados')}</p><table><thead><tr><th>Fecha y hora</th><th>Tratamiento</th><th>Odontólogo</th><th>Consultorio</th><th>Duración</th><th>Estado</th></tr></thead><tbody>${rows || '<tr><td colspan="6">Sin sesiones registradas.</td></tr>'}</tbody></table></body></html>`)
  popup.document.close()
  popup.addEventListener('afterprint',()=>popup.close(),{once:true})
  popup.focus(); popup.print()
}
onMounted(()=>{ if (!loading.value) void load() })
</script>

<template>
  <section class="session-history" aria-labelledby="patient-sessions-heading">
    <header class="session-toolbar">
      <h2 id="patient-sessions-heading">{{ showAll ? 'Historial de Sesiones' : 'Sesiones Recientes' }}</h2>
      <div class="session-toolbar-actions">
        <label for="patient-sessions-status" class="visually-hidden">Estado de las sesiones</label><select id="patient-sessions-status" v-model="status" class="form-select form-select-sm" :disabled="loading"><option value="">Todos los estados</option><option v-for="item in appointmentStatuses" :key="item.value" :value="item.value">{{ item.label }}</option></select>
        <button type="button" class="btn btn-sm btn-primary" :disabled="loading || !!loadError || !loaded" @click="printSessions"><i class="bx bx-download me-1" aria-hidden="true" />Imprimir / PDF</button>
        <button type="button" class="btn btn-sm btn-light" :disabled="loading" @click="showAll = !showAll">{{ showAll ? 'Ver recientes' : 'Ver todas' }}</button>
        <button type="button" class="btn btn-sm btn-light" :disabled="loading" aria-label="Actualizar historial de sesiones" @click="load"><i class="bx bx-refresh" aria-hidden="true" /></button>
      </div>
    </header>
    <p v-if="printError" class="alert alert-warning" role="alert">{{ printError }}</p>
    <p v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }}</p>
    <p v-else-if="loading || !loaded" class="session-empty" role="status">Cargando historial de sesiones…</p>
    <template v-else>
      <section v-for="group in groups" :key="group.month" class="session-month-card" :aria-label="group.title">
        <header class="session-month-header">
          <div><h3><i class="bx bx-calendar" aria-hidden="true" />Sesiones</h3>
            <div class="session-counts"><span><i class="bx bx-calendar" aria-hidden="true" />{{ group.items.length }} sesiones</span><span><i class="bx bx-check-circle confirmed" aria-hidden="true" />{{ countStatus(group.items,'confirmada') }} confirmadas</span><span><i class="bx bx-check-double completed" aria-hidden="true" />{{ countStatus(group.items,'asistio') }} completadas</span><span><i class="bx bx-x-circle cancelled" aria-hidden="true" />{{ countStatus(group.items,'cancelada') }} canceladas</span><span><i class="bx bx-error-circle missed" aria-hidden="true" />{{ countStatus(group.items,'no_asistio') }} no asistió</span></div>
          </div>
          <strong class="session-month-title">{{ group.title }}</strong>
        </header>
        <ol class="session-timeline">
          <li v-for="session in group.items" :key="session.id" :class="`session-state-${session.status}`">
            <article class="session-tile">
              <div class="session-tile-content"><div class="session-time"><time :datetime="`${session.date}T${session.time}:00-05:00`">{{ clockLabel(session.time) }}</time><span class="session-state">{{ statusInfo(session.status)?.label || session.status }}</span></div><strong class="session-date">{{ sessionDate(session.date) }}</strong><p>{{ session.treatment }}</p></div>
              <button type="button" class="btn btn-sm btn-light session-view" :aria-label="`Ver sesión del ${sessionDate(session.date)} a las ${clockLabel(session.time)}`" @click="selectedId = session.id"><i class="bx bx-show me-1" aria-hidden="true" />Ver</button>
            </article>
          </li>
        </ol>
      </section>
      <p v-if="!filtered.length" class="session-empty">{{ sessions.length ? 'No hay sesiones con el estado seleccionado.' : 'Este paciente aún no tiene sesiones registradas en la agenda.' }}</p>
      <p v-else-if="!showAll && filtered.length > visible.length" class="text-muted small mt-2">Mostrando las {{ visible.length }} sesiones más recientes de {{ filtered.length }}. Selecciona Ver todas para consultar el historial completo.</p>
    </template>
  </section>
  <DentalDialog v-if="selected" title="Detalle de sesión" @close="selectedId = null">
    <span class="status-pill mb-3" :class="statusInfo(selected.status)?.className">{{ statusInfo(selected.status)?.label }}</span>
    <h3 class="font-size-16 mb-3">{{ selected.treatment }}</h3>
    <dl class="session-detail"><div><dt>Fecha</dt><dd>{{ sessionDate(selected.date) }}</dd></div><div><dt>Hora</dt><dd>{{ clockLabel(selected.time) }}</dd></div><div><dt>Odontólogo</dt><dd>{{ selected.dentist }}</dd></div><div><dt>Consultorio</dt><dd>{{ selected.consultingRoom || 'Sin asignar' }}</dd></div><div><dt>Duración</dt><dd>{{ durationMinutes(selected) }} minutos</dd></div></dl>
    <div class="text-end"><button type="button" class="btn btn-light" @click="selectedId = null">Cerrar</button></div>
  </DentalDialog>
</template>

<style scoped>
.session-history { color:#15243c; }
.session-toolbar { display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;margin-bottom:16px; }
.session-toolbar h2 { font-size:19px;font-weight:700;margin:0;color:#101b31; }
.session-toolbar-actions { display:flex;gap:8px;align-items:center;flex-wrap:wrap; }
.session-toolbar-actions .form-select { width:175px; }
.session-toolbar-actions .btn { white-space:nowrap; }
.session-month-card { background:#fff;border:1px solid #e9e2dd;border-radius:11px;padding:24px;margin-bottom:20px;box-shadow:0 1px 2px #18253d05; }
.session-month-header { display:flex;align-items:center;justify-content:space-between;gap:20px;padding-bottom:22px;border-bottom:1px solid #e9e2dd;margin-bottom:16px; }
.session-month-header h3 { display:flex;align-items:center;gap:10px;font-size:25px;font-weight:700;color:#101b31;margin:0 0 14px; }
.session-month-header h3 i { font-size:24px; }
.session-month-title { text-transform:capitalize;white-space:nowrap;font-size:14px;color:#101b31; }
.session-counts { display:flex;flex-wrap:wrap;gap:10px 16px;font-size:13px;color:#63708b; }
.session-counts span { display:inline-flex;align-items:center;gap:5px; }
.confirmed,.completed { color:#1bb59e; }.cancelled { color:#f34b68; }.missed { color:#ff9d36; }
.session-timeline { list-style:none;margin:0;padding:0; }
.session-timeline li { position:relative;padding-left:30px;margin-bottom:12px; }
.session-timeline li:last-child { margin-bottom:0; }
.session-timeline li::before { content:'';position:absolute;left:0;top:23px;width:11px;height:11px;background:#3475f5;border-radius:50%; }
.session-state-confirmada::before,.session-state-asistio::before { background:#1bb59e!important; }.session-state-cancelada::before { background:#f34b68!important; }.session-state-no_asistio::before { background:#ff9d36!important; }
.session-tile { display:flex;align-items:center;justify-content:space-between;gap:20px;border-radius:10px;background:#f7f8fa;padding:19px; }
.session-tile-content { min-width:0; }.session-time { display:flex;align-items:center;gap:10px;font-size:13px;color:#5c6a84;margin-bottom:10px; }
.session-state { background:#fff;border:1px solid #e5ddd9;border-radius:16px;font-size:12px;line-height:1.4;padding:2px 11px;color:#65728a; }
.session-date { display:block;font-size:14px;color:#101b31;margin-bottom:7px; }.session-tile p { margin:0;font-size:13px;color:#5c6a84;white-space:pre-wrap;overflow-wrap:anywhere; }
.session-view { flex-shrink:0; }.session-empty { background:#fff;border:1px solid #e9e2dd;border-radius:10px;padding:30px;text-align:center;color:#6b7790; }
.session-detail div { display:grid;grid-template-columns:130px 1fr;gap:14px;padding:10px 0;border-bottom:1px solid #edf0f4; }.session-detail dt { font-weight:600; }.session-detail dd { margin:0;overflow-wrap:anywhere; }
@media(max-width:575px) { .session-month-card { padding:17px; }.session-month-header { align-items:flex-start;flex-direction:column;gap:12px; }.session-month-header h3 { font-size:22px; }.session-timeline li { padding-left:22px; }.session-tile { padding:15px;gap:12px; }.session-toolbar-actions { width:100%; }.session-toolbar-actions .form-select { width:100%; }.session-detail div { grid-template-columns:100px 1fr; } }
</style>
