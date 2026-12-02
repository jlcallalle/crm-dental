<script setup lang="ts">
import { shiftDate } from '~/composables/useDentalDashboard'
useHead({ title: 'Agenda del día | CRM Dental' })
const { today } = useDentalDashboard()
const date = ref(today.value)
</script>

<template>
  <ModulePage title="Agenda del día" description="Revisa las citas para la fecha seleccionada.">
    <template #actions><NuxtLink to="/appointments/create" class="btn-session"><i class="bx bx-plus" aria-hidden="true" />Nueva cita</NuxtLink></template>
    <div class="d-flex align-items-end flex-wrap gap-3 mb-4">
      <div><label for="agenda-date" class="form-label">Fecha de la agenda</label><input id="agenda-date" v-model="date" type="date" class="form-control" required /></div>
      <div class="agenda-nav"><button type="button" aria-label="Día anterior" @click="date = shiftDate(date || today, -1)"><i class="bx bx-chevron-left" aria-hidden="true" /></button><button type="button" @click="date = today">Hoy</button><button type="button" aria-label="Día siguiente" @click="date = shiftDate(date || today, 1)"><i class="bx bx-chevron-right" aria-hidden="true" /></button></div>
    </div>
    <AppointmentList :date="date || today" />
  </ModulePage>
</template>
