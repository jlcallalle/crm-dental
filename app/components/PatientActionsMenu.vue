<script setup lang="ts">
import type { Patient } from '~/types/dashboard'
const props = defineProps<{ patient: Patient; canDelete: boolean }>()
const emit = defineEmits<{ edit: []; remove: [] }>()
const open = ref(false)
const trigger = ref<HTMLButtonElement>()
const menu = ref<HTMLElement>()
const position = ref({top:'0px',left:'0px'})
const menuId = `patient-actions-${props.patient.id}`
function close(restoreFocus = false) { open.value = false; if (restoreFocus) trigger.value?.focus() }
async function toggle() {
  if (open.value) { close(); return }
  const rect = trigger.value!.getBoundingClientRect()
  const width = 180, height = 132
  position.value = { left:`${Math.max(8,Math.min(rect.right-width,window.innerWidth-width-8))}px`,top:`${rect.bottom+height+4>window.innerHeight?Math.max(8,rect.top-height-4):rect.bottom+4}px` }
  open.value = true
  await nextTick()
  menu.value?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
}
function keydown(event: KeyboardEvent) {
  if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); close(true); return }
  const items = [...(menu.value?.querySelectorAll<HTMLElement>('[role="menuitem"]:not(:disabled)') ?? [])]
  const index = items.indexOf(document.activeElement as HTMLElement)
  let next: number
  if (event.key === 'ArrowDown') next = (index+1)%items.length
  else if (event.key === 'ArrowUp') next = (index-1+items.length)%items.length
  else if (event.key === 'Home') next = 0
  else if (event.key === 'End') next = items.length-1
  else return
  event.preventDefault(); items[next]?.focus()
}
onMounted(()=>{
  const outside = (event:Event)=>{ if (!menu.value?.contains(event.target as Node) && !trigger.value?.contains(event.target as Node)) close() }
  const dismiss = ()=>close()
  document.addEventListener('pointerdown',outside)
  document.addEventListener('focusin',outside)
  window.addEventListener('scroll',dismiss,true)
  window.addEventListener('resize',dismiss)
  onBeforeUnmount(()=>{
    document.removeEventListener('pointerdown',outside);document.removeEventListener('focusin',outside)
    window.removeEventListener('scroll',dismiss,true);window.removeEventListener('resize',dismiss)
  })
})
</script>

<template>
  <button ref="trigger" class="patient-actions-trigger" type="button" :aria-label="`Acciones de ${patient.name}`" aria-haspopup="menu" :aria-expanded="open" :aria-controls="open ? menuId : undefined" @click="toggle" @keydown.down.prevent="toggle" @keydown.esc.stop="close(true)"><i class="mdi mdi-dots-horizontal" aria-hidden="true" /></button>
  <Teleport to="body"><div v-if="open" :id="menuId" ref="menu" class="patient-actions-dropdown" :style="position" role="menu" :aria-label="`Acciones de ${patient.name}`" @keydown="keydown">
    <NuxtLink :to="`/patients/${patient.id}`" role="menuitem" @click="close()"><i class="bx bx-file action-history" aria-hidden="true" />Historia Clínica</NuxtLink>
    <button type="button" role="menuitem" @click="close(); emit('edit')"><i class="bx bx-edit-alt action-edit" aria-hidden="true" />Editar</button>
    <button type="button" role="menuitem" :disabled="!canDelete" :title="canDelete ? undefined : 'Solo los administradores pueden eliminar pacientes'" @click="close(); emit('remove')"><i class="bx bx-trash action-delete" aria-hidden="true" />Eliminar</button>
  </div></Teleport>
</template>

<style scoped>
.patient-actions-trigger { display:inline-flex;align-items:center;justify-content:center;width:34px;height:34px;border:1px solid transparent;border-radius:4px;background:transparent;color:#24426a;font-size:20px; }
.patient-actions-trigger:hover,.patient-actions-trigger[aria-expanded=true] { color:#1f58a8;background:#f3f6f9;border-color:#d3dcff;box-shadow:0 0 0 2px #556ee61a; }
.patient-actions-dropdown { position:fixed;z-index:1060;min-width:180px;padding:8px 0;border:0;border-radius:3px;background:#fff;box-shadow:0 8px 24px #12263f1f; }
.patient-actions-dropdown a,.patient-actions-dropdown button { display:flex;align-items:center;gap:10px;min-height:36px;width:100%;padding:8px 20px;border:0;background:transparent;color:#495057;font-size:13px;text-align:left;text-decoration:none;white-space:nowrap; }
.patient-actions-dropdown a:hover,.patient-actions-dropdown button:hover:not(:disabled),.patient-actions-dropdown [role=menuitem]:focus-visible { background:#f3f6f9;outline:none; }
.patient-actions-dropdown button:disabled { opacity:.45;cursor:not-allowed; }
.patient-actions-dropdown i { width:16px;font-size:16px; }
.action-history { color:#50a5f1; }.action-edit { color:#34c38f; }.action-delete { color:#f46a6a; }
.patient-actions-trigger:focus-visible { outline:2px solid #556ee6;outline-offset:2px; }
</style>
