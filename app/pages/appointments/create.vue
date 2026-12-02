<script setup lang="ts">
useHead({ title: 'Nueva cita | CRM Dental' })
</script>

<template>
  <ModulePage title="Nueva cita" description="Selecciona un paciente y un horario disponible.">
    <template #actions><NuxtLink to="/appointments" class="btn btn-light">Volver a citas</NuxtLink></template>
    <div class="module-form"><AppointmentForm /></div>
  </ModulePage>
</template>

<style scoped>
.module-form { max-width: 640px; }
</style>
