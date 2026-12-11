<script setup lang="ts">
import { attachmentCategories } from '~/config/attachmentTypes'
interface Attachment { key:string; name:string; type:string; size:number; createdAt:string; category:string; description:string }
const props = defineProps<{patientId:number}>()
const files = ref<Attachment[]>([])
const loading = ref(false), uploading = ref(false)
const deleting = ref(false), pendingDelete = ref<Attachment | null>(null)
const deleteError = ref('')
const busy = computed(()=>loading.value || uploading.value || deleting.value)
const error = ref(''), notice = ref('')
const input = ref<HTMLInputElement>()
const category = ref(''), description = ref('')
const endpoint = computed(()=>`/api/patients/${props.patientId}/attachments`)
const errorMessage = (cause:unknown) => {
  const e = cause as {data?:{data?:{message?:string};message?:string}}
  return e.data?.data?.message ?? e.data?.message ?? 'No se pudo completar la operación. Inténtalo nuevamente.'
}
async function load() {
  if (busy.value) return
  loading.value = true; error.value = ''
  try { files.value = await $fetch<Attachment[]>(endpoint.value) }
  catch(cause) { error.value = errorMessage(cause) }
  finally { loading.value = false }
}
async function upload() {
  const file = input.value?.files?.[0]
  if (!file || busy.value) return
  error.value = ''; notice.value = ''
  if (!(attachmentCategories as readonly string[]).includes(category.value)) { error.value = 'Selecciona un tipo de adjunto.'; return }
  if (description.value.length > 1000) { error.value = 'La descripción debe tener como máximo 1000 caracteres.'; return }
  if (!['image/jpeg','image/png','image/webp','application/pdf'].includes(file.type)) { error.value = 'Selecciona un archivo JPG, PNG, WebP o PDF.'; return }
  if (!file.size || file.size > 3*1024*1024) { error.value = 'El archivo debe pesar entre 1 byte y 3 MB.'; return }
  uploading.value = true
  try {
    const saved = await $fetch<Attachment>(endpoint.value,{method:'POST',body:file,headers:{'Content-Type':file.type,'X-File-Name':encodeURIComponent(file.name),'X-Attachment-Metadata':encodeURIComponent(JSON.stringify({category:category.value,description:description.value.trim()}))},retry:0})
    files.value = [saved,...files.value]
    if (input.value) input.value.value = ''
    category.value = ''; description.value = ''
    notice.value = 'Adjunto guardado correctamente.'
  } catch(cause) { error.value = errorMessage(cause) }
  finally { uploading.value = false }
}
function confirmDelete(file:Attachment) {
  if (busy.value) return
  deleteError.value = ''; pendingDelete.value = file
}
async function remove() {
  const file = pendingDelete.value
  if (!file || busy.value) return
  deleting.value = true; deleteError.value = ''; notice.value = ''
  try {
    await $fetch(`${endpoint.value}/${encodeURIComponent(file.key)}`,{method:'DELETE',retry:0})
    files.value = files.value.filter(item=>item.key !== file.key)
    pendingDelete.value = null
    notice.value = 'Adjunto eliminado correctamente.'
  } catch(cause) { deleteError.value = errorMessage(cause) }
  finally { deleting.value = false }
}
const sizeLabel = (bytes:number) => bytes >= 1024*1024 ? `${(bytes/(1024*1024)).toFixed(1)} MB` : `${Math.max(1,Math.round(bytes/1024))} KB`
const dateLabel = (date:string) => date && !Number.isNaN(Date.parse(date)) ? new Intl.DateTimeFormat('es-PE',{dateStyle:'medium',timeZone:'America/Lima'}).format(new Date(date)) : '—'
onMounted(load)
</script>

