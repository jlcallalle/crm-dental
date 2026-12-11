<script setup lang="ts">
import { patientStatuses } from '~/types/dashboard'
import type { Patient, PatientStatus } from '~/types/dashboard'
import { createClinicalRecord, patientAge } from '~/utils/clinical'
const props = defineProps<{ patient?: Patient }>()
const emit = defineEmits<{ saved: [patient: Patient] }>()
const { today, patients } = useDentalDashboard()
const patientStore = usePatientStore()
const saving = ref(false)
const patientForm = reactive({
  name: '', birthday: '', dni: '', phone: '', email: '', status: 'consulta' as PatientStatus,
  address: '', referralSource: 'unspecified', diagnosis: '', diagnosisDetail: '',
  history: '', occupation: '',
  documentType: 'DNI' as NonNullable<Patient['documentType']>, civilStatus: '', landline: '',
  origin: '', familyHistory: '', medicationAllergy: 'unknown' as NonNullable<Patient['medicationAllergy']>, allergyDetails: ''
})
if (props.patient) {
  for (const key of Object.keys(patientForm) as (keyof typeof patientForm)[]) {
    const value = props.patient[key]
    if (value !== undefined) Object.assign(patientForm, { [key]: value })
  }
}
const age = computed(() => patientAge(patientForm.birthday, today.value))
const formError = ref('')
const dniPending = ref(false)
const dniError = ref('')
const dniNotice = ref('')
let dniController: AbortController | undefined
let dniRequest = 0
function cancelDniLookup() {
  dniRequest++; dniController?.abort(); dniPending.value = false
  dniError.value = ''; dniNotice.value = ''
}
watch(()=>[patientForm.dni,patientForm.documentType],()=>{
  cancelDniLookup()
  if (!props.patient && !saving.value && !patientStore.loadError.value && patientForm.documentType === 'DNI' && /^\d{8}$/.test(patientForm.dni.trim())) void consultDni()
},{flush:'sync'})
onBeforeUnmount(cancelDniLookup)
async function consultDni() {
  if (dniPending.value || patientForm.documentType !== 'DNI') return
  dniError.value = ''; dniNotice.value = ''
  const dni = patientForm.dni.trim(), previousName = patientForm.name
  if (!/^\d{8}$/.test(dni)) { dniError.value = 'Ingresa un DNI de 8 dígitos.'; return }
  const request = ++dniRequest
  dniController = new AbortController()
  dniPending.value = true
  try {
    const result = await $fetch<{documentNumber:string;fullName:string}>('/api/reniec/dni',{method:'POST',body:{dni},signal:dniController.signal})
    if (request !== dniRequest) return
    if (patientForm.name !== previousName) { dniNotice.value = 'El nombre se editó durante la consulta. Se conservó tu cambio.'; return }
    if (result.documentNumber !== patientForm.dni.trim()) return
    patientForm.name = result.fullName
    dniNotice.value = 'Datos encontrados y agregados al formulario.'
  } catch(cause) {
    if (request !== dniRequest) return
    const error = cause as {data?:{data?:{message?:string};message?:string}}
    dniError.value = error.data?.data?.message ?? error.data?.message ?? 'No se pudo consultar el DNI. Puedes ingresar el nombre manualmente.'
  } finally { if (request === dniRequest) dniPending.value = false }
}
async function createPatient() {
  if (saving.value || dniPending.value) return
  formError.value = ''
  const name = patientForm.name.trim()
  if (name.length < 2) { formError.value = 'Ingresa el nombre completo del paciente.'; return }
  const dni = patientForm.dni.trim()
  if (dni && patientForm.documentType === 'DNI' && !/^\d{8}$/.test(dni)) { formError.value = 'El DNI debe tener 8 dígitos.'; return }
  if (dni && patients.value.some(patient => patient.id !== props.patient?.id && patient.dni === dni && (patient.documentType ?? 'DNI') === patientForm.documentType)) { formError.value = 'Ya existe un paciente con ese documento.'; return }
  if (!patientForm.birthday || patientForm.birthday > today.value) { formError.value = 'Ingresa una fecha de nacimiento válida.'; return }
  if (patientForm.medicationAllergy === 'yes' && !patientForm.allergyDetails.trim()) { formError.value = 'Indica a qué medicamento es alérgico el paciente.'; return }
  const input: Omit<Patient, 'id'> = {
    ...patientForm, name, dni,
    allergyDetails: patientForm.medicationAllergy === 'yes' ? patientForm.allergyDetails.trim() : '',
    phone: patientForm.phone.trim(), email: patientForm.email.trim(),
    diagnosis: patientForm.diagnosis.trim(),
    createdAt: props.patient?.createdAt ?? today.value
  }
  if (!props.patient) input.clinicalRecord = createClinicalRecord(today.value, input)
  saving.value = true
  try {
    const saved = props.patient ? await patientStore.update(props.patient.id, input) : await patientStore.create(input)
    emit('saved', saved)
    if (!props.patient) await navigateTo('/patients')
  } catch (cause) { formError.value = patientErrorMessage(cause) } finally { saving.value = false }
}
</script>

