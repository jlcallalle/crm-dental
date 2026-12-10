<script setup lang="ts">
defineProps<{ expanded: boolean }>()
defineEmits<{ 'toggle-sidebar': [] }>()
const dropdown = ref<HTMLElement>()
const trigger = ref<HTMLButtonElement>()
const open = ref(false)
const signingOut = ref(false)
const logoutError = ref('')
const currentUser = useCurrentUser()
async function logout() {
  signingOut.value = true
  logoutError.value = ''
  try {
    await $fetch('/api/auth/logout', { method: 'POST' })
    clearNuxtData('dental-users')
    clearNuxtState(key => key.startsWith('dental-') || key === 'appointment-draft')
    await navigateTo('/login', { replace: true })
  } catch {
    logoutError.value = 'No se pudo cerrar sesión. Inténtalo nuevamente.'
  } finally {
    signingOut.value = false
  }
}
function close() { open.value = false; trigger.value?.focus() }
onMounted(() => {
  const outside = (event: Event) => { if (!dropdown.value?.contains(event.target as Node)) open.value = false }
  document.addEventListener('click', outside)
  document.addEventListener('focusin', outside)
  onBeforeUnmount(() => { document.removeEventListener('click', outside); document.removeEventListener('focusin', outside) })
})
</script>

<template>
  <header id="page-topbar">
    <div class="navbar-header">
      <div class="d-flex align-items-center">
        <div class="navbar-brand-box">
          <NuxtLink to="/" class="logo logo-light dental-brand" aria-label="CRM Dental, inicio">
            <span class="logo-sm"><i class="mdi mdi-tooth-outline" aria-hidden="true" /></span>
            <span class="logo-lg"><i class="mdi mdi-tooth-outline" aria-hidden="true" /> <span>CRM <strong>Dental</strong></span></span>
          </NuxtLink>
        </div>
        <button id="vertical-menu-toggle" class="btn btn-sm px-3 font-size-16 header-item" type="button" :aria-expanded="expanded" aria-controls="side-menu" :aria-label="expanded ? 'Contraer menú lateral' : 'Expandir menú lateral'" @click="$emit('toggle-sidebar')">
          <i class="fa fa-fw fa-bars" aria-hidden="true" />
        </button>
        <span class="header-clinic d-none d-md-inline">Panel de tu clínica</span>
      </div>
      <div ref="dropdown" class="dropdown d-inline-block" @keydown.esc.stop="close()">
        <button id="page-header-user-dropdown" ref="trigger" type="button" class="btn header-item" :aria-expanded="open" aria-controls="page-header-user-menu" @click="open = !open">
          <img class="rounded-circle header-profile-user" src="/theme/images/users/usuario.png" alt="" />
          <span class="d-none d-xl-inline-block ms-2">{{ currentUser?.name || 'Usuario' }}</span><i class="mdi mdi-chevron-down ms-1" aria-hidden="true" />
          <span class="visually-hidden">Menú de usuario</span>
        </button>
        <div v-if="open" id="page-header-user-menu" class="dropdown-menu dropdown-menu-end show" aria-labelledby="page-header-user-dropdown">
          <div class="dropdown-item-text"><strong>{{ currentUser?.role === 'admin' ? 'Administrador' : 'Personal' }}</strong><br /><small class="text-muted">{{ currentUser?.email }}</small></div>
          <div class="dropdown-divider" />
          <p v-if="logoutError" class="dropdown-item-text text-danger small" role="alert">{{ logoutError }}</p>
          <button type="button" class="dropdown-item text-danger" :disabled="signingOut" @click="logout"><i class="bx bx-power-off me-2" aria-hidden="true" />{{ signingOut ? 'Cerrando sesión…' : 'Cerrar sesión' }}</button>
        </div>
      </div>
    </div>
  </header>
</template>
