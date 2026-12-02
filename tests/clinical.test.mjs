import assert from 'node:assert/strict'
import test from 'node:test'
import { budgetCents, paymentCents, evolutionBalances, patientAge, toothRows, createClinicalRecord } from '../app/utils/clinical.ts'

test('budget and payment totals remain exact for decimal soles', () => {
  const budget = [{ unitPrice: 0.1, quantity: 3 }, { unitPrice: 75.35, quantity: 2 }]
  const total = budgetCents(budget)
  assert.equal(total, 15100)
  const entries = [{ payment: 50.1 }, { payment: 0.2 }]
  assert.equal(paymentCents(entries), 5030)
  assert.equal(total - paymentCents(entries), 10070)
})

test('backdated treatments produce chronological running balances without mutating source', () => {
  const entries = [
    { id: 'later', date: '2026-12-02', payment: 20.25 },
    { id: 'earlier', date: '2026-12-01', payment: 10.1 },
    { id: 'same-date', date: '2026-12-02', payment: 0 }
  ]
  const rows = evolutionBalances(10000, entries)
  assert.deepEqual(rows.map(row => row.id), ['earlier', 'later', 'same-date'])
  assert.deepEqual(rows.map(row => row.balance), [8990, 6965, 6965])
  assert.equal(entries[0].id, 'later')
})

test('age changes on the birthday, rather than at the start of the year', () => {
  assert.equal(patientAge('1992-12-04', '2026-12-03'), 33)
  assert.equal(patientAge('1992-12-04', '2026-12-04'), 34)
  assert.equal(patientAge('', '2026-12-04'), null)
})

test('odontogram contains all 32 permanent and 20 primary teeth without duplicates', () => {
  const teeth = toothRows.flatMap(row => row.teeth)
  assert.equal(teeth.length, 52)
  assert.equal(new Set(teeth).size, 52)
  for (const quadrant of [1, 2, 3, 4]) {
    for (let index = 1; index <= 8; index++) assert.ok(teeth.includes(quadrant * 10 + index))
  }
  for (const quadrant of [5, 6, 7, 8]) {
    for (let index = 1; index <= 5; index++) assert.ok(teeth.includes(quadrant * 10 + index))
  }
})

test('existing diagnosis is retained and clinical records do not share mutable arrays', () => {
  const first = createClinicalRecord('2026-12-02', { diagnosis: 'Registro del profesional' })
  const second = createClinicalRecord('2026-12-02')
  assert.equal(first.diagnosis, 'Registro del profesional')
  first.odontogram.push({ tooth: 16, condition: 'caries', surfaces: [], notes: '' })
  assert.equal(second.odontogram.length, 0)
})
