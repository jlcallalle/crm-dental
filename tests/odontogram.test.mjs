import assert from 'node:assert/strict'
import test from 'node:test'
import { dentitionGroups, entriesFor, entryLabel, isCurrent, isRight, isUpper, surfaceColor, surfaceLabel, toothName, transitionEntry, upsertEntries } from '../app/utils/odontogram.ts'
import { createClinicalRecord } from '../app/utils/clinical.ts'
import { validatePatient } from '../server/data/patient-validation.ts'
import { resetTooth } from '../app/utils/odontogram.ts'
import { toothAppearance } from '../app/utils/tooth-appearance.ts'

const entry = (overrides = {}) => ({ id: 'finding-1', kind: 'finding', condition: 'caries', procedure: '', surfaces: ['mesial'], notes: 'Prueba local', professional: 'Profesional de prueba', createdAt: '2026-01-01T12:00:00.000Z', status: 'active', history: [], ...overrides })
const validate = odontogram => validatePatient({ name: 'Paciente de prueba', birthday: '1990-01-01', clinicalRecord: { ...createClinicalRecord('2026-01-01'), odontogram } }).clinicalRecord.odontogram
test('reset clears the selected tooth in both views, persists its history, and leaves other teeth intact', () => {
  const completed = transitionEntry(entry({ id: 'treatment', kind: 'treatment', procedure: 'Resina', condition: 'unrecorded', status: 'planned' }), 'completed', 'Tratamiento realizado', 'Doctor', '2026-01-02T12:00:00.000Z')
  const original = upsertEntries(upsertEntries([], 11, [entry(), completed]), 21, [entry({ id: 'other', condition: 'fracture' })])
  const reset = validate(resetTooth(original, 11, 'Christian', '2026-01-03T12:00:00.000Z'))
  const entries = entriesFor(reset, 11)
  assert.equal(entries.length, 2)
  assert.equal(entries.filter(isCurrent).length, 0)
  assert.equal(surfaceColor(entries, 'mesial'), '#fff')
  assert.equal(toothAppearance(entries).labels.length, 0)
  assert.equal(toothAppearance(entries).completed, false)
  assert.equal(reset.find(item => item.tooth === 11).condition, 'unrecorded')
  assert.equal(entries[0].notes, original.find(item => item.tooth === 11).records[0].notes)
  assert.equal(entries[0].reset.professional, 'Christian')
  assert.equal(entries[1].history.length, 1)
  assert.equal(entries[1].status, 'completed')
  assert.equal(entriesFor(reset, 21)[0].reset, undefined)
  assert.equal(entriesFor(original, 11)[0].reset, undefined)
  const updated = validate(upsertEntries(reset, 11, [...entries, entry({ id: 'new', condition: 'restoration' })]))
  assert.equal(entriesFor(updated, 11).filter(isCurrent).length, 1)
  assert.equal(surfaceColor(entriesFor(updated, 11), 'mesial'), '#bad4f6')
})
test('reset validates the responsible professional and chronology instead of deleting records', () => {
  const records = upsertEntries([], 11, [entry()])
  assert.throws(() => resetTooth(records, 11, '', '2026-01-03T12:00:00.000Z'))
  assert.throws(() => validate(resetTooth(records, 11, 'Christian', '2025-01-01T12:00:00.000Z')), error => error.statusCode === 400)
  const reset = entriesFor(resetTooth(records, 11, 'Christian', '2026-01-03T12:00:00.000Z'), 11)[0]
  assert.throws(() => transitionEntry(reset, 'resolved', 'Motivo', 'Christian', '2026-01-04T12:00:00.000Z'))
})
test('dentition has 32 permanent and 20 temporary teeth with correct FDI names and orientation', () => {
  const teeth = mode => dentitionGroups(mode).flatMap(group => group.rows.flatMap(row => row.teeth))
  assert.equal(teeth('permanent').length, 32)
  assert.equal(teeth('temporary').length, 20)
  assert.equal(new Set(teeth('mixed')).size, 52)
  assert.equal(toothName(11), 'Incisivo central superior derecho')
  assert.equal(toothName(74), 'Primer molar inferior izquierdo temporal')
  assert.equal(surfaceLabel('occlusal', 11), 'Incisal')
  assert.equal(surfaceLabel('occlusal', 16), 'Oclusal')
  assert.equal(isRight(48), true); assert.equal(isRight(26), false)
  assert.equal(isUpper(55), true); assert.equal(isUpper(75), false)
})
test('legacy observations become deterministic records without inventing dates or losing notes', () => {
  const original = [{ tooth: 11, condition: 'restoration', surfaces: ['vestibular'], notes: 'Registro anterior' }]
  const converted = entriesFor(original, 11)
  assert.equal(converted[0].id, 'legacy-11'); assert.equal(converted[0].createdAt, '')
  const records = upsertEntries(original, 11, [...converted, entry()])
  assert.equal(records.length, 1); assert.equal(records[0].records.length, 2)
  assert.equal(original[0].records, undefined)
  const saved = validate(records)
  assert.equal(saved[0].records[0].notes, 'Registro anterior')
})
test('multiple findings and planned treatments coexist on different surfaces through validation', () => {
  const entries = [entry(), entry({ id: 'restoration-1', condition: 'restoration', surfaces: ['vestibular'] }), entry({ id: 'treatment-1', kind: 'treatment', condition: 'unrecorded', procedure: 'Restauración con resina', status: 'planned' })]
  const saved = validate(upsertEntries([], 11, entries))
  assert.equal(entriesFor(saved, 11).length, 3)
  assert.equal(surfaceColor(entries, 'mesial'), '#f2a2a8')
  assert.equal(surfaceColor(entries, 'vestibular'), '#bad4f6')
  assert.equal(surfaceColor(entries, 'distal'), '#fff')
})
test('resolving findings preserves history; treatment completion never silently resolves caries', () => {
  const active = entry()
  const resolved = transitionEntry(active, 'resolved', 'Hallazgo resuelto tras evaluación', 'Odontólogo', '2026-01-02T12:00:00.000Z')
  assert.equal(active.status, 'active'); assert.equal(resolved.history.length, 1); assert.equal(isCurrent(resolved), false)
  assert.equal(validate(upsertEntries([], 11, [resolved]))[0].records[0].history[0].reason, 'Hallazgo resuelto tras evaluación')
  const plan = entry({ id: 'plan', kind: 'treatment', condition: 'unrecorded', procedure: 'Resina', status: 'planned' })
  const started = transitionEntry(plan, 'in_progress', 'Inicio de atención', 'Odontólogo', '2026-01-02T12:00:00.000Z')
  const completed = transitionEntry(started, 'completed', 'Procedimiento terminado', 'Odontólogo', '2026-01-03T12:00:00.000Z')
  const saved = validate(upsertEntries([], 11, [active, completed]))
  assert.equal(saved[0].records[0].status, 'active')
  assert.equal(saved[0].records[1].history.length, 2)
  assert.equal(surfaceColor([completed], 'mesial'), '#bad4f6')
  assert.equal(surfaceColor([active, completed], 'mesial'), '#f2a2a8')
  assert.equal(entryLabel(completed), 'Resina')
})
test('validation rejects invalid surfaces, duplicate records and fabricated or contradictory history', () => {
  const invalid = records => assert.throws(() => validate(upsertEntries([], 11, records)), error => error.statusCode === 400)
  invalid([entry({ surfaces: ['unknown'] })]); invalid([entry(), entry()])
  invalid([entry({ status: 'resolved' })])
  invalid([entry({ history: [{ status: 'resolved', reason: '', professional: 'Doctor', date: '2026-01-02T12:00:00.000Z' }], status: 'resolved' })])
  invalid([entry({ kind: 'treatment', procedure: '', status: 'planned' })])
  assert.throws(() => transitionEntry(entry(), 'completed', 'Motivo', 'Doctor', '2026-01-02T12:00:00.000Z'))
  assert.throws(() => transitionEntry(entry(), 'resolved', '', 'Doctor', '2026-01-02T12:00:00.000Z'))
})
