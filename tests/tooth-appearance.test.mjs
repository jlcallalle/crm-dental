import test from 'node:test'
import assert from 'node:assert/strict'
import { surfacePatch, toothAppearance, toothGeometry, wholeToothConditions } from '../app/utils/tooth-appearance.ts'
import { formatOdontogramDate } from '../app/utils/odontogram.ts'

const finding = (condition, surfaces = []) => ({ id: condition, kind: 'finding', condition, surfaces, status: 'active', history: [], notes: '', procedure: '', professional: '', createdAt: '' })
test('clinical timestamps render deterministically in Lima without locale-dependent spacing', () => {
  assert.equal(formatOdontogramDate('2026-01-01T12:00:00.000Z'), '01/01/2026 07:00')
  assert.equal(formatOdontogramDate('2026-01-01T03:00:00.000Z'), '31/12/2025 22:00')
  assert.equal(formatOdontogramDate('2026-01-01T05:00:00.000Z'), '01/01/2026 00:00')
  assert.equal(formatOdontogramDate(''), 'Registro anterior')
})
test('each pathology activates a distinct visual symbol without hiding coexisting findings', () => {
  const entries = ['caries','fracture','restoration','crown','endodontics','implant','missing','unerupted'].map(value => finding(value))
  const appearance = toothAppearance(entries)
  for (const symbol of ['fracture','crown','endodontics','implant','missing','unerupted']) assert.equal(appearance[symbol], true, symbol)
  assert.equal(appearance.caries.length, 1)
  assert.equal(appearance.restorations.length, 1)
  assert.equal(appearance.labels.length, 8)
})
test('resolved and discarded pathologies no longer paint teeth while pending treatments stay separate', () => {
  const appearance = toothAppearance([
    { ...finding('caries'), status: 'resolved' }, { ...finding('fracture'), status: 'discarded' },
    { ...finding('restoration'), kind: 'treatment', procedure: 'Resina', status: 'planned' },
    { ...finding('crown'), kind: 'treatment', procedure: 'Corona', status: 'completed' }
  ])
  assert.equal(appearance.caries.length, 0); assert.equal(appearance.fracture, false)
  assert.equal(appearance.crown, false); assert.equal(appearance.restorations.length, 0)
  assert.equal(appearance.pending, true); assert.equal(appearance.completed, true)
})
test('restoration and caries preserve whole-tooth versus localized surfaces', () => {
  const appearance = toothAppearance([finding('caries', ['occlusal','distal']), finding('restoration', ['mesial'])])
  assert.deepEqual(appearance.caries[0].surfaces, ['occlusal','distal'])
  assert.deepEqual(appearance.restorations[0].surfaces, ['mesial'])
  assert.deepEqual(toothAppearance([finding('caries')]).caries[0].surfaces, [])
})
test('anatomical shapes differ for incisors, canines, premolars and primary/permanent molars', () => {
  assert.equal(toothGeometry(11).anterior, true)
  assert.notEqual(toothGeometry(11).outline, toothGeometry(13).outline)
  assert.equal(toothGeometry(14).molar, false)
  assert.equal(toothGeometry(16).molar, true)
  assert.equal(toothGeometry(54).molar, true)
  assert.ok(toothGeometry(54).width < toothGeometry(16).width)
  assert.equal(toothGeometry(14).roots, 2)
  assert.equal(toothGeometry(15).roots, 1)
})
test('localized defects follow FDI orientation in all four quadrants', () => {
  assert.ok(surfacePatch('mesial', 11).x > 0)
  assert.ok(surfacePatch('distal', 11).x < 0)
  assert.ok(surfacePatch('mesial', 21).x < 0)
  assert.ok(surfacePatch('distal', 21).x > 0)
  assert.ok(surfacePatch('vestibular', 11).y < 0)
  assert.ok(surfacePatch('lingual', 11).y > 0)
  assert.ok(surfacePatch('vestibular', 41).y > 0)
  assert.ok(surfacePatch('lingual', 41).y < 0)
  assert.equal(surfacePatch('occlusal', 36).x, 0)
})
test('whole-tooth findings cannot be mistaken for surface-specific defects in the editor', () => {
  for (const condition of ['missing','crown','endodontics','implant','unerupted']) assert.ok(wholeToothConditions.includes(condition))
  for (const condition of ['caries','fracture','restoration']) assert.ok(!wholeToothConditions.includes(condition))
})
