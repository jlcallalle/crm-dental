import type { ClinicalRecord, TreatmentBudgetItem, ClinicalEvolution } from '../types/clinical'

export const dentalServices = [
  'Cirugía bucal', 'Exodoncia simple', 'Exodoncia compleja', 'Exodoncia de tercera molar',
  'Apicectomía', 'Implantes', 'Resina simple', 'Resina compuesta', 'Reconstrucción',
  'Endodoncia de incisivo o canino', 'Endodoncia de premolar', 'Endodoncia de molar',
  'Retratamiento de endodoncia', 'Puente', 'Corona', 'Perno colado', 'Perno prefabricado',
  'Incrustación', 'Carillas de porcelana', 'Prótesis removible acrílica',
  'Prótesis removible metálica', 'Ortodoncia fija', 'Profilaxis / destartraje',
  'Fluorización', 'Blanqueamiento láser', 'Blanqueamiento con férula', 'Radiografías',
  'Sellantes', 'Pulpotomía / pulpectomía', 'Otros'
]

export const toothRows = [
  { label: 'Permanentes superiores', teeth: [18, 17, 16, 15, 14, 13, 12, 11, 21, 22, 23, 24, 25, 26, 27, 28] },
  { label: 'Temporales superiores', teeth: [55, 54, 53, 52, 51, 61, 62, 63, 64, 65] },
  { label: 'Temporales inferiores', teeth: [85, 84, 83, 82, 81, 71, 72, 73, 74, 75] },
  { label: 'Permanentes inferiores', teeth: [48, 47, 46, 45, 44, 43, 42, 41, 31, 32, 33, 34, 35, 36, 37, 38] }
]

export const toothConditions = [
  { value: 'unrecorded', label: 'Sin registro', color: '#cbd5e1' },
  { value: 'healthy', label: 'Sano', color: '#2f9e85' },
  { value: 'caries', label: 'Caries', color: '#dc3545' },
  { value: 'restoration', label: 'Restauración', color: '#4263eb' },
  { value: 'missing', label: 'Ausente', color: '#64748b' },
  { value: 'extraction', label: 'Por extraer', color: '#c2410c' },
  { value: 'crown', label: 'Corona', color: '#946200' },
  { value: 'endodontics', label: 'Endodoncia', color: '#7950b5' },
  { value: 'fracture', label: 'Fractura', color: '#dc3545' },
  { value: 'implant', label: 'Implante', color: '#4263eb' },
  { value: 'unerupted', label: 'No erupcionada', color: '#64748b' }
] as const

export function createClinicalRecord(date: string, source: { diagnosis?: string; diagnosisDetail?: string } = {}): ClinicalRecord {
  return {
    date, extraoral: '', intraoral: '', diagnosis: source.diagnosis ?? '',
    diagnosisDetail: source.diagnosisDetail ?? '', treatmentPlan: '', observations: '',
    dentist: '', odontogram: [], budget: [], evolution: []
  }
}

export function patientAge(birthday: string, date: string) {
  if (!birthday || !date) return null
  const years = Number(date.slice(0, 4)) - Number(birthday.slice(0, 4))
  return years - (date.slice(5) < birthday.slice(5) ? 1 : 0)
}

// Sum in cents so totals and running balances agree for decimal currency amounts.
export function budgetCents(items: TreatmentBudgetItem[]) {
  return items.reduce((sum, item) => sum + Math.round(item.unitPrice * 100) * item.quantity, 0)
}

export function paymentCents(entries: ClinicalEvolution[]) {
  return entries.reduce((sum, entry) => sum + Math.round(entry.payment * 100), 0)
}

export function evolutionBalances(total: number, entries: ClinicalEvolution[]) {
  let paid = 0
  return entries.map((entry, index) => ({ entry, index }))
    .sort((a, b) => a.entry.date.localeCompare(b.entry.date) || a.index - b.index)
    .map(({ entry }) => {
      paid += Math.round(entry.payment * 100)
      return { ...entry, balance: total - paid }
    })
}

export function money(cents: number) {
  return `S/ ${(cents / 100).toFixed(2)}`
}
