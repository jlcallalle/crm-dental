import type { Appointment } from '~/types/dashboard'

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
  const { patients } = usePatientStore()
  const appointments = useState<Appointment[]>('dental-appointments', () => [])
  const patientName = (id: number) => patients.value.find(patient => patient.id === id)?.name ?? 'Paciente'
  const slots = ['09:00', '10:00', '11:00', '14:00', '15:00', '16:00', '17:00', '18:00', '19:00']
  function freeSlots(date: string) {
    if (new Date(`${date}T12:00:00Z`).getUTCDay() === 0) return []
    return slots.filter(time => !appointments.value.some(item => item.date === date && item.time === time && !['cancelada', 'no_asistio'].includes(item.status)))
  }
  return { today, patients, appointments, patientName, freeSlots }
}
