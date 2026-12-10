<script setup lang="ts">
import type { OdontogramEntry } from '~/types/clinical'
import { isUpper } from '~/utils/odontogram'
import { toothAppearance, toothGeometry, surfacePatch } from '~/utils/tooth-appearance'
const props = withDefaults(defineProps<{ tooth: number; entries?: OdontogramEntry[]; view?: 'occlusal' | 'vestibular' }>(), { entries: () => [], view: 'occlusal' })
const id = useId().replace(/[^a-zA-Z0-9_-]/g, '')
const appearance = computed(() => toothAppearance(props.entries))
const shape = computed(() => toothGeometry(props.tooth))
const patches = computed(() => [
  ...appearance.value.restorations.map(entry => ({ entry, type: 'resin' })),
  ...appearance.value.caries.map(entry => ({ entry, type: 'caries' }))
])
const crownSide = computed(() => shape.value.molar
  ? 'M-26 0 C-31 -18 -32 -34 -27 -46 Q-20 -54 -13 -48 Q-6 -55 0 -50 Q6 -55 13 -48 Q20 -54 27 -46 C32 -34 31 -18 26 0Z'
  : shape.value.anterior
    ? 'M-14 0 C-17 -20 -19 -40 -17 -56 Q0 -61 17 -56 C19 -40 17 -20 14 0Z'
    : 'M-17 0 C-21 -20 -22 -38 -15 -50 Q-7 -55 0 -61 Q7 -55 15 -50 C22 -38 21 -20 17 0Z')
const enamel = computed(() => `url(#${id}-${appearance.value.crown ? 'gold' : 'enamel'})`)
</script>

