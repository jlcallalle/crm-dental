<script setup lang="ts">
useHead({ title: 'Nuevo usuario | CRM Dental' })
const form = reactive({ name: '', email: '', password: '', role: 'staff' })
const pending = ref(false)
const showPassword = ref(false)
const error = ref('')
async function save() {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    await $fetch('/api/users', { method: 'POST', body: form })
    form.password = ''
    clearNuxtData('dental-users')
    await navigateTo('/users')
  } catch (cause) {
    error.value = (cause as { data?: { message?: string } }).data?.message || 'No se pudo crear el usuario. Inténtalo nuevamente.'
  } finally { pending.value = false }
}
onBeforeUnmount(() => { form.password = '' })
</script>

<template>
  <div>
    <div class="mb-4"><NuxtLink to="/users" class="text-muted"><i class="bx bx-arrow-back me-1" aria-hidden="true" /> Usuarios</NuxtLink><h1 class="h4 mt-3 mb-1">Nuevo usuario</h1><p class="text-muted">Crea una cuenta para acceder al CRM Dental.</p></div>
    <div class="row"><div class="col-lg-8">
      <section class="card"><div class="card-body p-4">
        <h2 class="card-title mb-4">Datos de acceso</h2>
        <form :aria-busy="pending" @submit.prevent="save">
          <fieldset :disabled="pending">
            <div class="mb-3"><label for="new-user-name" class="form-label">Nombre completo</label><input id="new-user-name" v-model="form.name" class="form-control" autocomplete="name" required minlength="2" maxlength="100" /></div>
            <div class="mb-3"><label for="new-user-email" class="form-label">Correo electrónico</label><input id="new-user-email" v-model="form.email" class="form-control" type="email" autocomplete="off" required maxlength="254" placeholder="nombre@correo.com" /></div>
            <div class="mb-3"><label for="new-user-password" class="form-label">Contraseña</label><div class="input-group"><input id="new-user-password" v-model="form.password" class="form-control" :type="showPassword ? 'text' : 'password'" autocomplete="new-password" required minlength="8" maxlength="200" aria-describedby="password-help" /><button class="btn btn-light" type="button" :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><i class="mdi mdi-eye-outline" aria-hidden="true" /></button></div><small id="password-help" class="text-muted">Mínimo 8 caracteres. El usuario ingresará con su correo y esta contraseña.</small></div>
            <div class="mb-4"><label for="new-user-role" class="form-label">Rol</label><select id="new-user-role" v-model="form.role" class="form-select"><option value="staff">Personal</option><option value="admin">Administrador</option></select></div>
            <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
            <div class="d-flex gap-2"><button class="btn btn-primary" type="submit">{{ pending ? 'Creando…' : 'Crear usuario' }}</button><NuxtLink to="/users" class="btn btn-light">Cancelar</NuxtLink></div>
          </fieldset>
        </form>
      </div></section>
    </div><div class="col-lg-4"><section class="card"><div class="card-body p-4"><span class="avatar-title bg-primary bg-soft text-primary rounded-circle mb-3" style="width:48px;height:48px"><i class="bx bx-lock-alt font-size-24" aria-hidden="true" /></span><h2 class="card-title">Permisos del equipo</h2><p><strong>Administrador:</strong> gestiona usuarios, pacientes y agenda.</p><p><strong>Personal:</strong> accede a pacientes y agenda, sin gestionar cuentas.</p><p class="text-muted mb-0">La cuenta se activa al crearla. Comparte sus credenciales con la persona autorizada.</p></div></section></div></div>
  </div>
</template>
