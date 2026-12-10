<script setup lang="ts">
import { appointmentStatuses } from '~/types/dashboard'
import { formatDate } from '~/composables/useDentalDashboard'
const props = defineProps<{ date?: string }>()
const { appointments, patients, patientName } = useDentalDashboard()
const patientFilter = ref('')
const statusFilter = ref('')
const matches = computed(() => appointments.value.filter(item => (!props.date || item.date === props.date) && (!patientFilter.value || item.patientId === Number(patientFilter.value)) && (!statusFilter.value || item.status === statusFilter.value)).sort((a, b) => `${a.date}${a.time}`.localeCompare(`${b.date}${b.time}`)))
const statusInfo = (value: string) => appointmentStatuses.find(item => item.value === value)!
</script>

<template>
  <div>
    <AppointmentSyncNotice />
    <div class="d-flex gap-3 flex-wrap mb-3">
      <div><label for="list-patient" class="form-label">Paciente</label><select id="list-patient" v-model="patientFilter" class="form-select"><option value="">Todos los pacientes</option><option v-for="patient in patients" :key="patient.id" :value="String(patient.id)">{{ patient.name }}</option></select></div>
      <div><label for="list-status" class="form-label">Estado</label><select id="list-status" v-model="statusFilter" class="form-select"><option value="">Todos los estados</option><option v-for="status in appointmentStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select></div>
    </div>
    <div class="attendance-table-wrap">
      <table class="attendance-table">
        <thead><tr><th>Fecha</th><th>Paciente</th><th>Odontólogo</th><th>Consultorio</th><th>Tratamiento</th><th>Estado</th><th>Hora</th></tr></thead>
        <tbody>
          <tr v-for="item in matches" :key="item.id"><td class="text-nowrap">{{ formatDate(item.date, { day: 'numeric', month: 'short', year: 'numeric' }) }}</td><td class="fw-medium">{{ patientName(item.patientId) }}</td><td>{{ item.dentist }}</td><td>{{ item.consultingRoom || 'Sin asignar' }}</td><td>{{ item.treatment }}</td><td><span class="status-pill" :class="statusInfo(item.status).className">{{ statusInfo(item.status).label }}</span></td><td>{{ item.time }}</td></tr>
          <tr v-if="!matches.length"><td colspan="7" class="text-center py-5 text-muted">No hay citas con estos filtros.</td></tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
