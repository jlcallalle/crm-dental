import type { OdontogramEntry, ToothCondition, ToothSurface } from '../types/clinical'
import { isAnterior, isRight, isUpper } from './odontogram.ts'

export const wholeToothConditions: ToothCondition[] = ['missing', 'crown', 'endodontics', 'implant', 'unerupted']
export function toothAppearance(entries: OdontogramEntry[]) {
  entries = entries.filter(entry => !entry.reset)
  const findings = entries.filter(entry => entry.kind === 'finding' && entry.status === 'active')
  const has = (condition: ToothCondition) => findings.some(entry => entry.condition === condition)
  return {
    missing: has('missing'), unerupted: has('unerupted'), implant: has('implant'), crown: has('crown'),
    endodontics: has('endodontics'), fracture: has('fracture'), extraction: has('extraction'), healthy: has('healthy'),
    caries: findings.filter(entry => entry.condition === 'caries'),
    restorations: findings.filter(entry => entry.condition === 'restoration'),
    pending: entries.some(entry => entry.kind === 'treatment' && ['planned', 'in_progress'].includes(entry.status)),
    completed: entries.some(entry => entry.kind === 'treatment' && entry.status === 'completed'),
    labels: [...new Set(findings.map(entry => entry.condition))]
  }
}
export function toothGeometry(tooth: number) {
  const unit = tooth % 10
  const anterior = isAnterior(tooth)
  const molar = tooth >= 50 ? unit >= 4 : unit >= 6
  const width = molar ? tooth >= 50 ? 24 : 28 : anterior ? 22 : 20
  const height = molar ? tooth >= 50 ? 25 : 29 : unit <= 2 ? 17 : 25
  const w = width, h = height
  const outline = unit <= 2
    ? `M${-w} ${-h * .1} C${-w * .6} ${-h * 1.25} ${w * .6} ${-h * 1.25} ${w} ${-h * .1} C${w * .7} ${h * 1.1} ${-w * .7} ${h * 1.1} ${-w} ${-h * .1}Z`
    : unit === 3
      ? `M0 ${-h} Q${w * .85} ${-h * .7} ${w} 0 Q${w * .7} ${h} 0 ${h} Q${-w * .7} ${h} ${-w} 0 Q${-w * .85} ${-h * .7} 0 ${-h}Z`
      : `M${-w * .32} ${-h} Q0 ${-h * 1.08} ${w * .32} ${-h} Q${w} ${-h} ${w} ${-h * .32} L${w} ${h * .32} Q${w} ${h} ${w * .32} ${h} Q0 ${h * 1.04} ${-w * .32} ${h} Q${-w} ${h} ${-w} ${h * .32} L${-w} ${-h * .32} Q${-w} ${-h} ${-w * .32} ${-h}Z`
  return { anterior, molar, width, height, outline, roots: molar || (!anterior && unit === 4 && isUpper(tooth)) ? 2 : 1 }
}
export function surfacePatch(surface: ToothSurface, tooth: number) {
  const { width: w, height: h } = toothGeometry(tooth)
  if (surface === 'mesial' || surface === 'distal') {
    const right = surface === 'mesial' ? isRight(tooth) : !isRight(tooth)
    return { x: (right ? 1 : -1) * w * .76, y: 0, rx: w * .32, ry: h * .52 }
  }
  if (surface === 'vestibular' || surface === 'lingual') {
    const top = surface === 'vestibular' ? isUpper(tooth) : !isUpper(tooth)
    return { x: 0, y: (top ? -1 : 1) * h * .72, rx: w * .55, ry: h * .34 }
  }
  return { x: 0, y: 0, rx: w * .40, ry: h * .36 }
}
