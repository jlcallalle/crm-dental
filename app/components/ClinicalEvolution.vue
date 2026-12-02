<script setup lang="ts">
import type { ClinicalEvolution } from '~/types/clinical'
import { evolutionBalances, paymentCents, money } from '~/utils/clinical'
import { formatDate } from '~/composables/useDentalDashboard'
const props = defineProps<{ modelValue: ClinicalEvolution[]; total: number; today: string; dentist: string }>()
const emit = defineEmits<{ 'update:modelValue': [value: ClinicalEvolution[]] }>()
const date = ref(props.today)
const treatment = ref('')
const dentist = ref(props.dentist)
watch(() => props.dentist, (value, previous) => {
  if (!dentist.value || dentist.value === previous) dentist.value = value
})
const payment = ref<number | string>(0)
const error = ref('')
const rows = computed(() => evolutionBalances(props.total, props.modelValue))
function addEntry() {
  error.value = ''
  if (!date.value || date.value > props.today) { error.value = 'Indica una fecha de atención válida, hasta hoy.'; return }
  if (!treatment.value.trim() || !dentist.value.trim()) { error.value = 'Completa el tratamiento realizado y el profesional responsable.'; return }
  const amount = Number(payment.value)
  if (payment.value === '' || !Number.isFinite(amount) || amount < 0 || amount > 1000000) { error.value = 'Ingresa un abono válido desde S/ 0.00.'; return }
  if (Math.round(amount * 100) > Math.max(0, props.total - paymentCents(props.modelValue))) { error.value = 'El abono supera el saldo pendiente del presupuesto.'; return }
  emit('update:modelValue', [...props.modelValue, { id: crypto.randomUUID(), date: date.value, treatment: treatment.value.trim(), dentist: dentist.value.trim(), payment: Math.round(amount * 100) / 100 }])
  treatment.value = ''; payment.value = 0
}
</script>

<template>
  <div>
    <div class="clinical-section-heading"><div><h2>Evolución y tratamientos realizados</h2><p>Fecha, tratamiento, profesional, abono a cuenta y saldo</p></div></div>
    <div class="clinical-entry-box">
      <div class="row g-3">
        <div class="col-md-4"><label for="evolution-date" class="form-label">Fecha de atención</label><input id="evolution-date" v-model="date" class="form-control" type="date" :max="today" /></div>
        <div class="col-md-5"><label for="evolution-dentist" class="form-label">Dr(a). responsable</label><input id="evolution-dentist" v-model="dentist" class="form-control" maxlength="150" /></div>
        <div class="col-md-3"><label for="evolution-payment" class="form-label">A cuenta (S/)</label><input id="evolution-payment" v-model="payment" class="form-control" type="number" min="0" max="1000000" step="0.01" /></div>
        <div class="col-12"><label for="evolution-treatment" class="form-label">Tratamiento realizado</label><textarea id="evolution-treatment" v-model="treatment" class="form-control" rows="3" maxlength="3000" placeholder="Describe la atención realizada y las observaciones de esta visita." /></div>
      </div>
      <p v-if="error" class="text-danger mt-3 mb-0" role="alert">{{ error }}</p>
      <button type="button" class="btn btn-primary mt-3" @click="addEntry"><i class="bx bx-plus me-1" aria-hidden="true" />Agregar evolución</button>
    </div>
    <div class="table-responsive mt-4"><table class="table align-middle clinical-table"><thead><tr><th>Fecha</th><th>Tratamiento realizado</th><th>Dr(a).</th><th>A cuenta</th><th>Saldo</th></tr></thead><tbody>
      <tr v-for="row in rows" :key="row.id"><td class="text-nowrap">{{ formatDate(row.date, { day: '2-digit', month: '2-digit', year: 'numeric' }) }}</td><td class="evolution-text">{{ row.treatment }}</td><td>{{ row.dentist }}</td><td class="text-nowrap">{{ money(Math.round(row.payment * 100)) }}</td><td class="text-nowrap">{{ money(row.balance) }}</td></tr>
      <tr v-if="!rows.length"><td colspan="5" class="text-center py-4 text-muted">Aún no se ha registrado una atención.</td></tr>
    </tbody></table></div>
    <p class="text-muted small">El saldo se calcula sobre el presupuesto actual y los abonos acumulados, en orden de fecha. Un saldo negativo representa un saldo a favor.</p>
  </div>
</template>
