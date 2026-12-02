<script setup lang="ts">
import type { ToothRecord, ToothCondition, ToothSurface } from '~/types/clinical'
import { toothRows, toothConditions } from '~/utils/clinical'
const props = defineProps<{ modelValue: ToothRecord[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: ToothRecord[]] }>()
const selected = ref<number | null>(null)
const condition = ref<ToothCondition>('unrecorded')
const surfaces = ref<ToothSurface[]>([])
const notes = ref('')
const surfaceOptions: { value: ToothSurface; label: string }[] = [
  { value: 'vestibular', label: 'Vestibular' }, { value: 'lingual', label: 'Lingual / palatina' },
  { value: 'mesial', label: 'Mesial' }, { value: 'distal', label: 'Distal' }, { value: 'occlusal', label: 'Oclusal / incisal' }
]
const entry = (tooth: number) => props.modelValue.find(item => item.tooth === tooth)
const info = (tooth: number) => toothConditions.find(item => item.value === (entry(tooth)?.condition ?? 'unrecorded'))!
function selectTooth(tooth: number) {
  selected.value = tooth
  const item = entry(tooth)
  condition.value = item?.condition ?? 'unrecorded'
  surfaces.value = [...(item?.surfaces ?? [])]
  notes.value = item?.notes ?? ''
}
function applyTooth() {
  if (selected.value === null) return
  const items = props.modelValue.filter(item => item.tooth !== selected.value)
  if (condition.value !== 'unrecorded' || notes.value.trim()) items.push({ tooth: selected.value, condition: condition.value, surfaces: [...surfaces.value], notes: notes.value.trim() })
  emit('update:modelValue', items)
}
</script>

<template>
  <div>
    <div class="clinical-section-heading"><div><h2>Odontograma</h2><p>Dentición permanente y temporal · Numeración FDI</p></div><span class="count-pill">{{ modelValue.length }} piezas registradas</span></div>
    <p class="text-muted small">Selecciona una pieza para registrar su condición, superficies y observaciones. El esquema utiliza la leyenda de esta pantalla.</p>
    <div class="odontogram-legend"><span v-for="item in toothConditions" :key="item.value"><i :style="{ background: item.color }" />{{ item.label }}</span></div>
    <div class="odontogram-scroll" role="region" aria-label="Odontograma, desplazamiento horizontal" tabindex="0">
      <div class="odontogram-board">
        <div class="odontogram-orientation"><span>Derecha del paciente</span><span>Izquierda del paciente</span></div>
        <section v-for="row in toothRows" :key="row.label" class="odontogram-row" :aria-label="row.label">
          <h3>{{ row.label }}</h3>
          <div class="tooth-grid" :style="{ gridTemplateColumns: `repeat(${row.teeth.length}, 1fr)` }" :class="{ 'temporary-teeth': row.teeth.length === 10 }">
            <button v-for="tooth in row.teeth" :key="tooth" type="button" class="tooth-button" :class="{ selected: selected === tooth }" :aria-label="`Pieza ${tooth}: ${info(tooth).label}`" :aria-pressed="selected === tooth" :style="{ '--tooth-color': info(tooth).color }" @click="selectTooth(tooth)">
              <strong>{{ tooth }}</strong>
              <svg viewBox="0 0 40 52" width="36" height="48" aria-hidden="true">
                <path d="M20 8 C8 0 2 10 5 24 C7 32 10 49 15 47 L19 31 Q20 29 21 31 L25 47 C30 49 33 32 35 24 C38 10 32 0 20 8Z" fill="white" stroke="currentColor" stroke-width="2" />
                <path v-if="entry(tooth)?.condition === 'missing' || entry(tooth)?.condition === 'extraction'" d="M6 9L34 45 M34 9L6 45" stroke="currentColor" stroke-width="3" />
                <circle v-else-if="entry(tooth) && entry(tooth)?.condition !== 'unrecorded'" cx="20" cy="17" r="7" fill="currentColor" opacity=".25" />
              </svg>
              <span class="tooth-surface-dots" aria-hidden="true"><i v-for="surface in surfaceOptions" :key="surface.value" :class="{ marked: entry(tooth)?.surfaces.includes(surface.value) }" /></span>
            </button>
          </div>
        </section>
      </div>
    </div>
    <div v-if="selected" class="tooth-editor mt-4">
      <h3 class="font-size-16">Pieza {{ selected }}</h3>
      <div class="row">
        <div class="col-md-4 mb-3"><label for="tooth-condition" class="form-label">Condición de la pieza</label><select id="tooth-condition" v-model="condition" class="form-select"><option v-for="item in toothConditions" :key="item.value" :value="item.value">{{ item.label }}</option></select></div>
        <fieldset class="col-md-8 mb-3"><legend class="form-label font-size-13">Superficies afectadas</legend><div class="d-flex gap-3 flex-wrap"><label v-for="surface in surfaceOptions" :key="surface.value" class="form-check"><input v-model="surfaces" type="checkbox" class="form-check-input" :value="surface.value" />{{ surface.label }}</label></div></fieldset>
      </div>
      <label for="tooth-notes" class="form-label">Observaciones de la pieza</label><textarea id="tooth-notes" v-model="notes" class="form-control mb-3" rows="2" maxlength="1500" />
      <button type="button" class="btn btn-primary" @click="applyTooth">Aplicar a la pieza {{ selected }}</button><small class="text-muted ms-2">Luego guarda la historia clínica.</small>
    </div>
    <div v-if="modelValue.length" class="table-responsive mt-4"><table class="table align-middle"><thead><tr><th>Pieza</th><th>Condición</th><th>Superficies</th><th>Observaciones</th></tr></thead><tbody><tr v-for="item in [...modelValue].sort((a, b) => a.tooth - b.tooth)" :key="item.tooth"><td><button type="button" class="btn btn-sm btn-light" @click="selectTooth(item.tooth)">{{ item.tooth }}</button></td><td>{{ info(item.tooth).label }}</td><td>{{ item.surfaces.map(value => surfaceOptions.find(option => option.value === value)?.label).join(', ') || 'Pieza completa / sin especificar' }}</td><td>{{ item.notes || '—' }}</td></tr></tbody></table></div>
  </div>
</template>
