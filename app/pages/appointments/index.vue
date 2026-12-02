<script setup lang="ts">
useHead({ title: 'Citas | CRM Dental' })
</script>

<template>
  <ModulePage title="Listado de citas" description="Consulta las citas de la clínica y filtra por paciente o estado.">
    <template #actions><NuxtLink to="/appointments/create" class="btn-session"><i class="bx bx-plus" aria-hidden="true" />Nueva cita</NuxtLink></template>
    <AppointmentList />
  </ModulePage>
</template>
