<script setup lang="ts">
import type { Appointment, AppointmentStatus } from '~/types/dashboard'
import { appointmentStatuses } from '~/types/dashboard'
import { availableTimes, clockLabel, occupiesSlot, validDate } from '~/utils/calendar'
import { consultingRooms } from '~/config/consultingRooms'
const props = defineProps<{ appointment?: Appointment; initialAppointment?: Appointment; initialDate?: string; initialDentist?: string; embedded?: boolean }>()
const emit = defineEmits<{ saved: [appointment: Appointment]; cancel: [] }>()
const { today, patients, appointments } = useDentalDashboard()
const agenda = useAppointmentStore()
const saving = ref(false)
const user = useCurrentUser()
const draft = useState<{ date: string; time: string } | null>('appointment-draft', () => null)
const initial = props.appointment ?? props.initialAppointment
const appointmentForm = reactive({ patientId: String(initial?.patientId ?? ''), date: initial?.date ?? props.initialDate ?? (!props.embedded ? draft.value?.date : undefined) ?? today.value,
  time: initial?.time ?? (!props.embedded ? draft.value?.time : undefined) ?? '', dentist: initial?.dentist ?? props.initialDentist ?? user.value?.name ?? '',
  consultingRoom: initial?.consultingRoom ?? '',
  treatment: initial?.treatment ?? 'Evaluación general', duration: initial?.duration ?? 60, status: initial?.status ?? 'programado' as AppointmentStatus })
