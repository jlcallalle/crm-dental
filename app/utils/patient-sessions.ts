import type { Appointment, AppointmentStatus } from '../types/dashboard'

export function patientSessions(appointments: Appointment[], patientId: number, status: AppointmentStatus | '' = '') {
  return appointments
    .filter(item=>item.patientId === patientId && (!status || item.status === status))
    .sort((a,b)=>`${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`) || b.id-a.id)
}