<template>
  <form @submit.prevent="createPatient">
    <fieldset :disabled="saving || !!patientStore.loadError.value">
    <h3 class="font-size-15 mb-3">Datos de afiliación</h3>
    <div class="mb-3">
      <label class="form-label" for="patient-name">Nombre completo <span class="text-danger" aria-hidden="true">*</span></label>
      <input id="patient-name" v-model="patientForm.name" class="form-control" required minlength="2" maxlength="100" autocomplete="name" />
    </div>
    <div class="row">
      <div v-if="patient" class="col-md-4 mb-3">
        <label class="form-label" for="patient-document-type">Tipo de documento</label>
        <select id="patient-document-type" v-model="patientForm.documentType" class="form-select"><option>DNI</option><option>CE</option><option>Pasaporte</option><option>Otro</option></select>
      </div>
      <div :class="patient ? 'col-md-4 mb-3' : 'col-md-6 mb-3'">
        <label class="form-label" for="patient-dni">{{ patient ? 'Documento de identidad' : 'DNI' }}</label>
        <div class="input-group"><input id="patient-dni" v-model="patientForm.dni" class="form-control" :inputmode="patientForm.documentType === 'DNI' ? 'numeric' : 'text'" :pattern="patientForm.documentType === 'DNI' ? '[0-9]{8}' : undefined" :maxlength="patientForm.documentType === 'DNI' ? 8 : 20" :aria-describedby="!patient && patientForm.documentType === 'DNI' ? 'dni-lookup-status' : undefined" /><button v-if="!patient && patientForm.documentType === 'DNI'" type="button" class="btn btn-outline-secondary" :disabled="dniPending || !/^\d{8}$/.test(patientForm.dni.trim())" @click="consultDni"><span v-if="dniPending" class="spinner-border spinner-border-sm me-1" aria-hidden="true" />{{ dniPending ? 'Buscando…' : 'Buscar' }}</button></div>
        <div v-if="!patient && patientForm.documentType === 'DNI'" id="dni-lookup-status" :aria-busy="dniPending"><small v-if="dniError" class="text-danger d-block mt-2" role="alert">{{ dniError }}</small><small v-else-if="dniNotice" class="text-muted d-block mt-1" role="status">{{ dniNotice }}</small></div>
      </div>
      <div :class="patient ? 'col-md-4 mb-3' : 'col-md-6 mb-3'">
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
      <small v-if="age !== null" class="text-muted">Edad: {{ age }} años</small>
    </div>
    <div class="row">
      <div class="col-md-6 mb-3"><label for="patient-civil-status" class="form-label">Estado civil</label><select id="patient-civil-status" v-model="patientForm.civilStatus" class="form-select"><option value="">No registrado</option><option>Soltero/a</option><option>Casado/a</option><option>Conviviente</option><option>Divorciado/a</option><option>Viudo/a</option><option>Otro</option></select></div>
      <div class="col-md-6 mb-3"><label for="patient-landline" class="form-label">Telefono</label><input id="patient-landline" v-model="patientForm.landline" class="form-control" type="tel" maxlength="20" /></div>
    </div>
    <div class="mb-3">
      <label for="patient-occupation" class="form-label">Ocupación</label>
      <input id="patient-occupation" v-model="patientForm.occupation" class="form-control" maxlength="100" />
    </div>
    <div class="mb-3"><label for="patient-origin" class="form-label">Lugar de procedencia</label><input id="patient-origin" v-model="patientForm.origin" class="form-control" maxlength="150" /></div>
    <div class="mb-3">
      <label class="form-label" for="patient-address">Dirección</label>
      <input id="patient-address" v-model="patientForm.address" class="form-control" autocomplete="street-address" maxlength="250" />
    </div>
    <div class="mb-3">
      <label class="form-label" for="patient-status">Estado</label>
      <select id="patient-status" v-model="patientForm.status" class="form-select">
        <option v-for="status in patientStatuses" :key="status.value" :value="status.value">{{ status.label }}</option>
      </select>
    </div>
    <div class="mb-3">
      <label for="referralSource" class="form-label">¿Cómo nos conoció?</label>
      <select id="referralSource" v-model="patientForm.referralSource" class="form-select" aria-describedby="referral-help">
        <option value="unspecified">No especificado</option><option value="website">Página web</option>
        <option value="google">Google</option><option value="ai">ChatGPT - Gemini</option>
        <option value="recommendation">Recomendación</option><option value="vecino_alamo">Vecino Alamo</option><option value="other">Otro</option>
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
      <label for="patient-history" class="form-label">Antecedentes patológicos personales</label>
      <textarea id="patient-history" v-model="patientForm.history" class="form-control" rows="3" maxlength="3000" />
    </div>
    <div class="mb-3"><label for="patient-family-history" class="form-label">Antecedentes patológicos familiares</label><textarea id="patient-family-history" v-model="patientForm.familyHistory" class="form-control" rows="3" maxlength="3000" /></div>
    <fieldset class="mb-3">
      <legend class="form-label font-size-13">¿Es alérgico a algún medicamento?</legend>
      <div class="d-flex gap-3 flex-wrap">
        <label class="form-check"><input v-model="patientForm.medicationAllergy" class="form-check-input" type="radio" value="unknown" name="medication-allergy" /> No registrado</label>
        <label class="form-check"><input v-model="patientForm.medicationAllergy" class="form-check-input" type="radio" value="no" name="medication-allergy" /> No</label>
        <label class="form-check"><input v-model="patientForm.medicationAllergy" class="form-check-input" type="radio" value="yes" name="medication-allergy" /> Sí</label>
      </div>
      <div v-if="patientForm.medicationAllergy === 'yes'" class="mt-2"><label for="patient-allergies" class="form-label">¿A qué medicamento?</label><input id="patient-allergies" v-model="patientForm.allergyDetails" class="form-control" required maxlength="500" /></div>
    </fieldset>
    <p v-if="formError" class="text-danger" role="alert">{{ formError }}</p>
    <div class="d-flex gap-2">
      <button type="submit" class="btn btn-primary waves-effect waves-light" :disabled="dniPending">{{ saving ? 'Guardando…' : patient ? 'Guardar datos del paciente' : 'Guardar paciente' }}</button>
      <NuxtLink to="/patients" class="btn btn-light waves-effect">Volver</NuxtLink>
    </div>
    </fieldset>
  </form>
</template>
