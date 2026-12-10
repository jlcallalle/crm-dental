<script setup lang="ts">
import type { CurrentUser } from '~/composables/useCurrentUser'
useHead({ title: 'Usuarios | CRM Dental' })
interface UserRow extends CurrentUser { createdAt: string | null; lastSignInAt: string | null }
const page = ref(1)
const search = ref('')
const { data, status, error, refresh } = await useFetch<{ users: UserRow[]; hasMore: boolean }>('/api/users', { key: 'dental-users', query: { page } })
const users = computed(() => (data.value?.users ?? []).filter(user => `${user.name} ${user.email}`.toLowerCase().includes(search.value.toLowerCase())))
const date = (value: string | null) => value ? new Date(value).toLocaleDateString('es-PE') : 'Sin ingresos'
</script>

<template>
  <div>
    <div class="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
      <div><h1 class="h4 mb-1">Usuarios</h1><p class="text-muted mb-0">Gestiona las cuentas de acceso de tu equipo.</p></div>
      <NuxtLink to="/users/create" class="btn btn-primary"><i class="bx bx-user-plus me-1" aria-hidden="true" /> Nuevo usuario</NuxtLink>
    </div>
    <section class="card">
      <div class="card-body">
        <div class="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
          <h2 class="card-title mb-0">Equipo de la clínica</h2>
          <div><label for="user-search" class="visually-hidden">Buscar en esta página</label><input id="user-search" v-model="search" class="form-control" placeholder="Buscar nombre o correo" type="search" /></div>
        </div>
        <div v-if="error" class="alert alert-danger" role="alert">No se pudieron consultar los usuarios. <button class="btn btn-link p-0" @click="refresh()">Reintentar</button></div>
        <p v-if="status === 'pending'" role="status">Cargando usuarios…</p>
        <div v-else-if="!error" class="table-responsive">
          <table class="table table-hover align-middle mb-0">
            <thead class="table-light"><tr><th>Usuario</th><th>Rol</th><th>Estado</th><th>Creado</th><th>Último ingreso</th></tr></thead>
            <tbody>
              <tr v-for="user in users" :key="user.id">
                <td><div class="fw-semibold">{{ user.name }}</div><span class="text-muted">{{ user.email }}</span></td>
                <td><span class="badge" :class="user.role === 'admin' ? 'bg-primary' : 'bg-info'">{{ user.role === 'admin' ? 'Administrador' : 'Personal' }}</span></td>
                <td><span class="badge" :class="user.active ? 'bg-success' : 'bg-secondary'">{{ user.active ? 'Activo' : 'Inactivo' }}</span></td>
                <td>{{ date(user.createdAt) }}</td><td>{{ date(user.lastSignInAt) }}</td>
              </tr>
              <tr v-if="!users.length"><td colspan="5" class="text-center text-muted py-5">No hay usuarios que mostrar en esta página.</td></tr>
            </tbody>
          </table>
        </div>
        <div class="d-flex align-items-center justify-content-end gap-3 mt-4">
          <button class="btn btn-light" :disabled="page <= 1 || status === 'pending'" @click="page--">Anterior</button>
          <span>Página {{ page }}</span><button class="btn btn-light" :disabled="!data?.hasMore || status === 'pending'" @click="page++">Siguiente</button>
        </div>
      </div>
    </section>
    <div class="alert alert-info"><i class="bx bx-shield-quarter me-1" aria-hidden="true" /> Los administradores gestionan usuarios y pacientes. El personal accede al dashboard, pacientes y agenda.</div>
  </div>
</template>
