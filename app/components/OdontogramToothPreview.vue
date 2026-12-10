<script setup lang="ts">
import type { OdontogramEntry } from '~/types/clinical'
import { isUpper } from '~/utils/odontogram'
withDefaults(defineProps<{ tooth: number; view: 'occlusal' | 'vestibular'; entries?: OdontogramEntry[] }>(), { entries: () => [] })
</script>
<template>
  <svg :viewBox="view === 'occlusal' ? '-40 -40 80 80' : isUpper(tooth) ? '-50 -112 100 180' : '-50 -68 100 180'" :aria-label="`Pieza ${tooth} vista ${view === 'occlusal' ? 'oclusal' : 'vestibular'}`" role="img">
    <OdontogramToothShape :tooth="tooth" :entries="entries" :view="view" />
  </svg>
</template>
