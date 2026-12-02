export type AppointmentStatus = 'programado' | 'confirmada' | 'asistio' | 'cancelada' | 'no_asistio'

export interface Patient {
  id: number
  name: string
  birthday: string
}

export interface Appointment {
  id: number
  patientId: number
  date: string
  time: string
  dentist: string
  treatment: string
  status: AppointmentStatus
}

export const appointmentStatuses: { value: AppointmentStatus; label: string; className: string }[] = [
  { value: 'programado', label: 'Programada', className: 'status-programmed' },
  { value: 'confirmada', label: 'Confirmada', className: 'status-confirmed' },
  { value: 'asistio', label: 'Completada', className: 'status-completed' },
  { value: 'cancelada', label: 'Cancelada', className: 'status-cancelled' },
  { value: 'no_asistio', label: 'No asistió', className: 'status-missed' }
]
