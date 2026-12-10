import type { Appointment, AppointmentStatus } from '../types/dashboard'
export type CalendarView = 'day' | 'week' | 'month'
export const durationMinutes = (appointment: Appointment) => appointment.duration ?? 60
export const occupiesSlot = (status: AppointmentStatus) => !['cancelada', 'no_asistio'].includes(status)
export function validDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false
  const date = new Date(`${value}T12:00:00Z`)
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value
}
export function moveDate(date: string, days: number) {
  const value = new Date(`${date}T12:00:00Z`)
  value.setUTCDate(value.getUTCDate() + days)
  return value.toISOString().slice(0, 10)
}
export function calendarRange(view: CalendarView, date: string) {
  if (!validDate(date)) throw new Error('Fecha del calendario no válida.')
  if (view === 'day') return { start: date, end: date, days: [date] }
  const value = new Date(`${date}T12:00:00Z`)
  if (view === 'week') {
    const start = moveDate(date, -((value.getUTCDay() + 6) % 7))
    return { start, end: moveDate(start, 6), days: Array.from({ length: 7 }, (_, i) => moveDate(start, i)) }
  }
  const start = `${date.slice(0, 7)}-01`
  const last = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0, 12)).toISOString().slice(0, 10)
  const gridStart = moveDate(start, -((new Date(`${start}T12:00:00Z`).getUTCDay() + 6) % 7))
  return { start, end: last, days: Array.from({ length: 42 }, (_, i) => moveDate(gridStart, i)) }
}
export function movePeriod(view: CalendarView, date: string, direction: number) {
  if (view !== 'month') return moveDate(date, direction * (view === 'week' ? 7 : 1))
  const value = new Date(`${date}T12:00:00Z`), day = value.getUTCDate()
  value.setUTCDate(1); value.setUTCMonth(value.getUTCMonth() + direction)
  const lastDay = new Date(Date.UTC(value.getUTCFullYear(), value.getUTCMonth() + 1, 0)).getUTCDate()
  value.setUTCDate(Math.min(day, lastDay))
  return value.toISOString().slice(0, 10)
}
export function timeMinutes(time: string) {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(time) ? Number(time.slice(0, 2)) * 60 + Number(time.slice(3)) : NaN
}
export function clockLabel(time: string) {
  const hour = Number(time.slice(0, 2))
  return `${String(hour % 12 || 12).padStart(2, '0')}:${time.slice(3)} ${hour < 12 ? 'a. m.' : 'p. m.'}`
}
export function endTime(appointment: Appointment) {
  const end = timeMinutes(appointment.time) + durationMinutes(appointment)
  return `${String(Math.floor(end / 60)).padStart(2, '0')}:${String(end % 60).padStart(2, '0')}`
}
export function appointmentConflict(appointments: Appointment[], candidate: Omit<Appointment, 'id'> & { id?: number }) {
  if (!occupiesSlot(candidate.status)) return false
  const start = timeMinutes(candidate.time), end = start + (candidate.duration ?? 60)
  const dentist = candidate.dentist.trim().toLocaleLowerCase('es')
  return appointments.some(item => item.id !== candidate.id && item.date === candidate.date && occupiesSlot(item.status) && item.dentist.trim().toLocaleLowerCase('es') === dentist && start < timeMinutes(item.time) + durationMinutes(item) && end > timeMinutes(item.time))
}
export function availableTimes(appointments: Appointment[], date: string, dentist = '', duration = 60, excludeId?: number) {
  if (!validDate(date) || !Number.isInteger(duration) || duration <= 0 || new Date(`${date}T12:00:00Z`).getUTCDay() === 0) return []
  const times: string[] = []
  for (let start = 9 * 60; start + duration <= 20 * 60; start += 15) {
    if (start < 14 * 60 && start + duration > 12 * 60) continue
    const time = `${String(Math.floor(start / 60)).padStart(2, '0')}:${String(start % 60).padStart(2, '0')}`
    const occupied = appointments.some(item => item.id !== excludeId && item.date === date && occupiesSlot(item.status) && (!dentist || item.dentist.trim().toLocaleLowerCase('es') === dentist.trim().toLocaleLowerCase('es')) && start < timeMinutes(item.time) + durationMinutes(item) && start + duration > timeMinutes(item.time))
    if (!occupied) times.push(time)
  }
  return times
}
export function calendarSummary(appointments: Appointment[]) {
  return { total: appointments.length, minutes: appointments.reduce((total, item) => total + durationMinutes(item), 0),
    patients: new Set(appointments.map(item => item.patientId)).size, days: new Set(appointments.map(item => item.date)).size,
    confirmed: appointments.filter(item => item.status === 'confirmada').length, scheduled: appointments.filter(item => item.status === 'programado').length,
    cancelled: appointments.filter(item => item.status === 'cancelada').length, missed: appointments.filter(item => item.status === 'no_asistio').length }
}
