import type { ClinicalRecord } from './clinical'
import type { PaymentRecord } from './payment'

export type AppointmentStatus = 'programado' | 'confirmada' | 'asistio' | 'cancelada' | 'no_asistio'

export type PatientStatus = 'activo' | 'alta' | 'consulta' | 'en proceso' | 'evaluacion' | 'inactivo'

export const patientStatuses: { value: PatientStatus; label: string; className: string }[] = [
  { value: 'activo', label: 'Activo', className: 'patient-status-active' },
  { value: 'alta', label: 'Alta', className: 'patient-status-attended' },
  { value: 'consulta', label: 'Consulta', className: 'patient-status-consultation' },
  { value: 'en proceso', label: 'En proceso', className: 'patient-status-progress' },
  { value: 'evaluacion', label: 'Evaluación', className: 'patient-status-evaluation' },
  { value: 'inactivo', label: 'Inactivo', className: 'patient-status-inactive' }
]

export interface Patient {
  id: number
  name: string
  birthday: string
  dni?: string
  phone?: string
  email?: string
  status?: PatientStatus
  address?: string
  referralSource?: string
  diagnosis?: string
  diagnosisDetail?: string
  history?: string
  occupation?: string
  painScore?: number
  createdAt?: string
  documentType?: 'DNI' | 'CE' | 'Pasaporte' | 'Otro'
  civilStatus?: string
  landline?: string
  origin?: string
  familyHistory?: string
  medicationAllergy?: 'unknown' | 'yes' | 'no'
  allergyDetails?: string
  clinicalRecord?: ClinicalRecord
  version?: number
  updatedAt?: string
  deletedAt?: string
  payments?: PaymentRecord[]
}

export interface Appointment {
  id: number
  patientId: number
  date: string
  time: string
  dentist: string
  consultingRoom?: string
  treatment: string
  status: AppointmentStatus
  duration?: number
  version?: number
  updatedAt?: string
}

export const appointmentStatuses: { value: AppointmentStatus; label: string; className: string }[] = [
  { value: 'programado', label: 'Programada', className: 'status-programmed' },
  { value: 'confirmada', label: 'Confirmada', className: 'status-confirmed' },
  { value: 'asistio', label: 'Completada', className: 'status-completed' },
  { value: 'cancelada', label: 'Cancelada', className: 'status-cancelled' },
  { value: 'no_asistio', label: 'No asistió', className: 'status-missed' }
]
