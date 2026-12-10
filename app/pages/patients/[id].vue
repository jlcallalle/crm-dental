<script setup lang="ts">
import type { Patient } from '~/types/dashboard'
import type { ClinicalRecord, ToothRecord } from '~/types/clinical'
import { createClinicalRecord, patientAge, budgetCents, paymentCents, money } from '~/utils/clinical'
import { formatDate } from '~/composables/useDentalDashboard'

definePageMeta({ key: route => route.path })
const route = useRoute()
const { patients, today } = useDentalDashboard()
const patientStore = usePatientStore()
const saving = ref(false)
const patient = computed(() => patients.value.find(item => item.id === Number(route.params.id)))
if (!patient.value) throw createError({ statusCode: patientStore.loadError.value ? 503 : 404, statusMessage: patientStore.loadError.value ? 'No se pudo cargar la historia clínica desde Supabase' : 'Paciente no encontrado' })
useHead(() => ({ title: `Historia clínica · ${patient.value?.name ?? 'Paciente'} | CRM Dental` }))
const draft = ref<ClinicalRecord>(JSON.parse(JSON.stringify(patient.value.clinicalRecord ?? createClinicalRecord(today.value, patient.value))))
const savedSnapshot = ref(JSON.stringify(draft.value))
const dirty = computed(() => JSON.stringify(draft.value) !== savedSnapshot.value)
const tab = ref('history')
const tabs = [
  { id: 'history', label: 'Historia clínica', icon: 'bx bx-file' },
  { id: 'data', label: 'Datos del paciente', icon: 'bx bx-user' },
  { id: 'odontogram', label: 'Odontograma', icon: 'mdi mdi-tooth-outline' },
  { id: 'budget', label: 'Servicios y costos', icon: 'bx bx-receipt' },
  { id: 'evolution', label: 'Evolución y pagos', icon: 'bx bx-history' }
]
const notice = ref('')
const error = ref('')
const total = computed(() => budgetCents(draft.value.budget))
const paid = computed(() => paymentCents(draft.value.evolution))
const recordNumber = computed(() => `HC-${String(patient.value?.id ?? '').padStart(6, '0')}`)
async function saveRecord() {
  if (saving.value) return false
  error.value = ''
  if (!draft.value.date || draft.value.date > today.value) { error.value = 'Indica una fecha de historia clínica válida, hasta hoy.'; return false }
  if (!patient.value) return false
  const submitted = JSON.stringify(draft.value)
  saving.value = true
  try {
    const saved = await patientStore.update(patient.value.id, { clinicalRecord: JSON.parse(submitted) })
    if (JSON.stringify(draft.value) === submitted) draft.value = JSON.parse(JSON.stringify(saved.clinicalRecord))
    savedSnapshot.value = JSON.stringify(saved.clinicalRecord)
    notice.value = 'Historia clínica guardada en Supabase.'
    return true
  } catch (cause) { error.value = patientErrorMessage(cause); return false } finally { saving.value = false }
}
async function persistOdontogram(records: ToothRecord[]) {
  const previous = draft.value.odontogram
  draft.value.odontogram = records
  if (!await saveRecord()) {
    draft.value.odontogram = previous
    throw new Error(error.value || 'No se pudo guardar el odontograma.')
  }
}
function patientSaved(updated: Patient) {
  draft.value.diagnosis = updated.diagnosis ?? ''
  draft.value.diagnosisDetail = updated.diagnosisDetail ?? ''
  savedSnapshot.value = JSON.stringify({ ...JSON.parse(savedSnapshot.value), diagnosis: draft.value.diagnosis, diagnosisDetail: draft.value.diagnosisDetail })
  notice.value = 'Datos del paciente actualizados en Supabase.'
}
</script>

