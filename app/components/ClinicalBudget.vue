<script setup lang="ts">
import type { TreatmentBudgetItem } from '~/types/clinical'
import { dentalServices, budgetCents, money } from '~/utils/clinical'
const props = defineProps<{ modelValue: TreatmentBudgetItem[] }>()
const emit = defineEmits<{ 'update:modelValue': [value: TreatmentBudgetItem[]] }>()
const service = ref(dentalServices[0]!)
const otherService = ref('')
const tooth = ref('')
const quantity = ref(1)
const unitPrice = ref<number | string>('')
const error = ref('')
const catalog = useServiceStore()
const services = computed(() => catalog.loaded.value ? catalog.services.value.filter(item=>item.active).map(item=>item.name) : dentalServices)
onMounted(() => { if (!catalog.loaded.value) catalog.load() })
function catalogPrice() {
  const item = catalog.services.value.find(item=>item.active && item.name === service.value)
  unitPrice.value = item?.price ?? ''
}
watch(service,catalogPrice)
watch(catalog.loaded,() => { if (unitPrice.value === '') catalogPrice() })
function addItem() {
  error.value = ''
  if (!services.value.includes(service.value)) { error.value = 'Selecciona un servicio activo del catálogo.'; return }
  const name = service.value === 'Otros' ? otherService.value.trim() : service.value
  if (!name) { error.value = 'Especifica el servicio.'; return }
  if (!Number.isInteger(quantity.value) || quantity.value < 1 || quantity.value > 100) { error.value = 'La cantidad debe ser un entero entre 1 y 100.'; return }
  const price = Number(unitPrice.value)
  if (unitPrice.value === '' || !Number.isFinite(price) || price < 0 || price > 1000000) { error.value = 'Ingresa un costo unitario válido desde S/ 0.00.'; return }
  emit('update:modelValue', [...props.modelValue, { id: crypto.randomUUID(), service: name, tooth: tooth.value.trim(), quantity: quantity.value, unitPrice: Math.round(price * 100) / 100 }])
  catalogPrice(); quantity.value = 1; tooth.value = ''; otherService.value = ''
}
</script>

<template>
  <div>
    <div class="clinical-section-heading"><div><h2>Servicios y costos</h2><p>Presupuesto del plan de tratamiento en soles</p></div><strong class="clinical-total">{{ money(budgetCents(modelValue)) }}</strong></div>
    <p class="text-muted small">El catálogo corresponde a tu ficha. Las tarifas configuradas en Servicios se sugieren para nuevas partidas y pueden ajustarse aquí; los presupuestos existentes conservan sus importes.</p>
    <p v-if="catalog.loadError.value" class="text-warning small" role="status">No se pudo cargar el catálogo actualizado. Se muestran los servicios originales de la ficha sin tarifas sugeridas.</p>
    <div class="clinical-entry-box">
      <div class="row g-3">
        <div class="col-lg-5"><label for="budget-service" class="form-label">Servicio</label><select id="budget-service" v-model="service" class="form-select"><option value="" disabled>Selecciona un servicio</option><option v-for="name in services" :key="name">{{ name }}</option></select></div>
        <div class="col-lg-2 col-sm-4"><label for="budget-tooth" class="form-label">Pieza(s)</label><input id="budget-tooth" v-model="tooth" class="form-control" maxlength="80" placeholder="Ej. 16, 17" /></div>
        <div class="col-lg-2 col-sm-4"><label for="budget-quantity" class="form-label">Cantidad</label><input id="budget-quantity" v-model.number="quantity" class="form-control" type="number" min="1" max="100" step="1" /></div>
        <div class="col-lg-3 col-sm-4"><label for="budget-price" class="form-label">Costo unitario (S/)</label><input id="budget-price" v-model="unitPrice" class="form-control" type="number" min="0" max="1000000" step="0.01" placeholder="0.00" /></div>
        <div v-if="service === 'Otros'" class="col-12"><label for="budget-other" class="form-label">Nombre del servicio</label><input id="budget-other" v-model="otherService" class="form-control" maxlength="200" /></div>
      </div>
      <p v-if="error" class="text-danger mt-3 mb-0" role="alert">{{ error }}</p>
      <button type="button" class="btn btn-primary mt-3" @click="addItem"><i class="bx bx-plus me-1" aria-hidden="true" />Agregar servicio</button>
    </div>
    <div class="table-responsive mt-4"><table class="table align-middle clinical-table"><thead><tr><th>Servicio</th><th>Pieza(s)</th><th>Cantidad</th><th>Costo unitario</th><th>Subtotal</th><th><span class="visually-hidden">Acción</span></th></tr></thead><tbody>
      <tr v-for="item in modelValue" :key="item.id"><td>{{ item.service }}</td><td>{{ item.tooth || '—' }}</td><td>{{ item.quantity }}</td><td>{{ money(Math.round(item.unitPrice * 100)) }}</td><td>{{ money(Math.round(item.unitPrice * 100) * item.quantity) }}</td><td><button type="button" class="btn btn-sm btn-outline-danger" :aria-label="`Quitar ${item.service} del presupuesto`" @click="emit('update:modelValue', modelValue.filter(row => row.id !== item.id))"><i class="bx bx-trash" aria-hidden="true" /></button></td></tr>
      <tr v-if="!modelValue.length"><td colspan="6" class="text-center py-4 text-muted">Aún no hay servicios en el presupuesto.</td></tr>
    </tbody><tfoot><tr><th colspan="4">Total S/</th><td colspan="2" class="fw-bold">{{ money(budgetCents(modelValue)) }}</td></tr></tfoot></table></div>
  </div>
</template>
