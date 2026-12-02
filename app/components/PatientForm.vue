<script setup lang="ts">
import { patientStatuses } from '~/types/dashboard'
import type { PatientStatus } from '~/types/dashboard'
const { today, patients } = useDentalDashboard()
const patientForm = reactive({
  name: '', birthday: '', dni: '', phone: '', email: '', status: 'consulta' as PatientStatus,
  address: '', referralSource: 'unspecified', diagnosis: '', diagnosisDetail: '',
  history: '', occupation: '', painScore: 0
})
const formError = ref('')
function createPatient() {
  formError.value = ''
  const name = patientForm.name.trim()
  if (name.length < 2) { formError.value = 'Ingresa el nombre completo del paciente.'; return }
  const dni = patientForm.dni.trim()
  if (dni && !/^\d{8}$/.test(dni)) { formError.value = 'El DNI debe tener 8 dígitos.'; return }
  if (dni && patients.value.some(patient => patient.dni === dni)) { formError.value = 'Ya existe un paciente con ese DNI.'; return }
  if (!patientForm.birthday || patientForm.birthday > today.value) { formError.value = 'Ingresa una fecha de nacimiento válida.'; return }
  patients.value.push({
    ...patientForm, name, dni,
    phone: patientForm.phone.trim(), email: patientForm.email.trim(),
    diagnosis: patientForm.diagnosis.trim(),
    createdAt: today.value,
    id: Math.max(0, ...patients.value.map(item => item.id)) + 1
  })
  navigateTo('/patients')
}
</script>

<template>
  <form @submit.prevent="createPatient">
    <div class="mb-3">
      <label class="form-label" for="patient-name">Nombre completo <span class="text-danger" aria-hidden="true">*</span></label>
      <input id="patient-name" v-model="patientForm.name" class="form-control" required minlength="2" maxlength="100" autocomplete="name" />
    </div>
    <div class="row">
      <div class="col-md-6 mb-3">
        <label class="form-label" for="patient-dni">DNI</label>
        <div class="input-group">
          <input id="patient-dni" v-model="patientForm.dni" class="form-control" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" aria-describedby="dni-help" />
          <button class="btn btn-outline-secondary" type="button" disabled title="Consulta de DNI pendiente de integración">Buscar</button>
        </div>
        <small id="dni-help" class="text-muted">8 dígitos. La búsqueda automática aún no está disponible.</small>
      </div>
      <div class="col-md-6 mb-3">
        <label class="form-label" for="patient-phone">Celular</label>
        <input id="patient-phone" v-model="patientForm.phone" class="form-control" type="tel" autocomplete="tel" maxlength="20" />
      </div>
    </div>
    <div class="mb-3">
      <label class="form-label" for="patient-email">Correo</label>
      <input id="patient-email" v-model="patientForm.email" class="form-control" type="email" autocomplete="email" maxlength="150" />
    </div>
    <div class="mb-3">
      <label class="form-label" for="birthday">Fecha de nacimiento <span class="text-danger" aria-hidden="true">*</span></label>
      <input id="birthday" v-model="patientForm.birthday" class="form-control" type="date" required :max="today" />
    </div>
    <div class="mb-3">
      <label class="form-label" for="patient-status">Estado</label>
      <select id="patient-status" v-model="patientForm.status" class="form-select">
        <option v-for="status in patientStatuses" :key="status.value" :value="status.value">{{ status.label }}</option>
      </select>
    </div>
    <div class="mb-3">
      <label class="form-label" for="patient-address">Dirección</label>
      <input id="patient-address" v-model="patientForm.address" class="form-control" autocomplete="street-address" maxlength="250" />
    </div>
    <div class="mb-3">
      <label for="referralSource" class="form-label">¿Cómo nos conoció?</label>
      <select id="referralSource" v-model="patientForm.referralSource" class="form-select" aria-describedby="referral-help">
        <option value="unspecified">No especificado</option><option value="website">Página web</option>
        <option value="google">Google</option><option value="ai">ChatGPT - Gemini</option>
        <option value="recommendation">Recomendación</option><option value="other">Otro</option>
      </select>
      <small id="referral-help" class="text-muted">Selecciona un solo origen, según lo que indique el paciente.</small>
    </div>
    <div class="mb-3">
      <label for="diagnosis" class="form-label">Diagnóstico</label>
      <textarea id="diagnosis" v-model="patientForm.diagnosis" class="form-control" rows="2" maxlength="250" placeholder="Nombre de la patología" aria-describedby="diagnosis-help" />
      <small id="diagnosis-help" class="text-muted">Registra aquí solo la patología. Usa el campo siguiente para la descripción.</small>
    </div>
    <div class="mb-3">
      <label for="diagnosis-detail" class="form-label">Detalle de diagnóstico</label>
      <textarea id="diagnosis-detail" v-model="patientForm.diagnosisDetail" class="form-control" rows="4" maxlength="3000" placeholder="Descripción y observaciones del diagnóstico (opcional)" />
    </div>
    <div class="mb-3">
      <label for="patient-history" class="form-label">Antecedentes</label>
      <textarea id="patient-history" v-model="patientForm.history" class="form-control" rows="3" maxlength="3000" />
    </div>
    <div class="mb-3">
      <label for="patient-occupation" class="form-label">Ocupación</label>
      <input id="patient-occupation" v-model="patientForm.occupation" class="form-control" maxlength="100" />
    </div>
    <div class="mb-3">
      <label for="patient-pain" class="form-label">EVA</label>
      <input id="patient-pain" v-model.number="patientForm.painScore" class="form-control" type="number" min="0" max="10" step="1" required aria-describedby="pain-help" />
      <small id="pain-help" class="text-muted">Escala de dolor de 0 a 10.</small>
    </div>
    <p v-if="formError" class="text-danger" role="alert">{{ formError }}</p>
    <div class="d-flex gap-2">
      <button type="submit" class="btn btn-primary waves-effect waves-light">Guardar paciente</button>
      <NuxtLink to="/patients" class="btn btn-light waves-effect">Volver</NuxtLink>
    </div>
  </form>
</template>
