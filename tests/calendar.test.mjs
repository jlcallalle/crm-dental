import assert from 'node:assert/strict'
import test from 'node:test'
import { calendarRange, movePeriod, availableTimes, appointmentConflict, calendarSummary, clockLabel, endTime, validDate } from '../app/utils/calendar.ts'

const appointment = (overrides = {}) => ({ id: 1, patientId: 1, date: '2026-12-10', time: '09:00', dentist: 'Christian', treatment: 'Evaluación', status: 'programado', duration: 45, ...overrides })

test('weeks start on Monday and cross month/year boundaries', () => {
  const range = calendarRange('week', '2027-01-01')
  assert.equal(range.start, '2026-12-28')
  assert.equal(range.end, '2027-01-03')
  assert.equal(range.days.length, 7)
  assert.equal(calendarRange('week', '2027-01-03').start, range.start)
  assert.deepEqual(calendarRange('day', '2026-12-10').days, ['2026-12-10'])
})

test('month grid includes padding without extending the reporting period', () => {
  const range = calendarRange('month', '2028-02-29')
  assert.equal(range.days.length, 42)
  assert.equal(range.start, '2028-02-01')
  assert.equal(range.end, '2028-02-29')
  assert.equal(range.days[0], '2028-01-31')
  assert.equal(movePeriod('month', '2028-01-31', 1), '2028-02-29')
  assert.equal(movePeriod('month', '2027-01-31', 1), '2027-02-28')
  assert.equal(movePeriod('week', '2026-12-28', 1), '2027-01-04')
})

test('conflicts use duration and the same dentist, allowing adjacent appointments', () => {
  const source = [appointment()]
  assert.equal(appointmentConflict(source, appointment({ id: 2, time: '09:30' })), true)
  assert.equal(appointmentConflict(source, appointment({ id: 2, time: '09:45' })), false)
  assert.equal(appointmentConflict(source, appointment({ id: 2, time: '09:30', dentist: 'Otro' })), false)
  assert.equal(appointmentConflict(source, appointment({ id: 2, dentist: ' christian ' })), true)
  assert.equal(appointmentConflict(source, appointment()), false)
  assert.equal(appointmentConflict(source, appointment({ id: 2, status: 'cancelada' })), false)
  assert.equal(appointmentConflict([appointment({ status: 'no_asistio' })], appointment({ id: 2 })), false)
})

test('available times respect lunch, closing, Sundays and appointment edits', () => {
  const times = availableTimes([appointment()], '2026-12-10', 'Christian', 45)
  assert.ok(!times.includes('09:30'))
  assert.ok(times.includes('09:45'))
  assert.ok(!times.includes('11:30'))
  assert.ok(times.includes('11:15'))
  assert.ok(!times.includes('12:00'))
  assert.ok(times.includes('14:00'))
  assert.equal(times.at(-1), '19:15')
  assert.ok(availableTimes([appointment()], '2026-12-10', 'Otro', 45).includes('09:00'))
  assert.ok(availableTimes([appointment()], '2026-12-10', 'Christian', 45, 1).includes('09:00'))
  assert.deepEqual(availableTimes([], '2026-12-13'), [])
  assert.deepEqual(availableTimes([], '2026-02-30'), [])
  assert.deepEqual(availableTimes([], '2026-12-10', '', -1), [])
})

test('summary counts statuses, unique patients, days and legacy one-hour sessions', () => {
  const summary = calendarSummary([appointment(), appointment({ id:2, status:'confirmada', duration:undefined }), appointment({ id:3, patientId:2, date:'2026-12-11', status:'cancelada',duration:30 }), appointment({ id:4,status:'no_asistio',duration:15 })])
  assert.deepEqual(summary,{ total:4,minutes:150,patients:2,days:2,confirmed:1,scheduled:1,cancelled:1,missed:1 })
  assert.deepEqual(calendarSummary([]),{ total:0,minutes:0,patients:0,days:0,confirmed:0,scheduled:0,cancelled:0,missed:0 })
  assert.equal(clockLabel('14:30'), '02:30 p. m.')
  assert.equal(endTime(appointment()), '09:45')
  assert.equal(validDate('2026-02-29'), false)
})