<template>
  <section class="card mt-4" aria-labelledby="patient-attachments-heading">
    <div class="card-body">
      <div class="clinical-section-heading">
        <div><h2 id="patient-attachments-heading"><i class="bx bx-paperclip me-1" aria-hidden="true" />Adjuntos</h2><p>Imágenes de placas, resonancias y otros documentos del paciente.</p></div>
        <button type="button" class="btn btn-light" :disabled="busy" @click="load">Actualizar</button>
      </div>
      <form class="mb-4" @submit.prevent="upload">
        <div class="row">
          <div class="col-md-4 mb-3"><label for="patient-attachment-category" class="form-label">Tipo <span class="text-danger" aria-hidden="true">*</span></label><select id="patient-attachment-category" v-model="category" class="form-select" required :disabled="busy"><option disabled value="">Selecciona un tipo</option><option v-for="item in attachmentCategories" :key="item" :value="item">{{ item }}</option></select></div>
          <div class="col-md-8 mb-3"><label for="patient-attachment-description" class="form-label">Descripción <span class="text-muted">(opcional)</span></label><textarea id="patient-attachment-description" v-model="description" class="form-control" rows="2" maxlength="1000" placeholder="Ej.: Radiografía panorámica de control" :disabled="busy" /></div>
        </div>
        <label for="patient-attachment-file" class="form-label">Seleccionar imagen o PDF</label>
        <div class="d-flex gap-2 flex-wrap"><input id="patient-attachment-file" ref="input" type="file" class="form-control" style="flex:1;min-width:200px" accept=".jpg,.jpeg,.png,.webp,.pdf,image/jpeg,image/png,image/webp,application/pdf" :disabled="busy" aria-describedby="attachment-help" /><button type="submit" class="btn btn-primary" :disabled="busy"><span v-if="uploading" class="spinner-border spinner-border-sm me-1" aria-hidden="true" />{{ uploading ? 'Subiendo…' : 'Subir adjunto' }}</button></div>
        <small id="attachment-help" class="text-muted">JPG, PNG, WebP o PDF · Máximo 3 MB por archivo. Se guarda directamente en la ficha de este paciente.</small>
      </form>
      <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
      <p v-if="notice" class="alert alert-success" role="status">{{ notice }}</p>
      <p v-if="loading" class="text-muted" role="status">Cargando adjuntos…</p>
      <p v-else-if="!files.length && !error" class="text-muted mb-0">Este paciente aún no tiene adjuntos.</p>
      <div v-if="files.length" class="table-responsive">
        <table class="table clinical-table align-middle mb-0"><thead><tr><th scope="col">Archivo</th><th scope="col">Tipo</th><th scope="col">Descripción</th><th scope="col">Formato</th><th scope="col">Tamaño</th><th scope="col">Fecha</th><th scope="col">Acción</th></tr></thead><tbody>
          <tr v-for="file in files" :key="file.key"><td style="min-width:160px;overflow-wrap:anywhere"><i :class="file.type === 'application/pdf' ? 'bx bxs-file-pdf me-2 text-danger' : 'bx bx-image me-2 text-primary'" aria-hidden="true" />{{ file.name }}</td><td>{{ file.category || 'Otro' }}</td><td style="min-width:180px;max-width:320px;white-space:pre-wrap;overflow-wrap:anywhere">{{ file.description || '—' }}</td><td>{{ file.type === 'application/pdf' ? 'PDF' : file.type.replace('image/','').toUpperCase() }}</td><td>{{ sizeLabel(file.size) }}</td><td class="text-nowrap">{{ dateLabel(file.createdAt) }}</td><td><a :href="`${endpoint}/${encodeURIComponent(file.key)}`" class="btn btn-sm btn-outline-primary" download :aria-label="`Descargar ${file.name}`">Descargar</a><button type="button" class="btn btn-sm btn-outline-danger ms-2" :disabled="busy" :aria-label="`Eliminar ${file.name}`" @click="confirmDelete(file)"><i class="bx bx-trash me-1" aria-hidden="true" />Eliminar</button></td></tr>
        </tbody></table>
      </div>
    </div>
  </section>
  <DentalDialog v-if="pendingDelete" title="Eliminar adjunto" @close="!deleting && (pendingDelete = null)">
    <p>¿Deseas eliminar <strong>{{ pendingDelete.name }}</strong> de la ficha del paciente?</p>
    <p class="text-muted">El archivo y su descripción se eliminarán de forma permanente.</p>
    <p v-if="deleteError" class="alert alert-danger" role="alert">{{ deleteError }}</p>
    <div class="d-flex justify-content-end gap-2"><button type="button" class="btn btn-light" :disabled="deleting" @click="pendingDelete = null">Cancelar</button><button type="button" class="btn btn-danger" :disabled="deleting" @click="remove"><span v-if="deleting" class="spinner-border spinner-border-sm me-1" aria-hidden="true" />{{ deleting ? 'Eliminando…' : 'Eliminar adjunto' }}</button></div>
  </DentalDialog>
</template>