<template>
  <g class="od-tooth-art" :data-conditions="appearance.labels.join(' ')" :data-view="view" pointer-events="none">
    <defs>
      <radialGradient :id="`${id}-enamel`" cx="42%" cy="34%" r="68%"><stop stop-color="#fffef7" /><stop offset=".65" stop-color="#fff9e9" /><stop offset="1" stop-color="#d4c195" /></radialGradient>
      <radialGradient :id="`${id}-gold`" cx="35%" cy="30%" r="75%"><stop stop-color="#fff5b3" /><stop offset=".45" stop-color="#efcc50" /><stop offset="1" stop-color="#b48008" /></radialGradient>
      <radialGradient :id="`${id}-caries`" cx="45%" cy="46%" r="60%"><stop stop-color="#34200d" /><stop offset=".45" stop-color="#71522d" /><stop offset="1" stop-color="#ad8e5c" stop-opacity=".2" /></radialGradient>
      <radialGradient :id="`${id}-resin`" cx="30%" cy="25%" r="75%"><stop stop-color="#e9f6ff" /><stop offset=".52" stop-color="#b5cad9" /><stop offset="1" stop-color="#7b929f" /></radialGradient>
      <radialGradient :id="`${id}-metal`" cx="30%" cy="25%" r="80%"><stop stop-color="#f6f9fd" /><stop offset=".6" stop-color="#c9d2dd" /><stop offset="1" stop-color="#7f8c9c" /></radialGradient>
      <linearGradient :id="`${id}-screw`"><stop stop-color="#6f7c89" /><stop offset=".4" stop-color="#ecf0f5" /><stop offset=".6" stop-color="#a3afba" /><stop offset="1" stop-color="#65717e" /></linearGradient>
      <linearGradient :id="`${id}-gum`" x2="0" y2="1"><stop stop-color="#dc777e" /><stop offset="1" stop-color="#f0a9a7" /></linearGradient>
      <filter :id="`${id}-shadow`" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="2" stdDeviation="1.4" flood-color="#87744f" flood-opacity=".28" /></filter>
      <clipPath :id="`${id}-clip`"><path :d="shape.outline" /></clipPath>
      <clipPath :id="`${id}-side-clip`"><path :d="crownSide" /></clipPath>
    </defs>

    <g v-if="view === 'occlusal'">
      <g v-if="appearance.missing" data-symbol="missing">
        <path :d="shape.outline" fill="#946e6e" fill-opacity=".04" stroke="#a36868" stroke-opacity=".6" stroke-width="1.2" stroke-dasharray="3 2.5" />
        <path :d="`M${-shape.width*.56} ${-shape.height*.5} L${shape.width*.56} ${shape.height*.5} M${shape.width*.56} ${-shape.height*.5} L${-shape.width*.56} ${shape.height*.5}`" stroke="#a36868" stroke-opacity=".55" stroke-width="1.4" stroke-linecap="round" />
      </g>
      <g v-else-if="appearance.implant" data-symbol="implant" :filter="`url(#${id}-shadow)`">
        <circle :r="shape.width*.75" :fill="`url(#${id}-metal)`" stroke="#596572" stroke-width=".8" />
        <polygon :points="`${shape.width*.27},0 ${shape.width*.135},${shape.width*.234} ${-shape.width*.135},${shape.width*.234} ${-shape.width*.27},0 ${-shape.width*.135},${-shape.width*.234} ${shape.width*.135},${-shape.width*.234}`" fill="#596572" fill-opacity=".85" />
      </g>
      <g v-else :opacity="appearance.unerupted ? .28 : 1">
        <path :d="shape.outline" :fill="enamel" :stroke="appearance.crown ? '#9c7012' : '#c4ae84'" stroke-width=".8" :stroke-dasharray="appearance.unerupted ? '3 2.5' : undefined" :filter="`url(#${id}-shadow)`" :data-symbol="appearance.crown ? 'crown' : 'enamel'" />
        <g :clip-path="`url(#${id}-clip)`">
          <g fill="#fff" :opacity="appearance.crown ? .35 : .55">
            <template v-if="shape.molar"><ellipse v-for="(pos,i) in [[-.42,-.4],[.42,-.4],[-.42,.4],[.42,.4]]" :key="i" :cx="pos[0]!*shape.width" :cy="pos[1]!*shape.height" :rx="shape.width*.4" :ry="shape.height*.36" /></template>
            <ellipse v-else cx="0" :cy="shape.anterior ? shape.height*.16 : -shape.height*.4" :rx="shape.width*.6" :ry="shape.height*.36" />
          </g>
          <path :d="shape.anterior ? `M${-shape.width*.76} ${-shape.height*.36} Q0 ${-shape.height*.84} ${shape.width*.76} ${-shape.height*.36}` : shape.molar ? `M${-shape.width*.6} ${shape.height*.04} Q0 ${shape.height*.2} ${shape.width*.6} ${-shape.height*.04} M${-shape.width*.08} ${-shape.height*.64} Q${shape.width*.08} 0 ${shape.width*.04} ${shape.height*.64}` : `M${-shape.width*.6} 0 Q0 ${shape.height*.14} ${shape.width*.6} 0`" fill="none" :stroke="appearance.crown ? '#a87a14' : '#b89a68'" stroke-width="1" stroke-linecap="round" />
          <g v-for="patch in patches" :key="patch.entry.id" :data-symbol="patch.type === 'caries' ? 'caries' : 'restoration'">
            <path v-if="!patch.entry.surfaces.length" :d="shape.outline" :fill="`url(#${id}-${patch.type})`" :fill-opacity="patch.type === 'caries' ? .78 : .92" />
            <ellipse v-for="surface in patch.entry.surfaces" v-else :key="surface" :cx="surfacePatch(surface,tooth).x" :cy="surfacePatch(surface,tooth).y" :rx="surfacePatch(surface,tooth).rx" :ry="surfacePatch(surface,tooth).ry" :fill="`url(#${id}-${patch.type})`" :stroke="patch.type === 'resin' ? '#617281' : '#6c4d2b'" :stroke-width="patch.type === 'resin' ? .5 : .3" />
          </g>
          <g v-if="appearance.endodontics" data-symbol="endodontics"><ellipse :rx="shape.width*.34" :ry="shape.height*.30" :fill="`url(#${id}-resin)`" stroke="#475569" stroke-width=".5" /><circle :r="shape.width*.12" fill="#e11d48" /></g>
          <path v-if="appearance.fracture" data-symbol="fracture" :d="`M${-shape.width*.84} ${-shape.height*.6} L${-shape.width*.24} ${-shape.height*.04} L${-shape.width*.04} ${-shape.height*.32} L${shape.width*.32} ${shape.height*.28} L${shape.width*.8} ${shape.height*.64}`" fill="none" stroke="#3f1d0d" stroke-width="1.4" stroke-linejoin="round" />
          <path v-if="appearance.extraction" data-symbol="extraction" :d="`M${-shape.width*.7} ${-shape.height*.7} L${shape.width*.7} ${shape.height*.7} M${shape.width*.7} ${-shape.height*.7} L${-shape.width*.7} ${shape.height*.7}`" stroke="#c2410c" stroke-width="1.8" />
        </g>
      </g>
      <g v-if="appearance.unerupted && !appearance.missing && !appearance.implant" data-symbol="unerupted"><path :d="shape.outline" fill="none" stroke="#9aa6b6" stroke-width="1" stroke-dasharray="2 3" /><path :d="`M${-shape.width} 4 Q0 ${-shape.height*.6} ${shape.width} 4`" fill="none" stroke="#cd8c90" stroke-width="2" opacity=".65" /></g>
      <circle v-if="appearance.healthy" data-symbol="healthy" :cx="shape.width*.75" :cy="shape.height*.65" r="3" fill="#1b9b80" stroke="white" />
      <circle v-if="appearance.pending" data-symbol="pending" :cx="shape.width*.83" :cy="-shape.height*.80" r="4.5" fill="#3268e8" stroke="white" stroke-width="1" />
      <path v-else-if="appearance.completed" data-symbol="completed" :d="`M${shape.width*.55} ${-shape.height*.72} l3 3 5 -6`" fill="none" stroke="#3778d6" stroke-width="1.8" stroke-linecap="round" />
    </g>

    <g v-else :transform="isUpper(tooth) ? 'scale(1 -1)' : undefined">
      <path d="M-48 -4 Q-30 -12 -20 -6 Q0 6 20 -6 Q30 -12 48 -4 L48 96 Q48 112 32 112 L-32 112 Q-48 112 -48 96Z" :fill="`url(#${id}-gum)`" />
      <g :opacity="appearance.missing ? .22 : appearance.unerupted ? .32 : 1" :stroke-dasharray="appearance.missing || appearance.unerupted ? '3 2.5' : undefined" :data-symbol="appearance.missing ? 'missing' : appearance.unerupted ? 'unerupted' : undefined" :transform="appearance.unerupted ? 'translate(0 25)' : undefined">
        <g v-if="appearance.implant" data-symbol="implant"><rect x="-8" y="2" width="16" height="74" rx="4" :fill="`url(#${id}-screw)`" stroke="#4b5563" stroke-width=".8" /><path v-for="thread in 7" :key="thread" :d="`M-9 ${thread*10} L9 ${thread*10+3}`" stroke="#596572" stroke-width="1.2" /></g>
        <template v-else><path v-if="shape.roots === 1" d="M-13 2 C-11 40 -5 80 0 90 C5 80 11 40 13 2Z" :fill="`url(#${id}-enamel)`" fill-opacity=".82" stroke="#b79d70" stroke-width=".8" /><template v-else><path d="M-24 2 C-27 30 -24 58 -16 78 C-11 58 -9 30 -4 6Z" :fill="`url(#${id}-enamel)`" fill-opacity=".82" stroke="#b79d70" stroke-width=".8" /><path d="M24 2 C27 30 24 58 16 78 C11 58 9 30 4 6Z" :fill="`url(#${id}-enamel)`" fill-opacity=".82" stroke="#b79d70" stroke-width=".8" /></template></template>
        <path v-if="appearance.endodontics && !appearance.implant" data-symbol="endodontics" :d="shape.roots === 1 ? 'M0 8 L0 80' : 'M-15 8 L-16 70 M15 8 L16 70'" stroke="#e11d48" stroke-width="3" stroke-linecap="round" fill="none" />
        <path :d="crownSide" :fill="enamel" :stroke="appearance.crown ? '#9c7012' : '#c4ae84'" stroke-width=".9" :filter="`url(#${id}-shadow)`" :data-symbol="appearance.crown ? 'crown' : undefined" />
        <g :clip-path="`url(#${id}-side-clip)`">
          <g v-for="patch in patches" :key="patch.entry.id" :data-symbol="patch.type === 'caries' ? 'caries' : 'restoration'">
            <path v-if="!patch.entry.surfaces.length" :d="crownSide" :fill="`url(#${id}-${patch.type})`" fill-opacity=".8" />
            <ellipse v-for="surface in patch.entry.surfaces.filter(item => item !== 'lingual')" v-else :key="surface" :cx="surface === 'mesial' || surface === 'distal' ? surfacePatch(surface,tooth).x*.73 : 0" :cy="surface === 'occlusal' ? -49 : -29" :rx="surface === 'mesial' || surface === 'distal' ? shape.width*.17 : shape.width*.43" :ry="surface === 'occlusal' ? 7 : 14" :fill="`url(#${id}-${patch.type})`" :stroke="patch.type === 'resin' ? '#617281' : '#6c4d2b'" stroke-width=".5" />
          </g>
          <path v-if="appearance.fracture" data-symbol="fracture" d="M-18 -44 L-2 -26 L4 -30 L15 -10" fill="none" stroke="#3f1d0d" stroke-width="1.6" stroke-linejoin="round" />
          <path v-if="appearance.extraction" data-symbol="extraction" d="M-18 -46 L18 -8 M18 -46 L-18 -8" fill="none" stroke="#c2410c" stroke-width="2" />
        </g>
      </g>
    </g>
  </g>
</template>
