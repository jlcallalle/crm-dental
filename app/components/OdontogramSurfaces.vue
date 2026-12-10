<script setup lang="ts">
import type { ToothSurface, OdontogramEntry } from '~/types/clinical'
import { isUpper, isRight, isAnterior, surfaceColor, surfaceLabel } from '~/utils/odontogram'
const props = withDefaults(defineProps<{ tooth: number; entries?: OdontogramEntry[]; selected?: ToothSurface[]; labels?: boolean; disabled?: boolean }>(), { entries: () => [], selected: () => [], labels: false, disabled: false })
const emit = defineEmits<{ select: [surface: ToothSurface] }>()
const polygons = computed(() => [
  { surface: (isUpper(props.tooth) ? 'vestibular' : 'lingual') as ToothSurface, points: '2,2 98,2 66,32 34,32', x: 50, y: 20 },
  { surface: (isRight(props.tooth) ? 'mesial' : 'distal') as ToothSurface, points: '98,2 98,98 66,68 66,32', x: 83, y: 54 },
  { surface: (isUpper(props.tooth) ? 'lingual' : 'vestibular') as ToothSurface, points: '98,98 2,98 34,68 66,68', x: 50, y: 88 },
  { surface: (isRight(props.tooth) ? 'distal' : 'mesial') as ToothSurface, points: '2,98 2,2 34,32 34,68', x: 15, y: 54 },
  { surface: 'occlusal' as ToothSurface, points: '34,32 66,32 66,68 34,68', x: 50, y: 54 }
])
const initial = (surface: ToothSurface) => ({ vestibular: 'V', lingual: 'L/P', mesial: 'M', distal: 'D', occlusal: isAnterior(props.tooth) ? 'I' : 'O' })[surface]
</script>
<template>
  <svg viewBox="0 0 100 100" class="od-surfaces" role="group" :aria-label="`Caras de la pieza ${tooth}`">
    <g v-for="part in polygons" :key="part.surface">
      <polygon :points="part.points" :fill="selected.includes(part.surface) ? '#9ddbd5' : surfaceColor(entries, part.surface)" :class="{ 'od-surface-selected': selected.includes(part.surface) }" :role="disabled ? undefined : 'button'" :tabindex="disabled ? undefined : 0" :aria-label="`Pieza ${tooth}, ${surfaceLabel(part.surface, tooth)}`" :aria-pressed="selected.includes(part.surface)" @click.stop="!disabled && emit('select', part.surface)" @keydown.enter.prevent.stop="!disabled && emit('select', part.surface)" @keydown.space.prevent.stop="!disabled && emit('select', part.surface)" />
      <text v-if="labels" :x="part.x" :y="part.y" text-anchor="middle" aria-hidden="true">{{ initial(part.surface) }}</text>
    </g>
  </svg>
</template>
<style scoped>
.od-surfaces { display:block; width:100%; aspect-ratio:1; overflow:visible; }
polygon { stroke:#71839e; stroke-width:1.3; cursor:pointer; transition:fill .12s; }
polygon:hover,polygon:focus-visible { fill:#d9eeeb; outline:none; stroke:#0d8178; stroke-width:2; }
text { font-size:11px; font-weight:600; fill:#40516a; pointer-events:none; }
.od-surface-selected { stroke:#117d74; stroke-width:2; }
</style>