if (!props.embedded) draft.value = null
const formError = ref('')
const dentists = computed(() => [...new Set([user.value?.name, ...appointments.value.map(item => item.dentist)].filter(Boolean))] as string[])
const roomOptions = computed(() => [...new Set([...consultingRooms, ...appointments.value.map(item => item.consultingRoom).filter((room): room is string => !!room)])])
const times = computed(() => availableTimes(appointments.value, appointmentForm.date, appointmentForm.dentist, appointmentForm.duration, props.appointment?.id))
const originalSchedule = computed(() => !!props.appointment && appointmentForm.date === props.appointment.date && appointmentForm.time === props.appointment.time && appointmentForm.duration === (props.appointment.duration ?? 60) && appointmentForm.dentist.trim() === props.appointment.dentist)
const timeOptions = computed(() => [...new Set([...times.value, ...(originalSchedule.value || !occupiesSlot(appointmentForm.status) ? [appointmentForm.time].filter(Boolean) : [])])].sort())
if (!appointmentForm.time) appointmentForm.time = times.value[0] ?? ''
async function createAppointment() {
  if (saving.value) return
  formError.value = ''
  if (!agenda.loaded.value || agenda.loadError.value || agenda.loading.value) { formError.value = 'Actualiza la agenda antes de guardar la cita.'; return }
  const patientId = Number(appointmentForm.patientId), dentist = appointmentForm.dentist.trim(), treatment = appointmentForm.treatment.trim()
  if (!patients.value.some(item => item.id === patientId)) { formError.value = 'Selecciona un paciente registrado.'; return }
  if (!dentist || !treatment) { formError.value = 'Completa el odontólogo y el tratamiento.'; return }
  if (!roomOptions.value.includes(appointmentForm.consultingRoom)) { formError.value = 'Selecciona un consultorio.'; return }
  if (!validDate(appointmentForm.date) || !appointmentForm.time) { formError.value = 'Indica una fecha y una hora válidas.'; return }
  if (appointmentForm.date < today.value && !originalSchedule.value) { formError.value = 'Las citas nuevas y reprogramadas deben tener una fecha desde hoy.'; return }
  if (![15,30,45,60,90,120].includes(appointmentForm.duration)) { formError.value = 'Selecciona una duración válida.'; return }
  // Even historical sessions must be conflict-free when a cancelled slot is reactivated.
  if (occupiesSlot(appointmentForm.status) && !times.value.includes(appointmentForm.time)) { formError.value = 'El odontólogo no tiene disponible este horario para la duración seleccionada.'; return }
  const input = { patientId, dentist, treatment,
    date: appointmentForm.date, time: appointmentForm.time, duration: appointmentForm.duration, status: appointmentForm.status, consultingRoom: appointmentForm.consultingRoom }
  saving.value = true
  try {
    const saved = props.appointment ? await agenda.update(props.appointment,input) : await agenda.create(input)
    emit('saved', saved)
    if (!props.embedded) await navigateTo('/appointments')
  } catch (cause) { formError.value = appointmentErrorMessage(cause) }
  finally { saving.value = false }
}
function cancel() { if (props.embedded) emit('cancel'); else navigateTo('/appointments') }
</script>
<template>
  <form @submit.prevent="createAppointment">
    <AppointmentSyncNotice :show-pending="false" />
    <fieldset :disabled="saving">
    <label for="appointment-patient" class="form-label">Paciente</label><select id="appointment-patient" v-model="appointmentForm.patientId" class="form-select mb-3" required><option value="" disabled>Selecciona un paciente</option><option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">{{ patient.name }}</option></select>
    <p v-if="!patients.length" class="alert alert-info">Registra un paciente antes de crear una cita. <NuxtLink to="/patients/create">Nuevo paciente</NuxtLink></p>
    <label for="appointment-dentist" class="form-label">Odontólogo responsable</label><input id="appointment-dentist" v-model="appointmentForm.dentist" class="form-control mb-3" list="appointment-dentists" required maxlength="150" placeholder="Nombre del odontólogo" /><datalist id="appointment-dentists"><option v-for="dentist in dentists" :key="dentist" :value="dentist" /></datalist>
    <label for="appointment-room" class="form-label">Consultorio</label><select id="appointment-room" v-model="appointmentForm.consultingRoom" class="form-select mb-3" required><option value="" disabled>Selecciona un consultorio</option><option v-for="room in roomOptions" :key="room" :value="room">{{ room }}</option></select>
    <div class="row"><div class="col-sm-6"><label for="appointment-date" class="form-label">Fecha</label><input id="appointment-date" v-model="appointmentForm.date" type="date" :min="props.appointment ? undefined : today" class="form-control mb-3" required /></div><div class="col-sm-6"><label for="appointment-duration" class="form-label">Duración</label><select id="appointment-duration" v-model.number="appointmentForm.duration" class="form-select mb-3"><option v-for="minutes in [15,30,45,60,90,120]" :key="minutes" :value="minutes">{{ minutes }} minutos</option></select></div></div>
    <label for="appointment-time" class="form-label">Horario disponible</label><select id="appointment-time" v-model="appointmentForm.time" class="form-select mb-3" required><option value="" disabled>Selecciona un horario</option><option v-for="time in timeOptions" :key="time" :value="time">{{ clockLabel(time) }}</option></select>
    <p v-if="!timeOptions.length" class="text-muted small">No hay horarios disponibles para esta fecha, odontólogo y duración.</p>
    <label for="appointment-treatment" class="form-label">Tratamiento / motivo de consulta</label><input id="appointment-treatment" v-model="appointmentForm.treatment" class="form-control mb-3" list="appointment-treatments" required maxlength="250" /><datalist id="appointment-treatments"><option v-for="name in ['Evaluación general','Limpieza dental','Control de ortodoncia','Restauración dental','Consulta dental']" :key="name" :value="name" /></datalist>
    <label for="appointment-status" class="form-label">Estado</label><select id="appointment-status" v-model="appointmentForm.status" class="form-select mb-3"><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select>
    <p class="small text-muted">Lunes a sábado, 9:00–20:00 · pausa de 12:00–14:00. Se validan cruces por odontólogo y duración.</p>
    <p v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</p><div class="dialog-actions"><button type="button" class="btn btn-light" @click="cancel">Cancelar</button><button type="submit" class="btn-session" :disabled="!patients.length || !agenda.loaded.value || !!agenda.loadError.value || agenda.loading.value">{{ saving ? 'Guardando…' : appointment ? 'Guardar cambios' : 'Guardar cita' }}</button></div>
    </fieldset>
  </form>
</template>
