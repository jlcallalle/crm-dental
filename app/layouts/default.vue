<script setup lang="ts">
const collapsed = ref(false)
const mobileOpen = ref(false)
const desktop = ref(true)
const expanded = computed(() => desktop.value ? !collapsed.value : mobileOpen.value)
useHead(() => ({ bodyAttrs: {
  'data-sidebar': 'dark',
  class: [desktop.value && collapsed.value ? 'vertical-collpsed' : '', mobileOpen.value ? 'sidebar-enable' : ''].join(' ')
} }))
function toggleSidebar() {
  if (desktop.value) collapsed.value = !collapsed.value
  else mobileOpen.value = !mobileOpen.value
}
function closeSidebar(restoreFocus = false) {
  mobileOpen.value = false
  if (restoreFocus) document.getElementById('vertical-menu-toggle')?.focus()
}
onMounted(() => {
  const media = window.matchMedia('(min-width: 992px)')
  const sync = () => { desktop.value = media.matches; mobileOpen.value = false }
  const onKey = (event: KeyboardEvent) => { if (event.key === 'Escape' && mobileOpen.value) closeSidebar(true) }
  sync()
  media.addEventListener('change', sync)
  document.addEventListener('keydown', onKey)
  onBeforeUnmount(() => { media.removeEventListener('change', sync); document.removeEventListener('keydown', onKey) })
})
</script>

<template>
  <div id="layout-wrapper">
    <a class="skip-link" href="#main-content">Saltar al contenido</a>
    <AppHeader :expanded="expanded" @toggle-sidebar="toggleSidebar" />
    <AppSidebar @navigate="closeSidebar()" />
    <div class="main-content">
      <main id="main-content" class="page-content" tabindex="-1">
        <div class="container-fluid"><slot /></div>
      </main>
      <footer class="footer">
        <div class="container-fluid d-flex justify-content-between flex-wrap gap-2">
          <span>CRM Dental · Gestión de tu clínica</span><span>Panel administrativo</span>
        </div>
      </footer>
    </div>
    <div v-if="mobileOpen" class="rightbar-overlay" @click="closeSidebar(true)" />
  </div>
</template>
