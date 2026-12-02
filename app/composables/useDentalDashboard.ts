import type { Appointment, Patient } from '~/types/dashboard'

// UTC date arithmetic keeps server and browser rendering identical, regardless of device timezone.
export function shiftDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}

export function formatDate(date: string, options: Intl.DateTimeFormatOptions) {
  return new Intl.DateTimeFormat('es-PE', { ...options, timeZone: 'UTC' }).format(new Date(`${date}T12:00:00Z`))
}

export function useDentalDashboard() {
  const today = useState('dental-today', () => new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'America/Lima', year: 'numeric', month: '2-digit', day: '2-digit'
  }).format(new Date()))
  const patients = useState<Patient[]>('dental-patients', () => [
    { id: 1, name: 'Ana Torres', birthday: '1992-12-04', dni: '00000001', diagnosis: 'Gingivitis', status: 'activo', createdAt: shiftDate(today.value, -11) },
    { id: 2, name: 'Carlos Mendoza', birthday: '1988-12-08', dni: '00000002', diagnosis: 'Caries dental', status: 'consulta', createdAt: shiftDate(today.value, -9) },
    { id: 3, name: 'Lucía Fernández', birthday: '1996-12-12', dni: '00000003', diagnosis: 'Maloclusión dental', status: 'en proceso', createdAt: shiftDate(today.value, -7) },
    { id: 4, name: 'Pedro Ramírez', birthday: '1985-06-21', dni: '00000004', diagnosis: 'Caries dental', status: 'evaluacion', createdAt: shiftDate(today.value, -5) },
    { id: 5, name: 'María López', birthday: '1990-09-15', dni: '00000005', diagnosis: 'Control preventivo', status: 'alta', createdAt: shiftDate(today.value, -3) }
  ])
  const appointments = useState<Appointment[]>('dental-appointments', () => [
    { id: 1, patientId: 1, date: today.value, time: '09:00', dentist: 'Dra. Daniela', treatment: 'Limpieza dental', status: 'confirmada' },
    { id: 2, patientId: 2, date: today.value, time: '10:00', dentist: 'Dra. Andrea', treatment: 'Evaluación general', status: 'programado' },
    { id: 3, patientId: 3, date: today.value, time: '11:00', dentist: 'Dra. Daniela', treatment: 'Control de ortodoncia', status: 'asistio' },
    { id: 4, patientId: 4, date: today.value, time: '14:00', dentist: 'Dra. Andrea', treatment: 'Restauración dental', status: 'programado' },
    { id: 5, patientId: 5, date: today.value, time: '15:00', dentist: 'Dra. Daniela', treatment: 'Consulta dental', status: 'cancelada' }
  ])
  const patientName = (id: number) => patients.value.find(patient => patient.id === id)?.name ?? 'Paciente'
  const slots = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00']
  function freeSlots(date: string) {
    if (new Date(`${date}T12:00:00Z`).getUTCDay() === 0) return []
    return slots.filter(time => !appointments.value.some(item => item.date === date && item.time === time && !['cancelada', 'no_asistio'].includes(item.status)))
  }
  return { today, patients, appointments, patientName, freeSlots }
}
