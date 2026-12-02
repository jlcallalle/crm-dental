<script setup lang="ts">
defineProps<{ title: string }>()
const emit = defineEmits<{ close: [] }>()
const dialog = ref<HTMLDialogElement>()
let previousFocus: HTMLElement | null = null
onMounted(() => { previousFocus = document.activeElement as HTMLElement; dialog.value?.showModal() })
onBeforeUnmount(() => { dialog.value?.close(); previousFocus?.focus() })
</script>
<template>
  <dialog ref="dialog" class="dental-dialog" aria-labelledby="dialog-title" @cancel.prevent="emit('close')" @click="event => { if (event.target === dialog) emit('close') }">
    <div class="dental-dialog-heading"><h2 id="dialog-title">{{ title }}</h2><button type="button" class="modal-close-button" aria-label="Cerrar" @click="emit('close')"><i class="bx bx-x" aria-hidden="true" /></button></div>
    <slot />
  </dialog>
</template>
