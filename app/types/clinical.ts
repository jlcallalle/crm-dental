export type ToothCondition = 'unrecorded' | 'healthy' | 'caries' | 'restoration' | 'missing' | 'extraction' | 'crown' | 'endodontics'
export type ToothSurface = 'vestibular' | 'lingual' | 'mesial' | 'distal' | 'occlusal'

export interface ToothRecord {
  tooth: number
  condition: ToothCondition
  surfaces: ToothSurface[]
  notes: string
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
