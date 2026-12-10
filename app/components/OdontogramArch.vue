<script setup lang="ts">
import type { ToothRecord } from '~/types/clinical'
import { entriesFor, toothName, findingOptions } from '~/utils/odontogram'
import { toothAppearance } from '~/utils/tooth-appearance'
const props = defineProps<{ teeth: number[]; upper: boolean; selected: number; records: ToothRecord[]; disabled?: boolean }>()
const emit = defineEmits<{ select: [tooth: number] }>()
const id = useId().replace(/:/g, '')
function position(index: number, label = false) {
  const t = index / (props.teeth.length - 1) * Math.PI
  return { x: 220 - (label ? 185 : 150) * Math.cos(t), y: props.upper ? 263 - (label ? 227 : 192) * Math.sin(t) : 65 + (label ? 227 : 192) * Math.sin(t), rotate: (props.upper ? 1 : -1) * (t * 180 / Math.PI - 90) }
}
const conditionLabel = (tooth: number) => toothAppearance(entriesFor(props.records,tooth)).labels.map(value => findingOptions.find(item => item.value === value)?.label).join(', ') || 'Sin hallazgos registrados'
</script>
<template>
  <div class="od-arch">
    <h4>{{ upper ? 'Arcada superior' : 'Arcada inferior' }}</h4>
    <svg viewBox="0 0 440 330" role="group" :aria-label="upper ? 'Arcada superior' : 'Arcada inferior'">
      <defs><radialGradient :id="`${id}-palate`"><stop stop-color="#d77780" /><stop offset="1" stop-color="#bd555f" /></radialGradient><radialGradient :id="`${id}-crown`" cx="40%" cy="30%"><stop stop-color="#fffef4" /><stop offset=".75" stop-color="#fffbe9" /><stop offset="1" stop-color="#e1d0a7" /></radialGradient><filter :id="`${id}-shadow`"><feDropShadow dx="0" dy="2" stdDeviation="2" flood-color="#9f5c55" flood-opacity=".3" /></filter></defs>
      <g :transform="upper ? undefined : 'translate(0 330) scale(1 -1)'">
        <path d="M45 267 C58 -25 382 -25 395 267Z" :fill="`url(#${id}-palate)`" />
        <path d="M70 265 C95 5 345 5 370 265" fill="none" stroke="#d9868c" stroke-width="67" stroke-linecap="round" />
        <path d="M70 265 C95 5 345 5 370 265" fill="none" stroke="#f2b8b9" stroke-width="56" stroke-linecap="round" />
        <path d="M220 104 V275" stroke="#da8d91" stroke-width="2" opacity=".6" />
      </g>
      <g v-for="(tooth, index) in teeth" :key="tooth">
        <g :transform="`translate(${position(index).x} ${position(index).y}) rotate(${position(index).rotate})`" role="button" :tabindex="disabled ? -1 : 0" :aria-label="`Pieza ${tooth}, ${toothName(tooth)}: ${conditionLabel(tooth)}`" :aria-pressed="selected === tooth" class="od-arch-tooth" @click="!disabled && emit('select', tooth)" @keydown.enter.prevent="!disabled && emit('select', tooth)" @keydown.space.prevent="!disabled && emit('select', tooth)">
          <rect x="-18" y="-22" width="36" height="44" rx="13" :fill="selected === tooth ? '#88c8bf' : 'transparent'" />
          <g transform="scale(.60)"><OdontogramToothShape :tooth="tooth" :entries="entriesFor(records,tooth)" /></g>
        </g>
        <text :x="position(index,true).x" :y="position(index,true).y + 4" text-anchor="middle" :fill="selected === tooth ? '#0e7d72' : '#785b64'" :font-weight="selected === tooth ? 700 : 500">{{ tooth }}</text>
      </g>
    </svg>
  </div>
</template>
<style scoped>
.od-arch { border-radius:14px; background:radial-gradient(ellipse,#fff4f1,#fbe0e0); overflow:hidden; padding:12px 4px 2px; }
.od-arch h4 { text-align:center; font-size:10px; color:#a56b74; text-transform:uppercase; letter-spacing:1px; font-weight:700; margin:0; }
.od-arch svg { width:100%; max-height:420px; display:block; }
.od-arch-tooth { cursor:pointer; outline:none; }
.od-arch-tooth:hover>rect,.od-arch-tooth:focus-visible>rect { fill:#a9d8d0; }
text { font-size:10px; pointer-events:none; }
</style>
