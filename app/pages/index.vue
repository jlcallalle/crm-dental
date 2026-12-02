<script setup lang="ts">
import { appointmentStatuses } from '~/types/dashboard'
import type { AppointmentStatus } from '~/types/dashboard'
import { formatDate, shiftDate } from '~/composables/useDentalDashboard'

const { today, patients, appointments, patientName, freeSlots } = useDentalDashboard()
const route = useRoute()
const router = useRouter()
const selectedDate = ref(today.value)
const month = ref(today.value.slice(0, 7))
const patientFilter = ref('')
const statusFilter = ref('')
const ascending = ref(false)
const weekOffset = ref(0)
const slotDay = ref(today.value)
const notice = ref('')
const formError = ref('')
const detailId = ref<number | null>(null)
const appointmentForm = reactive({ patientId: '', date: today.value, time: '16:00', dentist: 'Dra. Daniela', treatment: 'Evaluación general' })
const patientForm = reactive({ name: '', birthday: '' })
const panel = computed(() => typeof route.query.panel === 'string' ? route.query.panel : '')
const agenda = computed(() => appointments.value.filter(item => item.date === selectedDate.value).sort((a, b) => a.time.localeCompare(b.time)))
const activeAgenda = computed(() => agenda.value.filter(item => !['cancelada', 'no_asistio'].includes(item.status)))
const monthAppointments = computed(() => appointments.value.filter(item => item.date.startsWith(month.value)))
const attendance = computed(() => monthAppointments.value.filter(item => (!patientFilter.value || item.patientId === Number(patientFilter.value)) && (!statusFilter.value || item.status === statusFilter.value)).sort((a, b) => (ascending.value ? 1 : -1) * `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)))
const detail = computed(() => appointments.value.find(item => item.id === detailId.value))
const weekDays = computed(() => {
  const day = new Date(`${today.value}T12:00:00Z`).getUTCDay()
  const monday = shiftDate(today.value, -(day === 0 ? 6 : day - 1) + weekOffset.value * 7)
  return Array.from({ length: 6 }, (_, index) => shiftDate(monday, index))
})
const birthdays = computed(() => patients.value.map(patient => {
  const year = Number(today.value.slice(0, 4))
  let date = `${year}${patient.birthday.slice(4)}`
  if (date < today.value) date = `${year + 1}${patient.birthday.slice(4)}`
  return { ...patient, next: date, age: Number(date.slice(0, 4)) - Number(patient.birthday.slice(0, 4)) }
}).sort((a, b) => a.next.localeCompare(b.next)).slice(0, 3))

const statusInfo = (status: AppointmentStatus) => appointmentStatuses.find(item => item.value === status)!
const initials = (name: string) => name.split(' ').map(word => word[0]).slice(0, 2).join('')
const dateLabel = (date: string) => formatDate(date, { weekday: 'long', day: 'numeric', month: 'long' })
const timeLabel = (time: string) => new Intl.DateTimeFormat('es-PE', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(`2000-01-01T${time}:00Z`)).replace(/\s/g, ' ')

function moveMonth(offset: number) {
  const date = new Date(`${month.value}-01T12:00:00Z`)
  date.setUTCMonth(date.getUTCMonth() + offset)
  month.value = date.toISOString().slice(0, 7)
}
function moveWeek(offset: number) {
  weekOffset.value += offset
  slotDay.value = weekDays.value.find(date => date >= today.value) ?? weekDays.value[0]!
}
function openPanel(value: string) {
  formError.value = ''
  detailId.value = null
  router.push({ path: '/', query: { panel: value }, hash: route.hash })
}
function openAppointment(date = selectedDate.value, time = freeSlots(date)[0] ?? '09:00') {
  appointmentForm.date = date
  appointmentForm.time = time
  openPanel('appointment')
}
function closePanel() { router.replace({ path: '/', hash: route.hash }); detailId.value = null; formError.value = '' }
function createPatient() {
  const name = patientForm.name.trim()
  if (name.length < 2) { formError.value = 'Ingresa el nombre completo del paciente.'; return }
  patients.value.push({ id: Math.max(0, ...patients.value.map(item => item.id)) + 1, name, birthday: patientForm.birthday })
  patientForm.name = ''; patientForm.birthday = ''
  notice.value = `${name} se agregó a los pacientes de demostración.`
  closePanel()
}
function createAppointment() {
  const patientId = Number(appointmentForm.patientId)
  if (!patients.value.some(item => item.id === patientId)) { formError.value = 'Selecciona un paciente.'; return }
  if (appointmentForm.date < today.value || !freeSlots(appointmentForm.date).includes(appointmentForm.time)) {
    formError.value = 'Selecciona una fecha desde hoy y un horario disponible. Las citas duran una hora.'; return
  }
  appointments.value.push({ id: Math.max(0, ...appointments.value.map(item => item.id)) + 1, patientId, date: appointmentForm.date, time: appointmentForm.time, dentist: appointmentForm.dentist, treatment: appointmentForm.treatment, status: 'programado' })
  selectedDate.value = appointmentForm.date
  month.value = appointmentForm.date.slice(0, 7)
  notice.value = `Cita creada para ${patientName(patientId)}. Los cambios se mantienen durante esta sesión.`
  closePanel()
}
function changeStatus(id: number, event: Event) {
  const item = appointments.value.find(item => item.id === id)
  const status = (event.target as HTMLSelectElement).value as AppointmentStatus
  if (!item) return
  if (!['cancelada', 'no_asistio'].includes(status) && appointments.value.some(other => other.id !== id && other.date === item.date && other.time === item.time && !['cancelada', 'no_asistio'].includes(other.status))) {
    (event.target as HTMLSelectElement).value = item.status
    notice.value = 'Ese horario ya tiene una cita activa. Selecciona otro horario antes de reactivarla.'
    return
  }
  item.status = status
  notice.value = `Estado de la cita de ${patientName(item.patientId)}: ${statusInfo(status).label}.`
}
</script>

<template>
  <div class="home-page">
    <div class="page-title-box d-flex align-items-center justify-content-between"><h4 class="mb-0 font-size-18">Dashboard</h4><span class="dashboard-breadcrumb">Clínica <i class="bx bx-chevron-right" aria-hidden="true" /> Dashboard</span></div>
    <div class="home-header"><div><h1>Hola, Administrador <span aria-hidden="true">👋</span></h1><p class="text-capitalize">{{ dateLabel(today) }}</p></div><span class="demo-badge"><span /> Vista de demostración</span></div>
    <p class="demo-note">Un resumen de tu clínica dental. Los datos son ficticios y los cambios duran hasta recargar la página.</p>
    <div v-if="notice" class="dashboard-notice" role="status"><span>{{ notice }}</span><button type="button" aria-label="Cerrar aviso" @click="notice = ''"><i class="bx bx-x" aria-hidden="true" /></button></div>
    <div class="metric-grid" aria-label="Resumen del día seleccionado">
      <DashboardMetric :value="agenda.length" label="Citas del día" icon="bx bx-calendar" color="green" />
      <DashboardMetric :value="`${activeAgenda.length} h`" label="Tiempo de atención" icon="bx bx-time-five" color="orange" />
      <DashboardMetric :value="new Set(activeAgenda.map(item => item.patientId)).size" label="Pacientes agendados" icon="bx bx-group" color="red" />
    </div>
    <div class="main-dashboard-grid">
      <section id="agenda" class="home-card today-card" aria-labelledby="agenda-title">
        <div class="agenda-heading"><div class="agenda-title"><h2 id="agenda-title"><i class="bx bx-calendar icon-title" aria-hidden="true" />{{ selectedDate === today ? 'Agenda de hoy' : 'Agenda del día' }}</h2><span class="text-capitalize">{{ dateLabel(selectedDate) }} · {{ agenda.length }} citas</span></div><div class="agenda-actions"><div class="agenda-nav"><button type="button" aria-label="Día anterior" @click="selectedDate = shiftDate(selectedDate, -1)"><i class="bx bx-chevron-left" aria-hidden="true" /></button><button type="button" @click="selectedDate = today">Hoy</button><button type="button" aria-label="Día siguiente" @click="selectedDate = shiftDate(selectedDate, 1)"><i class="bx bx-chevron-right" aria-hidden="true" /></button></div><button type="button" class="btn-session" @click="openAppointment()"><i class="bx bx-plus" aria-hidden="true" />Nueva cita</button></div></div>
        <div class="today-list">
          <article v-for="item in agenda" :key="item.id" class="today-item">
            <div class="today-patient"><span class="patient-avatar">{{ initials(patientName(item.patientId)) }}</span><div class="today-patient-info"><strong>{{ patientName(item.patientId) }}</strong><span><i class="bx bx-time-five" aria-hidden="true" />{{ timeLabel(item.time) }} · 1 hora</span></div></div>
            <div class="today-actions"><span class="reason-tag therapist-tag"><i class="bx bx-user-check" aria-hidden="true" /> {{ item.dentist }}</span><span class="reason-tag" :title="item.treatment">{{ item.treatment }}</span><select :value="item.status" class="status-pill status-select" :class="statusInfo(item.status).className" :aria-label="`Estado de la cita de ${patientName(item.patientId)}`" @change="changeStatus(item.id, $event)"><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select><button type="button" class="today-icon-button" :aria-label="`Ver cita de ${patientName(item.patientId)}`" @click="detailId = item.id"><i class="bx bx-chevron-right" aria-hidden="true" /></button></div>
          </article>
          <div v-if="!agenda.length" class="empty-state"><i class="bx bx-calendar-check" aria-hidden="true" /><strong>No hay citas para este día</strong><span>Selecciona otro día o agenda una nueva cita.</span></div>
        </div>
      </section>
      <aside class="side-stack">
        <section class="home-card"><h2>Acciones rápidas</h2><div class="quick-grid"><button class="quick-action quick-green" type="button" @click="openPanel('patient')"><i class="bx bx-user-plus" aria-hidden="true" /><span>Nuevo paciente</span></button><button class="quick-action quick-orange" type="button" @click="openAppointment()"><i class="bx bx-calendar-plus" aria-hidden="true" /><span>Nueva cita</span></button><a class="quick-action quick-purple" href="#attendance"><i class="bx bx-clipboard" aria-hidden="true" /><span>Ver citas</span></a><button class="quick-action quick-muted" type="button" @click="openPanel('patients')"><i class="bx bx-group" aria-hidden="true" /><span>Mis pacientes</span></button></div></section>
        <section class="home-card reminders-card"><div class="reminder-heading"><h2><i class="bx bx-gift" aria-hidden="true" />Cumpleaños próximos</h2><span>{{ birthdays.length }}</span></div><div v-for="patient in birthdays" :key="patient.id" class="reminder-item" :class="{ 'birthday-today': patient.next === today }"><i class="bx bx-gift" aria-hidden="true" /><div><strong>{{ patient.name }}</strong><span>{{ formatDate(patient.next, { day: 'numeric', month: 'long' }) }} · {{ patient.age }} años</span></div></div></section>
        <section class="home-card free-slots-card" aria-labelledby="slots-title"><div class="free-slots-heading"><h2 id="slots-title"><i class="bx bx-time-five" aria-hidden="true" />Horarios libres</h2><div class="free-week-nav"><button type="button" :disabled="weekOffset === 0" aria-label="Semana anterior" @click="moveWeek(-1)"><i class="bx bx-chevron-left" aria-hidden="true" /></button><span>{{ formatDate(weekDays[0]!, { day: 'numeric', month: 'short' }) }} – {{ formatDate(weekDays[5]!, { day: 'numeric', month: 'short' }) }}</span><button type="button" aria-label="Semana siguiente" @click="moveWeek(1)"><i class="bx bx-chevron-right" aria-hidden="true" /></button></div></div>
          <div class="free-day-tabs" aria-label="Seleccionar día"><button v-for="day in weekDays" :key="day" type="button" class="free-day-tab" :class="{ active: slotDay === day }" :aria-pressed="slotDay === day" :disabled="day < today" @click="slotDay = day"><span>{{ formatDate(day, { weekday: 'short' }) }}</span><strong>{{ Number(day.slice(-2)) }}</strong><small>{{ day < today ? '–' : freeSlots(day).length }}</small></button></div>
          <div class="free-slot-grid"><button v-for="time in freeSlots(slotDay)" :key="time" type="button" class="free-slot" @click="openAppointment(slotDay, time)">{{ timeLabel(time) }}</button></div><p v-if="!freeSlots(slotDay).length" class="free-slots-empty">No hay horarios disponibles este día.</p><small class="free-slots-note">Lun–sáb · 9:00–20:00 · Citas de 1 h · Pausa de 12:00–14:00. Selecciona un horario para agendar.</small>
        </section>
      </aside>
    </div>
    <section id="attendance" class="home-card attendance-card" aria-labelledby="attendance-title"><div class="attendance-header"><div><h2 id="attendance-title"><i class="bx bx-calendar-week" aria-hidden="true" />Asistencia del mes · {{ formatDate(`${month}-01`, { month: 'long', year: 'numeric' }) }}</h2><div class="attendance-summary"><span>{{ attendance.length }} citas</span><span>{{ new Set(attendance.map(item => item.patientId)).size }} pacientes</span><span><i class="bx bx-check-circle text-success" aria-hidden="true" />{{ attendance.filter(item => item.status === 'asistio').length }} completadas</span><span><i class="bx bx-x-circle text-danger" aria-hidden="true" />{{ attendance.filter(item => item.status === 'cancelada').length }} canceladas</span></div></div><div class="attendance-controls"><select v-model="patientFilter" class="attendance-filter" aria-label="Filtrar por paciente"><option value="">Todos los pacientes</option><option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">{{ patient.name }}</option></select><select v-model="statusFilter" class="attendance-filter" aria-label="Filtrar por estado"><option value="">Todos los estados</option><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select><div class="month-nav"><button type="button" aria-label="Mes anterior" @click="moveMonth(-1)"><i class="bx bx-chevron-left" aria-hidden="true" /></button><button type="button" aria-label="Mes siguiente" @click="moveMonth(1)"><i class="bx bx-chevron-right" aria-hidden="true" /></button></div></div></div>
      <div class="attendance-table-wrap"><table class="attendance-table"><caption class="visually-hidden">Citas del mes y su estado de asistencia</caption><thead><tr><th :aria-sort="ascending ? 'ascending' : 'descending'"><button class="attendance-sort-button" type="button" @click="ascending = !ascending">Fecha <i :class="ascending ? 'bx bx-sort-up' : 'bx bx-sort-down'" aria-hidden="true" /></button></th><th>Paciente</th><th>Tratamiento</th><th>Estado</th><th class="text-end">Hora</th></tr></thead><tbody><tr v-for="item in attendance" :key="item.id"><td>{{ formatDate(item.date, { weekday: 'short', day: 'numeric' }) }}</td><td class="fw-medium">{{ patientName(item.patientId) }}</td><td>{{ item.treatment }}</td><td><span class="status-pill" :class="statusInfo(item.status).className">{{ statusInfo(item.status).label }}</span></td><td class="text-end text-nowrap">{{ timeLabel(item.time) }}</td></tr><tr v-if="!attendance.length"><td colspan="5"><div class="attendance-empty"><i class="bx bx-calendar" aria-hidden="true" /><p>No hay citas con estos filtros</p><span>Prueba otro paciente, estado o mes.</span></div></td></tr></tbody></table></div>
    </section>

    <DentalDialog v-if="panel === 'patient'" title="Nuevo paciente" @close="closePanel()"><p class="text-muted">Agrega un paciente a esta demostración.</p><form @submit.prevent="createPatient"><label class="form-label" for="patient-name">Nombre completo</label><input id="patient-name" v-model="patientForm.name" class="form-control mb-3" required minlength="2" maxlength="100" autocomplete="name" /><label class="form-label" for="birthday">Fecha de nacimiento</label><input id="birthday" v-model="patientForm.birthday" type="date" class="form-control mb-3" required :max="today" /><p v-if="formError" class="text-danger" role="alert">{{ formError }}</p><div class="dialog-actions"><button type="button" class="btn btn-light" @click="closePanel()">Cancelar</button><button type="submit" class="btn-session">Guardar paciente</button></div></form></DentalDialog>
    <DentalDialog v-else-if="panel === 'patients'" title="Pacientes" @close="closePanel()"><p class="text-muted">{{ patients.length }} pacientes de demostración</p><ul class="patient-directory list-unstyled"><li v-for="patient in patients" :key="patient.id"><span class="patient-avatar">{{ initials(patient.name) }}</span><strong>{{ patient.name }}</strong></li></ul><button type="button" class="btn-session" @click="openPanel('patient')"><i class="bx bx-plus" aria-hidden="true" />Nuevo paciente</button></DentalDialog>
    <DentalDialog v-else-if="panel === 'appointment'" title="Nueva cita" @close="closePanel()"><form @submit.prevent="createAppointment"><label for="appointment-patient" class="form-label">Paciente</label><select id="appointment-patient" v-model="appointmentForm.patientId" class="form-select mb-3" required><option value="" disabled>Selecciona un paciente</option><option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">{{ patient.name }}</option></select><div class="row"><div class="col-sm-6"><label for="appointment-date" class="form-label">Fecha</label><input id="appointment-date" v-model="appointmentForm.date" type="date" :min="today" class="form-control mb-3" required /></div><div class="col-sm-6"><label for="appointment-time" class="form-label">Horario disponible</label><select id="appointment-time" v-model="appointmentForm.time" class="form-select mb-3" required><option value="" disabled>Selecciona un horario</option><option v-for="time in freeSlots(appointmentForm.date || today)" :key="time" :value="time">{{ timeLabel(time) }}</option></select></div></div><label for="appointment-dentist" class="form-label">Odontólogo</label><select id="appointment-dentist" v-model="appointmentForm.dentist" class="form-select mb-3"><option>Dra. Daniela</option><option>Dra. Andrea</option></select><label for="appointment-treatment" class="form-label">Tratamiento</label><select id="appointment-treatment" v-model="appointmentForm.treatment" class="form-select mb-3"><option>Evaluación general</option><option>Limpieza dental</option><option>Control de ortodoncia</option><option>Restauración dental</option><option>Consulta dental</option></select><p class="small text-muted">Cada cita ocupa un horario de una hora en la agenda de la clínica.</p><p v-if="formError" class="text-danger" role="alert">{{ formError }}</p><div class="dialog-actions"><button type="button" class="btn btn-light" @click="closePanel()">Cancelar</button><button type="submit" class="btn-session">Guardar cita</button></div></form></DentalDialog>
    <DentalDialog v-else-if="detail" :title="`Cita de ${patientName(detail.patientId)}`" @close="detailId = null"><dl class="appointment-detail"><dt>Fecha</dt><dd>{{ dateLabel(detail.date) }}</dd><dt>Hora</dt><dd>{{ timeLabel(detail.time) }} · 1 hora</dd><dt>Odontólogo</dt><dd>{{ detail.dentist }}</dd><dt>Tratamiento</dt><dd>{{ detail.treatment }}</dd><dt>Estado</dt><dd><span class="status-pill" :class="statusInfo(detail.status).className">{{ statusInfo(detail.status).label }}</span></dd></dl></DentalDialog>
  </div>
</template>
