<script setup lang="ts">
import type { Appointment, AppointmentStatus } from '~/types/dashboard'
import { appointmentStatuses } from '~/types/dashboard'
import { consultingRooms } from '~/config/consultingRooms'
import { formatDate } from '~/composables/useDentalDashboard'
import { appointmentConflict, calendarRange, calendarSummary, clockLabel, durationMinutes, endTime, movePeriod, validDate } from '~/utils/calendar'
import type { CalendarView } from '~/utils/calendar'
useHead({ title: 'Agenda / Calendario | CRM Dental' })
const { today, appointments, patientName } = useDentalDashboard()
const agenda = useAppointmentStore()
const statusSaving = ref(false)
const user = useCurrentUser()
const view = ref<CalendarView>('week')
const date = ref(today.value)
const dentist = ref('')
const statusFilter = ref('')
const roomFilter = ref('')
const formOpen = ref(false)
const editing = ref<Appointment>()
const formDate = ref(today.value)
const selectedId = ref<number | null>(null)
const notice = ref('')
const error = ref('')
const selected = computed(() => appointments.value.find(item => item.id === selectedId.value))
const range = computed(() => calendarRange(view.value, validDate(date.value) ? date.value : today.value))
const matches = computed(() => appointments.value.filter(item => (!dentist.value || item.dentist === dentist.value) && (!statusFilter.value || item.status === statusFilter.value) && (!roomFilter.value || (roomFilter.value === '__unassigned__' ? !item.consultingRoom : item.consultingRoom === roomFilter.value))).sort((a,b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)))
const periodAppointments = computed(() => matches.value.filter(item => item.date >= range.value.start && item.date <= range.value.end))
const stats = computed(() => calendarSummary(periodAppointments.value))
const dentists = computed(() => [...new Set([user.value?.name, ...appointments.value.map(item => item.dentist)].filter(Boolean))].sort() as string[])
const roomOptions = computed(() => [...new Set([...consultingRooms, ...appointments.value.map(item => item.consultingRoom).filter((room): room is string => !!room)])].sort((a,b) => a.localeCompare(b, 'es', {numeric:true})))
const statusInfo = (status: AppointmentStatus) => appointmentStatuses.find(item => item.value === status)!
const dayAppointments = (day: string) => matches.value.filter(item => item.date === day)
const weekday = (day: string) => ['DOM','LUN','MAR','MIÉ','JUE','VIE','SÁB'][new Date(`${day}T12:00:00Z`).getUTCDay()]
const themeStatus = (status: AppointmentStatus) => ({ programado:'status-programmed', confirmada:'status-confirmed', asistio:'status-attended', cancelada:'status-cancelled', no_asistio:'status-missed' })[status]
const selectAppointment = (id: number) => { selectedId.value = id; error.value = '' }
const activeDate = computed(() => validDate(date.value) ? date.value : today.value)
const dayNumber = (day: string) => Number(day.slice(-2))
const heading = computed(() => view.value === 'day' ? formatDate(range.value.start,{ weekday:'long',day:'numeric',month:'long',year:'numeric' }) : view.value === 'month' ? formatDate(range.value.start,{month:'long',year:'numeric'}) : `${formatDate(range.value.start,{day:'2-digit',month:'short'})} – ${formatDate(range.value.end,{day:'2-digit',month:'short',year:'numeric'})}`)
const periodName = computed(() => view.value === 'day' ? 'este día' : view.value === 'week' ? 'esta semana' : 'este mes')
const counters = computed(() => [
  { value: stats.value.total, label: `Citas ${periodName.value}`, color:'mint' }, { value:stats.value.minutes,label:'Minutos totales',color:'orange' },
  { value:stats.value.patients,label:'Pacientes únicos',color:'coral' }, { value:stats.value.days,label:'Días con citas',color:'purple' },
  { value:stats.value.confirmed,label:'Confirmadas',color:'green' }, { value:stats.value.scheduled,label:'Programadas',color:'blue' },
  { value:stats.value.cancelled,label:'Canceladas',color:'coral' }, { value:stats.value.missed,label:'No asistió',color:'red' }
])
function navigate(direction: number) { date.value = movePeriod(view.value, validDate(date.value) ? date.value : today.value, direction) }
function openDay(day: string) { date.value = day; view.value = 'day' }
function newAppointment(day = date.value) {
  formDate.value = validDate(day) && day >= today.value ? day : today.value
  editing.value = undefined; selectedId.value = null; formOpen.value = true
}
function editAppointment() {
  if (!selected.value) return
  editing.value = { ...selected.value }; selectedId.value = null; formOpen.value = true
}
function saved(appointment: Appointment) {
  formOpen.value = false; notice.value = editing.value ? 'Cita actualizada.' : 'Cita agregada al calendario.'
  date.value = appointment.date
  if (dentist.value && dentist.value !== appointment.dentist) dentist.value = ''
  if (statusFilter.value && statusFilter.value !== appointment.status) statusFilter.value = ''
  if (roomFilter.value && (roomFilter.value === '__unassigned__' ? !!appointment.consultingRoom : roomFilter.value !== appointment.consultingRoom)) roomFilter.value = ''
}
async function changeStatus(event: Event) {
  if (!selected.value || statusSaving.value) return
  const control = event.target as HTMLSelectElement
  const status = control.value as AppointmentStatus
  error.value = ''
  const candidate = { ...selected.value, status }
  if (appointmentConflict(appointments.value, candidate)) { control.value = selected.value.status; error.value = 'El odontólogo tiene otra cita en ese horario. Reprograma antes de reactivar esta cita.'; return }
  const item = selected.value
  control.value = item.status
  statusSaving.value = true
  try { await agenda.update(item,{status}); notice.value = `Cita ${statusInfo(status).label.toLowerCase()}.` }
  catch(cause) { error.value = appointmentErrorMessage(cause) }
  finally { statusSaving.value = false }
}
</script>

