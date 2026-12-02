<script setup lang="ts">
defineProps<{ title: string; description?: string }>()
</script>

<template>
  <div class="home-page">
    <div class="page-title-box d-flex align-items-center justify-content-between gap-3 flex-wrap">
      <h1 class="mb-0 font-size-18">{{ title }}</h1>
      <NuxtLink to="/" class="text-muted">Dashboard <i class="bx bx-chevron-right" aria-hidden="true" /> {{ title }}</NuxtLink>
    </div>
    <section class="home-card module-card">
      <div class="section-heading mb-4 flex-wrap">
        <div><h2>{{ title }}</h2><p v-if="description" class="text-muted mb-0 mt-2">{{ description }}</p></div>
        <slot name="actions" />
      </div>
      <slot />
    </section>
    <p class="demo-note mt-3">Datos de demostración. Los cambios se mantienen al navegar y se reinician al recargar.</p>
  </div>
</template>

<style scoped>
.module-card { padding: 28px; }
@media (max-width: 640px) { .module-card { padding: 20px; } }
</style>
