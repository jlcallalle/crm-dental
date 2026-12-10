export type ToothCondition = 'unrecorded' | 'healthy' | 'caries' | 'restoration' | 'missing' | 'extraction' | 'crown' | 'endodontics' | 'fracture' | 'implant' | 'unerupted'
export type ToothSurface = 'vestibular' | 'lingual' | 'mesial' | 'distal' | 'occlusal'
export type OdontogramStatus = 'active' | 'resolved' | 'discarded' | 'planned' | 'in_progress' | 'completed' | 'cancelled'
export interface OdontogramEvent {
  status: OdontogramStatus
  date: string
  reason: string
  professional: string
}
export interface OdontogramEntry {
  id: string
  kind: 'finding' | 'treatment'
  condition: ToothCondition
  procedure: string
  surfaces: ToothSurface[]
  notes: string
  professional: string
  createdAt: string
  status: OdontogramStatus
  history: OdontogramEvent[]
  reset?: { date: string; professional: string; reason: string }
}

export interface ToothRecord {
  tooth: number
  condition: ToothCondition
  surfaces: ToothSurface[]
  notes: string
  records?: OdontogramEntry[]
}

export interface TreatmentBudgetItem {
  id: string
  service: string
  tooth: string
  quantity: number
  unitPrice: number
}

export interface ClinicalEvolution {
  id: string
  date: string
  treatment: string
  dentist: string
  payment: number
}

export interface ClinicalRecord {
  date: string
  extraoral: string
  intraoral: string
  diagnosis: string
  diagnosisDetail: string
  treatmentPlan: string
  observations: string
  dentist: string
  odontogram: ToothRecord[]
  budget: TreatmentBudgetItem[]
  evolution: ClinicalEvolution[]
}