<template>
  <div class="calendar-page">
    <AppointmentSyncNotice />
    <header class="calendar-topbar">
      <div><h1 class="calendar-title">Calendario</h1><p class="calendar-subtitle">Vista {{ view === 'week' ? 'semanal' : view === 'month' ? 'mensual' : 'diaria' }} de tus citas odontológicas</p></div>
      <div class="topbar-actions"><div class="therapist-filter"><label class="visually-hidden" for="calendar-dentist">Filtrar por odontólogo</label><select id="calendar-dentist" v-model="dentist" class="form-select"><option value="">Todos los odontólogos</option><option v-for="person in dentists" :key="person" :value="person">{{ person }}</option></select></div><button type="button" class="btn-session" @click="newAppointment()"><i class="bx bx-plus" aria-hidden="true" />Nueva cita</button></div>
    </header>
    <div v-if="notice" class="dashboard-notice" role="status"><span>{{ notice }}</span><button type="button" aria-label="Cerrar aviso" @click="notice = ''"><i class="bx bx-x" aria-hidden="true" /></button></div>
    <section class="calendar-control-card" aria-label="Controles del calendario">
      <div class="view-toggle" role="group" aria-label="Vista del calendario"><button v-for="item in ([['day','Día'],['week','Semana'],['month','Mes']] as const)" :key="item[0]" type="button" class="view-button" :class="{ active:view === item[0] }" :aria-pressed="view === item[0]" @click="view = item[0]">{{ item[1] }}</button></div>
      <div class="nav-actions"><button type="button" class="nav-button" :aria-label="view === 'week' ? 'Semana anterior' : view === 'month' ? 'Mes anterior' : 'Día anterior'" @click="navigate(-1)"><i class="bx bx-chevron-left" aria-hidden="true" /></button><button type="button" class="nav-button nav-today" @click="date = today">Hoy</button><button type="button" class="nav-button" :aria-label="view === 'week' ? 'Semana siguiente' : view === 'month' ? 'Mes siguiente' : 'Día siguiente'" @click="navigate(1)"><i class="bx bx-chevron-right" aria-hidden="true" /></button></div>
      <h2 class="range-title text-capitalize" aria-live="polite">{{ heading }}</h2>
    </section>
    <div class="calendar-secondary-filters"><div><label for="calendar-date">Ir a una fecha</label><input id="calendar-date" v-model="date" class="form-control" type="date" /></div><div><label for="calendar-status">Estado</label><select id="calendar-status" v-model="statusFilter" class="form-select"><option value="">Todos los estados</option><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select></div><div><label for="calendar-room">Consultorio</label><select id="calendar-room" v-model="roomFilter" class="form-select"><option value="">Todos los consultorios</option><option v-for="room in roomOptions" :key="room" :value="room">{{ room }}</option><option value="__unassigned__">Sin asignar</option></select></div><div class="calendar-color-legend"><span v-for="status in appointmentStatuses" :key="status.value"><i :class="themeStatus(status.value)" />{{ status.label }}</span></div></div>
    <div v-if="view === 'week'" class="calendar-grid-scroll" role="region" aria-label="Citas del período" tabindex="0"><div class="week-layout">
      <section v-for="day in range.days" :key="day" class="week-day-card" :class="{ today:day === today }" :aria-label="formatDate(day,{weekday:'long',day:'numeric',month:'long'})">
        <header class="calendar-week-heading"><button type="button" class="day-header" :aria-label="'Ver día ' + day" @click="openDay(day)"><span>{{ weekday(day) }}</span><strong>{{ dayNumber(day) }}</strong></button><button type="button" class="calendar-add-day" :disabled="day < today" :aria-label="'Nueva cita para ' + day" @click="newAppointment(day)"><i class="bx bx-plus" aria-hidden="true" /></button></header>
        <button v-for="appointment in dayAppointments(day)" :key="appointment.id" class="session-chip" :class="themeStatus(appointment.status)" type="button" @click="selectAppointment(appointment.id)"><strong>{{ clockLabel(appointment.time) }}</strong><span>{{ patientName(appointment.patientId) }}</span><small>{{ appointment.treatment }}</small><small>{{ appointment.dentist }} · {{ durationMinutes(appointment) }} min</small><small v-if="appointment.consultingRoom">{{ appointment.consultingRoom }}</small><span class="visually-hidden">{{ statusInfo(appointment.status).label }}</span></button>
        <button v-if="!dayAppointments(day).length" type="button" class="empty-day empty-action" :disabled="day < today" :aria-label="'Sin citas. Nueva cita para ' + day" @click="newAppointment(day)">Sin citas</button>
      </section>
    </div></div>
    <section v-else-if="view === 'day'" class="day-layout" aria-label="Citas del día"><div class="day-sessions-card"><header class="day-card-heading"><h3 class="text-capitalize">{{ formatDate(activeDate,{weekday:'long',day:'numeric',month:'long'}) }}</h3><button type="button" class="inline-create-button" :disabled="activeDate < today" @click="newAppointment(activeDate)"><i class="bx bx-plus" aria-hidden="true" />Nueva cita</button></header><CalendarAppointmentRows :appointments="periodAppointments" @select="selectAppointment" /></div></section>
    <section v-else class="month-layout" aria-label="Calendario mensual">
      <div class="month-mini-card">
        <header class="mini-calendar-header"><button class="mini-nav" type="button" aria-label="Mes anterior en calendario" @click="navigate(-1)"><i class="bx bx-chevron-left" aria-hidden="true" /></button><strong class="text-capitalize">{{ heading }}</strong><button class="mini-nav" type="button" aria-label="Mes siguiente en calendario" @click="navigate(1)"><i class="bx bx-chevron-right" aria-hidden="true" /></button></header>
        <div class="mini-weekdays"><span v-for="day in ['L','M','X','J','V','S','D']" :key="day">{{ day }}</span></div>
        <div class="mini-grid"><button v-for="day in range.days" :key="day" type="button" class="mini-day" :class="{ muted:day.slice(0,7) !== range.start.slice(0,7), today:day === today, hasSessions:dayAppointments(day).length }" :aria-current="day === today ? 'date' : undefined" :aria-label="'Ver día ' + day + ', ' + dayAppointments(day).length + ' citas'" @click="openDay(day)">{{ dayNumber(day) }}</button></div>
        <p class="calendar-mini-help">Selecciona un día para ver sus citas. Los días con citas se resaltan en verde.</p>
      </div>
      <div class="month-sessions-card"><h3>Citas del mes <span class="calendar-count">{{ periodAppointments.length }}</span></h3><CalendarAppointmentRows :appointments="periodAppointments" show-date @select="selectAppointment" /></div>
    </section>
    <section class="stats-panel" aria-label="Resumen del período"><div v-for="counter in counters" :key="counter.label" class="stat-item"><strong :class="'calendar-number-' + counter.color">{{ counter.value }}</strong><span>{{ counter.label }}</span></div></section>
    <p v-if="agenda.loaded.value && !agenda.loadError.value" class="calendar-storage-note"><i class="bx bx-info-circle" aria-hidden="true" />Citas consultadas en Supabase · Horario de la clínica: Lima, Perú.</p>
    <DentalDialog v-if="formOpen" :title="editing ? 'Editar cita' : 'Nueva cita'" @close="formOpen = false"><AppointmentForm :appointment="editing" :initial-date="formDate" :initial-dentist="dentist || undefined" embedded @saved="saved" @cancel="formOpen = false" /></DentalDialog>
    <DentalDialog v-if="selected" :title="patientName(selected.patientId)" @close="selectedId = null"><div class="calendar-detail"><span class="status-pill" :class="statusInfo(selected.status).className">{{ statusInfo(selected.status).label }}</span><h3>{{ selected.treatment }}</h3><dl><div><dt>Fecha</dt><dd>{{ formatDate(selected.date,{weekday:'long',day:'numeric',month:'long',year:'numeric'}) }}</dd></div><div><dt>Horario</dt><dd>{{ clockLabel(selected.time) }} – {{ clockLabel(endTime(selected)) }} · {{ durationMinutes(selected) }} min</dd></div><div><dt>Odontólogo</dt><dd>{{ selected.dentist }}</dd></div><div><dt>Consultorio</dt><dd>{{ selected.consultingRoom || 'Sin asignar' }}</dd></div></dl><label for="calendar-detail-status" class="form-label">Cambiar estado</label><select id="calendar-detail-status" :disabled="statusSaving" :value="selected.status" class="form-select" @change="changeStatus($event)"><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select><p v-if="error" class="alert alert-danger mt-3" role="alert">{{ error }}</p><div class="dialog-actions mt-4"><NuxtLink :to="`/patients/${selected.patientId}`" class="btn btn-light">Historia clínica</NuxtLink><button class="calendar-new" type="button" @click="editAppointment">Editar / reprogramar</button></div></div></DentalDialog>
  </div>
</template>
