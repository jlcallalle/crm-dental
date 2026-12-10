<script setup lang="ts">
import type { ToothRecord, ToothCondition, ToothSurface, OdontogramEntry, OdontogramStatus } from '~/types/clinical'
import { dentitionGroups, entriesFor, entryLabel, findingOptions, formatOdontogramDate, frequentProcedures, isCurrent, isUpper, isAnterior, resetTooth, statusLabels, surfacesLabel, toothName, transitionEntry, upsertEntries } from '~/utils/odontogram'
import type { Dentition } from '~/utils/odontogram'
import { wholeToothConditions } from '~/utils/tooth-appearance'
const props = defineProps<{ modelValue: ToothRecord[]; persist?: (records: ToothRecord[]) => Promise<void>; disabled?: boolean; patientName?: string; recordNumber?: string; dentist?: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: ToothRecord[]] }>()
const currentUser = useCurrentUser()
const mode = ref<Dentition>('permanent')
const view = ref<'classic' | '3d'>('classic')
const selected = ref(11)
const kind = ref<'finding' | 'treatment'>('finding')
const condition = ref<ToothCondition>('caries')
const surfaces = ref<ToothSurface[]>([])
const notes = ref('')
const procedure = ref('')
const professional = ref(currentUser.value?.name ?? props.dentist ?? '')
const busy = ref(false)
const message = ref('')
const error = ref('')
const showHistory = ref(false)
const change = ref<{ entry: OdontogramEntry; status: OdontogramStatus } | null>(null)
const reason = ref('')
const changeProfessional = ref('')
const groups = computed(() => dentitionGroups(mode.value))
const order = computed(() => groups.value.flatMap(group => group.rows.flatMap(row => row.teeth)))
const index = computed(() => order.value.indexOf(selected.value))
const nextTooth = computed(() => order.value[(index.value + 1) % order.value.length]!)
const selectedEntries = computed(() => entriesFor(props.modelValue, selected.value))
const visibleEntries = computed(() => selectedEntries.value.filter(entry => showHistory.value || isCurrent(entry)))
const allEntries = computed(() => props.modelValue.flatMap(tooth => entriesFor(props.modelValue, tooth.tooth).map(entry => ({ tooth: tooth.tooth, entry }))))
const summary = computed(() => allEntries.value.filter(({ entry }) => showHistory.value || isCurrent(entry)))
const activeCount = computed(() => allEntries.value.filter(({ entry }) => entry.kind === 'finding' && isCurrent(entry)).length)
const pendingCount = computed(() => allEntries.value.filter(({ entry }) => entry.kind === 'treatment' && isCurrent(entry)).length)
const professionals = computed(() => [...new Set([currentUser.value?.name, props.dentist, professional.value].filter(Boolean))] as string[])
const locked = computed(() => busy.value || !!props.disabled)
const wholeFinding = computed(() => kind.value === 'finding' && wholeToothConditions.includes(condition.value))
watch(wholeFinding, value => { if (value) surfaces.value = [] })
const canRegister = computed(() => !locked.value && (kind.value === 'finding' ? condition.value !== 'unrecorded' : !!procedure.value.trim()))
const label = computed(() => kind.value === 'finding' ? findingOptions.find(item => item.value === condition.value)?.label ?? 'Selecciona un hallazgo' : procedure.value.trim() || 'Procedimiento sin indicar')
const roots = (tooth: number) => isAnterior(tooth) ? 1 : tooth % 10 <= 5 && tooth < 50 ? 2 : isUpper(tooth) ? 3 : 2
const count = (tooth: number) => entriesFor(props.modelValue, tooth).filter(isCurrent).length
const pending = (tooth: number) => entriesFor(props.modelValue, tooth).some(item => item.kind === 'treatment' && isCurrent(item))
const date = formatOdontogramDate
function selectTooth(tooth: number, surface?: ToothSurface) {
  if (locked.value) return
  if (selected.value !== tooth) { surfaces.value = []; notes.value = ''; selected.value = tooth }
  if (surface) toggleSurface(surface)
}
function toggleSurface(surface: ToothSurface) {
  if (locked.value || wholeFinding.value) return
  surfaces.value = surfaces.value.includes(surface) ? surfaces.value.filter(item => item !== surface) : [...surfaces.value, surface]
}
function setDentition(value: Dentition) {
  if (locked.value) return
  mode.value = value
  if (!order.value.includes(selected.value)) selectTooth(value === 'temporary' ? 51 : 11)
}
function move(offset: number) {
  selectTooth(order.value[(index.value + offset + order.value.length) % order.value.length]!)
}
function onKey(event: KeyboardEvent) {
  const target = event.target as HTMLElement
  if (target.closest('input, textarea, select, dialog, [contenteditable=true]')) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') { event.preventDefault(); move(event.key === 'ArrowRight' ? 1 : -1) }
}
async function commit(records: ToothRecord[]) {
  error.value = ''; message.value = ''
  busy.value = true
  try {
    if (props.persist) await props.persist(records)
    else emit('update:modelValue', records)
    message.value = props.persist ? 'Odontograma guardado en Supabase.' : 'Registro aplicado. Guarda la historia clínica para conservarlo.'
    return true
  } catch (cause) { error.value = (cause as Error).message || 'No se pudo guardar el odontograma. Inténtalo nuevamente.'; return false }
  finally { busy.value = false }
}
async function register(advance = false) {
  if (!canRegister.value) return
  const tooth = selected.value
  const entry: OdontogramEntry = { id: crypto.randomUUID(), kind: kind.value, condition: kind.value === 'finding' ? condition.value : 'unrecorded', procedure: kind.value === 'treatment' ? procedure.value.trim() : '', surfaces: wholeFinding.value ? [] : [...surfaces.value], notes: notes.value.trim(), professional: professional.value.trim(), createdAt: new Date().toISOString(), status: kind.value === 'finding' ? 'active' : 'planned', history: [] }
  if (await commit(upsertEntries(props.modelValue, tooth, [...entriesFor(props.modelValue, tooth), entry]))) {
    notes.value = ''; surfaces.value = []
    if (advance) move(1)
  }
}
function requestChange(entry: OdontogramEntry, status: OdontogramStatus) {
  error.value = ''
  change.value = { entry, status }; reason.value = ''; changeProfessional.value = currentUser.value?.name || props.dentist || professional.value
}
async function saveChange() {
  if (!change.value || locked.value || !reason.value.trim() || !changeProfessional.value.trim()) return
  const { entry, status } = change.value
  const replacement = transitionEntry(entry, status, reason.value, changeProfessional.value, new Date().toISOString())
  if (await commit(upsertEntries(props.modelValue, selected.value, selectedEntries.value.map(item => item.id === entry.id ? replacement : item)))) change.value = null
}
function print() { window.print() }
async function resetSelectedTooth() {
  if (locked.value) return
  if (selectedEntries.value.some(entry => !entry.reset && (isCurrent(entry) || entry.status === 'completed'))) {
    const actor = currentUser.value?.name || props.dentist || professional.value
    if (!actor?.trim()) { error.value = 'Indica el profesional responsable antes de restablecer la pieza.'; return }
    if (!await commit(resetTooth(props.modelValue, selected.value, actor, new Date().toISOString()))) return
  }
  surfaces.value = []; notes.value = ''; procedure.value = ''; condition.value = 'unrecorded'; kind.value = 'finding'
  message.value = props.persist ? `Pieza ${selected.value} restablecida. Sin patologías vigentes; historial conservado.` : 'Pieza restablecida. Guarda la historia clínica para conservar el cambio.'
}
</script>

