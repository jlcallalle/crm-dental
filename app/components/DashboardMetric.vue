<script setup lang="ts">
defineProps<{ label: string; value: string | number; icon: string; color: string }>()
</script>
<template>
  <div class="metric-card"><span class="metric-icon" :class="`icon-${color}`"><i :class="icon" aria-hidden="true" /></span><div><strong>{{ value }}</strong><span>{{ label }}</span></div></div>
</template>
