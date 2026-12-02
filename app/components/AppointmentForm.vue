<script setup lang="ts">
const { today, patients, appointments, freeSlots } = useDentalDashboard()
const draft = useState<{ date: string; time: string } | null>('appointment-draft', () => null)
const appointmentForm = reactive({ patientId: '', date: draft.value?.date ?? today.value, time: draft.value?.time ?? freeSlots(today.value)[0] ?? '', dentist: 'Dra. Daniela', treatment: 'Evaluación general' })
draft.value = null
const formError = ref('')
const timeLabel = (time: string) => new Intl.DateTimeFormat('es-PE', { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(new Date(`2000-01-01T${time}:00Z`)).replace(/\s/g, ' ')
function createAppointment() {
  const patientId = Number(appointmentForm.patientId)
  if (!patients.value.some(item => item.id === patientId)) { formError.value = 'Selecciona un paciente.'; return }
  if (appointmentForm.date < today.value || !freeSlots(appointmentForm.date).includes(appointmentForm.time)) {
    formError.value = 'Selecciona una fecha desde hoy y un horario disponible. Las citas duran una hora.'; return
  }
  appointments.value.push({ id: Math.max(0, ...appointments.value.map(item => item.id)) + 1, patientId, date: appointmentForm.date, time: appointmentForm.time, dentist: appointmentForm.dentist, treatment: appointmentForm.treatment, status: 'programado' })
  navigateTo('/appointments')
}
</script>
<template>
<form @submit.prevent="createAppointment"><label for="appointment-patient" class="form-label">Paciente</label><select id="appointment-patient" v-model="appointmentForm.patientId" class="form-select mb-3" required><option value="" disabled>Selecciona un paciente</option><option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">{{ patient.name }}</option></select><div class="row"><div class="col-sm-6"><label for="appointment-date" class="form-label">Fecha</label><input id="appointment-date" v-model="appointmentForm.date" type="date" :min="today" class="form-control mb-3" required /></div><div class="col-sm-6"><label for="appointment-time" class="form-label">Horario disponible</label><select id="appointment-time" v-model="appointmentForm.time" class="form-select mb-3" required><option value="" disabled>Selecciona un horario</option><option v-for="time in freeSlots(appointmentForm.date || today)" :key="time" :value="time">{{ timeLabel(time) }}</option></select></div></div><label for="appointment-dentist" class="form-label">Odontólogo</label><select id="appointment-dentist" v-model="appointmentForm.dentist" class="form-select mb-3"><option>Dra. Daniela</option><option>Dra. Andrea</option></select><label for="appointment-treatment" class="form-label">Tratamiento</label><select id="appointment-treatment" v-model="appointmentForm.treatment" class="form-select mb-3"><option>Evaluación general</option><option>Limpieza dental</option><option>Control de ortodoncia</option><option>Restauración dental</option><option>Consulta dental</option></select><p class="small text-muted">Cada cita ocupa un horario de una hora en la agenda de la clínica.</p><p v-if="formError" class="text-danger" role="alert">{{ formError }}</p><div class="dialog-actions"><button type="button" class="btn btn-light" @click="navigateTo('/appointments')">Cancelar</button><button type="submit" class="btn-session">Guardar cita</button></div></form>
</template>
