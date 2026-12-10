<script setup lang="ts">
definePageMeta({ layout: false })
useHead({ title: 'Iniciar sesión | CRM Dental' })
const username = ref('')
const password = ref('')
const showPassword = ref(false)
const remember = ref(true)
const year = useState('login-year', () => new Date().getFullYear())
const pending = ref(false)
const error = ref('')

async function login() {
  if (pending.value) return
  pending.value = true
  error.value = ''
  try {
    await $fetch('/api/auth/login', {
      method: 'POST',
      body: { username: username.value.trim(), password: password.value, remember: remember.value }
    })
    password.value = ''
    await navigateTo('/', { replace: true })
  } catch (cause) {
    const status = (cause as { statusCode?: number }).statusCode
    error.value = status === 401 ? 'Correo o contraseña incorrectos. Inténtalo nuevamente.' : status === 403 ? 'Esta cuenta no tiene acceso al CRM Dental.' : status === 429 ? 'Demasiados intentos. Espera unos minutos.' : 'No se pudo iniciar sesión. Inténtalo nuevamente.'
  } finally {
    pending.value = false
  }
}
</script>

<template>
  <main class="login-page">
    <div class="account-pages my-5 pt-sm-5">
      <div class="container">
        <div class="row justify-content-center">
          <div class="col-md-8 col-lg-6 col-xl-5">
            <section class="card overflow-hidden" aria-labelledby="login-title">
              <div class="bg-primary bg-soft login-banner">
                <div class="row">
                  <div class="col-7">
                    <div class="text-primary p-4">
                      <h1 id="login-title" class="text-primary">Bienvenido</h1>
                      <p>Ingresa para continuar a CRM Dental.</p>
                    </div>
                  </div>
                  <div class="col-5 align-self-end login-illustration" aria-hidden="true">
                    <span class="illustration-ring"><i class="mdi mdi-tooth-outline" /></span>
                    <i class="mdi mdi-shield-check-outline illustration-shield" />
                  </div>
                </div>
              </div>
              <div class="card-body pt-0">
                <div class="auth-logo">
                  <NuxtLink to="/login" class="auth-logo-dark" aria-label="CRM Dental, iniciar sesión">
                    <div class="avatar-md profile-user-wid mb-4">
                      <span class="avatar-title rounded-circle bg-light auth-brand-logo"><i class="mdi mdi-tooth-outline" aria-hidden="true" /></span>
                    </div>
                  </NuxtLink>
                </div>
                <div class="p-2">
                  <form class="form-horizontal" :aria-busy="pending" @submit.prevent="login">
          <div class="mb-3">
            <label for="login-user" class="form-label">Correo electrónico</label>
            <input id="login-user" v-model="username" class="form-control" type="email" autocomplete="username" placeholder="nombre@correo.com" required maxlength="254" :disabled="pending" autocapitalize="none" spellcheck="false" />
          </div>
          <div class="mb-3">
            <label for="login-password" class="form-label">Contraseña</label>
            <div class="input-group auth-pass-inputgroup">
              <input id="login-password" v-model="password" class="form-control" :type="showPassword ? 'text' : 'password'" autocomplete="current-password" placeholder="Ingresa tu contraseña" required maxlength="200" :disabled="pending" />
              <button type="button" class="btn btn-light" :aria-label="showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'" :aria-pressed="showPassword" @click="showPassword = !showPassword"><i :class="showPassword ? 'mdi mdi-eye-off-outline' : 'mdi mdi-eye-outline'" aria-hidden="true" /></button>
            </div>
          </div>
                    <div class="form-check">
                      <input id="remember-check" v-model="remember" class="form-check-input" type="checkbox" :disabled="pending" />
                      <label class="form-check-label" for="remember-check">Recordar sesión</label>
                    </div>
                    <p v-if="error" class="alert alert-danger mt-3 mb-0" role="alert">{{ error }}</p>
                    <div class="mt-3 d-grid">
                      <button type="submit" class="btn btn-primary waves-effect waves-light" :disabled="pending"><span v-if="pending" class="spinner-border spinner-border-sm me-2" aria-hidden="true" />{{ pending ? 'Ingresando…' : 'Ingresar' }}</button>
                    </div>
                  </form>
                </div>
              </div>
            </section>
            <div class="mt-5 text-center"><p class="mb-0">{{ year }} © CRM Dental</p></div>
          </div>
        </div>
      </div>
    </div>
  </main>
</template>

<style scoped>
.login-page { min-height: 100dvh; display: flow-root; background: #f8f8fb; }
.login-banner { background: rgba(85, 110, 230, .25) !important; }
.login-banner h1 { font-size: 16px; font-weight: 500; margin-bottom: 8px; }
.login-banner p { margin-bottom: 16px; }
.login-illustration { position: relative; min-height: 132px; display: flex; align-items: flex-end; justify-content: center; padding-bottom: 10px; }
.illustration-ring { display: grid; place-items: center; width: 96px; height: 96px; border-radius: 50%; background: #ffffff65; color: #556ee6; font-size: 70px; }
.illustration-shield { position: absolute; bottom: 9px; right: 22px; color: #34a59c; font-size: 32px; }
.auth-brand-logo { border: 3px solid #fff; color: #34a59c; font-size: 40px; }
.auth-logo-dark { display: inline-block; }
</style>
