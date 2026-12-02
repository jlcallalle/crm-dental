<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Iniciar sesión | CRM Dental' })
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const pending = ref(false)
const error = ref('')

async function login() {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username: username.value.trim(), password: password.value }
    })
    password.value = ''
    await navigateTo('/', { replace: true })
  } catch (cause) {
    const status = (cause as { statusCode?: number }).statusCode
    error.value = status === 401 ? 'Usuario o contraseña incorrectos. Inténtalo nuevamente.' : 'No se pudo iniciar sesión. Inténtalo nuevamente.'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <section class="login-card card" aria-labelledby="login-title">
      <div class="login-brand"><i class="mdi mdi-tooth-outline" aria-hidden="true" /><span>CRM <strong>Dental</strong></span></div>
      <div class="card-body">
        <div class="text-center mb-4">
          <h1 id="login-title">Bienvenido de nuevo</h1>
          <p class="text-muted mb-0">Ingresa a tu panel de gestión dental.</p>
        </div>
        <form :aria-busy="pending" @submit.prevent="login">
          <div class="mb-3">
            <label for="login-user" class="form-label">Usuario</label>
            <input id="login-user" v-model="username" class="form-control" autocomplete="username" placeholder="Ingresa tu usuario" required maxlength="100" :disabled="pending" autocapitalize="none" spellcheck="false" />
          </div>
          <div class="mb-4">
            <label for="login-password" class="form-label">Contraseña</label>
            <div class="input-group">
              <input id="login-password" v-model="password" class="form-control" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" placeholder="Ingresa tu contraseña" required maxlength="200" :disabled="pending" />
              <button type="button" class="btn btn-light password-toggle" :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><i :class="showPassword ? 'bx bx-hide' : 'bx bx-show'" aria-hidden="true" /></button>
            </div>
          </div>
          <p v-if="error" class="alert alert-danger" role="alert">{{ error }}</p>
          <button type="submit" class="btn-session login-submit" :disabled="pending"><span v-if="pending" class="spinner-border spinner-border-sm" aria-hidden="true" />{{ pending ? 'Ingresando…' : 'Iniciar sesión' }}<i v-if="!pending" class="bx bx-right-arrow-alt" aria-hidden="true" /></button>
        </form>
      </div>
      <p class="login-footer">Todo para cuidar más sonrisas.</p>
    </section>
    <p class="login-copyright">CRM Dental · Gestión de tu clínica</p>
  </main>
</template>

<style scoped>
.login-page { min-height: 100dvh; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 36px 20px; background: radial-gradient(ellipse at top left, #dff5ef 0, transparent 50%), #f8f7fa; }
.login-card { width: 100%; max-width: 440px; margin: 0; border: 1px solid #eeedf2; border-radius: 16px; overflow: hidden; box-shadow: 0 12px 45px #1823360a; }
.login-brand { display: flex; align-items: center; justify-content: center; gap: 10px; padding: 26px; color: #fff; background: #2a3042; font-size: 26px; }
.login-brand i { font-size: 42px; color: #68d4c1; }
.login-card .card-body { padding: 32px; }
h1 { font-size: 22px; font-weight: 700; color: #08122a; margin-bottom: 10px; }
.form-control { min-height: 44px; }
.password-toggle { border: 1px solid #ced4da; font-size: 19px; }
.login-submit { width: 100%; min-height: 44px; }
.login-submit:disabled { opacity: .65; cursor: wait; }
.login-footer { margin: 0; padding: 0 24px 26px; text-align: center; color: #7a819a; font-size: 12px; }
.login-copyright { margin: 24px 0 0; color: #7a819a; font-size: 12px; text-align: center; }
@media (max-width: 480px) { .login-card .card-body { padding: 26px 22px; } }
</style>
