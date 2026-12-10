<script setup lang="ts">
import type { DentalService } from '~/types/service'
import { money } from '~/utils/clinical'
useHead({title:'Servicios | CRM Dental'})
const { services,loaded,loading,loadError,load,create,update } = useServiceStore()
const user = useCurrentUser()
const isAdmin = computed(()=>user.value?.role === 'admin')
await useAsyncData('services-page',()=>load())
const search = ref('')
const status = ref('all')
const normalize = (text: string) => text.normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLocaleLowerCase('es')
const matches = computed(()=>services.value.filter(item=>normalize(item.name).includes(normalize(search.value.trim())) && (status.value === 'all' || (status.value === 'active' && item.active) || (status.value === 'inactive' && !item.active) || (status.value === 'unpriced' && item.price === null))))
const dialogOpen = ref(false)
const editing = ref<DentalService>()
const form = reactive({name:'',price:'' as number | string,active:true})
const saving = ref(false)
const formError = ref('')
const notice = ref('')
function open(item?: DentalService) {
  editing.value = item ? {...item} : undefined
  form.name = item?.name ?? ''; form.price = item?.price ?? ''; form.active = item?.active ?? true
  formError.value = ''; dialogOpen.value = true
}
async function save() {
  if (saving.value) return
  formError.value = ''
  const price = form.price === '' ? null : Number(form.price)
  if (form.name.trim().length < 2) { formError.value = 'Ingresa el nombre del servicio.'; return }
  if (price !== null && (!Number.isFinite(price) || price < 0 || price > 1000000 || Math.abs(price * 100 - Math.round(price * 100)) > 0.00001)) { formError.value = 'Ingresa un costo válido con hasta dos decimales.'; return }
  saving.value = true
  try {
    const input = {name:form.name.trim(),price,active:form.active}
    if (editing.value) await update(editing.value,input)
    else await create(input)
    dialogOpen.value = false; notice.value = editing.value ? 'Servicio actualizado.' : 'Servicio registrado.'
  } catch (cause) { formError.value = serviceErrorMessage(cause) }
  finally { saving.value = false }
}
</script>

<template>
  <div class="home-page services-page">
    <div class="page-title-box d-flex align-items-center justify-content-between"><h1 class="mb-0 font-size-18">Servicios</h1><NuxtLink to="/" class="text-muted">Dashboard <i class="bx bx-chevron-right" aria-hidden="true" /> Servicios</NuxtLink></div>
    <div class="metric-grid mb-4"><DashboardMetric :value="services.length" label="Servicios registrados" icon="bx bx-list-check" color="green" /><DashboardMetric :value="services.filter(item=>item.active).length" label="Servicios activos" icon="bx bx-check-circle" color="purple" /><DashboardMetric :value="services.filter(item=>item.price === null).length" label="Sin precio asignado" icon="bx bx-money" color="orange" /></div>
    <div v-if="notice" class="dashboard-notice" role="status"><span>{{ notice }}</span><button type="button" aria-label="Cerrar aviso" @click="notice = ''"><i class="bx bx-x" aria-hidden="true" /></button></div>
    <section class="home-card services-card">
      <div class="section-heading mb-4 flex-wrap gap-3"><div><h2>Catálogo de servicios</h2><p class="text-muted mt-2 mb-0">Tratamientos de la ficha odontológica y costos en soles.</p></div><button v-if="isAdmin" class="btn-session" type="button" :disabled="!loaded || loading" @click="open()"><i class="bx bx-plus" aria-hidden="true" />Nuevo servicio</button></div>
      <div v-if="loadError" class="alert alert-danger" role="alert">{{ loadError }} <button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="loading" @click="load">Reintentar</button></div>
      <div class="d-flex gap-3 flex-wrap mb-4"><div class="services-search"><label for="services-search" class="form-label">Buscar servicio</label><input id="services-search" v-model="search" type="search" class="form-control" placeholder="Nombre del tratamiento" /></div><div><label for="services-status" class="form-label">Mostrar</label><select id="services-status" v-model="status" class="form-select"><option value="all">Todos los servicios</option><option value="active">Activos</option><option value="inactive">Inactivos</option><option value="unpriced">Sin precio asignado</option></select></div><button type="button" class="btn btn-light align-self-end" :disabled="loading" @click="load"><i class="bx bx-refresh" aria-hidden="true" />Actualizar</button></div>
      <p class="text-muted small">Los costos vacíos de la ficha se registran como “Sin asignar”. Un importe de S/ 0.00 se muestra únicamente si se ingresa explícitamente.</p>
      <div class="attendance-table-wrap" :aria-busy="loading"><table class="attendance-table"><caption class="visually-hidden">Catálogo de servicios odontológicos</caption><thead><tr><th>Servicio</th><th>Costo (S/)</th><th>Estado</th><th v-if="isAdmin">Acciones</th></tr></thead><tbody>
        <tr v-for="item in matches" :key="item.id"><td class="fw-medium">{{ item.name }}</td><td class="text-nowrap">{{ item.price === null ? 'Sin asignar' : money(Math.round(item.price * 100)) }}</td><td><span class="status-pill" :class="item.active ? 'status-confirmed' : 'status-missed'">{{ item.active ? 'Activo' : 'Inactivo' }}</span></td><td v-if="isAdmin"><button type="button" class="btn btn-sm btn-light" :aria-label="'Editar ' + item.name" :disabled="loading" @click="open(item)"><i class="bx bx-edit-alt" aria-hidden="true" />Editar</button></td></tr>
        <tr v-if="!matches.length"><td :colspan="isAdmin ? 4 : 3" class="text-muted text-center py-5">{{ loading ? 'Cargando servicios…' : loadError ? 'No se pudo cargar el catálogo.' : search || status !== 'all' ? 'No hay servicios con estos filtros.' : 'No hay servicios registrados.' }}</td></tr>
      </tbody></table></div><p class="text-muted small mb-0 mt-3">{{ matches.length }} de {{ services.length }} servicios</p>
    </section>
    <DentalDialog v-if="dialogOpen" :title="editing ? 'Editar servicio' : 'Nuevo servicio'" @close="!saving && (dialogOpen = false)"><form @submit.prevent="save"><fieldset :disabled="saving"><label for="service-name" class="form-label">Nombre del servicio</label><input id="service-name" v-model="form.name" class="form-control mb-3" required minlength="2" maxlength="200" /><label for="service-price" class="form-label">Costo en soles (opcional)</label><input id="service-price" v-model="form.price" class="form-control" type="number" min="0" max="1000000" step="0.01" placeholder="Sin asignar" aria-describedby="service-price-help" /><p id="service-price-help" class="small text-muted mt-2">Deja vacío para registrar el servicio sin precio. Los cambios de tarifa no modifican presupuestos ya registrados.</p><div class="form-check my-4"><input id="service-active" v-model="form.active" class="form-check-input" type="checkbox" /><label for="service-active" class="form-check-label">Servicio activo</label></div><p v-if="formError" class="alert alert-danger" role="alert">{{ formError }}</p><div class="dialog-actions"><button type="button" class="btn btn-light" @click="dialogOpen = false">Cancelar</button><button type="submit" class="btn-session">{{ saving ? 'Guardando…' : 'Guardar servicio' }}</button></div></fieldset></form></DentalDialog>
  </div>
</template>

<style scoped>
.services-card { padding: 26px; }
.services-search { flex: 1; min-width: 180px; max-width: 420px; }
@media(max-width:640px) { .services-card { padding: 18px; } }
</style>