<template>
  <div v-if="patient" class="clinical-page">
    <div class="page-title-box d-flex justify-content-between align-items-center flex-wrap gap-2">
      <h1 class="mb-0 font-size-18">Historia clínica estomatológica</h1>
      <NuxtLink to="/patients" class="text-muted"><i class="bx bx-arrow-back me-1" aria-hidden="true" />Volver a pacientes</NuxtLink>
    </div>
    <section class="card clinical-patient-header">
      <div class="card-body d-flex justify-content-between align-items-center flex-wrap gap-3">
        <div class="d-flex align-items-center gap-3"><span class="clinical-patient-avatar"><i class="bx bx-user" aria-hidden="true" /></span><div><span class="clinical-record-number">{{ recordNumber }}</span><h2>{{ patient.name }}</h2><p class="mb-0 text-muted">{{ patient.documentType ?? 'DNI' }}: {{ patient.dni || 'No registrado' }} · {{ patientAge(patient.birthday, today) }} años</p></div></div>
        <div class="clinical-save-actions"><span :class="dirty ? 'text-warning' : 'text-muted'">{{ dirty ? 'Cambios sin guardar' : 'Sin cambios pendientes' }}</span><button type="button" class="btn btn-primary" :disabled="!dirty || saving" @click="saveRecord"><i class="bx bx-save me-1" aria-hidden="true" />Guardar historia clínica</button></div>
      </div>
    </section>
    <div v-if="patient.medicationAllergy === 'yes'" class="alert alert-danger" role="note"><strong><i class="bx bx-error-circle me-1" aria-hidden="true" />Alergia a medicamentos:</strong> {{ patient.allergyDetails || 'Especificar en datos del paciente' }}</div>
    <div v-else class="clinical-allergy-note"><i class="bx bx-info-circle me-1" aria-hidden="true" />{{ patient.medicationAllergy === 'no' ? 'Alergias a medicamentos: el paciente refiere que no.' : 'Alergias a medicamentos: no registradas.' }}</div>
    <p class="demo-note">Ficha basada en tu formato físico. Los registros confirmados se guardan en Supabase.</p>
    <div v-if="notice" class="dashboard-notice" role="status"><span>{{ notice }}</span><button type="button" aria-label="Cerrar aviso" @click="notice = ''"><i class="bx bx-x" aria-hidden="true" /></button></div>
    <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
    <nav class="clinical-nav" aria-label="Secciones de la historia clínica"><button v-for="item in tabs" :key="item.id" type="button" :class="{ active: tab === item.id }" :aria-pressed="tab === item.id" @click="tab = item.id"><i :class="item.icon" aria-hidden="true" />{{ item.label }}</button></nav>

    <section v-if="tab === 'data'" class="card"><div class="card-body"><div class="clinical-section-heading"><div><h2>Datos de afiliación y anamnesis</h2><p>Edita los datos de la ficha del paciente</p></div></div><PatientForm :patient="patient" @saved="patientSaved" /></div></section>

    <div v-show="tab === 'history'">
      <section class="card"><div class="card-body">
        <div class="clinical-section-heading"><div><h2>I. Anamnesis</h2><p>Datos de afiliación y antecedentes del paciente</p></div><button type="button" class="btn btn-light" @click="tab = 'data'"><i class="bx bx-edit-alt me-1" aria-hidden="true" />Editar datos</button></div>
        <dl class="clinical-affiliation">
          <div><dt>Nombre</dt><dd>{{ patient.name }}</dd></div><div><dt>Edad</dt><dd>{{ patientAge(patient.birthday, today) }} años</dd></div>
          <div><dt>Fecha de nacimiento</dt><dd>{{ formatDate(patient.birthday, { day: '2-digit', month: '2-digit', year: 'numeric' }) }}</dd></div><div><dt>Estado civil</dt><dd>{{ patient.civilStatus || 'No registrado' }}</dd></div>
          <div><dt>Documento de identidad</dt><dd>{{ patient.documentType ?? 'DNI' }} {{ patient.dni || '—' }}</dd></div><div><dt>Dirección</dt><dd>{{ patient.address || 'No registrada' }}</dd></div>
          <div><dt>Ocupación</dt><dd>{{ patient.occupation || 'No registrada' }}</dd></div><div><dt>Lugar de procedencia</dt><dd>{{ patient.origin || 'No registrado' }}</dd></div>
          <div><dt>Teléfono fijo</dt><dd>{{ patient.landline || '—' }}</dd></div><div><dt>Celular</dt><dd>{{ patient.phone || '—' }}</dd></div>
          <div><dt>Correo electrónico</dt><dd>{{ patient.email || '—' }}</dd></div><div><dt>Cómo se enteró de la clínica</dt><dd>{{ ({ website: 'Página web', google: 'Google', ai: 'ChatGPT - Gemini', recommendation: 'Recomendación', other: 'Otro' } as Record<string, string>)[patient.referralSource ?? ''] || 'No especificado' }}</dd></div>
        </dl>
        <div class="clinical-note"><h3>Antecedentes patológicos personales</h3><p>{{ patient.history || 'No registrados' }}</p><h3>Antecedentes patológicos familiares</h3><p>{{ patient.familyHistory || 'No registrados' }}</p></div>
      </div></section>
      <section class="card"><div class="card-body">
        <div class="clinical-section-heading"><h2>II. Examen clínico regional</h2></div>
        <div class="row"><div class="col-md-6 mb-3"><label for="record-date" class="form-label">Fecha de la historia clínica</label><input id="record-date" v-model="draft.date" class="form-control" type="date" :max="today" /></div><div class="col-md-6 mb-3"><label for="record-dentist" class="form-label">Odontólogo responsable</label><input id="record-dentist" v-model="draft.dentist" class="form-control" maxlength="150" /></div></div>
        <div class="mb-3"><label for="record-extraoral" class="form-label">Examen extraoral</label><textarea id="record-extraoral" v-model="draft.extraoral" class="form-control" rows="3" maxlength="4000" /></div>
        <div><label for="record-intraoral" class="form-label">Examen intraoral</label><textarea id="record-intraoral" v-model="draft.intraoral" class="form-control" rows="3" maxlength="4000" /></div>
      </div></section>
      <section class="card"><div class="card-body">
        <div class="clinical-section-heading"><h2>III. Diagnóstico</h2></div>
        <label for="record-diagnosis" class="form-label">Diagnóstico</label><textarea id="record-diagnosis" v-model="draft.diagnosis" class="form-control mb-3" rows="2" maxlength="250" />
        <label for="record-diagnosis-detail" class="form-label">Detalle del diagnóstico</label><textarea id="record-diagnosis-detail" v-model="draft.diagnosisDetail" class="form-control" rows="3" maxlength="3000" />
      </div></section>
      <section class="card"><div class="card-body">
        <div class="clinical-section-heading"><h2>IV. Plan de tratamiento</h2></div>
        <label for="record-plan" class="form-label">Plan de tratamiento</label><textarea id="record-plan" v-model="draft.treatmentPlan" class="form-control mb-3" rows="4" maxlength="6000" />
        <label for="record-observations" class="form-label">Observaciones</label><textarea id="record-observations" v-model="draft.observations" class="form-control" rows="3" maxlength="4000" />
        <div class="clinical-signatures"><div><strong>{{ draft.dentist || 'Odontólogo responsable' }}</strong><span>Firma del odontólogo en el formato físico</span></div><div><strong>{{ patient.name }}</strong><span>Firma del paciente en el formato físico</span></div></div>
        <small class="text-muted">Las líneas identifican a los firmantes del formato físico; no representan firmas electrónicas.</small>
      </div></section>
    </div>
    <section v-show="tab === 'odontogram'" class="clinical-odontogram-section"><ClinicalOdontogram v-model="draft.odontogram" :persist="persistOdontogram" :disabled="saving" :patient-name="patient.name" :record-number="recordNumber" :dentist="draft.dentist" /></section>
    <section v-show="tab === 'budget'" class="card"><div class="card-body"><ClinicalBudget v-model="draft.budget" /></div></section>
    <div v-show="tab === 'evolution'">
      <div class="clinical-finance-summary"><div><span>Presupuesto total</span><strong>{{ money(total) }}</strong></div><div><span>Abonos registrados</span><strong>{{ money(paid) }}</strong></div><div><span>{{ total - paid < 0 ? 'Saldo a favor' : 'Saldo pendiente' }}</span><strong>{{ money(Math.abs(total - paid)) }}</strong></div></div>
      <section class="card"><div class="card-body"><ClinicalEvolution v-model="draft.evolution" :total="total" :today="today" :dentist="draft.dentist" /></div></section>
    </div>
    <div v-if="tab !== 'data'" class="clinical-bottom-actions"><span class="text-muted">{{ dirty ? 'Guarda los cambios de las secciones de la historia.' : 'No hay cambios pendientes en la historia.' }}</span><button type="button" class="btn btn-primary" :disabled="!dirty || saving" @click="saveRecord">Guardar historia clínica</button></div>
  </div>
</template>
