<script setup lang="ts">
import { appointmentStatuses } from '~/types/dashboard'
import type { Appointment, AppointmentStatus } from '~/types/dashboard'
import { formatDate } from '~/composables/useDentalDashboard'
const props = defineProps<{ date?: string }>()
const { appointments, patients, patientName } = useDentalDashboard()
const patientFilter = ref('')
const statusFilter = ref('')
const matches = computed(() => appointments.value.filter(item => (!props.date || item.date === props.date) && (!patientFilter.value || item.patientId === Number(patientFilter.value)) && (!statusFilter.value || item.status === statusFilter.value)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)))
const statusInfo = (value: string) => appointmentStatuses.find(item => item.value === value)!
const agenda = useAppointmentStore()
const saving = ref(false), deleting = ref(false)
const editing = ref<Appointment>(), pendingDelete = ref<Appointment>()
const error = ref(''), deleteError = ref(''), notice = ref('')
const busy = computed(()=>saving.value || deleting.value || agenda.loading.value || !agenda.loaded.value || !!agenda.loadError.value)
async function changeStatus(item:Appointment,event:Event) {
  const control = event.target as HTMLSelectElement, status = control.value as AppointmentStatus
  control.value = item.status
  if (busy.value || status === item.status) return
  saving.value = true; error.value = ''; notice.value = ''
  try { await agenda.update(item,{status}); notice.value = `Cita actualizada: ${statusInfo(status).label}.` }
  catch(cause) { error.value = appointmentErrorMessage(cause) }
  finally { saving.value = false }
}
function edit(item:Appointment) {
  if (busy.value) return
  editing.value = {...item}
}
function confirmDelete(item:Appointment) {
  if (busy.value) return
  pendingDelete.value = {...item}; deleteError.value = ''
}
async function remove() {
  if (!pendingDelete.value || busy.value) return
  deleting.value = true; deleteError.value = ''; notice.value = ''
  try { await agenda.remove(pendingDelete.value); pendingDelete.value = undefined; notice.value = 'Cita eliminada correctamente.' }
  catch(cause) { deleteError.value = appointmentErrorMessage(cause) }
  finally { deleting.value = false }
}
function saved() { editing.value = undefined; notice.value = 'Cita actualizada correctamente.'; error.value = '' }
</script>

<template>
  <div>
    <AppointmentSyncNotice />
    <p v-if="notice" class="alert alert-success" role="status">{{ notice }}</p>
    <div v-if="error" class="alert alert-danger" role="alert">{{ error }} <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="busy" @click="agenda.load()">Actualizar lista</button></div>
    <div class="d-flex gap-3 flex-wrap mb-3">
      <div><label for="list-patient" class="form-label">Paciente</label><select id="list-patient" v-model="patientFilter" class="form-select"><option value="">Todos los pacientes</option><option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">{{ patient.name }}</option></select></div>
      <div><label for="list-status" class="form-label">Estado</label><select id="list-status" v-model="statusFilter" class="form-select"><option value="">Todos los estados</option><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select></div>
      <button type="button" class="btn btn-light align-self-end" :disabled="saving || deleting || agenda.loading.value" @click="agenda.load()"><i class="bx bx-refresh me-1" aria-hidden="true" />Actualizar lista</button>
    </div>
    <div class="attendance-table-wrap">
      <table class="attendance-table">
        <thead><tr><th>Fecha</th><th>Paciente</th><th>Odontólogo</th><th>Consultorio</th><th>Tratamiento</th><th>Hora</th><th class="text-end">Acciones</th></tr></thead>
        <tbody>
          <tr v-for="item in matches" :key="item.id"><td class="text-nowrap">{{ formatDate(item.date, { day: 'numeric', month: 'short', year: 'numeric' }) }}</td><td class="fw-medium">{{ patientName(item.patientId) }}</td><td>{{ item.dentist }}</td><td>{{ item.consultingRoom || 'Sin asignar' }}</td><td>{{ item.treatment }}</td><td>{{ item.time }}</td><td><div class="appointment-row-actions"><select class="form-select form-select-sm" :value="item.status" :disabled="busy" :aria-label="`Estado de cita de ${patientName(item.patientId)} del ${item.date} a las ${item.time}`" @change="changeStatus(item,$event)"><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select><button type="button" class="btn btn-sm btn-light" :disabled="busy" :aria-label="`Ver o editar cita de ${patientName(item.patientId)} del ${item.date} a las ${item.time}`" @click="edit(item)">Ver / Editar</button><button type="button" class="btn btn-sm btn-outline-danger" :disabled="busy" :aria-label="`Eliminar cita de ${patientName(item.patientId)} del ${item.date} a las ${item.time}`" @click="confirmDelete(item)"><i class="bx bx-trash me-1" aria-hidden="true" />Eliminar</button></div></td></tr>
          <tr v-if="!matches.length"><td colspan="7" class="text-center py-5 text-muted">No hay citas con estos filtros.</td></tr>
        </tbody>
      </table>
    </div>
    <DentalDialog v-if="editing" title="Ver / Editar cita" @close="editing = undefined"><AppointmentForm :appointment="editing" embedded @saved="saved" @cancel="editing = undefined" /></DentalDialog>
    <DentalDialog v-if="pendingDelete" title="Eliminar cita" @close="!deleting && (pendingDelete = undefined)"><p>¿Deseas eliminar la cita de <strong>{{ patientName(pendingDelete.patientId) }}</strong> del <strong>{{ formatDate(pendingDelete.date,{day:'2-digit',month:'2-digit',year:'numeric'}) }}</strong> a las <strong>{{ pendingDelete.time }}</strong>?</p><p class="text-muted">La cita se eliminará permanentemente de la agenda y del historial de sesiones del paciente.</p><p v-if="deleteError" class="alert alert-danger" role="alert">{{ deleteError }}</p><div class="d-flex justify-content-end gap-2"><button type="button" class="btn btn-light" :disabled="deleting" @click="pendingDelete = undefined">Cancelar</button><button type="button" class="btn btn-danger" :disabled="deleting" @click="remove">{{ deleting ? 'Eliminando…' : 'Eliminar cita' }}</button></div></DentalDialog>
  </div>
</template>

<style scoped>
.appointment-row-actions { display:flex;gap:8px;align-items:center;justify-content:flex-end;white-space:nowrap; }
.appointment-row-actions .form-select { width:140px;min-width:140px; }
.appointment-row-actions .btn { flex-shrink:0; }
</style>
