<script setup lang="ts">
useHead({ title: 'Nuevo paciente | CRM Dental' })
</script>

<template>
  <div class="patient-create-page">
    <div class="page-title-box"><h1 class="mb-0 font-size-18">Nuevo paciente</h1></div>
    <div class="row">
      <div class="col-xl-8">
        <section class="card" aria-labelledby="patient-data-title">
          <div class="card-body">
            <h2 id="patient-data-title" class="card-title mb-3">Datos del paciente</h2>
            <PatientForm />
          </div>
        </section>
        <p class="demo-note">Datos de demostración. Los cambios se reinician al recargar.</p>
      </div>
    </div>
  </div>
</template>
