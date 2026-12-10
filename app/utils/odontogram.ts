import type { ToothCondition, ToothRecord, ToothSurface, OdontogramEntry, OdontogramStatus } from '../types/clinical'
import { toothRows } from './clinical.ts'

export type Dentition = 'permanent' | 'temporary' | 'mixed'
export const findingOptions: { value: ToothCondition; label: string; color: string }[] = [
  { value: 'caries', label: 'Caries', color: '#e72732' },
  { value: 'restoration', label: 'Restauración', color: '#3778d6' },
  { value: 'fracture', label: 'Fractura', color: '#e72732' },
  { value: 'missing', label: 'Ausente', color: '#94a3b8' },
  { value: 'crown', label: 'Corona', color: '#3778d6' },
  { value: 'endodontics', label: 'Endodoncia', color: '#3778d6' },
  { value: 'implant', label: 'Implante', color: '#3778d6' },
  { value: 'unerupted', label: 'No erupcionada', color: '#94a3b8' },
  { value: 'healthy', label: 'Sano (confirmado)', color: '#168176' },
  { value: 'extraction', label: 'Por extraer', color: '#c2410c' }
]
export const frequentProcedures = ['Restauración con resina', 'Endodoncia', 'Corona', 'Exodoncia', 'Sellante', 'Profilaxis', 'Implante']
export const statusLabels: Record<OdontogramStatus, string> = { active: 'Vigente', resolved: 'Resuelto', discarded: 'Descartado', planned: 'Pendiente', in_progress: 'En curso', completed: 'Completado', cancelled: 'Cancelado' }
export const isCurrent = (entry: OdontogramEntry) => !entry.reset && ['active', 'planned', 'in_progress'].includes(entry.status)
export const isUpper = (tooth: number) => [1, 2, 5, 6].includes(Math.floor(tooth / 10))
export const isRight = (tooth: number) => [1, 4, 5, 8].includes(Math.floor(tooth / 10))
export const isAnterior = (tooth: number) => tooth % 10 <= 3
export function formatOdontogramDate(value: string) {
  if (!value) return 'Registro anterior'
  const parts = new Intl.DateTimeFormat('en-GB', { timeZone: 'America/Lima', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(new Date(value))
  const get = (type: string) => parts.find(part => part.type === type)?.value ?? ''
  // Explicit separators avoid ICU/Chrome differences in non-breaking spaces.
  return `${get('day')}/${get('month')}/${get('year')} ${get('hour')}:${get('minute')}`
}
export function toothName(tooth: number) {
  const unit = tooth % 10, temporary = tooth >= 50
  const name = (temporary ? ['Incisivo central', 'Incisivo lateral', 'Canino', 'Primer molar', 'Segundo molar'] : ['Incisivo central', 'Incisivo lateral', 'Canino', 'Primer premolar', 'Segundo premolar', 'Primer molar', 'Segundo molar', 'Tercer molar'])[unit - 1]
  return `${name} ${isUpper(tooth) ? 'superior' : 'inferior'} ${isRight(tooth) ? 'derecho' : 'izquierdo'}${temporary ? ' temporal' : ''}`
}
export function dentitionGroups(mode: Dentition) {
  const permanent = { label: 'Dentición permanente', rows: [toothRows[0]!, toothRows[3]!] }
  const temporary = { label: 'Dentición temporal', rows: [toothRows[1]!, toothRows[2]!] }
  return mode === 'mixed' ? [permanent, temporary] : [mode === 'permanent' ? permanent : temporary]
}
export function surfaceLabel(surface: ToothSurface, tooth: number) {
  return ({ vestibular: 'Vestibular', lingual: 'Lingual / palatina', mesial: 'Mesial', distal: 'Distal', occlusal: isAnterior(tooth) ? 'Incisal' : 'Oclusal' })[surface]
}
export function surfacesLabel(surfaces: ToothSurface[], tooth: number) {
  return surfaces.length ? surfaces.map(surface => surfaceLabel(surface, tooth)).join(', ') : 'Pieza completa'
}
export function entryLabel(entry: OdontogramEntry) {
  return entry.kind === 'treatment' ? entry.procedure : findingOptions.find(item => item.value === entry.condition)?.label ?? 'Sin registro'
}
export function entriesFor(records: ToothRecord[], tooth: number): OdontogramEntry[] {
  const item = records.find(record => record.tooth === tooth)
  if (!item) return []
  if (item.records) return item.records
  // Preserve the original single-condition records without inventing an examination date.
  if (item.condition === 'unrecorded' && !item.notes) return []
  return [{ id: `legacy-${tooth}`, kind: 'finding', condition: item.condition, procedure: '', surfaces: [...item.surfaces], notes: item.notes, professional: '', createdAt: '', status: 'active', history: [] }]
}
export function upsertEntries(records: ToothRecord[], tooth: number, entries: OdontogramEntry[]): ToothRecord[] {
  const current = entries.filter(isCurrent)
  const primary = current.find(entry => entry.kind === 'finding')
  const replacement: ToothRecord = { tooth, condition: primary?.condition ?? 'unrecorded', surfaces: primary ? [...primary.surfaces] : [], notes: primary?.notes ?? '', records: entries }
  return [...records.filter(item => item.tooth !== tooth), replacement]
}
export function transitionEntry(entry: OdontogramEntry, status: OdontogramStatus, reason: string, professional: string, date: string): OdontogramEntry {
  if (entry.reset) throw new Error('Este registro pertenece al historial de una pieza restablecida.')
  const allowed = entry.kind === 'finding' ? entry.status === 'active' ? ['resolved', 'discarded'] : [] : entry.status === 'planned' ? ['in_progress', 'completed', 'cancelled'] : entry.status === 'in_progress' ? ['completed', 'cancelled'] : []
  if (!allowed.includes(status) || !reason.trim() || !professional.trim()) throw new Error('Completa el motivo y el profesional para un cambio de estado válido.')
  return { ...entry, status, history: [...entry.history, { status, date, reason: reason.trim(), professional: professional.trim() }] }
}
export function resetTooth(records: ToothRecord[], tooth: number, professional: string, date: string): ToothRecord[] {
  if (!professional.trim()) throw new Error('Se requiere un profesional para restablecer la pieza.')
  const entries = entriesFor(records, tooth).map(entry => entry.reset || (!isCurrent(entry) && entry.status !== 'completed') ? entry : {
    ...entry, reset: { date, professional: professional.trim(), reason: 'Restablecimiento manual de la pieza.' }
  })
  return upsertEntries(records, tooth, entries)
}
// Existing findings remain visible when a planned treatment is completed. Resolving a
// finding is an explicit clinical action, not an automatic consequence of a treatment.
export function surfaceColor(entries: OdontogramEntry[], surface?: ToothSurface) {
  const findings = entries.filter(entry => !entry.reset && entry.kind === 'finding' && entry.status === 'active' && (!surface || !entry.surfaces.length || entry.surfaces.includes(surface)))
  if (findings.some(entry => ['caries', 'fracture'].includes(entry.condition))) return '#f2a2a8'
  if (findings.some(entry => ['missing', 'unerupted'].includes(entry.condition))) return '#cbd5e1'
  if (findings.some(entry => ['restoration', 'crown', 'endodontics', 'implant'].includes(entry.condition))) return '#bad4f6'
  if (findings.some(entry => entry.condition === 'healthy')) return '#bde5d9'
  if (findings.some(entry => entry.condition === 'extraction')) return '#f3b88e'
  if (entries.some(entry => !entry.reset && entry.kind === 'treatment' && entry.status === 'completed' && (!surface || !entry.surfaces.length || entry.surfaces.includes(surface)))) return '#bad4f6'
  return '#fff'
}
