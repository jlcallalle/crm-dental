<script setup lang="ts">
import { formatDate } from '~/composables/useDentalDashboard'
import { patientStatuses } from '~/types/dashboard'
import type { Patient, PatientStatus } from '~/types/dashboard'

useHead({ title: 'Pacientes | CRM Dental' })
const { today, patients, appointments } = useDentalDashboard()
const patientStore = usePatientStore()
const currentUser = useCurrentUser()
const deletingPatient = ref<Patient | null>(null)
const deletedPatient = ref<Patient | null>(null)
const deleting = ref(false)
const restoring = ref(false)
const deleteError = ref('')
const changingStatus = ref(false)
const search = ref('')
const diagnosisFilter = ref('')
const monthFilter = ref('')
const statusFilter = ref('')
const pageSize = ref(20)
const page = ref(1)
const sortKey = ref('createdAt')
const ascending = ref(false)
const selectedPatient = ref<Patient | null>(null)
const notice = ref('')
const columns = [
  { key: 'name', label: 'Nombre' }, { key: 'diagnosis', label: 'Diagnóstico' },
  { key: 'createdAt', label: 'Fecha ingreso' }, { key: 'age', label: 'Edad' },
  { key: 'appointments', label: 'Citas' }, { key: 'dni', label: 'DNI' },
  { key: 'phone', label: 'Celular' }, { key: 'status', label: 'Estado' }
]
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLocaleLowerCase('es').trim()
function age(patient: Patient) {
  const years = Number(today.value.slice(0, 4)) - Number(patient.birthday.slice(0, 4))
  return years - (today.value.slice(5) < patient.birthday.slice(5) ? 1 : 0)
}
const appointmentCount = (id: number) => appointments.value.filter(item => item.patientId === id).length
const statusInfo = (value?: PatientStatus) => patientStatuses.find(status => status.value === (value ?? 'activo'))!
const admissionDate = (patient: Patient) => patient.createdAt ?? today.value
const months = computed(() => [...new Set(patients.value.map(patient => admissionDate(patient).slice(0, 7)))].sort().reverse())
function sortValue(patient: Patient): string | number {
  if (sortKey.value === 'age') return age(patient)
  if (sortKey.value === 'appointments') return appointmentCount(patient.id)
  if (sortKey.value === 'createdAt') return admissionDate(patient)
  if (sortKey.value === 'status') return statusInfo(patient.status).label
  return String(patient[sortKey.value as keyof Patient] ?? '')
}
const matches = computed(() => patients.value.filter(patient =>
  normalize(patient.name).includes(normalize(search.value)) &&
  normalize(patient.diagnosis ?? '').includes(normalize(diagnosisFilter.value)) &&
  (!monthFilter.value || admissionDate(patient).startsWith(monthFilter.value)) &&
  (!statusFilter.value || (patient.status ?? 'activo') === statusFilter.value)
).sort((a, b) => {
  const left = sortValue(a), right = sortValue(b)
  const result = typeof left === 'number' && typeof right === 'number' ? left - right : String(left).localeCompare(String(right), 'es', { numeric: true })
  return ascending.value ? result : -result
}))
const pageCount = computed(() => Math.max(1, Math.ceil(matches.value.length / pageSize.value)))
const visiblePatients = computed(() => matches.value.slice((page.value - 1) * pageSize.value, page.value * pageSize.value))
const rangeStart = computed(() => matches.value.length ? (page.value - 1) * pageSize.value + 1 : 0)
watch([search, diagnosisFilter, monthFilter, statusFilter, pageSize], () => { page.value = 1 })
watch(pageCount, count => { page.value = Math.min(page.value, count) })
function sortBy(key: string) {
  ascending.value = sortKey.value === key ? !ascending.value : true
  sortKey.value = key
  page.value = 1
}
function openPatient(patient: Patient, event: MouseEvent | KeyboardEvent) {
  const target = event.target
  if (target instanceof Element && target.closest('a, button, input, select, textarea, label, [role="button"], [role="menuitem"], [contenteditable="true"], .patient-status-select-wrap')) return
  if (event instanceof MouseEvent && (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey)) return
  event.preventDefault()
  navigateTo(`/patients/${patient.id}`)
}
async function changeStatus(patient: Patient, event: Event) {
  const select = event.target as HTMLSelectElement
  changingStatus.value = true
  try {
    const saved = await patientStore.update(patient.id, { status: select.value as PatientStatus })
    notice.value = `Estado de ${saved.name}: ${statusInfo(saved.status).label}. Guardado en Supabase.`
  } catch (cause) { select.value = patient.status ?? 'activo'; notice.value = patientErrorMessage(cause) } finally { changingStatus.value = false }
}
function downloadReport() {
  // Quote all CSV cells and neutralize spreadsheet formulas in user-entered text.
  const cell = (value: unknown) => {
    const text = String(value ?? '')
    return `"${(/^[\s]*[=+@-]/.test(text) ? "'" + text : text).replaceAll('"', '""')}"`
  }
  const rows = matches.value.map(patient => [patient.name, patient.diagnosis, admissionDate(patient), age(patient), appointmentCount(patient.id), patient.dni, patient.phone, statusInfo(patient.status).label])
  const csv = [columns.map(column => column.label), ...rows].map(row => row.map(cell).join(';')).join('\r\n')
  const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8;' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `pacientes-${today.value}.csv`
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
function askDelete(patient: Patient) { deleteError.value = ''; deletingPatient.value = patient }
async function removePatient() {
  if (!deletingPatient.value || deleting.value) return
  deleting.value = true; deleteError.value = ''
  try {
    deletedPatient.value = await patientStore.remove(deletingPatient.value)
    notice.value = 'Paciente retirado del listado. Su historia clínica se conserva.'
    deletingPatient.value = null
  } catch (cause) { deleteError.value = patientErrorMessage(cause) }
  finally { deleting.value = false }
}
async function undoDelete() {
  if (!deletedPatient.value || restoring.value) return
  restoring.value = true
  try { await patientStore.restore(deletedPatient.value); deletedPatient.value = null; notice.value = 'Paciente restaurado.' }
  catch (cause) { notice.value = patientErrorMessage(cause) }
  finally { restoring.value = false }
}
function patientSaved() { selectedPatient.value = null; notice.value = 'Datos del paciente guardados en Supabase.' }
</script>

<template>
  <div class="patients-page">
    <div class="page-title-box"><h1 class="mb-0 font-size-18">Pacientes</h1></div>
    <div class="row"><div class="col-12">
      <section class="card" aria-labelledby="patients-title">
        <div class="card-body">
          <div class="patients-page-heading d-flex align-items-center justify-content-between mb-3 gap-3">
            <div class="patients-heading">
              <div class="patients-title-row">
                <h2 id="patients-title" class="card-title mb-0">Pacientes</h2>
                <span class="count-pill" aria-label="Total de pacientes">{{ patients.length }}</span>
                <span class="count-pill" aria-label="Pacientes filtrados del total">{{ matches.length }}/{{ patients.length }}</span>
              </div>
              <p>Gestión y seguimiento de pacientes</p>
            </div>
            <div class="patients-header-actions">
              <button type="button" class="btn report-patients-button" :disabled="!matches.length" @click="downloadReport"><i class="bx bx-download" aria-hidden="true" /> Descargar reporte</button>
              <NuxtLink class="btn btn-dark add-patient-button" to="/patients/create"><i class="bx bx-plus me-1" aria-hidden="true" />Nuevo paciente</NuxtLink>
            </div>
          </div>
          <div v-if="notice" class="dashboard-notice" role="status"><span>{{ notice }}</span><button v-if="deletedPatient" type="button" class="btn btn-sm btn-light" :disabled="restoring" @click="undoDelete">{{ restoring ? 'Restaurando…' : 'Deshacer eliminación' }}</button><button type="button" aria-label="Cerrar aviso" @click="notice = ''"><i class="bx bx-x" aria-hidden="true" /></button></div>
          <div class="patients-filters mb-3" role="search" aria-label="Filtros de pacientes">
            <div class="patients-search"><i class="bx bx-search" aria-hidden="true" /><input v-model="search" type="search" class="form-control" placeholder="Buscar por nombre..." aria-label="Buscar por nombre" /></div>
            <div class="patients-search"><i class="bx bx-search-alt" aria-hidden="true" /><input v-model="diagnosisFilter" type="search" class="form-control" placeholder="Buscar por diagnóstico..." aria-label="Buscar por diagnóstico" /></div>
            <div class="month-filter"><i class="bx bx-calendar" aria-hidden="true" /><select v-model="monthFilter" class="form-select" aria-label="Mes de ingreso"><option value="">Todos los meses</option><option v-for="month in months" :key="month" :value="month">{{ formatDate(`${month}-01`, { month: 'long', year: 'numeric' }) }}</option></select></div>
            <div class="status-filter"><i class="bx bx-filter-alt" aria-hidden="true" /><select v-model="statusFilter" class="form-select" aria-label="Filtrar por estado"><option value="">Todos los estados</option><option v-for="status in patientStatuses" :key="status.value" :value="status.value">{{ status.label }}</option></select></div>
          </div>
          <div class="table-responsive patients-table-shell" role="region" aria-label="Tabla de pacientes, desplazamiento horizontal" tabindex="0">
            <table class="table align-middle table-nowrap mb-0 patients-table">
              <caption class="visually-hidden">Listado de pacientes y su estado</caption>
              <thead><tr>
                <th v-for="column in columns" :key="column.key" scope="col" :aria-sort="sortKey === column.key ? (ascending ? 'ascending' : 'descending') : 'none'">
                  <button type="button" class="sort-button" @click="sortBy(column.key)">{{ column.label }}<i :class="sortKey === column.key ? (ascending ? 'bx bx-sort-up' : 'bx bx-sort-down') : 'bx bx-sort-alt-2'" aria-hidden="true" /></button>
                </th>
                <th scope="col" class="text-end">Acción</th>
              </tr></thead>
              <tbody>
                <tr v-for="patient in visiblePatients" :key="patient.id" class="patient-row" tabindex="0" :aria-label="`Abrir detalle de ${patient.name}`" @click="openPatient(patient, $event)" @keydown.enter="openPatient(patient, $event)">
                  <td><NuxtLink :to="`/patients/${patient.id}`" :aria-label="`Historia clínica de ${patient.name}`" class="fw-medium patient-name-link">{{ patient.name }}</NuxtLink></td>
                  <td class="diagnosis-cell" :title="patient.diagnosis">{{ patient.diagnosis || '—' }}</td>
                  <td>{{ formatDate(admissionDate(patient), { day: '2-digit', month: '2-digit', year: 'numeric' }) }}</td>
                  <td>{{ age(patient) }}</td>
                  <td><span class="sessions-count-badge">{{ appointmentCount(patient.id) }}</span></td>
                  <td>{{ patient.dni || '—' }}</td><td>{{ patient.phone || '—' }}</td>
                  <td><div class="patient-status-select-wrap" :class="statusInfo(patient.status).className"><select class="patient-status-select" :disabled="changingStatus" :value="patient.status ?? 'activo'" :aria-label="`Estado de ${patient.name}`" @change="changeStatus(patient, $event)"><option v-for="status in patientStatuses" :key="status.value" :value="status.value" :selected="(patient.status ?? 'activo') === status.value">{{ status.label }}</option></select><i class="bx bx-chevron-down" aria-hidden="true" /></div></td>
                  <td class="text-end"><PatientActionsMenu :patient="patient" :can-delete="currentUser?.role === 'admin'" @edit="selectedPatient = patient" @remove="askDelete(patient)" /></td>
                </tr>
                <tr v-if="!matches.length"><td colspan="9" class="text-center py-5 text-muted">{{ patientStore.loadError.value ? 'No se pudieron cargar los pacientes.' : 'No se encontraron pacientes con estos filtros.' }}</td></tr>
              </tbody>
            </table>
          </div>
          <div class="pagination-footer">
            <div class="page-size-control"><label for="page-size">Mostrar</label><select id="page-size" v-model.number="pageSize" class="form-select form-select-sm"><option :value="20">20</option><option :value="50">50</option></select><span>registros</span></div>
            <div class="pagination-summary" aria-live="polite">Mostrando {{ rangeStart }} a {{ Math.min(page * pageSize, matches.length) }} de {{ matches.length }}</div>
            <nav class="pagination-actions" aria-label="Paginación de pacientes"><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="page <= 1" @click="page--">Anterior</button><span>Página {{ page }} de {{ pageCount }}</span><button type="button" class="btn btn-sm btn-outline-secondary" :disabled="page >= pageCount" @click="page++">Siguiente</button></nav>
          </div>
        </div>
      </section>
      <p class="demo-note">Los pacientes y sus historias clínicas se guardan en Supabase al confirmar cada formulario.</p>
    </div></div>
    <DentalDialog v-if="selectedPatient" title="Editar paciente" @close="selectedPatient = null"><PatientForm :patient="selectedPatient" @saved="patientSaved" /></DentalDialog>
    <DentalDialog v-if="deletingPatient" title="Eliminar paciente" @close="!deleting && (deletingPatient = null)"><p>¿Deseas eliminar a <strong>{{ deletingPatient.name }}</strong> del listado?</p><p class="text-muted">Su historia clínica y sus citas se conservarán. Podrás deshacer la eliminación desde el aviso del listado.</p><p v-if="deleteError" class="alert alert-danger" role="alert">{{ deleteError }}</p><div class="dialog-actions"><button type="button" class="btn btn-light" :disabled="deleting" @click="deletingPatient = null">Cancelar</button><button type="button" class="btn btn-danger" :disabled="deleting" @click="removePatient">{{ deleting ? 'Eliminando…' : 'Eliminar paciente' }}</button></div></DentalDialog>
  </div>
</template>

<style scoped>
.patients-page-heading { flex-wrap: wrap; }
.patient-row { cursor: pointer; }
.patient-name-link, .patient-name-link:hover, .patient-name-link:focus { color: inherit; }
.patients-table .patient-row:hover > td { background-color: #f3f6fb; }
.patient-row:focus-visible { outline: 2px solid #556ee6; outline-offset: -2px; }
.patient-details dd { white-space: pre-wrap; overflow-wrap: anywhere; }
@media (max-width: 768px) { .patients-page-heading { align-items: stretch !important; flex-direction: column; } }
</style>
