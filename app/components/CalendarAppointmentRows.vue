<script setup lang="ts">
import type { Appointment } from '~/types/dashboard'
import { appointmentStatuses } from '~/types/dashboard'
import { formatDate } from '~/composables/useDentalDashboard'
import { clockLabel, durationMinutes, endTime } from '~/utils/calendar'
defineProps<{ appointments: Appointment[]; showDate?: boolean }>()
defineEmits<{ select: [id: number] }>()
const { patientName } = useDentalDashboard()
const statusInfo = (appointment: Appointment) => appointmentStatuses.find(item => item.value === appointment.status)!
</script>

<template>
  <div class="month-sessions-list">
    <article v-for="appointment in appointments" :key="appointment.id" class="month-session-row">
      <span class="session-avatar" aria-hidden="true"><i class="bx bx-user" /></span>
      <div class="session-info">
        <strong>{{ patientName(appointment.patientId) }}</strong>
        <small><template v-if="showDate">{{ formatDate(appointment.date, { day:'numeric',month:'short' }) }} · </template>{{ clockLabel(appointment.time) }} – {{ clockLabel(endTime(appointment)) }} · {{ durationMinutes(appointment) }} min</small>
        <small>{{ appointment.dentist }}</small>
        <small v-if="appointment.consultingRoom">{{ appointment.consultingRoom }}</small>
        <small class="session-reason">{{ appointment.treatment }}</small>
      </div>
      <span class="status-pill session-status" :class="statusInfo(appointment).className">{{ statusInfo(appointment).label }}</span>
      <NuxtLink :to="`/patients/${appointment.patientId}`" class="patient-history-link">Historia clínica</NuxtLink>
      <button type="button" class="appointment-detail-link" :aria-label="`Ver cita de ${patientName(appointment.patientId)} a las ${appointment.time}`" @click="$emit('select', appointment.id)">Ver cita</button>
    </article>
    <p v-if="!appointments.length" class="empty-month">No hay citas con estos filtros.</p>
  </div>
</template>
