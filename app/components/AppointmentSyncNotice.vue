<script setup lang="ts">
import type { Appointment } from '~/types/dashboard'
withDefaults(defineProps<{ showPending?: boolean }>(),{showPending:true})
const {loadError,loading,load,pending,loaded}=useAppointmentStore()
const {patients}=usePatientStore()
const registering=ref<Appointment>()
function registered() {
  pending.value=pending.value.filter(item=>item.id!==registering.value?.id)
  registering.value=undefined
}
</script>
<template>
  <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }} <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="loading" @click="load">Actualizar agenda</button></div>
  <p v-else-if="loading" class="text-muted small" role="status">Cargando citas de Supabase…</p>
  <section v-if="showPending && pending.length" class="alert alert-warning" aria-label="Citas anteriores pendientes de registrar">
    <strong>{{ pending.length }} citas de la agenda temporal pendientes de registrar</strong>
    <p class="small mt-2">Estas citas aún no están guardadas en Supabase. Revísalas y completa el consultorio antes de registrarlas. Permanecen disponibles durante esta sesión.</p>
    <div v-for="item in pending" :key="item.id" class="d-flex gap-3 align-items-center justify-content-between flex-wrap py-2"><span>{{ patients.find(patient=>patient.id===item.patientId)?.name || 'Paciente' }} · {{ item.date }} · {{ item.time }}</span><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="!loaded || loading || !!loadError" @click="registering = { ...item }">Revisar y registrar</button></div>
  </section>
  <DentalDialog v-if="registering" title="Registrar cita de la agenda anterior" @close="registering = undefined"><AppointmentForm :initial-appointment="registering" embedded @saved="registered" @cancel="registering = undefined" /></DentalDialog>
</template>