<template>
  <div class="od-workspace" @keydown="onKey">
    <div class="od-print-heading"><h1>Odontograma · {{ patientName }}</h1><p>{{ recordNumber }} · Hallazgos y tratamientos registrados</p></div>
    <div class="od-layout">
      <main class="od-main">
        <section class="od-card od-chart" aria-labelledby="od-title">
          <div class="od-card-heading">
            <div><h2 id="od-title">Odontograma</h2><p>Hallazgos vigentes y registro por superficies</p></div>
            <div class="od-toolbar">
              <div class="od-segment" role="group" aria-label="Vista del odontograma"><button type="button" :class="{ active: view === 'classic' }" :aria-pressed="view === 'classic'" @click="view = 'classic'"><i class="bx bx-grid-alt" aria-hidden="true" /> Clásico</button><button type="button" :class="{ active: view === '3d' }" :aria-pressed="view === '3d'" @click="view = '3d'"><i class="bx bx-cube" aria-hidden="true" /> 3D</button></div>
              <div class="od-segment" role="group" aria-label="Dentición"><button v-for="item in ([['permanent','Permanente'],['temporary','Temporal'],['mixed','Mixta']] as const)" :key="item[0]" type="button" :class="{ active: mode === item[0] }" :aria-pressed="mode === item[0]" :disabled="locked" @click="setDentition(item[0])">{{ item[1] }}</button></div>
              <button class="od-icon-button" type="button" aria-label="Limpiar selección de caras" title="Limpiar selección de caras" :disabled="locked" @click="surfaces = []; notes = ''"><i class="bx bx-reset" aria-hidden="true" /></button>
              <button class="od-icon-button" type="button" aria-label="Imprimir odontograma" title="Imprimir odontograma" @click="print"><i class="bx bx-printer" aria-hidden="true" /></button>
            </div>
          </div>
          <p class="od-orientation">Vista del odontólogo · derecha del paciente a la izquierda. Toca una pieza para abrir su ficha; toca una cara para marcarla.</p>
          <div v-for="group in groups" :key="group.label" class="od-dentition">
            <h3>{{ group.label }}</h3>
            <div v-if="view === 'classic'" class="od-chart-scroll" role="region" :aria-label="group.label" tabindex="0">
              <div class="od-classic-board" :class="{ 'od-temporary': group.rows[0]!.teeth.length === 10 }">
                <div v-for="(row, rowIndex) in group.rows" :key="row.label" class="od-classic-row" :class="{ 'od-lower': rowIndex === 1 }" :aria-label="row.label">
                  <div v-for="tooth in row.teeth" :key="tooth" class="od-tooth" :class="{ 'od-selected': selected === tooth }">
                    <button type="button" class="od-tooth-number" :aria-label="`Pieza ${tooth}, ${toothName(tooth)}`" :aria-pressed="selected === tooth" :disabled="locked" @click="selectTooth(tooth)">{{ tooth }}</button>
                    <button type="button" class="od-roots" :aria-label="`Seleccionar pieza ${tooth}`" tabindex="-1" :disabled="locked" @click="selectTooth(tooth)"><svg viewBox="0 0 40 25" aria-hidden="true"><path v-for="root in roots(tooth)" :key="root" :d="`M${20 - roots(tooth)*6+(root-1)*12} 23 L${26 - roots(tooth)*6+(root-1)*12} 2 L${32 - roots(tooth)*6+(root-1)*12} 23Z`" /></svg></button>
                    <OdontogramSurfaces :tooth="tooth" :entries="entriesFor(modelValue, tooth)" :selected="selected === tooth ? surfaces : []" :disabled="locked" @select="surface => selectTooth(tooth,surface)" />
                    <span class="od-tooth-count" :title="`${count(tooth)} registros vigentes`"><i v-if="pending(tooth)" class="od-pending-dot" />{{ count(tooth) || '·' }}</span>
                  </div>
                </div>
              </div>
            </div>
            <div v-else class="od-arches"><OdontogramArch v-for="(row, i) in group.rows" :key="row.label" :teeth="row.teeth" :upper="i === 0" :selected="selected" :records="modelValue" :disabled="locked" @select="selectTooth" /></div>
          </div>
          <div v-if="view === 'classic'" class="od-legend"><span><i style="background:#fff" />Sin registro</span><span><i style="background:#f2a2a8" />Caries / fractura</span><span><i style="background:#bad4f6" />Restauración / tratamiento</span><span><i style="background:#cbd5e1" />Ausente / no erupcionada</span><span><i class="od-pending-dot" />Tratamiento pendiente</span></div>
          <div v-else class="od-legend od-anatomy-legend"><span><i class="od-swatch-caries" />Caries</span><span><i class="od-swatch-fracture" />Fractura</span><span><i class="od-swatch-resin" />Restauración</span><span><i class="od-swatch-gold" />Corona</span><span><i class="od-swatch-endo" />Endodoncia</span><span><i class="od-swatch-metal" />Implante</span><span><i class="od-swatch-missing" />Ausente</span><span><i class="od-swatch-unerupted" />No erupcionada</span><span><i class="od-pending-dot" />Tratamiento pendiente</span></div>
          <p class="od-disclaimer">Un área sin registro no confirma una pieza sana. Consulta los hallazgos para ver todas las condiciones coexistentes.</p>
        </section>
        <div v-if="message" class="od-notice od-success" role="status">{{ message }}</div><div v-if="error" class="od-notice od-error" role="alert">{{ error }}</div>
        <section class="od-card od-summary" aria-labelledby="od-summary-title">
          <div class="od-card-heading"><div><h2 id="od-summary-title">Resumen de la boca</h2><p>{{ showHistory ? 'Todos los hallazgos y tratamientos' : 'Hallazgos vigentes y tratamientos pendientes' }} · toca una pieza para abrirla</p></div><button class="od-text-button" type="button" :aria-pressed="showHistory" @click="showHistory = !showHistory">{{ showHistory ? 'Solo vigentes' : 'Ver historial' }}</button></div>
          <div class="od-summary-counts"><span><strong>{{ activeCount }}</strong> hallazgos vigentes</span><span><strong>{{ pendingCount }}</strong> tratamientos pendientes</span></div>
          <p v-if="!summary.length" class="od-empty">Aún no hay registros{{ showHistory ? '' : ' vigentes' }}. Abre una pieza y registra lo que encuentres.</p>
          <div v-else class="od-table-scroll"><table class="od-table"><thead><tr><th>Pieza</th><th>Registro</th><th>Caras</th><th>Estado</th><th>Profesional</th><th>Fecha</th></tr></thead><tbody><tr v-for="item in summary" :key="`${item.tooth}-${item.entry.id}`"><td><button class="od-piece-link" type="button" @click="selectTooth(item.tooth)">{{ item.tooth }}</button></td><td><strong>{{ entryLabel(item.entry) }}</strong><small>{{ item.entry.kind === 'finding' ? 'Hallazgo' : 'Tratamiento' }}</small></td><td>{{ surfacesLabel(item.entry.surfaces,item.tooth) }}</td><td><span class="od-state" :class="`od-state-${item.entry.status}`">{{ item.entry.reset ? 'Restablecido' : statusLabels[item.entry.status] }}</span></td><td>{{ item.entry.professional || 'Sin asignar' }}</td><td>{{ date(item.entry.createdAt) }}</td></tr></tbody></table></div>
        </section>
      </main>
      <aside class="od-card od-editor" aria-label="Ficha de la pieza">
        <div class="od-editor-heading"><button type="button" class="od-icon-button" :disabled="locked" aria-label="Pieza anterior" @click="move(-1)"><i class="bx bx-chevron-left" /></button><div><h2>Pieza {{ selected }}</h2><p>{{ toothName(selected) }}</p></div><button type="button" class="od-icon-button" :disabled="locked" aria-label="Pieza siguiente" @click="move(1)"><i class="bx bx-chevron-right" /></button></div>
        <div class="od-editor-body">
          <div class="od-previews"><div><OdontogramToothPreview :tooth="selected" :entries="selectedEntries" view="occlusal" /><span>Oclusal</span></div><div><OdontogramToothPreview :tooth="selected" :entries="selectedEntries" view="vestibular" /><span>Vestibular</span></div></div>
          <button class="od-reset-piece" type="button" :disabled="locked" @click="resetSelectedTooth"><i class="bx bx-reset" aria-hidden="true" />Restablecer pieza {{ selected }}</button>
          <div class="od-segment od-kind" role="group" aria-label="Tipo de registro"><button type="button" :class="{ active: kind === 'finding' }" :aria-pressed="kind === 'finding'" :disabled="locked" @click="kind = 'finding'">Hallazgo</button><button type="button" :class="{ active: kind === 'treatment' }" :aria-pressed="kind === 'treatment'" :disabled="locked" @click="kind = 'treatment'">Tratamiento</button></div>
          <div class="od-large-surfaces" :class="{ 'od-whole-finding': wholeFinding }"><OdontogramSurfaces :tooth="selected" :entries="selectedEntries" :selected="surfaces" labels :disabled="locked || wholeFinding" @select="toggleSurface" /></div>
          <div class="od-whole"><button type="button" :class="{ active: !surfaces.length }" :aria-pressed="!surfaces.length" :disabled="locked" @click="surfaces = []">Pieza completa</button></div>
          <p class="od-surface-help">{{ wholeFinding ? 'Este hallazgo abarca la pieza completa.' : 'Toca las caras afectadas; puedes marcar varias.' }}</p>
          <form @submit.prevent="register()"><fieldset :disabled="locked">
            <template v-if="kind === 'finding'"><legend class="od-field-label">¿Qué encontraste?</legend><div class="od-condition-options" role="radiogroup" aria-label="Hallazgo"><label v-for="item in findingOptions" :key="item.value" :style="{ '--condition-color': item.color }" :class="{ active: condition === item.value }"><input v-model="condition" type="radio" name="od-condition" :value="item.value" />{{ item.label }}</label></div></template>
            <template v-else><label for="od-procedure" class="od-field-label">Procedimiento</label><input id="od-procedure" v-model="procedure" class="form-control" maxlength="200" required /><div class="od-procedure-options"><button v-for="item in frequentProcedures" :key="item" type="button" @click="procedure = item">{{ item }}</button></div><label for="od-professional" class="od-field-label">Profesional responsable</label><input id="od-professional" v-model="professional" class="form-control mb-3" list="od-professionals" placeholder="Sin asignar" maxlength="150" /><datalist id="od-professionals"><option v-for="person in professionals" :key="person" :value="person" /></datalist></template>
            <label for="od-notes" class="od-field-label">{{ kind === 'finding' ? 'Observaciones (opcional)' : 'Indicación del tratamiento' }}</label><textarea id="od-notes" v-model="notes" class="form-control" rows="3" maxlength="1500" />
            <p class="od-registration-caption">{{ label }} · pieza {{ selected }} · {{ surfacesLabel(surfaces, selected) }}</p>
            <div class="od-registration-actions"><button type="submit" class="od-primary" :disabled="!canRegister">{{ busy ? 'Guardando…' : kind === 'finding' ? 'Registrar' : 'Planificar' }}</button><button type="button" class="od-secondary" :disabled="!canRegister" @click="register(true)">Guardar y seguir · {{ nextTooth }}</button></div>
          </fieldset></form>
          <section class="od-piece-records"><div class="od-records-heading"><h3>En esta pieza</h3><button type="button" class="od-text-button" :aria-pressed="showHistory" @click="showHistory = !showHistory">{{ showHistory ? 'Solo vigentes' : 'Ver historial' }}</button></div>
            <p v-if="!visibleEntries.length" class="od-empty">Sin {{ showHistory ? 'registros' : 'hallazgos vigentes ni tratamientos' }} para esta pieza.</p>
            <article v-for="entry in visibleEntries" :key="entry.id" class="od-entry"><div class="od-entry-title"><strong>{{ entryLabel(entry) }}</strong><span class="od-state" :class="`od-state-${entry.status}`">{{ entry.reset ? 'Restablecido' : statusLabels[entry.status] }}</span></div><p>{{ surfacesLabel(entry.surfaces, selected) }}</p><p v-if="entry.notes" class="od-entry-notes">{{ entry.notes }}</p><small>{{ date(entry.createdAt) }}<template v-if="entry.professional"> · {{ entry.professional }}</template></small>
              <div v-if="entry.kind === 'finding' && isCurrent(entry)" class="od-entry-actions"><button type="button" :disabled="locked" @click="requestChange(entry,'resolved')">Resolver</button><button type="button" :disabled="locked" @click="requestChange(entry,'discarded')">Descartar</button></div>
              <div v-if="entry.kind === 'treatment' && isCurrent(entry)" class="od-entry-actions"><button v-if="entry.status === 'planned'" type="button" :disabled="locked" @click="requestChange(entry,'in_progress')">Iniciar</button><button type="button" :disabled="locked" @click="requestChange(entry,'completed')">Completar</button><button type="button" :disabled="locked" @click="requestChange(entry,'cancelled')">Cancelar</button></div>
              <ol v-if="showHistory && (entry.history.length || entry.reset)" class="od-timeline"><li v-for="(event,i) in entry.history" :key="i"><strong>{{ statusLabels[event.status] }}</strong><span>{{ event.reason }}</span><small>{{ date(event.date) }} · {{ event.professional }}</small></li><li v-if="entry.reset"><strong>Restablecido</strong><span>{{ entry.reset.reason }}</span><small>{{ date(entry.reset.date) }} · {{ entry.reset.professional }}</small></li></ol>
            </article>
          </section>
          <p class="od-keyboard-help">Usa ‹ › o las flechas del teclado para recorrer las piezas. Los cambios de estado requieren un motivo y se conservan en el historial.</p>
        </div>
      </aside>
    </div>
    <DentalDialog v-if="change" :title="`${statusLabels[change.status]} · ${entryLabel(change.entry)}`" @close="!busy && (change = null)"><form @submit.prevent="saveChange"><p>Pieza {{ selected }} · {{ surfacesLabel(change.entry.surfaces, selected) }}</p><label for="od-change-reason" class="form-label">Motivo / evolución</label><textarea id="od-change-reason" v-model="reason" class="form-control mb-3" required rows="3" maxlength="1500" :disabled="locked" autofocus /><label for="od-change-professional" class="form-label">Profesional responsable</label><input id="od-change-professional" v-model="changeProfessional" class="form-control mb-4" required maxlength="150" :disabled="locked" /><p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p><div class="d-flex gap-2"><button class="od-primary" type="submit" :disabled="locked || !reason.trim() || !changeProfessional.trim()">{{ busy ? 'Guardando…' : 'Confirmar y guardar' }}</button><button class="od-secondary" type="button" :disabled="busy" @click="change = null">Volver</button></div></form></DentalDialog>
  </div>
</template>
